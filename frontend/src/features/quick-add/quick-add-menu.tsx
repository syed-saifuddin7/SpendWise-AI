"use client";

import Link from "next/link";
import { useRef, type RefObject } from "react";
import { X } from "lucide-react";

import { useModalDialog } from "@/hooks/use-modal-dialog";

const QUICK_ACTIONS = [
  ["Expense", "💸", "/transactions?add=1&kind=expense"],
  ["Income", "💵", "/transactions?add=1&kind=income"],
  ["Transfer", "↔️", "/transactions?add=1&kind=transfer"],
  ["Scan Receipt", "🧾", "/import"],
  ["Reports", "📄", "/reports"],
  ["Ask AI", "✨", "/ai"],
] as const;

/**
 * The universal quick-add menu. Owned by the feature rather than the app shell
 * so the shell stays a layout concern, but the dialog contract (labels, focus
 * trap, Escape, focus return) lives here with the menu that needs it.
 */
export function QuickAddMenu({
  open,
  onClose,
  triggerRef,
}: {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalDialog({ open, onClose, dialogRef, triggerRef });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 md:place-items-center"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="sw-card sw-pop w-full max-w-md overflow-hidden outline-none"
      >
        <div
          className="sw-hero p-5"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 id="quick-add-title" className="text-xl font-bold">
                Quick Add
              </h2>
              <p className="text-sm sw-muted">What would you like to add?</p>
            </div>
            <button onClick={onClose} aria-label="Close quick add">
              <X />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5">
          {QUICK_ACTIONS.map(([label, emoji, href]) => (
            <Link
              key={label}
              href={href}
              onClick={onClose}
              className="rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
              style={{ borderColor: "var(--line)" }}
            >
              <span className="text-2xl">{emoji}</span>
              <div className="mt-2 font-semibold">{label}</div>
            </Link>
          ))}

          <button
            type="button"
            disabled
            aria-describedby="quick-voice-note"
            title="Voice logging arrives in Phase 27"
            className="col-span-2 flex cursor-not-allowed items-center gap-3 rounded-2xl border border-dashed p-4 text-left opacity-70"
            style={{ borderColor: "var(--line)" }}
          >
            <span className="text-2xl">🎙️</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Voice</span>
              <span className="block text-xs sw-muted">
                Say it instead of typing it
              </span>
            </span>
            <span
              className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide sw-muted"
              style={{ borderColor: "var(--line)" }}
            >
              Phase 27
            </span>
          </button>

          <p id="quick-voice-note" className="col-span-2 text-xs leading-5 sw-muted">
            Expense, income, transfers and receipts work today. Voice logging
            lands in Phase 27 with the speech pipeline.
          </p>
        </div>
      </div>
    </div>
  );
}
