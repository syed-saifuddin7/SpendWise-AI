"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bot,
  Loader2,
  SendHorizontal,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useState } from "react";

import { Bars, Metric, Section } from "@/components/spendwise/ui";
import { formatMoney } from "@/lib/finance";
import type { ForecastData } from "@/lib/forecast";

import { deriveProactiveInsights } from "@/lib/ai/insights";
import type {
  AiActivityEntry,
  AiChatResponse,
  AiContextSnapshot,
  AiMemoryEntry,
} from "@/lib/ai/types";

import { ActionPreview } from "./action-preview";
import { ActivityPanel } from "./activity-panel";
import { MemoryPanel } from "./memory-panel";

type Props = {
  context: AiContextSnapshot;
  forecast: ForecastData["calculation"] | null;
  aiSummary: string | null;
  aiAvailable: boolean;
  memoryEntries: AiMemoryEntry[];
  activity: AiActivityEntry[];
};

const DEFAULT_QUESTIONS = [
  "How am I doing this month?",
  "Where did most of my money go?",
  "Am I on track with my budget?",
  "What bills are coming up?",
];

function toneColor(tone: AiChatResponse["highlights"][number]["tone"]) {
  if (tone === "good") return "var(--brand)";
  if (tone === "warn") return "var(--warn)";
  if (tone === "bad") return "var(--danger)";
  return "var(--muted)";
}

function isAiChatResponse(
  payload: AiChatResponse | { error?: string },
): payload is AiChatResponse {
  return (
    typeof (payload as AiChatResponse).answer === "string" &&
    Array.isArray((payload as AiChatResponse).highlights) &&
    Array.isArray((payload as AiChatResponse).followUps) &&
    Array.isArray((payload as AiChatResponse).sources) &&
    Array.isArray((payload as AiChatResponse).actions)
  );
}

