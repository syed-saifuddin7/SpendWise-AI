import "server-only";

import { evaluateAlerts, type SpendingAlert } from "@/lib/alerts";
import { currentMonthKey, monthRange, todayKey } from "@/lib/dates";
import { summarizeGoal } from "@/lib/goals";
import { createClient } from "@/lib/supabase/server";
import type { GoalContributionRecord, GoalRecord } from "@/types";

export type AlertsData = {
  user: { id: string; email: string; name: string } | null;
  currency: string;
  alerts: SpendingAlert[];
};

/** Safe for the global nav: an unauthenticated fetch simply returns no alerts. */
export async function getAlertsData(): Promise<AlertsData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { user: null, currency: "INR", alerts: [] };
  }

  const monthKey = currentMonthKey();
  const { start: monthStart, nextStart } = monthRange(monthKey);
  const today = todayKey();

  const [
    settingsResult,
    budgetResult,
    categoryBudgetsResult,
    transactionsResult,
    recurringResult,
    goalsResult,
    contributionsResult,
  ] = await Promise.all([
    supabase
      .from("user_settings")
      .select("display_name, currency")
      .eq("user_id", user.id)
      .limit(1),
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
      .from("transactions")
      .select("type, amount, date, category")
      .eq("user_id", user.id)
      .gte("date", monthStart)
      .lt("date", nextStart),
    supabase
      .from("recurring_expenses")
      .select("id, name, amount, next_run_date, is_active, type")
      .eq("user_id", user.id)
      .eq("is_active", true),
    supabase.from("goals").select("*").eq("user_id", user.id).eq("is_active", true),
    supabase
      .from("goal_contributions")
      .select("goal_id, amount, date")
      .eq("user_id", user.id),
  ]);

  const errors = [
    settingsResult.error,
    budgetResult.error,
    categoryBudgetsResult.error,
    transactionsResult.error,
    recurringResult.error,
    goalsResult.error,
    contributionsResult.error,
  ].filter(Boolean);
  if (errors.length) {
    // A failed alert fetch should never break navigation.
    return { user: null, currency: "INR", alerts: [] };
  }

  const transactions = (transactionsResult.data ?? []) as Array<{
    type: string | null;
    amount: number | string | null;
    date: string;
    category: string | null;
  }>;
  const totalSpent = transactions
    .filter((row) => row.type === "expense")
    .reduce((total, row) => total + (Number(row.amount) || 0), 0);
  const monthlyIncome = transactions
    .filter((row) => row.type === "income")
    .reduce((total, row) => total + (Number(row.amount) || 0), 0);

  const spentByCategory = new Map<string, number>();
  for (const row of transactions) {
    if (row.type !== "expense") continue;
    const category = row.category || "Other";
    spentByCategory.set(
      category,
      (spentByCategory.get(category) ?? 0) + (Number(row.amount) || 0),
    );
  }

  const categoryBudgetRows = (categoryBudgetsResult.data ?? []) as Array<{
    category_name: string | null;
    amount: number | string | null;
  }>;
  const categoryBudgets = categoryBudgetRows
    .map((row) => {
      const budget = Number(row.amount) || 0;
      const spent = spentByCategory.get(String(row.category_name ?? "Other")) ?? 0;
      return {
        name: String(row.category_name ?? "Other"),
        spent,
        budget,
        percentage: budget > 0 ? (spent / budget) * 100 : 0,
      };
    })
    .filter((row) => row.budget > 0);

  const contributionsByGoal = new Map<number, Array<{ amount: number | string; date: string }>>();
  for (const contribution of (contributionsResult.data ?? []) as GoalContributionRecord[]) {
    const goalId = Number(contribution.goal_id);
    const bucket = contributionsByGoal.get(goalId) ?? [];
    bucket.push({ amount: contribution.amount, date: contribution.date });
    contributionsByGoal.set(goalId, bucket);
  }

  const goals = ((goalsResult.data ?? []) as GoalRecord[]).map((goal) => {
    const progress = summarizeGoal(
      goal,
      contributionsByGoal.get(Number(goal.id)) ?? [],
      today,
    );
    return {
      id: Number(goal.id),
      name: String(goal.name),
      status: progress.status,
      daysLeft: progress.daysLeft,
    };
  });

  const recurring = (
    (recurringResult.data ?? []) as Array<{
      id: number;
      name: string;
      amount: number | string | null;
      next_run_date: string | null;
      is_active: boolean | null;
      type: string | null;
    }>
  ).map((plan) => ({
    id: Number(plan.id),
    name: String(plan.name),
    amount: Number(plan.amount) || 0,
    nextRunDate: String(plan.next_run_date ?? ""),
    isActive: Boolean(plan.is_active),
    type: plan.type,
  }));

  const budget = Number(budgetResult.data?.[0]?.amount ?? 0);
  const alerts = evaluateAlerts({
    monthKey,
    today,
    budget,
    totalSpent,
    categoryBudgets,
    recurring,
    goals,
    monthlyIncome,
    netCashFlow: monthlyIncome - totalSpent,
  });

  const settings = settingsResult.data?.[0];
  const displayName =
    String(settings?.display_name ?? "").trim() || user.email?.split("@")[0] || "there";

  return {
    user: { id: user.id, email: user.email ?? "", name: displayName },
    currency: String(settings?.currency ?? "INR"),
    alerts,
  };
}
