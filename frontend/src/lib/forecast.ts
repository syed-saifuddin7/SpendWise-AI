import { monthLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/finance";

export type ForecastPoint = {
  monthKey: string;
  label: string;
  projectedExpense: number;
  low: number;
  high: number;
};

export type ForecastCalculation = {
  points: ForecastPoint[];
  slope: number;
  averageExpense: number;
  recurringMonthlyExpense: number;
  monthsAnalyzed: number;
  confidence: "low" | "medium" | "high";
};

export type ForecastData = {
  user: { id: string; email: string; name: string };
  currency: string;
  generatedAt: string;
  calculation: ForecastCalculation;
  aiSummary: string | null;
  aiAvailable: boolean;
};

function shortMonthLabel(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short" }).format(
    new Date(year, month - 1, 1),
  );
}

function shiftMonth(monthKey: string, offset: number) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Deterministic forecast. Gemini is only allowed to rephrase the result; the
 * numbers never depend on a model call, so the page degrades cleanly without a
 * key, with a failed request, or when the free quota is exhausted.
 */
export function calculateForecast(input: {
  monthlyTotals: Array<{
    monthKey: string;
    expense: number;
    income: number;
  }>;
  recurringMonthlyExpense: number;
  fromMonth: string;
  months?: number;
}): ForecastCalculation {
  const { monthlyTotals, recurringMonthlyExpense, fromMonth } = input;
  const months = Math.min(Math.max(input.months ?? 3, 1), 12);
  const history = monthlyTotals
    .filter((item) => Number.isFinite(item.expense))
    .slice(-12);
  const values = history.map((item) => item.expense);
  const count = values.length;
  const averageExpense = count
    ? values.reduce((total, value) => total + value, 0) / count
    : 0;

  let slope = 0;
  let intercept = averageExpense;

  if (count >= 3) {
    const meanX = (count - 1) / 2;
    const meanY = averageExpense;
    let numerator = 0;
    let denominator = 0;

    values.forEach((value, index) => {
      numerator += (index - meanX) * (value - meanY);
      denominator += (index - meanX) ** 2;
    });

    if (denominator > 0) slope = numerator / denominator;
    intercept = meanY - slope * meanX;
  }

  const variance = count
    ? values.reduce((total, value) => total + (value - averageExpense) ** 2, 0) / count
    : 0;
  const deviation = Math.sqrt(variance);
  const confidence: ForecastCalculation["confidence"] =
    count >= 6 && averageExpense > 0 && deviation / averageExpense < 0.25
      ? "high"
      : count >= 3
        ? "medium"
        : "low";

  const points: ForecastPoint[] = Array.from({ length: months }, (_, index) => {
    const futureIndex = count + index;
    const raw = count >= 3 ? intercept + slope * futureIndex : averageExpense;
    const projectedExpense = Math.max(
      Math.round(raw),
      Math.round(recurringMonthlyExpense),
    );
    const band = Math.max(
      Math.round(projectedExpense * 0.15),
      Math.round(deviation * 0.5),
    );

    return {
      monthKey: shiftMonth(fromMonth, index),
      label: shortMonthLabel(shiftMonth(fromMonth, index)),
      projectedExpense,
      low: Math.max(0, projectedExpense - band),
      high: projectedExpense + band,
    };
  });

  return {
    points,
    slope: Math.round(slope * 100) / 100,
    averageExpense: Math.round(averageExpense),
    recurringMonthlyExpense: Math.round(recurringMonthlyExpense),
    monthsAnalyzed: count,
    confidence,
  };
}

export function deterministicForecastSummary(
  calculation: ForecastCalculation,
  currency: string,
) {
  if (calculation.monthsAnalyzed === 0) {
    return "There is not enough spending history yet. Once you have a few months of transactions, this forecast will show a likely range for the months ahead.";
  }

  const next = calculation.points[0];
  const direction =
    calculation.slope > calculation.averageExpense * 0.02
      ? "trending upward"
      : calculation.slope < -calculation.averageExpense * 0.02
        ? "trending downward"
        : "holding fairly steady";

  return `Based on ${calculation.monthsAnalyzed} month${
    calculation.monthsAnalyzed === 1 ? "" : "s"
  } of history, spending is ${direction}. Your projected spend for ${monthLabel(
    next.monthKey,
  )} is about ${formatMoney(next.projectedExpense, currency)} (range ${formatMoney(
    next.low,
    currency,
  )}–${formatMoney(next.high, currency)}), with ${calculation.confidence} confidence.`;
}
