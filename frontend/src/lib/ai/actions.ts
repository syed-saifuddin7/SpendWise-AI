import "server-only";

import { guessCategoryFromText } from "@/lib/categories";
import { parseNaturalTransaction } from "@/lib/capture/parse-natural";
import {
  currentMonthKey,
  isValidDateKey,
  isValidMonthKey,
  monthLabel,
  shiftMonth,
} from "@/lib/dates";
import { formatMoney } from "@/lib/finance";
import { isSupportedCurrency } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

import { recordActivity, revalidateAiAreas } from "./activity";
import type { AiActionDraft } from "./types";

const MAX_AMOUNT = 1_000_000_000;
const POLITE_PREFIX = /^(?:please\s+)?(?:can|could|would)\s+you\s+/i;

export type AiActionExecution =
  | { ok: true; message: string; activityId: number }
  | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanText(value: unknown, max: number) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function positiveAmount(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    return null;
  }

  return Math.round(amount * 100) / 100;
}

function extractAmount(text: string) {
  const withSymbol = text.match(
    /(?:₹|rs\.?|inr|\$|usd|€|eur|£|gbp|aed|sgd)\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (withSymbol) return Number(withSymbol[1].replace(/,/g, ""));

  const thousands = text.match(/(?<!\d)([\d,]+(?:\.\d+)?)\s*k\b/i);
  if (thousands) {
    return Math.round(Number(thousands[1].replace(/,/g, "")) * 1000);
  }

  const candidates = [
    ...text.matchAll(
      /(?<!\d)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)(?!\d)(?![a-z])/gi,
    ),
  ]
    .map((match) => match[1])
    .filter((value) => !/^\d{4}-\d{2}-\d{2}$/.test(value));

  return candidates.length ? Number(candidates[0].replace(/,/g, "")) : Number.NaN;
}

const GOAL_EMOJI: Array<[RegExp, string]> = [
  [/\b(vacation|holiday|trip|travel|flight)\b/i, "✈️"],
  [/\b(car|bike|vehicle|scooter)\b/i, "🚗"],
  [/\b(house|home|apartment|flat|rent)\b/i, "🏠"],
  [/\b(laptop|phone|computer|macbook|iphone|gadget)\b/i, "💻"],
  [/\b(study|course|college|education|school|tuition)\b/i, "🎓"],
  [/\b(wedding|marriage|ring)\b/i, "💍"],
  [/\b(emergency|rainy day|safety net)\b/i, "🛟"],
  [/\b(health|medical|surgery|doctor)\b/i, "🩺"],
];

function goalEmoji(text: string) {
  for (const [pattern, emoji] of GOAL_EMOJI) {
    if (pattern.test(text)) return emoji;
  }
  return "🎯";
}

