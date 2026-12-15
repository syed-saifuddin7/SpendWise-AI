"use client";

import { Check, Loader2, ShieldCheck, X } from "lucide-react";

import { formatMoney } from "@/lib/finance";
import type { AiActionDraft } from "@/lib/ai/types";

type Props = {
  action: AiActionDraft;
  currency: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg px-3 py-2" style={{ background: "var(--bg)" }}>
      <span className="text-xs font-semibold sw-muted">{label}</span>
      <span className="text-right text-sm font-semibold">{value}</span>
    </div>
  );
}

/**
 * Preview of an AI-proposed write. Nothing is sent to the server until the user
 * presses Confirm, and the server re-validates before saving.
 */
export function ActionPreview({ action, currency, busy, error, onConfirm, onCancel }: Props) {
  return (
    <div
      className="rounded-2xl border p-4"
      style={{
        borderColor: "color-mix(in srgb, var(--ai) 35%, var(--line))",
        background: "color-mix(in srgb, var(--ai) 7%, transparent)",
      }}
      data-testid="ai-action-preview"
    >
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--ai)" }}>
        <ShieldCheck size={14} />
        Confirm this action
      </div>

      <p className="mb-3 text-sm leading-6">{action.summary}</p>

      <div className="space-y-1.5">
        {action.type === "add_transaction" ? (
          <>
            <Row label="Type" value={action.transaction.type === "income" ? "Income" : "Expense"} />
            <Row label="Name" value={action.transaction.name} />
            <Row label="Amount" value={formatMoney(action.transaction.amount, currency)} />
            <Row label="Category" value={action.transaction.category} />
            <Row label="Date" value={action.transaction.date} />
            <Row label="Wallet" value={action.transaction.walletId ? `#${action.transaction.walletId}` : "First active wallet"} />
          </>
        ) : null}

        {action.type === "create_goal" ? (
          <>
            <Row label="Goal" value={`${action.goal.emoji} ${action.goal.name}`} />
            <Row label="Target" value={formatMoney(action.goal.targetAmount, currency)} />
            <Row label="Target date" value={action.goal.targetDate ?? "No deadline"} />
          </>
        ) : null}

        {action.type === "set_monthly_budget" ? (
          <>
            <Row label="Month" value={action.budget.month} />
            <Row label="Budget" value={formatMoney(action.budget.amount, currency)} />
          </>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 rounded-lg p-2 text-sm" style={{ background: "var(--bg)", color: "var(--danger)" }}>
          {error}
        </p>
      ) : null}

      <p className="mt-3 text-xs sw-muted">
        Nothing is saved until you confirm. You can undo AI actions from the activity log.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          style={{ background: "var(--ai)" }}
          data-testid="ai-action-confirm"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          Confirm &amp; save
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold disabled:opacity-60"
          style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          data-testid="ai-action-cancel"
        >
          <X size={15} />
          Cancel
        </button>
      </div>
    </div>
  );
}
