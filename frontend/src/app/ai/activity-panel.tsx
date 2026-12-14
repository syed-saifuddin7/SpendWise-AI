"use client";

import { History, Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";

import { Section } from "@/components/spendwise/ui";
import type { AiActivityEntry, AiActivityStatus } from "@/lib/ai/types";

function when(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  // Pin the zone so server-rendered text matches the client and hydration
  // stays clean regardless of the user's timezone.
  return `${new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date)} UTC`;
}

function statusTone(status: AiActivityStatus) {
  if (status === "undone") return { color: "var(--muted)", background: "var(--bg)" };
  if (status === "failed") return { color: "var(--danger)", background: "var(--bg)" };
  return {
    color: "var(--brand)",
    background: "color-mix(in srgb, var(--brand) 12%, transparent)",
  };
}

export function ActivityPanel({
  entries,
  onChanged,
}: {
  entries: AiActivityEntry[];
  onChanged?: () => void;
}) {
  const [overrides, setOverrides] = useState<
    Record<number, Partial<AiActivityEntry>>
  >({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = entries.map((entry) => ({ ...entry, ...overrides[entry.id] }));

  async function undo(id: number) {
    if (busyId !== null) return;
    setBusyId(id);
    setError(null);

    try {
      const res = await fetch("/api/ai/activity/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "Could not undo that action.");
        return;
      }

      setOverrides((current) => ({
        ...current,
        [id]: {
          status: "undone",
          undoable: false,
          undoneAt: new Date().toISOString(),
        },
      }));
      onChanged?.();
    } catch {
      setError("Could not undo that action.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Section
      title="AI activity"
      action={
        <span className="rounded-lg px-2 py-1 text-xs font-bold" style={{ background: "var(--bg)", color: "var(--muted)" }}>
          {items.length} recent
        </span>
      }
    >
      <p className="mb-3 text-xs sw-muted">
        Every write the assistant proposes is logged here. Undo reverses the change; goals with contributions are kept for safety.
      </p>

      {error ? (
        <p className="mb-3 rounded-lg p-2 text-sm" style={{ background: "var(--bg)", color: "var(--danger)" }}>
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="rounded-xl p-3 text-sm sw-muted" style={{ background: "var(--bg)" }}>
          No AI actions yet. Ask the assistant to add a transaction, create a goal or set a budget; confirmed actions appear here.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const tone = statusTone(item.status);
            const canUndo = item.undoable && item.status === "completed";
            return (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl p-3"
                style={{ background: "var(--bg)" }}
              >
                <div className="flex min-w-0 items-start gap-2">
                  <History size={15} className="mt-0.5 shrink-0" style={{ color: "var(--muted)" }} />
                  <div className="min-w-0">
                    <b className="block text-sm">{item.title}</b>
                    <p className="mt-0.5 text-xs sw-muted">
                      {when(item.createdAt)}
                      {item.status === "undone" && item.undoneAt ? ` · undone ${when(item.undoneAt)}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={tone}>
                    {item.status}
                  </span>
                  {canUndo ? (
                    <button
                      type="button"
                      onClick={() => void undo(item.id)}
                      disabled={busyId !== null}
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-60"
                      style={{ borderColor: "var(--line)" }}
                      data-testid="ai-activity-undo"
                    >
                      {busyId === item.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <RotateCcw size={12} />
                      )}
                      Undo
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}
