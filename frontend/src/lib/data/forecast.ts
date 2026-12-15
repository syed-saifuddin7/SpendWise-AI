import "server-only";

import { redirect } from "next/navigation";

import { isGeminiConfigured } from "@/lib/ai/gemini";
import { summarizeForecastWithAi } from "@/lib/ai/forecast";
import { currentMonthKey, shiftMonth } from "@/lib/dates";
import {
  calculateForecast,
  type ForecastData,
} from "@/lib/forecast";
import { monthlyEquivalent } from "@/lib/recurring";
import { createClient } from "@/lib/supabase/server";

export async function getForecastData(): Promise<ForecastData> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login?next=%2Fai");
  }

  const current = currentMonthKey();
  const first = shiftMonth(current, -12);
  const monthKeys = Array.from({ length: 12 }, (_, index) =>
    shiftMonth(current, index - 12),
  );

  const [transactionsResult, recurringResult, settingsResult] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, date")
      .eq("user_id", user.id)
      .gte("date", `${first}-01`)
      .lt("date", `${current}-01`),
    supabase
      .from("recurring_expenses")
      .select("amount, frequency")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .eq("type", "expense"),
    supabase
      .from("user_settings")
      .select("display_name, currency")
      .eq("user_id", user.id)
      .limit(1),
  ]);

  const errors = [
    transactionsResult.error,
    recurringResult.error,
    settingsResult.error,
  ].filter(Boolean);
  if (errors.length) {
    throw new Error(
      `Could not load forecast: ${errors.map((error) => error?.message).join(" | ")}`,
    );
  }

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

  const calculation = calculateForecast({
    monthlyTotals,
    recurringMonthlyExpense,
    fromMonth: current,
    months: 3,
  });

  const settings = settingsResult.data?.[0];
  const currency = String(settings?.currency ?? "INR");
  const displayName =
    String(settings?.display_name ?? "").trim() || user.email?.split("@")[0] || "there";
  const aiAvailable = isGeminiConfigured();
  const aiSummary = aiAvailable
    ? await summarizeForecastWithAi(calculation, currency)
    : null;

  return {
    user: { id: user.id, email: user.email ?? "", name: displayName },
    currency,
    generatedAt: new Date().toISOString(),
    calculation,
    aiSummary,
    aiAvailable,
  };
}
