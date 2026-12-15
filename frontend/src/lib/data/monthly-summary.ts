import "server-only";

import { redirect } from "next/navigation";

import { categoryColor, categoryEmoji } from "@/lib/categories";
import {
  currentMonthKey,
  formatExpenseDate,
  isValidMonthKey,
  monthLabel,
  monthRange,
  shiftMonth,
} from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type {
  GoalContributionRecord,
  GoalRecord,
  TransactionRecord,
} from "@/types";

export type SummaryCategory = {
  name: string;
  emoji: string;
  color: string;
  amount: number;
  percentage: number;
  previousAmount: number;
  change: number | null;
};

export type MonthlySummaryData = {
  user: { id: string; email: string; name: string };
  currency: string;
  monthKey: string;
  monthLabel: string;
  previousMonth: string;
  previousMonthLabel: string;
  nextMonth: string;
  nextDisabled: boolean;
  daysInMonth: number;
  totalSpent: number;
  transactionCount: number;
  expenseCount: number;
  incomeCount: number;
  averageExpense: number;
  topCategory: SummaryCategory | null;
  monthlyIncome: number;
  netSaved: number;
  savingsRate: number | null;
  budget: number;
  budgetLeft: number;
  budgetPercentage: number;
  previous: {
    totalSpent: number;
    change: number | null;
    delta: number;
    biggestIncrease: { name: string; delta: number } | null;
  };
  categories: SummaryCategory[];
  dailyTotals: number[];
  daysWithSpending: number;
  busiestDay: { date: string; label: string; amount: number } | null;
  largestExpense: TransactionRecord | null;
  largestIncome: TransactionRecord | null;
  frequentMerchant: { name: string; count: number; amount: number } | null;
  incomeSources: Array<{ name: string; amount: number; count: number }>;
  goalContributions: {
    total: number;
    count: number;
    topGoal: { name: string; amount: number; emoji: string } | null;
  };
  categoryBudgets: Array<{
    name: string;
    emoji: string;
    color: string;
    spent: number;
    budget: number;
    percentage: number;
  }>;
  recent: TransactionRecord[];
};

type CategoryRow = {
  name: string | null;
  emoji: string | null;
  color: string | null;
};

function amountOf(transaction: Pick<TransactionRecord, "amount">) {
  return Number(transaction.amount) || 0;
}

function sumByType(
  transactions: TransactionRecord[],
  type: TransactionRecord["type"],
) {
  return transactions
    .filter((transaction) => transaction.type === type)
    .reduce((total, transaction) => total + amountOf(transaction), 0);
}

