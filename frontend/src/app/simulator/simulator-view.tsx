"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

import { Metric, Progress, Section } from "@/components/spendwise/ui";
import type { SimulationData } from "@/lib/data/simulation";
import { formatMoney } from "@/lib/finance";
import {
  DEFAULT_SIMULATION_SCENARIO,
  SIMULATION_PRESETS,
  simulate,
  type SimulationBaseline,
  type SimulationScenario,
} from "@/lib/simulation";

const BASELINE_FIELDS = [
  {
    field: "monthlyIncome",
    label: "Monthly income",
    hint: "Recorded income or active recurring income",
  },
  {
    field: "variableExpense",
    label: "Variable spending",
    hint: "Recorded expenses this month",
  },
  {
    field: "recurringExpense",
    label: "Recurring commitments",
    hint: "Monthly equivalent of active plans",
  },
  {
    field: "monthlyBudget",
    label: "Monthly budget",
    hint: "Used to flag over-budget scenarios",
  },
] as const;

type BaselineField = (typeof BASELINE_FIELDS)[number]["field"];

type BaselineInputs = Record<BaselineField, string>;

const TONE_COLOR = {
  brand: "var(--brand)",
  warn: "var(--warn)",
  danger: "var(--danger)",
} as const;

function signedPercent(value: number) {
  return `${value > 0 ? "+" : ""}${value}%`;
}

function percent(value: number | null) {
  return value == null ? "—" : `${Math.round(value)}%`;
}

function baselineInputsFrom(data: SimulationData): BaselineInputs {
  return {
    monthlyIncome: String(data.baseline.monthlyIncome),
    variableExpense: String(data.baseline.variableExpense),
    recurringExpense: String(data.baseline.recurringExpense),
    monthlyBudget: String(data.baseline.monthlyBudget),
  };
}

function Slider({
  label,
  field,
  value,
  min,
  max,
  step = 1,
  display,
  hint,
  onChange,
}: {
  label: string;
  field: keyof SimulationScenario;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  hint: string;
  onChange: (field: keyof SimulationScenario, value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-sm">
        <b>{label}</b>
        <span className="font-bold" style={{ color: "var(--brand)" }}>
          {display}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(field, Number(event.target.value))}
        data-testid="simulator-slider"
        data-field={field}
        aria-label={label}
        className="mt-3 w-full cursor-pointer accent-[var(--brand)]"
      />
      <span className="mt-1 block text-xs sw-muted">{hint}</span>
    </label>
  );
}

