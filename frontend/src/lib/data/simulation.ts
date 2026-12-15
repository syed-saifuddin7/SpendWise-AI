import "server-only";

import { redirect } from "next/navigation";

import { currentMonthKey, monthRange } from "@/lib/dates";
import { monthlyEquivalent } from "@/lib/recurring";
import type { SimulationBaseline } from "@/lib/simulation";
import { createClient } from "@/lib/supabase/server";

export type SimulationData = {
  user: { id: string; email: string; name: string };
  currency: string;
  monthKey: string;
  baseline: SimulationBaseline;
  source: {
    recordedIncome: number;
    recurringIncomeMonthly: number;
    recordedExpense: number;
    matchedRecurringExpenses: number;
    activePlanCount: number;
    note: string;
  };
};

function normalizeName(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ");
}

function amountOf(value: unknown) {
  return Number(value) || 0;
}

export async function getSimulationData(): Promise<SimulationData> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login?next=%2Fsimulator");
  }

  const monthKey = currentMonthKey();
  const { start, nextStart } = monthRange(monthKey);

  const [settingsResult, budgetResult, transactionsResult, recurringResult] =
    await Promise.all([
      supabase
        .from("user_settings")
        .select("display_name, currency, default_monthly_budget")
        .eq("user_id", user.id)
        .limit(1),
      supabase
        .from("budgets")
        .select("amount")
        .eq("user_id", user.id)
        .eq("month", monthKey)
        .limit(1),
      supabase
        .from("transactions")
        .select("type, name, amount")
        .eq("user_id", user.id)
        .gte("date", start)
        .lt("date", nextStart),
      supabase
        .from("recurring_expenses")
        .select("name, type, amount, frequency")
        .eq("user_id", user.id)
        .eq("is_active", true),
    ]);

  const errors = [
    settingsResult.error,
    budgetResult.error,
    transactionsResult.error,
    recurringResult.error,
  ].filter(Boolean);

  if (errors.length) {
    throw new Error(
      `Could not load simulator data: ${errors
        .map((error) => error?.message)
        .join(" | ")}`,
    );
  }

  const plans = (recurringResult.data ?? []) as Array<{
    name: string | null;
    type: string | null;
    amount: number | string | null;
    frequency: string | null;
  }>;

  const expensePlanNames = plans
    .filter((plan) => plan.type !== "income")
    .map((plan) => normalizeName(plan.name))
    .filter(Boolean);

  const recurringExpenseMonthly = plans
    .filter((plan) => plan.type !== "income")
    .reduce(
      (total, plan) =>
        total + monthlyEquivalent(amountOf(plan.amount), plan.frequency),
      0,
    );

  const recurringIncomeMonthly = plans
    .filter((plan) => plan.type === "income")
    .reduce(
      (total, plan) =>
        total + monthlyEquivalent(amountOf(plan.amount), plan.frequency),
      0,
    );

  const transactions = (transactionsResult.data ?? []) as Array<{
    type: string | null;
    name: string | null;
    amount: number | string | null;
  }>;

  let recordedIncome = 0;
  let recordedExpense = 0;
  let variableExpense = 0;
  let matchedRecurringExpenses = 0;

  for (const transaction of transactions) {
    const amount = amountOf(transaction.amount);

    if (transaction.type === "income") {
      recordedIncome += amount;
      continue;
    }

    if (transaction.type !== "expense") continue;
    recordedExpense += amount;

    const name = normalizeName(transaction.name);
    const matched = expensePlanNames.some(
      (planName) => name === planName || (planName.length > 3 && name.includes(planName)),
    );

    if (matched) {
      matchedRecurringExpenses += amount;
    } else {
      variableExpense += amount;
    }
  }

  const monthlyIncome = Math.max(recordedIncome, recurringIncomeMonthly);
  const settings = settingsResult.data?.[0];
  const monthlyBudget =
    amountOf(budgetResult.data?.[0]?.amount) ||
    amountOf(settings?.default_monthly_budget);

  const displayName =
    String(settings?.display_name ?? "").trim() || user.email?.split("@")[0] || "there";

  return {
    user: { id: user.id, email: user.email ?? "", name: displayName },
    currency: String(settings?.currency ?? "INR"),
    monthKey,
    baseline: {
      monthlyIncome,
      variableExpense,
      recurringExpense: recurringExpenseMonthly,
      monthlyBudget,
    },
    source: {
      recordedIncome,
      recurringIncomeMonthly,
      recordedExpense,
      matchedRecurringExpenses,
      activePlanCount: plans.length,
      note:
        matchedRecurringExpenses > 0
          ? "Recorded expenses matching active recurring plans were excluded from variable spending to avoid double counting."
          : "Variable spending is this month's recorded expenses; recurring commitments come from active plans.",
    },
  };
}
