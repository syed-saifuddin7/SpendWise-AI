import "server-only";

import { redirect } from "next/navigation";

import { categoryColor, categoryEmoji } from "@/lib/categories";
import {
  currentMonthKey,
  monthLabel,
  monthRange,
  shiftMonth,
  todayKey,
} from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { TransactionRecord } from "@/types";

export type AnalyticsMetric = {
  label: string;
  value: string;
  note: string;
  good: boolean;
};

export type AnalyticsData = {
  user: { id: string; email: string; name: string };
  currency: string;
  monthKey: string;
  monthLabel: string;
  previousMonth: string;
  nextMonth: string;
  nextDisabled: boolean;
  daysInMonth: number;
  totalSpent: number;
  monthlyIncome: number;
  netCashFlow: number;
  savingsRate: number | null;
  expenseCount: number;
  incomeCount: number;
  dailyAverage: number;
  budget: number;
  budgetLeft: number;
  budgetPercentage: number;
  previous: {
    totalSpent: number;
    monthlyIncome: number;
    netCashFlow: number;
    savingsRate: number | null;
  };
  dailyTotals: number[];
  trend: Array<{
    monthKey: string;
    label: string;
    income: number;
    expense: number;
    net: number;
  }>;
  categories: Array<{
    name: string;
    emoji: string;
    color: string;
    amount: number;
    percentage: number;
    previousAmount: number;
    change: number | null;
    budget: number;
    budgetPercentage: number;
  }>;
  merchants: Array<{
    name: string;
    category: string;
    emoji: string;
    amount: number;
    count: number;
  }>;
  recent: TransactionRecord[];
};

type CategoryRow = {
  name: string | null;
  emoji: string | null;
  color: string | null;
  kind: string | null;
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

function rate(income: number, spent: number) {
  return income > 0 ? ((income - spent) / income) * 100 : null;
}

function monthShortLabel(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);

  return new Intl.DateTimeFormat("en-US", { month: "short" }).format(
    new Date(year, month - 1, 1),
  );
}

/** Cap future months so a hand-edited URL can't show an empty forecast. */
export function resolveAnalyticsMonth(value: string | undefined) {
  const current = currentMonthKey();
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return current;
  return value > current ? current : value;
}

