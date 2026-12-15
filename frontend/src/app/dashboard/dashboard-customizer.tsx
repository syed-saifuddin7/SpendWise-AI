"use client";

import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  LayoutGrid,
  RotateCcw,
  X,
} from "lucide-react";
import { useRef, useState } from "react";

import { useModalDialog } from "@/hooks";
import { useDashboardLayout } from "@/hooks/use-dashboard-layout";
import { DASHBOARD_CARDS, DEFAULT_DASHBOARD_LAYOUT } from "@/lib/dashboard-layout";

export function DashboardCustomizer() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const { layout, move, toggle, reset } = useDashboardLayout();

  useModalDialog({
    open,
    onClose: () => setOpen(false),
    dialogRef,
    triggerRef,
  });

  const hiddenCount = layout.hidden.length;
  const isDefault =
    hiddenCount === 0 &&
    layout.order.every(
      (id, index) => id === DEFAULT_DASHBOARD_LAYOUT.order[index],
    );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:text-[var(--brand)]"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <LayoutGrid size={15} />
        Customize dashboard
        {hiddenCount > 0 && (
          <span
            className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
          >
            {hiddenCount} hidden
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 sm:items-center"
          onClick={() => setOpen(false)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Customize dashboard"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border p-4 shadow-2xl outline-none"
            style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          >
            <div className="mb-1 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Customize dashboard</h2>
                <p className="mt-1 text-xs leading-5 sw-muted">
                  Reorder or hide cards. Saved on this device only — your
                  financial data is untouched.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close dashboard customization"
                className="grid size-8 shrink-0 place-items-center rounded-lg border"
                style={{ borderColor: "var(--line)" }}
              >
                <X size={15} />
              </button>
            </div>

            <ul className="mt-4 space-y-2">
              {layout.order.map((id, index) => {
                const card = DASHBOARD_CARDS.find((item) => item.id === id);
                if (!card) return null;

                const hidden = layout.hidden.includes(id);

                return (
                  <li
                    key={id}
                    className="flex items-center gap-2 rounded-xl border p-2.5"
                    style={{
                      borderColor: "var(--line)",
                      background: "var(--bg)",
                      opacity: hidden ? 0.55 : 1,
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <b
                        className={`block text-sm ${hidden ? "line-through" : ""}`}
                      >
                        {card.label}
                      </b>
                      <span className="block truncate text-[11px] sw-muted">
                        {card.description}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => move(id, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${card.label} up`}
                        className="grid size-7 place-items-center rounded-lg border disabled:opacity-30"
                        style={{ borderColor: "var(--line)" }}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(id, 1)}
                        disabled={index === layout.order.length - 1}
                        aria-label={`Move ${card.label} down`}
                        className="grid size-7 place-items-center rounded-lg border disabled:opacity-30"
                        style={{ borderColor: "var(--line)" }}
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggle(id)}
                        aria-label={`${hidden ? "Show" : "Hide"} ${card.label}`}
                        title={hidden ? "Show card" : "Hide card"}
                        className="grid size-7 place-items-center rounded-lg border"
                        style={{
                          borderColor: hidden
                            ? "var(--line)"
                            : "var(--brand)",
                          color: hidden ? "var(--muted)" : "var(--brand)",
                        }}
                      >
                        {hidden ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={reset}
                disabled={isDefault}
                className="flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-40"
                style={{ borderColor: "var(--line)" }}
              >
                <RotateCcw size={13} />
                Reset layout
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-bold text-white"
                style={{ background: "var(--brand)" }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
