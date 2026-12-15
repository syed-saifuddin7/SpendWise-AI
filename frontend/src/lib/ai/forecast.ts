import "server-only";

import { callGeminiText, friendlyAiError } from "@/lib/ai/gemini";
import type { ForecastCalculation } from "@/lib/forecast";

/**
 * Sends only aggregate monthly totals to Gemini. No merchant names, notes or
 * user identifiers leave the server, and any failure falls back to the
 * deterministic narrative in the UI.
 */
export async function summarizeForecastWithAi(
  calculation: ForecastCalculation,
  currency: string,
): Promise<string | null> {
  try {
    const history = calculation.points
      .map(
        (point) =>
          `${point.monthKey}: projected ${currency} ${point.projectedExpense} (range ${point.low}-${point.high})`,
      )
      .join("\n");

    const prompt = [
      "You are a concise personal-finance analyst.",
      "Based only on the aggregate numbers below, write two short sentences: one describing the spending trend and one practical suggestion.",
      "Do not mention specific merchants, users, or personal details. Do not use markdown.",
      `Confidence: ${calculation.confidence}. Months analyzed: ${calculation.monthsAnalyzed}.`,
      "Monthly history / projection:",
      history,
    ].join("\n");

    const summary = await callGeminiText(prompt);
    return summary || null;
  } catch (error) {
    // The deterministic summary is always available, so model failures are
    // deliberately swallowed rather than surfacing as a broken page.
    void friendlyAiError(error);
    return null;
  }
}