export function SimulatorView({ data }: { data: SimulationData }) {
  const [baselineInputs, setBaselineInputs] = useState<BaselineInputs>(() =>
    baselineInputsFrom(data),
  );
  const [scenario, setScenario] = useState<SimulationScenario>({
    ...DEFAULT_SIMULATION_SCENARIO,
  });
  const [activePreset, setActivePreset] = useState("current");

  const baseline: SimulationBaseline = {
    monthlyIncome: Number(baselineInputs.monthlyIncome) || 0,
    variableExpense: Number(baselineInputs.variableExpense) || 0,
    recurringExpense: Number(baselineInputs.recurringExpense) || 0,
    monthlyBudget: Number(baselineInputs.monthlyBudget) || 0,
  };
  const result = simulate({ baseline, scenario });
  const currency = data.currency;
  const tone = TONE_COLOR[result.verdict.tone];

  function updateScenario(field: keyof SimulationScenario, value: number) {
    setScenario((previous) => ({ ...previous, [field]: value }));
    setActivePreset("custom");
  }

  function applyPreset(id: string) {
    const preset = SIMULATION_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    setScenario({ ...preset.scenario });
    setActivePreset(id);
  }

  function resetBaseline() {
    setBaselineInputs(baselineInputsFrom(data));
  }

  const comparisonRows = [
    {
      label: "Income",
      baseline: result.baseline.income,
      scenario: result.scenario.income,
    },
    {
      label: "Variable spending",
      baseline: result.baseline.variableExpense,
      scenario: result.scenario.variableExpense,
    },
    {
      label: "Recurring commitments",
      baseline: result.baseline.recurringExpense,
      scenario: result.scenario.recurringExpense,
    },
    {
      label: "Total expenses",
      baseline: result.baseline.totalExpense,
      scenario: result.scenario.totalExpense,
    },
    {
      label: "Monthly cash flow",
      baseline: result.baseline.cashFlow,
      scenario: result.scenario.cashFlow,
    },
  ];

  return (
    <div className="sw-stagger">
      <div
        className="sw-card sw-card-lift mb-4 flex gap-3 p-5"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--brand) 10%, var(--panel)), var(--panel))",
        }}
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl"
          style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
        >
          <SlidersHorizontal size={19} />
        </span>
        <div>
          <b>Move the numbers, not your money</b>
          <p className="mt-1 text-sm leading-6 sw-muted">
            This simulator reads your current figures and calculates a possible
            future in the browser. It never writes to Supabase, changes a
            budget or creates a transaction.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Scenario cash flow"
          value={formatMoney(result.scenario.cashFlow, currency)}
          note={`${signedPercent(scenario.incomeChangePct)} income · ${signedPercent(
            scenario.variableExpenseChangePct,
          )} variable`}
          good={result.scenario.cashFlow >= 0}
          icon={
            result.scenario.cashFlow >= 0 ? (
              <ArrowUpRight size={17} />
            ) : (
              <ArrowDownRight size={17} />
            )
          }
        />
        <Metric
          label={`Savings in ${scenario.months} month${scenario.months === 1 ? "" : "s"}`}
          value={formatMoney(result.projection.projectedSavings, currency)}
          note={`${scenario.savingsRate}% of surplus set aside`}
          icon={<Sparkles size={17} />}
        />
        <Metric
          label="Extra vs current path"
          value={formatMoney(result.delta.projectedSavings, currency)}
          note={`over ${scenario.months} month${scenario.months === 1 ? "" : "s"}`}
          good={result.delta.projectedSavings >= 0}
        />
        <Metric
          label="Monthly shortfall"
          value={formatMoney(result.projection.monthlyShortfall, currency)}
          note={
            result.projection.monthlyShortfall > 0
              ? "needed to break even"
              : "no gap to close"
          }
          good={result.projection.monthlyShortfall === 0}
        />
      </div>

      <div
        className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl p-4"
        style={{
          background: `color-mix(in srgb, ${tone} 12%, var(--panel))`,
          border: `1px solid ${tone}`,
        }}
        data-testid="simulator-verdict"
        data-tone={result.verdict.tone}
      >
        <Sparkles size={18} style={{ color: tone }} />
        <div className="min-w-0 flex-1">
          <b style={{ color: tone }}>{result.verdict.label}</b>
          <p className="text-sm sw-muted">{result.verdict.detail}</p>
        </div>
        <span className="text-xs sw-muted">
          Current cash flow {formatMoney(result.baseline.cashFlow, currency)}
        </span>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <div data-testid="simulator-baseline">
          <Section
            title="Your baseline"
            action={
              <button
                type="button"
                onClick={resetBaseline}
                data-testid="simulator-reset-baseline"
                className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                style={{ color: "var(--brand)" }}
              >
                <RotateCcw size={13} />
                Reset
              </button>
            }
          >
            <div className="space-y-3">
              {BASELINE_FIELDS.map((item) => (
                <label key={item.field} className="block">
                  <span className="block text-sm font-semibold">
                    {item.label}
                  </span>
                  <span className="block text-xs sw-muted">{item.hint}</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={baselineInputs[item.field]}
                    onChange={(event) =>
                      setBaselineInputs((previous) => ({
                        ...previous,
                        [item.field]: event.target.value,
                      }))
                    }
                    data-testid="simulator-baseline-input"
                    data-field={item.field}
                    className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                    style={{
                      borderColor: "var(--line)",
                      background: "var(--bg)",
                    }}
                  />
                </label>
              ))}
            </div>
            <p className="mt-4 rounded-xl p-3 text-xs leading-5 sw-muted" style={{ background: "var(--bg)" }}>
              {data.source.note} Baselines are for {data.monthKey}; adjust any
              figure to model a different month.
            </p>
          </Section>
        </div>

        <Section
          title="Scenario controls"
          action={
            <button
              type="button"
              onClick={() => applyPreset("current")}
              data-testid="simulator-reset-scenario"
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: "var(--brand)" }}
            >
              <RotateCcw size={13} />
              Current path
            </button>
          }
        >
          <div className="mb-5 grid gap-2 sm:grid-cols-2">
            {SIMULATION_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  data-testid="simulator-preset"
                  data-preset={preset.id}
                  className="rounded-xl border p-3 text-left transition hover:-translate-y-0.5"
                  style={{
                    borderColor: active ? "var(--brand)" : "var(--line)",
                    background: active ? "var(--brand-soft)" : "var(--bg)",
                  }}
                >
                  <span className="block text-sm font-bold">{preset.label}</span>
                  <span className="mt-1 block text-xs sw-muted">
                    {preset.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="space-y-5 border-t pt-5" style={{ borderColor: "var(--line)" }}>
            <Slider
              label="Income change"
              field="incomeChangePct"
              value={scenario.incomeChangePct}
              min={-25}
              max={50}
              display={signedPercent(scenario.incomeChangePct)}
              hint="Model a raise, a side income or a slower month."
              onChange={updateScenario}
            />
            <Slider
              label="Variable spending change"
              field="variableExpenseChangePct"
              value={scenario.variableExpenseChangePct}
              min={-50}
              max={50}
              display={signedPercent(scenario.variableExpenseChangePct)}
              hint="Everyday expenses you can actually adjust."
              onChange={updateScenario}
            />
            <Slider
              label="Recurring commitments change"
              field="recurringExpenseChangePct"
              value={scenario.recurringExpenseChangePct}
              min={-50}
              max={50}
              display={signedPercent(scenario.recurringExpenseChangePct)}
              hint="Cancel or add subscriptions and fixed bills."
              onChange={updateScenario}
            />
            <Slider
              label="Surplus saved"
              field="savingsRate"
              value={scenario.savingsRate}
              min={0}
              max={100}
              step={5}
              display={`${scenario.savingsRate}%`}
              hint="The share of positive cash flow put aside each month."
              onChange={updateScenario}
            />
            <Slider
              label="Months to project"
              field="months"
              value={scenario.months}
              min={1}
              max={24}
              display={`${scenario.months} mo`}
              hint="How far ahead to carry this scenario."
              onChange={updateScenario}
            />
          </div>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Section title="Scenario vs current path">
          <div className="space-y-3" data-testid="simulator-comparison">
            {comparisonRows.map((row) => {
              const delta = row.scenario - row.baseline;
              const good = row.label === "Monthly cash flow" ? delta >= 0 : delta <= 0;

              return (
                <div
                  key={row.label}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-xl p-3 text-sm"
                  style={{ background: "var(--bg)" }}
                >
                  <span className="font-semibold">{row.label}</span>
                  <span className="sw-muted">
                    {formatMoney(row.baseline, currency)}
                  </span>
                  <span className="text-right font-bold">
                    {formatMoney(row.scenario, currency)}
                    <span
                      className="ml-2 text-xs"
                      style={{ color: good ? "var(--brand)" : "var(--danger)" }}
                    >
                      {delta >= 0 ? "+" : "−"}
                      {formatMoney(Math.abs(delta), currency)}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 space-y-4 border-t pt-4" style={{ borderColor: "var(--line)" }}>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="sw-muted">Current budget usage</span>
                <b>{percent(result.baseline.budgetUsage)}</b>
              </div>
              <Progress
                value={result.baseline.budgetUsage ?? 0}
                color={
                  result.baseline.budgetUsage != null &&
                  result.baseline.budgetUsage > 100
                    ? "var(--danger)"
                    : "var(--muted)"
                }
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="sw-muted">Scenario budget usage</span>
                <b>{percent(result.scenario.budgetUsage)}</b>
              </div>
              <Progress
                value={result.scenario.budgetUsage ?? 0}
                color={
                  result.scenario.budgetUsage != null &&
                  result.scenario.budgetUsage > 100
                    ? "var(--danger)"
                    : "var(--brand)"
                }
              />
            </div>
          </div>
        </Section>

        <Section title="What this scenario means">
          <div className="space-y-2" data-testid="simulator-notes">
            {result.notes.map((note) => (
              <p
                key={note}
                className="rounded-xl p-3 text-sm leading-6"
                style={{ background: "var(--bg)" }}
              >
                {note}
              </p>
            ))}
          </div>
          <div className="mt-4 rounded-xl p-3" style={{ background: "var(--bg)" }}>
            <p className="text-xs sw-muted">Yearly cash-flow change</p>
            <b
              className="text-lg"
              style={{
                color:
                  result.delta.yearlyCashFlow >= 0
                    ? "var(--brand)"
                    : "var(--danger)",
              }}
            >
              {result.delta.yearlyCashFlow >= 0 ? "+" : "−"}
              {formatMoney(Math.abs(result.delta.yearlyCashFlow), currency)}
            </b>
            <p className="mt-1 text-xs sw-muted">
              Based on {data.source.activePlanCount} active recurring plan
              {data.source.activePlanCount === 1 ? "" : "s"} and this month&apos;s
              recorded activity.
            </p>
          </div>
        </Section>
      </div>

      <p className="mt-4 text-xs sw-muted">
        A what-if projection is not advice. It assumes every month in the
        window looks like this scenario and ignores inflation, interest and
        one-off events.
      </p>
    </div>
  );
}