export async function getAnalyticsData(
  requestedMonth?: string,
): Promise<AnalyticsData> {
  const monthKey = resolveAnalyticsMonth(requestedMonth);
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect(
      `/login?next=${encodeURIComponent(`/analytics?month=${monthKey}`)}`,
    );
  }

  const { nextStart, daysInMonth } = monthRange(monthKey);
  const firstTrendMonth = shiftMonth(monthKey, -5);
  const trendStart = monthRange(firstTrendMonth).start;

  const [
    transactionsResult,
    budgetResult,
    categoryBudgetsResult,
    settingsResult,
    categoriesResult,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", trendStart)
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
    supabase.from("categories").select("name,emoji,color,kind").eq("user_id", user.id),
  ]);

  if (transactionsResult.error) {
    throw new Error(
      `Could not load analytics transactions: ${transactionsResult.error.message}`,
    );
  }
  if (budgetResult.error) {
    throw new Error(`Could not load budget: ${budgetResult.error.message}`);
  }
  if (categoryBudgetsResult.error) {
    throw new Error(
      `Could not load category budgets: ${categoryBudgetsResult.error.message}`,
    );
  }
  if (settingsResult.error) {
    throw new Error(`Could not load settings: ${settingsResult.error.message}`);
  }
  if (categoriesResult.error) {
    throw new Error(`Could not load categories: ${categoriesResult.error.message}`);
  }

  const all = (transactionsResult.data ?? []) as TransactionRecord[];
  const current = all.filter((transaction) =>
    transaction.date.startsWith(monthKey),
  );
  const previousKey = shiftMonth(monthKey, -1);
  const previous = all.filter((transaction) =>
    transaction.date.startsWith(previousKey),
  );

  const totalSpent = sumByType(current, "expense");
  const monthlyIncome = sumByType(current, "income");
  const previousSpent = sumByType(previous, "expense");
  const previousIncome = sumByType(previous, "income");
  const settings = settingsResult.data?.[0];
  const currency = String(settings?.currency ?? "INR");
  const budget =
    Number(budgetResult.data?.[0]?.amount ?? 0) ||
    Number(settings?.default_monthly_budget ?? 0) ||
    0;

  const isCurrentMonth = monthKey === currentMonthKey();
  const elapsedDays = isCurrentMonth ? Number(todayKey().slice(8, 10)) : daysInMonth;
  const dailyTotals = Array.from({ length: daysInMonth }, () => 0);
  const categoryTotals = new Map<string, number>();
  const previousCategoryTotals = new Map<string, number>();
  const merchantTotals = new Map<
    string,
    { name: string; category: string; amount: number; count: number }
  >();

  for (const expense of current.filter(
    (transaction) => transaction.type === "expense",
  )) {
    const amount = amountOf(expense);
    const day = Number(expense.date.slice(8, 10));
    const category = expense.category || "Other";
    const name = expense.name || "Untitled expense";

    if (day >= 1 && day <= daysInMonth) dailyTotals[day - 1] += amount;
    categoryTotals.set(category, (categoryTotals.get(category) ?? 0) + amount);

    const merchant = merchantTotals.get(name.toLowerCase()) ?? {
      name,
      category,
      amount: 0,
      count: 0,
    };
    merchant.amount += amount;
    merchant.count += 1;
    merchantTotals.set(name.toLowerCase(), merchant);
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

  const categoryRows = (categoriesResult.data ?? []) as CategoryRow[];
  const categoryMeta = new Map(
    categoryRows.map((row) => [String(row.name ?? ""), row]),
  );
  const categoryBudgetMap = new Map(
    (categoryBudgetsResult.data ?? []).map((row) => [
      String(row.category_name ?? ""),
      Number(row.amount) || 0,
    ]),
  );

  const categories = [...categoryTotals.entries()]
    .map(([name, amount]) => {
      const meta = categoryMeta.get(name);
      const previousAmount = previousCategoryTotals.get(name) ?? 0;
      const budgetForCategory = categoryBudgetMap.get(name) ?? 0;

      return {
        name,
        emoji: categoryEmoji(name, meta?.emoji),
        color: categoryColor(name, meta?.color),
        amount,
        percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
        previousAmount,
        change:
          previousAmount > 0 ? ((amount - previousAmount) / previousAmount) * 100 : null,
        budget: budgetForCategory,
        budgetPercentage:
          budgetForCategory > 0 ? (amount / budgetForCategory) * 100 : 0,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const merchants = [...merchantTotals.values()]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6)
    .map((merchant) => ({
      ...merchant,
      emoji: categoryEmoji(
        merchant.category,
        categoryMeta.get(merchant.category)?.emoji,
      ),
    }));

  const trend = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(monthKey, index - 5);
    const rows = all.filter((transaction) => transaction.date.startsWith(key));

    return {
      monthKey: key,
      label: monthShortLabel(key),
      income: sumByType(rows, "income"),
      expense: sumByType(rows, "expense"),
      net: sumByType(rows, "income") - sumByType(rows, "expense"),
    };
  });

  const netCashFlow = monthlyIncome - totalSpent;
  const displayName =
    String(settings?.display_name ?? "").trim() || user.email?.split("@")[0] || "there";

  return {
    user: { id: user.id, email: user.email ?? "", name: displayName },
    currency,
    monthKey,
    monthLabel: monthLabel(monthKey),
    previousMonth: previousKey,
    nextMonth: shiftMonth(monthKey, 1),
    nextDisabled: monthKey >= currentMonthKey(),
    daysInMonth,
    totalSpent,
    monthlyIncome,
    netCashFlow,
    savingsRate: rate(monthlyIncome, totalSpent),
    expenseCount: current.filter((transaction) => transaction.type === "expense").length,
    incomeCount: current.filter((transaction) => transaction.type === "income").length,
    dailyAverage: totalSpent / Math.max(elapsedDays, 1),
    budget,
    budgetLeft: budget - totalSpent,
    budgetPercentage: budget > 0 ? (totalSpent / budget) * 100 : 0,
    previous: {
      totalSpent: previousSpent,
      monthlyIncome: previousIncome,
      netCashFlow: previousIncome - previousSpent,
      savingsRate: rate(previousIncome, previousSpent),
    },
    dailyTotals,
    trend,
    categories,
    merchants,
    recent: current
      .filter((transaction) => transaction.type !== "transfer")
      .slice(-6)
      .reverse(),
  };
}