function percentChange(current: number, previous: number) {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

/** Reject invalid keys and never show a future month as a completed summary. */
export function resolveSummaryMonth(value: string | undefined) {
  const current = currentMonthKey();
  if (!isValidMonthKey(value)) return current;
  return value > current ? current : value;
}

export async function getMonthlySummaryData(
  requestedMonth?: string,
): Promise<MonthlySummaryData> {
  const monthKey = resolveSummaryMonth(requestedMonth);
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(
      `/login?next=${encodeURIComponent(`/monthly-summary?month=${monthKey}`)}`,
    );
  }

  const previousMonth = shiftMonth(monthKey, -1);
  const { start: monthStart, nextStart, daysInMonth } = monthRange(monthKey);
  const previousStart = monthRange(previousMonth).start;

  const [
    transactionsResult,
    budgetResult,
    categoryBudgetsResult,
    settingsResult,
    categoriesResult,
    contributionResult,
    goalsResult,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", previousStart)
      .lt("date", nextStart)
      .order("date", { ascending: true })
      .order("id", { ascending: true }),
    supabase
      .from("budgets")
      .select("amount")
      .eq("user_id", user.id)
      .eq("month", monthKey)
      .limit(1),
    supabase
      .from("category_budgets")
      .select("category_name, amount")
      .eq("user_id", user.id)
      .eq("month", monthKey),
    supabase
      .from("user_settings")
      .select("display_name, currency, default_monthly_budget")
      .eq("user_id", user.id)
      .limit(1),
    supabase.from("categories").select("name, emoji, color").eq("user_id", user.id),
    supabase
      .from("goal_contributions")
      .select("goal_id, amount, date")
      .eq("user_id", user.id)
      .gte("date", monthStart)
      .lt("date", nextStart),
    supabase.from("goals").select("id, name, emoji").eq("user_id", user.id),
  ]);

  const errors = [
    transactionsResult.error,
    budgetResult.error,
    categoryBudgetsResult.error,
    settingsResult.error,
    categoriesResult.error,
    contributionResult.error,
    goalsResult.error,
  ].filter(Boolean);
  if (errors.length) {
    throw new Error(
      `Could not load monthly summary: ${errors.map((error) => error?.message).join(" | ")}`,
    );
  }

  const all = (transactionsResult.data ?? []) as TransactionRecord[];
  const current = all.filter((transaction) => transaction.date.startsWith(monthKey));
  const previous = all.filter((transaction) =>
    transaction.date.startsWith(previousMonth),
  );
  const expenses = current.filter((transaction) => transaction.type === "expense");
  const incomes = current.filter((transaction) => transaction.type === "income");

  const totalSpent = sumByType(current, "expense");
  const monthlyIncome = sumByType(current, "income");
  const previousSpent = sumByType(previous, "expense");
  const netSaved = monthlyIncome - totalSpent;
  const settings = settingsResult.data?.[0];
  const currency = String(settings?.currency ?? "INR");
  const budget =
    Number(budgetResult.data?.[0]?.amount ?? 0) ||
    Number(settings?.default_monthly_budget ?? 0) ||
    0;

  const categoryMeta = new Map(
    ((categoriesResult.data ?? []) as CategoryRow[]).map((row) => [
      String(row.name ?? ""),
      row,
    ]),
  );
  const currentCategoryTotals = new Map<string, number>();
  const previousCategoryTotals = new Map<string, number>();
  const merchantTotals = new Map<
    string,
    { name: string; count: number; amount: number }
  >();
  const incomeSourceTotals = new Map<
    string,
    { name: string; count: number; amount: number }
  >();
  const dailyTotals = Array.from({ length: daysInMonth }, () => 0);

  for (const expense of expenses) {
    const amount = amountOf(expense);
    const day = Number(expense.date.slice(8, 10));
    const category = expense.category || "Other";
    const name = expense.name || "Untitled expense";

    if (day >= 1 && day <= daysInMonth) dailyTotals[day - 1] += amount;
    currentCategoryTotals.set(
      category,
      (currentCategoryTotals.get(category) ?? 0) + amount,
    );

    const key = name.toLowerCase();
    const merchant = merchantTotals.get(key) ?? { name, count: 0, amount: 0 };
    merchant.count += 1;
    merchant.amount += amount;
    merchantTotals.set(key, merchant);
  }

  for (const expense of previous.filter(
    (transaction) => transaction.type === "expense",
  )) {
    const category = expense.category || "Other";
    previousCategoryTotals.set(
      category,
      (previousCategoryTotals.get(category) ?? 0) + amountOf(expense),
    );
  }

  for (const income of incomes) {
    const name = income.name || "Untitled income";
    const key = name.toLowerCase();
    const source = incomeSourceTotals.get(key) ?? { name, count: 0, amount: 0 };
    source.count += 1;
    source.amount += amountOf(income);
    incomeSourceTotals.set(key, source);
  }

  const categories: SummaryCategory[] = [...currentCategoryTotals.entries()]
    .map(([name, amount]) => {
      const meta = categoryMeta.get(name);
      const previousAmount = previousCategoryTotals.get(name) ?? 0;

      return {
        name,
        emoji: categoryEmoji(name, meta?.emoji),
        color: categoryColor(name, meta?.color),
        amount,
        percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        previousAmount,
        change: percentChange(amount, previousAmount),
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const biggestIncrease = [...currentCategoryTotals.entries()]
    .map(([name, amount]) => ({
      name,
      delta: amount - (previousCategoryTotals.get(name) ?? 0),
    }))
    .sort((a, b) => b.delta - a.delta)
    .find((item) => item.delta > 0) ?? null;

  const busiestIndex = dailyTotals.findIndex(
    (amount) => amount === Math.max(...dailyTotals),
  );
  const busiestDay =
    busiestIndex >= 0 && dailyTotals[busiestIndex] > 0
      ? (() => {
          const date = `${monthKey}-${String(busiestIndex + 1).padStart(2, "0")}`;
          return { date, label: formatExpenseDate(date), amount: dailyTotals[busiestIndex] };
        })()
      : null;

  const frequentMerchant = [...merchantTotals.values()].sort(
    (a, b) => b.count - a.count || b.amount - a.amount,
  )[0] ?? null;

  const incomeSources = [...incomeSourceTotals.values()]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const contributions = (contributionResult.data ?? []) as GoalContributionRecord[];
  const goals = new Map(
    ((goalsResult.data ?? []) as GoalRecord[]).map((goal) => [
      Number(goal.id),
      goal,
    ]),
  );
  const contributionByGoal = new Map<number, number>();
  for (const contribution of contributions) {
    const goalId = Number(contribution.goal_id);
    contributionByGoal.set(
      goalId,
      (contributionByGoal.get(goalId) ?? 0) + (Number(contribution.amount) || 0),
    );
  }
  const topContribution = [...contributionByGoal.entries()].sort(
    (a, b) => b[1] - a[1],
  )[0];
  const topGoal = topContribution
    ? {
        name: String(goals.get(topContribution[0])?.name ?? "Goal"),
        emoji: String(goals.get(topContribution[0])?.emoji ?? "🎯"),
        amount: topContribution[1],
      }
    : null;

  const categoryBudgetAmounts = new Map(
    (categoryBudgetsResult.data ?? []).map((row) => [
      String(row.category_name ?? ""),
      Number(row.amount) || 0,
    ]),
  );
  const categoryBudgets = [...categoryBudgetAmounts.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([name, amount]) => {
      const spent = currentCategoryTotals.get(name) ?? 0;
      const meta = categoryMeta.get(name);

      return {
        name,
        emoji: categoryEmoji(name, meta?.emoji),
        color: categoryColor(name, meta?.color),
        spent,
        budget: amount,
        percentage: (spent / amount) * 100,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  const displayName =
    String(settings?.display_name ?? "").trim() || user.email?.split("@")[0] || "there";

  return {
    user: { id: user.id, email: user.email ?? "", name: displayName },
    currency,
    monthKey,
    monthLabel: monthLabel(monthKey),
    previousMonth,
    previousMonthLabel: monthLabel(previousMonth),
    nextMonth: shiftMonth(monthKey, 1),
    nextDisabled: monthKey >= currentMonthKey(),
    daysInMonth,
    totalSpent,
    transactionCount: current.filter((transaction) => transaction.type !== "transfer").length,
    expenseCount: expenses.length,
    incomeCount: incomes.length,
    averageExpense: expenses.length ? totalSpent / expenses.length : 0,
    topCategory: categories[0] ?? null,
    monthlyIncome,
    netSaved,
    savingsRate: monthlyIncome > 0 ? (netSaved / monthlyIncome) * 100 : null,
    budget,
    budgetLeft: budget - totalSpent,
    budgetPercentage: budget > 0 ? (totalSpent / budget) * 100 : 0,
    previous: {
      totalSpent: previousSpent,
      change: percentChange(totalSpent, previousSpent),
      delta: totalSpent - previousSpent,
      biggestIncrease,
    },
    categories,
    dailyTotals,
    daysWithSpending: dailyTotals.filter((amount) => amount > 0).length,
    busiestDay,
    largestExpense: [...expenses].sort((a, b) => amountOf(b) - amountOf(a))[0] ?? null,
    largestIncome: [...incomes].sort((a, b) => amountOf(b) - amountOf(a))[0] ?? null,
    frequentMerchant,
    incomeSources,
    goalContributions: {
      total: contributions.reduce(
        (total, contribution) => total + (Number(contribution.amount) || 0),
        0,
      ),
      count: contributions.length,
      topGoal,
    },
    categoryBudgets,
    recent: current
      .filter((transaction) => transaction.type !== "transfer")
      .slice(-6)
      .reverse(),
  };
}