function goalName(text: string) {
  const cleaned = text
    .replace(
      /^(?:please\s+)?(?:create|make|start|add|set\s*up|save|start\s+saving|i\s+want\s+to\s+save|i'?d\s+like\s+to\s+save)\s+/i,
      "",
    )
    .replace(/\b(?:savings?\s+)?goal\b/gi, " ")
    .replace(/\b(?:of|for|towards|toward|to\s+save|save|saving)\b/gi, " ")
    .replace(/\bby\s+\d{4}-\d{2}-\d{2}\b/gi, " ")
    .replace(
      /(?:₹|rs\.?|inr|\$|usd|€|eur|£|gbp|aed|sgd)\s*[\d,]+(?:\.\d{1,2})?/gi,
      " ",
    )
    .replace(/\b\d{1,3}(?:,\d{3})+|\b\d+(?:\.\d{1,2})?\b/g, " ")
    .replace(/\b(?:by|on)\b/gi, " ")
    .replace(/[^\p{L}\p{N}\s&.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:(?:a|an|the|new|another)\s+)+/i, "");

  const value = cleaned || "New goal";
  const capped = value.slice(0, 80);
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

function detectGoal(text: string, currency: string): AiActionDraft | null {
  const hasGoalWord = /\bgoal\b/i.test(text);
  const saysSaveFor =
    /^(?:save|start\s+saving|i\s+want\s+to\s+save|i'?d\s+like\s+to\s+save)\b/i.test(
      text,
    );
  const createsGoal =
    hasGoalWord &&
    (/(?:create|make|start|set\s*up|new)\b/i.test(text) ||
      /\badd\s+(?:a\s+|an\s+|new\s+)?goal\b/i.test(text));

  if (!createsGoal && !saysSaveFor) return null;

  // Ignore value questions that merely mention goals.
  if (/^(?:how|what|why|when|where|am|is|are|do|does|did|should)\b/i.test(text)) {
    return null;
  }

  const amount = positiveAmount(extractAmount(text));
  if (amount === null) return null;

  const name = goalName(text);
  const dateMatch = text.match(/\bby\s+(\d{4}-\d{2}-\d{2})\b/i);
  const targetDate =
    dateMatch && isValidDateKey(dateMatch[1]) ? dateMatch[1] : null;

  return {
    type: "create_goal",
    summary: `Create the goal “${name}” with a ${formatMoney(amount, currency)} target${
      targetDate ? ` by ${targetDate}` : ""
    }.`,
    goal: {
      name,
      emoji: goalEmoji(text),
      targetAmount: amount,
      targetDate,
      note: `Planned with SpendWise AI: ${text}`.slice(0, 280),
    },
  };
}

function detectBudget(text: string, currency: string): AiActionDraft | null {
  if (!/\bbudget\b/i.test(text)) return null;

  if (
    !/(?:set|change|update|make|raise|lower|increase|decrease|put)\b/i.test(text)
  ) {
    return null;
  }

  if (/^(?:how|what|why|when|where|am|is|are|do|does|did|should)\b/i.test(text)) {
    return null;
  }

  const amount = positiveAmount(extractAmount(text));
  if (amount === null) return null;

  let month = currentMonthKey();
  if (/\bnext\s+month\b/i.test(text)) month = shiftMonth(month, 1);
  else if (/\blast\s+month\b/i.test(text)) month = shiftMonth(month, -1);

  return {
    type: "set_monthly_budget",
    summary: `Set the ${monthLabel(month)} budget to ${formatMoney(amount, currency)}.`,
    budget: { month, amount },
  };
}

const TRANSACTION_TRIGGER =
  /^(?:please\s+)?(?:add|record|log|track|i\s+(?:spent|paid|bought|ordered|sent|gave|received|earned|got\s+paid)|spent|paid|bought|buy|ordered|shopped|gave|sent|received|earned|credited)\b/i;

function detectTransaction(text: string, currency: string): AiActionDraft | null {
  if (!TRANSACTION_TRIGGER.test(text)) return null;

  const rewritten = text
    .replace(
      /^(?:please\s+)?(?:add|record|log|track)\s+(?:an?\s+)?(?:new\s+)?(expense|income|transaction)\b\s*(?:of|for|worth)?\s*/i,
      (_match, kind: string) =>
        kind.toLowerCase() === "income" ? "received " : "spent ",
    )
    .replace(/^(?:please\s+)?(?:add|record|log|track)\s+/i, "");

  const parsed = parseNaturalTransaction(rewritten);
  if (!parsed.ok) return null;

  const draft = parsed.draft;

  return {
    type: "add_transaction",
    summary: `${
      draft.type === "income" ? "Record income" : "Add expense"
    }: ${draft.name} - ${formatMoney(draft.amount, currency)} (${draft.category}, ${
      draft.date
    }).`,
    transaction: { ...draft, walletId: null },
  };
}

/**
 * Deterministic intent detection. Gemini only phrases answers; deciding whether
 * a message asks for an action stays local so a proposal is reproducible.
 */
export function detectActionIntent(
  question: string,
  currency: string,
): AiActionDraft | null {
  let text = String(question ?? "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return null;

  const polite = POLITE_PREFIX.test(text);
  if (polite) {
    text = text.replace(POLITE_PREFIX, "");
  }

  if (text.endsWith("?") && !polite) return null;

  text = text.replace(/[?!.]+$/g, "").trim();
  if (!text) return null;

  return (
    detectGoal(text, currency) ??
    detectBudget(text, currency) ??
    detectTransaction(text, currency)
  );
}

async function loadCurrency(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("user_settings")
    .select("currency")
    .eq("user_id", userId)
    .maybeSingle();

  const currency = (data?.currency as string | null) ?? "INR";
  return isSupportedCurrency(currency) ? currency : "INR";
}

async function executeTransaction(
  userId: string,
  currency: string,
  raw: unknown,
): Promise<AiActionExecution> {
  const tx = asRecord(raw);
  const type =
    tx.type === "income" ? "income" : tx.type === "expense" ? "expense" : null;

  if (!type) {
    return { ok: false, error: "That transaction type isn't supported." };
  }

  const name = cleanText(tx.name, 120);
  if (!name) {
    return { ok: false, error: "The transaction needs a name." };
  }

  const amount = positiveAmount(tx.amount);
  if (amount === null) {
    return { ok: false, error: "Enter an amount greater than 0." };
  }

  const date = cleanText(tx.date, 10);
  if (!isValidDateKey(date)) {
    return { ok: false, error: "That date doesn't look right." };
  }

  const category =
    cleanText(tx.category, 60) || guessCategoryFromText(`${name} ${type}`);
  const description = cleanText(tx.description, 500);

  const supabase = await createClient();

  let walletId: number | null = null;
  const requestedWallet = Number(tx.walletId);

  if (Number.isInteger(requestedWallet) && requestedWallet > 0) {
    const { data, error } = await supabase
      .from("wallets")
      .select("id")
      .eq("id", requestedWallet)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      return { ok: false, error: `Could not check the wallet: ${error.message}` };
    }

    if (!data) {
      return { ok: false, error: "That wallet could not be found." };
    }

    walletId = Number(data.id);
  } else {
    const { data } = await supabase
      .from("wallets")
      .select("id")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    walletId = data ? Number(data.id) : null;
  }

  const { data: categoryRow, error: categoryError } = await supabase
    .from("categories")
    .select("id")
    .eq("user_id", userId)
    .eq("name", category)
    .limit(1)
    .maybeSingle();

  if (categoryError) {
    return {
      ok: false,
      error: `Could not check the category: ${categoryError.message}`,
    };
  }

  const { data: inserted, error } = await supabase
    .from("transactions")
    .insert({
      user_id: userId,
      type,
      name,
      amount,
      original_amount: amount,
      original_currency: currency,
      fx_rate: 1,
      category,
      category_id: categoryRow?.id ?? null,
      description,
      date,
      wallet_id: walletId,
      transfer_wallet_id: null,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: `Could not save the transaction: ${error.message}` };
  }

  const recordId = Number((inserted as { id: number }).id);

  const activity = await recordActivity(userId, {
    title: `${type === "income" ? "Added income" : "Added expense"}: ${name}`,
    detail: { entity: "transaction", recordId, type, name, amount, date },
    undoable: true,
  });

  if (!activity.ok) {
    await supabase
      .from("transactions")
      .delete()
      .eq("id", recordId)
      .eq("user_id", userId);

    return { ok: false, error: activity.error };
  }

  revalidateAiAreas();

  return {
    ok: true,
    message: `Added ${type} “${name}” for ${formatMoney(amount, currency)}.`,
    activityId: activity.id,
  };
}

async function executeGoal(
  userId: string,
  currency: string,
  raw: unknown,
): Promise<AiActionExecution> {
  const goal = asRecord(raw);
  const name = cleanText(goal.name, 80);

  if (!name) {
    return { ok: false, error: "Give this goal a name." };
  }

  const target = positiveAmount(goal.targetAmount);
  if (target === null) {
    return { ok: false, error: "Set a target amount above zero." };
  }

  const emoji = cleanText(goal.emoji, 8) || "🎯";
  const note = cleanText(goal.note, 280);
  const targetDate = cleanText(goal.targetDate, 10);

  if (targetDate && !isValidDateKey(targetDate)) {
    return { ok: false, error: "Enter a valid target date." };
  }

  const supabase = await createClient();

  const { data: goals, error: goalsError } = await supabase
    .from("goals")
    .select("id, name")
    .eq("user_id", userId);

  if (goalsError) {
    return { ok: false, error: `Could not check your goals: ${goalsError.message}` };
  }

  const duplicate = ((goals ?? []) as Array<{ name: string | null }>).some(
    (row) => String(row.name ?? "").toLowerCase() === name.toLowerCase(),
  );

  if (duplicate) {
    return { ok: false, error: "You already have a goal with this name." };
  }

  const { data: inserted, error } = await supabase
    .from("goals")
    .insert({
      user_id: userId,
      name,
      emoji,
      currency,
      target_amount: target,
      starting_amount: 0,
      target_date: targetDate || null,
      note,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, error: `Could not add the goal: ${error.message}` };
  }

  const recordId = Number((inserted as { id: number }).id);

  const activity = await recordActivity(userId, {
    title: `Created goal: ${name}`,
    detail: { entity: "goal", recordId },
    undoable: true,
  });

  if (!activity.ok) {
    await supabase.from("goals").delete().eq("id", recordId).eq("user_id", userId);
    return { ok: false, error: activity.error };
  }

  revalidateAiAreas();

  return {
    ok: true,
    message: `Created the goal “${name}” with a ${formatMoney(target, currency)} target.`,
    activityId: activity.id,
  };
}

async function executeBudget(
  userId: string,
  currency: string,
  raw: unknown,
): Promise<AiActionExecution> {
  const budget = asRecord(raw);
  const month = cleanText(budget.month, 7);

  if (!isValidMonthKey(month)) {
    return { ok: false, error: "That month doesn't look right." };
  }

  const amount = positiveAmount(budget.amount);
  if (amount === null) {
    return { ok: false, error: "Enter a monthly budget greater than 0." };
  }

  const supabase = await createClient();

  const { data: previousRow, error: previousError } = await supabase
    .from("budgets")
    .select("amount")
    .eq("user_id", userId)
    .eq("month", month)
    .maybeSingle();

  if (previousError) {
    return { ok: false, error: `Could not read the budget: ${previousError.message}` };
  }

  const previous =
    previousRow && Number.isFinite(Number(previousRow.amount))
      ? Number(previousRow.amount)
      : null;

  const { error } = await supabase.from("budgets").upsert(
    { user_id: userId, month, amount },
    { onConflict: "user_id,month" },
  );

  if (error) {
    return { ok: false, error: `Could not save the budget: ${error.message}` };
  }

  const activity = await recordActivity(userId, {
    title: `Set ${monthLabel(month)} budget`,
    detail: { entity: "budget", month, previous, amount },
    undoable: true,
  });

  if (!activity.ok) {
    if (previous !== null) {
      await supabase
        .from("budgets")
        .upsert(
          { user_id: userId, month, amount: previous },
          { onConflict: "user_id,month" },
        );
    } else {
      await supabase.from("budgets").delete().eq("user_id", userId).eq("month", month);
    }

    return { ok: false, error: activity.error };
  }

  revalidateAiAreas();

  return {
    ok: true,
    message: `Set the ${monthLabel(month)} budget to ${formatMoney(amount, currency)}.`,
    activityId: activity.id,
  };
}

/**
 * Re-validates a proposed action against live data and writes it. Every write is
 * mirrored into `ai_activity`; if logging fails the write is reverted so the log
 * never drifts from the real data.
 */
export async function executeAction(
  userId: string,
  raw: unknown,
): Promise<AiActionExecution> {
  const action = asRecord(raw);
  const type = action.type;
  const currency = await loadCurrency(userId);

  if (type === "add_transaction") {
    return executeTransaction(userId, currency, action.transaction);
  }

  if (type === "create_goal") {
    return executeGoal(userId, currency, action.goal);
  }

  if (type === "set_monthly_budget") {
    return executeBudget(userId, currency, action.budget);
  }

  return { ok: false, error: "That action isn't supported." };
}