export function AiView({
  context,
  forecast,
  aiSummary,
  aiAvailable,
  memoryEntries,
  activity,
}: Props) {
  const router = useRouter();
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AiChatResponse | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const insights = deriveProactiveInsights({
    currency: context.currency,
    budget: context.budget,
    budgetUsedPercent: context.budgetUsedPercent,
    budgetLeft: context.budgetLeft,
    categories: context.topCategories,
    upcomingBills: context.upcomingBills,
    netCashFlow: context.netCashFlow,
  });
  const next = forecast?.points[0] ?? null;
  const threeMonthTotal =
    forecast?.points.reduce((total, point) => total + point.projectedExpense, 0) ?? 0;

  async function ask(value: string) {
    const trimmed = value.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setActionError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      const payload = (await res.json()) as
        | AiChatResponse
        | { error?: string };
      if (!res.ok || !isAiChatResponse(payload)) {
        setError(
          !isAiChatResponse(payload) && payload.error
            ? payload.error
            : "Could not answer that right now.",
        );
        return;
      }
      setResponse(payload);
      setQuestion("");
    } catch {
      setError("Could not answer that right now.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmAction() {
    const action = response?.action;
    if (!action || actionBusy) return;

    setActionBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/ai/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        setActionError(payload.error ?? "Could not save that action.");
        return;
      }

      setResponse((current) =>
        current ? { ...current, action: null } : current,
      );
      setNotice(payload.message ?? "Action saved.");
      router.refresh();
    } catch {
      setActionError("Could not save that action.");
    } finally {
      setActionBusy(false);
    }
  }

  function cancelAction() {
    setActionError(null);
    setResponse((current) => (current ? { ...current, action: null } : current));
  }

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
          <b>Ask SpendWise AI</b>
          <p className="mt-1 text-sm leading-6 sw-muted">
            Grounded answers from your real SpendWise data. It can propose a
            transaction, goal or budget, but nothing is written until you
            confirm. Gemini phrases answers server-side when configured and
            falls back to deterministic logic when it can&apos;t.
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Section title="Ask about your money">
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void ask(question);
                  }
                }}
                placeholder="Ask about spending, budgets, bills, goals..."
                className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm"
                style={{ borderColor: "var(--line)", background: "var(--bg)" }}
                aria-label="Ask SpendWise AI"
                data-testid="ai-question"
              />
              <button
                type="button"
                onClick={() => void ask(question)}
                disabled={loading || !question.trim()}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "var(--ai)" }}
                data-testid="ai-ask"
              >
                {loading ? <Loader2 size={15} className="animate-spin" /> : <SendHorizontal size={15} />}
                Ask
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {DEFAULT_QUESTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => void ask(item)}
                  className="rounded-full border px-3 py-1.5 text-xs font-semibold hover:brightness-95"
                  style={{ borderColor: "var(--line)", background: "var(--bg)" }}
                  data-testid="ai-suggestion"
                >
                  {item}
                </button>
              ))}
            </div>

            {error && (
              <p className="rounded-xl p-3 text-sm" style={{ background: "var(--bg)", color: "var(--danger)" }}>
                {error}
              </p>
            )}

            {notice && (
              <p
                className="rounded-xl p-3 text-sm font-semibold"
                style={{ background: "color-mix(in srgb, var(--brand) 12%, transparent)", color: "var(--brand)" }}
                data-testid="ai-action-notice"
              >
                {notice}
              </p>
            )}

            {response ? (
              <div className="space-y-3" data-testid="ai-answer">
                <div
                  className="rounded-2xl p-4"
                  style={{ background: "color-mix(in srgb, var(--ai) 8%, transparent)" }}
                >
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold sw-muted">
                    <Bot size={14} style={{ color: "var(--ai)" }} />
                    {response.mode === "ai" ? "AI answer" : "Deterministic answer"}
                    <span>·</span>
                    <span>{response.confidence} confidence</span>
                  </div>
                  <p className="text-sm leading-7">{response.answer}</p>
                </div>

                {response.highlights.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {response.highlights.map((item) => (
                      <div key={`${item.label}-${item.value}`} className="rounded-xl p-3" style={{ background: "var(--bg)" }}>
                        <p className="text-xs sw-muted">{item.label}</p>
                        <p className="mt-1 font-bold" style={{ color: toneColor(item.tone) }}>
                          {item.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {response.actions.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {response.actions.map((action) => (
                      <Link
                        key={`${action.href}-${action.label}`}
                        href={action.href}
                        className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:brightness-95"
                        style={{ borderColor: "var(--line)" }}
                      >
                        {action.label}
                        <ArrowUpRight size={13} />
                      </Link>
                    ))}
                  </div>
                )}

                {response.action ? (
                  <ActionPreview
                    action={response.action}
                    currency={context.currency}
                    busy={actionBusy}
                    error={actionError}
                    onConfirm={() => void confirmAction()}
                    onCancel={cancelAction}
                  />
                ) : null}

                <p className="text-xs sw-muted">
                  Sources: {response.sources.join(", ")}. AI can make mistakes; review before taking action.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl p-4 text-sm leading-7 sw-muted" style={{ background: "var(--bg)" }}>
                Ask a question and SpendWise will answer from your budgets, transactions, bills, goals and forecast.
                {aiAvailable
                  ? " Gemini is configured for phrasing, but numbers come from your data."
                  : " Gemini is not configured, so answers use deterministic local logic."}
              </div>
            )}
          </div>
        </Section>

        <Section title="Proactive insights">
          {insights.length === 0 ? (
            <p className="text-sm sw-muted">No insights yet. Add transactions, budgets or goals to get personalized guidance.</p>
          ) : (
            <div className="space-y-3">
              {insights.map((insight) => (
                <Link
                  key={insight.id}
                  href={insight.href}
                  className="block rounded-xl p-3 transition hover:brightness-95"
                  style={{ background: "var(--bg)" }}
                >
                  <b className="block text-sm">{insight.title}</b>
                  <p className="mt-1 text-sm leading-6 sw-muted">{insight.body}</p>
                </Link>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs sw-muted">
            Insights are grounded in your current SpendWise data. They do not make changes automatically.
          </p>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Next month forecast"
          value={next ? formatMoney(next.projectedExpense, context.currency) : "—"}
          note={next ? `${next.label} projection` : "Not enough data"}
          icon={<TrendingUp size={17} />}
        />
        <Metric
          label="3-month outlook"
          value={formatMoney(threeMonthTotal, context.currency)}
          note="projected spend"
          icon={<Sparkles size={17} />}
        />
        <Metric
          label="Monthly cash flow"
          value={formatMoney(context.netCashFlow, context.currency)}
          note={context.netCashFlow >= 0 ? "income above spending" : "spending above income"}
          good={context.netCashFlow >= 0}
          icon={<Wallet size={17} />}
        />
        <Metric
          label="Forecast confidence"
          value={forecast?.confidence ?? "low"}
          note={`${forecast?.monthsAnalyzed ?? 0} completed month(s) analyzed`}
          icon={<ArrowUpRight size={17} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Section title="Projected spending">
          {forecast ? (
            <>
              <Bars
                values={forecast.points.map((point) => point.projectedExpense)}
                currency={context.currency}
              />
              <div className="mt-3 space-y-2 text-sm">
                {forecast.points.map((point) => (
                  <div
                    key={point.monthKey}
                    className="flex items-center justify-between gap-3 rounded-xl p-2"
                    style={{ background: "var(--bg)" }}
                  >
                    <span className="font-semibold">{point.label}</span>
                    <span className="sw-muted">
                      {formatMoney(point.low, context.currency)} – {formatMoney(point.high, context.currency)}
                    </span>
                    <b>{formatMoney(point.projectedExpense, context.currency)}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm sw-muted">Forecast will appear after you have completed-month transaction history.</p>
          )}
        </Section>

        <Section
          title="AI outlook"
          action={
            <span
              className="rounded-lg px-2 py-1 text-xs font-bold"
              style={{
                background: aiSummary
                  ? "color-mix(in srgb, var(--ai) 14%, transparent)"
                  : "var(--bg)",
                color: aiSummary ? "var(--ai)" : "var(--muted)",
              }}
            >
              {aiSummary ? "AI insight" : "Deterministic"}
            </span>
          }
        >
          <p
            className="rounded-2xl p-4 text-sm leading-7"
            style={{ background: "color-mix(in srgb, var(--ai) 8%, transparent)" }}
          >
            {aiSummary ??
              (forecast
                ? `Projected next month spending is ${formatMoney(next?.projectedExpense ?? 0, context.currency)} based on ${forecast.monthsAnalyzed} completed month(s).`
                : "Add transactions to unlock projections.")}
          </p>
          <p className="mt-3 text-xs sw-muted">
            {aiSummary
              ? "Phrased with Gemini using aggregate totals only."
              : aiAvailable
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

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <MemoryPanel entries={memoryEntries} onChanged={() => router.refresh()} />
        <ActivityPanel entries={activity} onChanged={() => router.refresh()} />
      </div>

      <p className="mt-4 text-xs sw-muted">
        AI writes are explicit: confirm a preview before anything is saved, and
        every confirmed action is logged with an undo option. Memory and activity
        are stored per account and never shared.
      </p>
    </div>
  );
}
