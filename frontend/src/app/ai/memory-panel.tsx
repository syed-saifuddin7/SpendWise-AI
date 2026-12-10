"use client";

import { Brain, Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Section } from "@/components/spendwise/ui";
import type { AiMemoryEntry, AiMemoryKind } from "@/lib/ai/types";

const KINDS: Array<{ value: AiMemoryKind; label: string }> = [
  { value: "note", label: "Note" },
  { value: "preference", label: "Preference" },
  { value: "goal", label: "Goal" },
  { value: "constraint", label: "Constraint" },
];

export function MemoryPanel({
  entries,
  onChanged,
}: {
  entries: AiMemoryEntry[];
  onChanged?: () => void;
}) {
  const [added, setAdded] = useState<AiMemoryEntry[]>([]);
  const [removed, setRemoved] = useState<Set<number>>(() => new Set());
  const [content, setContent] = useState("");
  const [kind, setKind] = useState<AiMemoryKind>("note");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Merge optimistic additions/removals with the server list instead of syncing
  // state in an effect, so a refresh never fights local edits.
  const items = [
    ...added.filter((entry) => !entries.some((item) => item.id === entry.id)),
    ...entries.filter((entry) => !removed.has(entry.id)),
  ];

  async function add() {
    const trimmed = content.trim();
    if (!trimmed || busy) return;

    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed, kind }),
      });
      const payload = (await res.json()) as
        | { ok: true; entry: AiMemoryEntry }
        | { ok: false; error?: string };

      if (!res.ok || !payload.ok) {
        setError(payload.ok ? "Could not save that memory." : payload.error ?? "Could not save that memory.");
        return;
      }

      setAdded((current) => [payload.entry, ...current]);
      setContent("");
      onChanged?.();
    } catch {
      setError("Could not save that memory.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (busy) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(`/api/ai/memory?id=${id}`, { method: "DELETE" });
      const payload = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !payload.ok) {
        setError(payload.error ?? "Could not forget that memory.");
        return;
      }

      setRemoved((current) => new Set(current).add(id));
      onChanged?.();
    } catch {
      setError("Could not forget that memory.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      title="What SpendWise remembers"
      action={
        <span className="rounded-lg px-2 py-1 text-xs font-bold" style={{ background: "var(--bg)", color: "var(--muted)" }}>
          {items.length} {items.length === 1 ? "entry" : "entries"}
        </span>
      }
    >
      <p className="mb-3 text-xs sw-muted">
        Short facts and preferences the assistant may use when answering. Visible, editable and deletable by you.
      </p>

      <div className="space-y-2">
        <textarea
          value={content}
          onChange={(event) => setContent(event.target.value.slice(0, 280))}
          rows={2}
          placeholder="e.g. I'm saving for a house, so keep dining suggestions affordable."
          className="w-full resize-none rounded-xl border px-3 py-2 text-sm"
          style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          data-testid="ai-memory-input"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as AiMemoryKind)}
            className="rounded-xl border px-3 py-2 text-sm"
            style={{ borderColor: "var(--line)", background: "var(--bg)" }}
            aria-label="Memory kind"
            data-testid="ai-memory-kind"
          >
            {KINDS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void add()}
            disabled={busy || !content.trim()}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--ai)" }}
            data-testid="ai-memory-add"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Remember
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg p-2 text-sm" style={{ background: "var(--bg)", color: "var(--danger)" }}>
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="mt-4 rounded-xl p-3 text-sm sw-muted" style={{ background: "var(--bg)" }}>
          Nothing saved yet. Add a preference and the assistant will use it on your next question.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-start justify-between gap-3 rounded-xl p-3"
              style={{ background: "var(--bg)" }}
            >
              <div className="min-w-0">
                <span className="mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide" style={{ background: "color-mix(in srgb, var(--ai) 14%, transparent)", color: "var(--ai)" }}>
                  <Brain size={11} />
                  {item.kind}
                </span>
                <p className="text-sm leading-6">{item.content}</p>
              </div>
              <button
                type="button"
                onClick={() => void remove(item.id)}
                disabled={busy}
                className="shrink-0 rounded-lg border p-1.5 disabled:opacity-60"
                style={{ borderColor: "var(--line)" }}
                aria-label="Forget this memory"
                data-testid="ai-memory-delete"
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
