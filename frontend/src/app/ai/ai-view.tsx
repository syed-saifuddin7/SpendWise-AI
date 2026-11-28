"use client";

import Link from "next/link";
import { ArrowUpRight, Sparkles, TrendingUp } from "lucide-react";

import {
  Bars,
  Metric,
  Section,
} from "@/components/spendwise/ui";
import { formatMoney } from "@/lib/finance";
import {
  deterministicForecastSummary,
  type ForecastData,
} from "@/lib/forecast";

export function AiView({ data }: { data: ForecastData }) {
  const { calculation, currency } = data;
  const next = calculation.points[0];
  const threeMonthTotal = calculation.points.reduce(
    (total, point) => total + point.projectedExpense,
    0,
  );
  const summary =
    data.aiSummary ?? deterministicForecastSummary(calculation, currency);

  return (
    <div className="sw-stagger">
      <div className="sw-card sw-card-lift mb-4 flex gap-3 p-5">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl text-white"
          style={{ background: "var(--ai)" }}
        >
          <Sparkles size={19} />
        </span>
        <div>
          <b>Spending forecast</b>
          <p className="mt-1 text-sm leading-6 sw-muted">
            Built from your completed months. The AI key stays on the server and
            only shapes the wording — the numbers are always computed locally.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Next month"
          value={formatMoney(next.projectedExpense, currency)}
          note={`${next.label} · ${formatMoney(next.low, currency)}–${formatMoney(next.high, currency)}`}
          icon={<TrendingUp size={17} />}
        />
        <Metric
          label="3-month outlook"
          value={formatMoney(threeMonthTotal, currency)}
          note="combined projected spend"
          icon={<Sparkles size={17} />}
        />
        <Metric
          label="Monthly trend"
          value={`${calculation.slope >= 0 ? "+" : ""}${formatMoney(
            Math.abs(calculation.slope),
            currency,
          )}`}
          note="per month, from history"
          good={calculation.slope <= 0}
        />
        <Metric
          label="Confidence"
          value={calculation.confidence}
          note={`${calculation.monthsAnalyzed} completed month${
            calculation.monthsAnalyzed === 1 ? "" : "s"
          } analyzed`}
          icon={<ArrowUpRight size={17} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Section title="Projected spending">
          <Bars
            values={calculation.points.map((point) => point.projectedExpense)}
            currency={currency}
          />
          <div className="mt-3 space-y-2 text-sm">
            {calculation.points.map((point) => (
              <div
                key={point.monthKey}
                className="flex items-center justify-between gap-3 rounded-xl p-2"
                style={{ background: "var(--bg)" }}
              >
                <span className="font-semibold">{point.label}</span>
                <span className="sw-muted">
                  {formatMoney(point.low, currency)} –{" "}
                  {formatMoney(point.high, currency)}
                </span>
                <b>{formatMoney(point.projectedExpense, currency)}</b>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="AI outlook"
          action={
            <span
              className="rounded-lg px-2 py-1 text-xs font-bold"
              style={{
                background: data.aiSummary
                  ? "color-mix(in srgb, var(--ai) 14%, transparent)"
                  : "var(--bg)",
                color: data.aiSummary ? "var(--ai)" : "var(--muted)",
              }}
            >
              {data.aiSummary ? "AI insight" : "Deterministic"}
            </span>
          }
        >
          <p
            className="rounded-2xl p-4 text-sm leading-7"
            style={{
              background: "color-mix(in srgb, var(--ai) 8%, transparent)",
            }}
          >
            {summary}
          </p>
          <p className="mt-3 text-xs sw-muted">
            {data.aiSummary
              ? "Phrased with Gemini using aggregate totals only."
              : data.aiAvailable
                ? "AI insight was unavailable, so a deterministic summary is shown."
                : "Add a server-side Gemini key to enable AI phrasing. The forecast works without it."}
          </p>
          <Link
            href="/analytics"
            className="mt-4 inline-flex items-center gap-1 text-sm font-semibold hover:underline"
            style={{ color: "var(--brand)" }}
          >
            Explore the full analytics
            <ArrowUpRight size={15} />
          </Link>
        </Section>
      </div>

      <div className="mt-4">
        <Section title="How this is calculated">
          <ul className="space-y-2 text-sm sw-muted">
            <li>
              Uses up to 12 completed months of income and expense totals from
              your Supabase data.
            </li>
            <li>
              Applies a linear trend when at least three months exist, and a
              flat average otherwise.
            </li>
            <li>
              Floors projected spend at{" "}
              <b style={{ color: "var(--text)" }}>
                {formatMoney(calculation.recurringMonthlyExpense, currency)}
              </b>{" "}
              of active recurring commitments.
            </li>
          </ul>
          <p className="mt-4 text-xs sw-muted">
            AI can make mistakes. Review financial actions before confirming.
          </p>
        </Section>
      </div>
    </div>
  );
}
