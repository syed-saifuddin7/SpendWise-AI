"use client";

import Link from "next/link";
import { useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";

import { useModalDialog } from "@/hooks/use-modal-dialog";

import { VoiceCaptureDialog } from "./voice-capture-dialog";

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
  const [captureOpen, setCaptureOpen] = useState(false);

  function closeMenu() {
    setCaptureOpen(false);
    onClose();
  }

  useModalDialog({
    open: open && !captureOpen,
    onClose: closeMenu,
    dialogRef,
    triggerRef,
  });

  if (!open) return null;

  if (captureOpen) {
    return (
      <VoiceCaptureDialog
        open
        onClose={closeMenu}
        triggerRef={triggerRef}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-4 md:place-items-center"
      onClick={closeMenu}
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
            <button onClick={closeMenu} aria-label="Close quick add">
              <X />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5">
          {QUICK_ACTIONS.map(([label, emoji, href]) => (
            <Link
              key={label}
              href={href}
              onClick={closeMenu}
              className="rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
              style={{ borderColor: "var(--line)" }}
            >
              <span className="text-2xl">{emoji}</span>
              <div className="mt-2 font-semibold">{label}</div>
            </Link>
          ))}

          <button
            type="button"
            onClick={() => setCaptureOpen(true)}
            aria-describedby="quick-voice-note"
            className="col-span-2 flex items-center gap-3 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-sm"
            style={{ borderColor: "var(--line)" }}
          >
            <span className="text-2xl">🎙️</span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Voice or type it</span>
              <span className="block text-xs sw-muted">
                “I spent ₹180 on lunch today”
              </span>
            </span>
          </button>

          <p id="quick-voice-note" className="col-span-2 text-xs leading-5 sw-muted">
            Voice and natural-language capture run locally in your browser and
            always show a review step before saving.
          </p>
        </div>
      </div>
    </div>
  );
}
