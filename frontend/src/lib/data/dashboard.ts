import "server-only";

import { redirect } from "next/navigation";

import {
  calculateFinancialHealthV2,
  type CategoryBudgetProgress,
  type FinancialHealthV2,
} from "@/lib/finance";
import { categoryEmoji } from "@/lib/categories";
import { todayKey } from "@/lib/dates";
import { daysUntil, frequencyLabel, monthlyEquivalent } from "@/lib/recurring";
import { createClient } from "@/lib/supabase/server";
import type {
  GoalContributionRecord,
  GoalRecord,
  TransactionRecord,
  WalletRecord,
} from "@/types";
import { summarizeGoal, type GoalStatus } from "@/lib/goals";
import { summarizeWallet } from "@/lib/wallets";

export type CategoryTotal = {
  name: string;
  amount: number;
  percentage: number;
};

export type DashboardGoal = {
  id: number;
  name: string;
  emoji: string;
  saved: number;
  target: number;
  percentage: number;
  progress: number;
  status: GoalStatus;
};

export type DashboardBill = {
  id: number;
  name: string;
  category: string;
  emoji: string;
  amount: number;
  frequency: string;
  dueDate: string;
  days: number;
};

export type DashboardData = {
  user: {
    id: string;
    email: string;
    name: string;
  };
  currency: string;
  monthKey: string;
  monthLabel: string;
  dayOfMonth: number;
  daysInMonth: number;
  daysElapsed: number;
  expenses: TransactionRecord[];
  recent: TransactionRecord[];
  totalSpent: number;
  monthlyIncome: number;
  netCashFlow: number;
  savingsRate: number | null;
  transactionCount: number;
  expenseCount: number;
  incomeCount: number;
  dailyAverage: number;
  budget: number;
  budgetLeft: number;
  budgetPercentage: number;
  dailyTotals: number[];
  categories: CategoryTotal[];
  categoryBudgets: CategoryBudgetProgress[];
  health: FinancialHealthV2;
  goals: DashboardGoal[];
  goalsSaved: number;
  goalsTarget: number;
  upcomingBills: DashboardBill[];
  upcomingBillCount: number;
  upcomingBillsTotal: number;
  totalBalance: number;
  walletCount: number;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function getDayOfMonth(date: string) {
  const day = Number(date.slice(8, 10));
  return Number.isFinite(day) && day > 0 ? day : null;
}

export async function getDashboardData(): Promise<DashboardData> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthKey = `${year}-${pad(month + 1)}`;
  const monthStart = `${monthKey}-01`;

  const nextMonth = new Date(year, month + 1, 1);
  const nextMonthStart = `${nextMonth.getFullYear()}-${pad(
    nextMonth.getMonth() + 1,
  )}-01`;

  const [
    transactionsResult,
    budgetResult,
    settingsResult,
    categoryBudgetsResult,
    goalsResult,
    goalContributionsResult,
    walletsResult,
    ledgerResult,
    recurringResult,
  ] = await Promise.all([
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .gte("date", monthStart)
      .lt("date", nextMonthStart)
      .order("date", { ascending: false })
      .order("id", { ascending: false }),
    supabase
      .from("budgets")
      .select("amount")
      .eq("user_id", user.id)
      .eq("month", monthKey)
      .limit(1),
    supabase
      .from("user_settings")
      .select("display_name, currency, default_monthly_budget")
      .eq("user_id", user.id)
      .limit(1),
    supabase
      .from("category_budgets")
      .select("category_name, amount")
      .eq("user_id", user.id)
      .eq("month", monthKey)
      .order("category_name"),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("id"),
    supabase
      .from("goal_contributions")
      .select("goal_id, amount, date")
      .eq("user_id", user.id),
    supabase
      .from("wallets")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("id"),
    // Balances are all-time, so the month window above can't answer them.
    supabase
      .from("transactions")
      .select("type, amount, date, wallet_id, transfer_wallet_id")
      .eq("user_id", user.id),
    // Only money going out counts as a bill; income plans are listed on
    // /recurring instead of being dressed up as something you owe.
    supabase
      .from("recurring_expenses")
      .select("id, name, type, amount, category, frequency, next_run_date")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("next_run_date"),
  ]);

  if (transactionsResult.error) {
    throw new Error(
      `Could not load transactions: ${transactionsResult.error.message}`,
    );
  }

  if (budgetResult.error) {
    throw new Error(`Could not load budget: ${budgetResult.error.message}`);
  }

  if (settingsResult.error) {
    throw new Error(`Could not load settings: ${settingsResult.error.message}`);
  }

  if (categoryBudgetsResult.error) {
    throw new Error(
      `Could not load category budgets: ${categoryBudgetsResult.error.message}`,
    );
  }

  if (goalsResult.error) {
    throw new Error(`Could not load goals: ${goalsResult.error.message}`);
  }

  if (goalContributionsResult.error) {
    throw new Error(
      `Could not load goal contributions: ${goalContributionsResult.error.message}`,
    );
  }

  if (walletsResult.error) {
    throw new Error(`Could not load wallets: ${walletsResult.error.message}`);
  }

  if (ledgerResult.error) {
    throw new Error(`Could not load balances: ${ledgerResult.error.message}`);
  }

  if (recurringResult.error) {
    throw new Error(
      `Could not load upcoming bills: ${recurringResult.error.message}`,
    );
  }

  const today = `${monthKey}-${pad(now.getDate())}`;
  const goalContributionsByGoal = new Map<
    number,
    Pick<GoalContributionRecord, "amount" | "date">[]
  >();

  for (const contribution of (goalContributionsResult.data ??
    []) as Pick<GoalContributionRecord, "goal_id" | "amount" | "date">[]) {
    const goalId = Number(contribution.goal_id);
    const bucket = goalContributionsByGoal.get(goalId);

    if (bucket) {
      bucket.push(contribution);
    } else {
      goalContributionsByGoal.set(goalId, [contribution]);
    }
  }

  const goals: DashboardGoal[] = ((goalsResult.data ?? []) as GoalRecord[])
    .map((goal) => {
      const progress = summarizeGoal(
        goal,
        goalContributionsByGoal.get(Number(goal.id)) ?? [],
        today,
      );

      return {
        id: Number(goal.id),
        name: String(goal.name),
        emoji: String(goal.emoji ?? "🎯"),
        saved: progress.saved,
        target: progress.target,
        percentage: progress.percentage,
        progress: progress.progress,
        status: progress.status,
      };
    })
    .sort((a, b) => b.progress - a.progress);

  const goalsSaved = goals.reduce((total, goal) => total + goal.saved, 0);
  const goalsTarget = goals.reduce((total, goal) => total + goal.target, 0);

  // Bills due in the next week, plus anything already past its date — an
  // overdue rent payment matters more than one that's merely soon.
  const todayValue = todayKey();
  const dueBills: DashboardBill[] = ((recurringResult.data ?? []) as {
    id: number;
    name: string;
    type: string | null;
    amount: number | string | null;
    category: string | null;
    frequency: string | null;
    next_run_date: string | null;
  }[])
    .filter((plan) => plan.type !== "income" && plan.next_run_date)
    .map((plan) => {
      const dueDate = String(plan.next_run_date);
      const category = String(plan.category || "Other");

      return {
        id: Number(plan.id),
        name: String(plan.name),
        category,
        emoji: categoryEmoji(category),
        amount: Number(plan.amount) || 0,
        frequency: frequencyLabel(plan.frequency),
        dueDate,
        days: daysUntil(dueDate, todayValue),
      };
    })
    .filter((bill) => bill.days <= 7)
    .sort((a, b) => a.days - b.days);

  const upcomingBills = dueBills.slice(0, 4);
  const upcomingBillCount = dueBills.filter((bill) => bill.days >= 0).length;
  const upcomingBillsTotal = dueBills
    .filter((bill) => bill.days >= 0)
    .reduce((total, bill) => total + bill.amount, 0);

  const recurringMonthlyExpense = (
    (recurringResult.data ?? []) as Array<{
      amount: number | string | null;
      frequency: string | null;
      type: string | null;
    }>
  )
    .filter((plan) => plan.type !== "income")
    .reduce(
      (total, plan) =>
        total + monthlyEquivalent(Number(plan.amount) || 0, plan.frequency),
      0,
    );

  const transactions = (transactionsResult.data ?? []) as TransactionRecord[];
  const expenses = transactions.filter(
    (transaction) => transaction.type === "expense",
  );
  const settings = settingsResult.data?.[0];
  const currency = (settings?.currency as string | null) ?? "INR";

  // Total balance across active wallets. Transfers cancel out at the account
  // level, but summarizeWallet handles both sides per wallet.
  const wallets = (walletsResult.data ?? []) as WalletRecord[];
  const ledger = (ledgerResult.data ?? []) as Pick<
    TransactionRecord,
    "type" | "amount" | "date" | "wallet_id" | "transfer_wallet_id"
  >[];
  const totalBalance = wallets.reduce(
    (total, wallet) =>
      total +
      summarizeWallet(wallet, ledger, monthStart, nextMonthStart).balance,
    0,
  );

  const monthlyBudget =
    Number(budgetResult.data?.[0]?.amount ?? 0) ||
    Number(settings?.default_monthly_budget ?? 0) ||
    0;

  const totalSpent = expenses.reduce(
    (total, expense) => total + (Number(expense.amount) || 0),
    0,
  );
  const monthlyIncome = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0);
  const netCashFlow = monthlyIncome - totalSpent;

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const dailyTotals = Array.from({ length: daysInMonth }, () => 0);

  for (const expense of expenses) {
    const day = getDayOfMonth(expense.date);

    if (day && day <= daysInMonth) {
      dailyTotals[day - 1] += Number(expense.amount) || 0;
    }
  }

  const categoryMap = new Map<string, number>();

  for (const expense of expenses) {
    const name = expense.category || "Other";
    categoryMap.set(
      name,
      (categoryMap.get(name) ?? 0) + (Number(expense.amount) || 0),
    );
  }

  const categories = [...categoryMap.entries()]
    .map(([name, amount]) => ({
      name,
      amount,
      percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const categoryBudgets: CategoryBudgetProgress[] = (
    categoryBudgetsResult.data ?? []
  ).map((row) => {
    const name = String(row.category_name ?? "Other");
    const budget = Number(row.amount) || 0;
    const spent = categoryMap.get(name) ?? 0;

    return {
      name,
      spent,
      budget,
      percentage: budget > 0 ? (spent / budget) * 100 : 0,
    };
  });

  const budgetLeft = monthlyBudget - totalSpent;
  const budgetPercentage =
    monthlyBudget > 0 ? (totalSpent / monthlyBudget) * 100 : 0;
  const daysElapsed = dayOfMonth;

  const displayName =
    (settings?.display_name as string | null)?.trim() ||
    user.email?.split("@")[0] ||
    "there";

  return {
    user: {
      id: user.id,
      email: user.email ?? "",
      name: displayName,
    },
    currency,
    monthKey,
    monthLabel: new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(now),
    dayOfMonth,
    daysInMonth,
    daysElapsed,
    expenses,
    recent: transactions.slice(0, 6),
    totalSpent,
    monthlyIncome,
    netCashFlow,
    savingsRate: monthlyIncome > 0 ? (netCashFlow / monthlyIncome) * 100 : null,
    transactionCount: transactions.length,
    expenseCount: expenses.length,
    incomeCount: transactions.filter(
      (transaction) => transaction.type === "income",
    ).length,
    dailyAverage: daysElapsed > 0 ? totalSpent / daysElapsed : 0,
    budget: monthlyBudget,
    budgetLeft,
    budgetPercentage,
    dailyTotals,
    categories,
    categoryBudgets,
    health: calculateFinancialHealthV2({
      expenses,
      monthlyBudget,
      categoryBudgetProgress: categoryBudgets,
      recurringMonthlyExpense,
      goals: goals.map((goal) => ({
        name: goal.name,
        percentage: goal.percentage,
        status: goal.status,
      })),
    }),
    goals,
    goalsSaved,
    goalsTarget,
    upcomingBills,
    upcomingBillCount,
    upcomingBillsTotal,
    totalBalance,
    walletCount: wallets.length,
  };
}
