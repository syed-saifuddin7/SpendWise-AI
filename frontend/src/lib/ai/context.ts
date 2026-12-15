import "server-only";

import { redirect } from "next/navigation";

import { isGeminiConfigured } from "@/lib/ai/gemini";
import { getAlertsData, type AlertsData } from "@/lib/data/alerts";
import { getDashboardData, type DashboardData } from "@/lib/data/dashboard";
import { getForecastData } from "@/lib/data/forecast";
import { currentMonthKey, shiftMonth } from "@/lib/dates";
import { calculateForecast, type ForecastCalculation } from "@/lib/forecast";
import { monthlyEquivalent } from "@/lib/recurring";
import { createClient } from "@/lib/supabase/server";

import { listActivity } from "./activity";
import { listMemory } from "./memory";
import type {
  AiActivityEntry,
  AiContextSnapshot,
  AiMemoryEntry,
} from "./types";

export type AiPageData = {
  user: { id: string; email: string; name: string };
  context: AiContextSnapshot;
  aiAvailable: boolean;
  aiSummary: string | null;
  forecast: ForecastCalculation | null;
  memoryEntries: AiMemoryEntry[];
  activity: AiActivityEntry[];
};

function round(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function forecastSnapshot(
  calculation: ForecastCalculation | null,
): AiContextSnapshot["forecast"] {
  if (!calculation) return null;

  return {
    nextMonth: round(calculation.points[0]?.projectedExpense ?? 0),
    threeMonth: round(
      calculation.points.reduce(
        (total, point) => total + point.projectedExpense,
        0,
      ),
    ),
    confidence: calculation.confidence,
    monthsAnalyzed: calculation.monthsAnalyzed,
  };
}

/**
 * Deterministic forecast used to ground AI answers. This never calls Gemini, so
 * it is safe to run inside a request handler that then calls the model itself.
 */
async function loadDeterministicForecast(
  userId: string,
): Promise<ForecastCalculation | null> {
  const supabase = await createClient();
  const current = currentMonthKey();
  const first = shiftMonth(current, -12);
  const monthKeys = Array.from({ length: 12 }, (_, index) =>
    shiftMonth(current, index - 12),
  );

  const [transactionsResult, recurringResult] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, date")
      .eq("user_id", userId)
      .gte("date", `${first}-01`)
      .lt("date", `${current}-01`),
    supabase
      .from("recurring_expenses")
      .select("amount, frequency")
      .eq("user_id", userId)
      .eq("is_active", true)
      .eq("type", "expense"),
  ]);

  if (transactionsResult.error || recurringResult.error) return null;

  const rows = (transactionsResult.data ?? []) as Array<{
    type: string | null;
    amount: number | string | null;
    date: string;
  }>;

  const monthlyTotals = monthKeys.map((monthKey) => {
    const monthRows = rows.filter((row) => row.date.startsWith(monthKey));
    const amountFor = (type: string) =>
      monthRows
        .filter((row) => row.type === type)
        .reduce((total, row) => total + (Number(row.amount) || 0), 0);
    return {
      monthKey,
      expense: amountFor("expense"),
      income: amountFor("income"),
    };
  });

  const recurringMonthlyExpense = (
    (recurringResult.data ?? []) as Array<{
      amount: number | string | null;
      frequency: string | null;
    }>
  ).reduce(
    (total, plan) =>
      total + monthlyEquivalent(Number(plan.amount) || 0, plan.frequency),
    0,
  );

  return calculateForecast({
    monthlyTotals,
    recurringMonthlyExpense,
    fromMonth: current,
    months: 3,
  });
}

function buildContext(
  dashboard: DashboardData,
  alertsData: AlertsData,
  calculation: ForecastCalculation | null,
  memory: string[],
): AiContextSnapshot {
  return {
    monthKey: dashboard.monthKey,
    monthLabel: dashboard.monthLabel,
    currency: dashboard.currency,
    totalSpent: round(dashboard.totalSpent),
    monthlyIncome: round(dashboard.monthlyIncome),
    netCashFlow: round(dashboard.netCashFlow),
    budget: round(dashboard.budget),
    budgetLeft: round(dashboard.budgetLeft),
    budgetUsedPercent:
      dashboard.budget > 0 ? round(dashboard.budgetPercentage) : null,
    topCategories: dashboard.categories.slice(0, 5).map((category) => ({
      name: category.name,
      amount: round(category.amount),
      percentage: round(category.percentage),
    })),
    recentTransactions: dashboard.recent.slice(0, 8).map((transaction) => ({
      date: transaction.date,
      name: transaction.name,
      amount: round(Number(transaction.amount) || 0),
      type: transaction.type,
      category: transaction.category || "Other",
    })),
    upcomingBills: dashboard.upcomingBills.slice(0, 5).map((bill) => ({
      name: bill.name,
      amount: round(bill.amount),
      dueDate: bill.dueDate,
      daysUntil: bill.days,
    })),
    goals: dashboard.goals.slice(0, 5).map((goal) => ({
      name: goal.name,
      saved: round(goal.saved),
      target: round(goal.target),
      percentage: round(goal.percentage),
      status: goal.status,
    })),
    walletCount: dashboard.walletCount,
    totalBalance: round(dashboard.totalBalance),
    activeRecurringCount: dashboard.upcomingBillCount,
    recurringMonthlyExpense: round(dashboard.health.recurringMonthlyExpense),
    alertTitles: alertsData.alerts.slice(0, 5).map((alert) => alert.title),
    memory,
    forecast: forecastSnapshot(calculation),
  };
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=%2Fai");
  }

  return user;
}

/** Grounded context for the chat endpoint. Forecast is deterministic only. */
export async function getAiContext(): Promise<{
  user: { id: string; email: string; name: string };
  context: AiContextSnapshot;
  aiAvailable: boolean;
}> {
  const user = await requireUser();

  // Reuse existing data loaders so the AI sees the same numbers as the app.
  const [dashboard, alertsData, calculation, memory] = await Promise.all([
    getDashboardData(),
    getAlertsData(),
    loadDeterministicForecast(user.id),
    listMemory(user.id),
  ]);

  return {
    user: dashboard.user,
    context: buildContext(
      dashboard,
      alertsData,
      calculation,
      memory.map((entry) => entry.content),
    ),
    aiAvailable: isGeminiConfigured(),
  };
}

/** Full page data, including the forecast used for the summary panels. */
export async function getAiPageData(): Promise<AiPageData> {
  const user = await requireUser();

  const [dashboard, alertsData, forecastData, memoryEntries, activity] =
    await Promise.all([
      getDashboardData(),
      getAlertsData(),
      getForecastData().catch(() => null),
      listMemory(user.id),
      listActivity(user.id),
    ]);

  const calculation = forecastData?.calculation ?? null;

  return {
    user: dashboard.user,
    context: buildContext(
      dashboard,
      alertsData,
      calculation,
      memoryEntries.map((entry) => entry.content),
    ),
    aiAvailable: forecastData?.aiAvailable ?? isGeminiConfigured(),
    aiSummary: forecastData?.aiSummary ?? null,
    forecast: calculation,
    memoryEntries,
    activity,
  };
}
