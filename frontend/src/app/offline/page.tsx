"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CloudOff,
  RefreshCw,
  Trash2,
  Wifi,
} from "lucide-react";

import { useOnlineStatus } from "@/hooks";
import {
  QUEUE_CHANGED_EVENT,
  listQueuedTransactions,
  removeQueuedTransaction,
  type QueuedTransaction,
} from "@/lib/offline/queue";
import { syncQueuedTransactions } from "@/lib/offline/sync";

const amountFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

function retryLabel(nextAttemptAt: number, now: number) {
  const seconds = Math.max(0, Math.round((nextAttemptAt - now) / 1000));

  if (seconds < 60) return "Retrying in under a minute";
  const minutes = Math.round(seconds / 60);
  return `Retrying in ${minutes} min${minutes === 1 ? "" : "s"}`;
}

export default function OfflinePage() {
  const online = useOnlineStatus();
  const [items, setItems] = useState<QueuedTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(() => {
    listQueuedTransactions()
      .then((entries) => setItems(entries))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();

    const handler = () => refresh();
    window.addEventListener(QUEUE_CHANGED_EVENT, handler);
    window.addEventListener("online", handler);

    return () => {
      window.removeEventListener(QUEUE_CHANGED_EVENT, handler);
      window.removeEventListener("online", handler);
    };
  }, [refresh]);

  useEffect(() => {
    if (!items.some((item) => item.nextAttemptAt)) return;

    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, [items]);

  async function syncNow() {
    setSyncing(true);
    setMessage("");

    try {
      const result = await syncQueuedTransactions({ force: true });

      if (result.sessionExpired) {
        setMessage("Your session expired. Sign in again, then sync.");
      } else if (result.synced > 0) {
        setMessage(
          `Synced ${result.synced} change${result.synced === 1 ? "" : "s"}.`,
        );
      } else if (result.conflicts > 0) {
        setMessage(
          `${result.conflicts} change${
            result.conflicts === 1 ? "" : "s"
          } need your review. Retry after fixing the details, or discard it.`,
        );
      } else if (result.remaining > 0) {
        setMessage("Still waiting to sync. Check your connection and try again.");
      } else {
        setMessage("Everything is synced.");
      }
    } finally {
      setSyncing(false);
      refresh();
    }
  }

  async function discard(id: string) {
    await removeQueuedTransaction(id);
    refresh();
  }

  const conflicts = items.filter((item) => item.status === "conflict").length;
  const retryTimes = items
    .filter((item) => item.status !== "conflict" && item.nextAttemptAt)
    .map((item) => Number(item.nextAttemptAt));
  const nextRetryAt = retryTimes.length ? Math.min(...retryTimes) : null;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center gap-4 p-5">
      <div className="sw-card p-5">
        <div className="flex items-center gap-3">
          <div
            className="grid size-10 place-items-center rounded-xl text-white"
            style={{ background: online ? "var(--brand)" : "var(--warn)" }}
          >
            {online ? <Wifi size={20} /> : <CloudOff size={20} />}
          </div>
          <div>
            <h1 className="text-xl font-bold">
              {online ? "Back online" : "You're offline"}
            </h1>
            <p className="text-sm sw-muted">
              {online
                ? "Saved changes will sync automatically."
                : "SpendWise keeps working. New expenses you capture are saved on this device."}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={syncNow}
            disabled={syncing || !online}
            className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--brand)" }}
          >
            <RefreshCw size={15} className={syncing ? "animate-spin" : ""} />
            {syncing ? "Syncing…" : "Sync now"}
          </button>
          <Link
            href="/dashboard"
            className="rounded-xl border px-4 py-2 text-sm font-semibold"
            style={{ borderColor: "var(--line)" }}
          >
            Back to app
          </Link>
        </div>

        {message && (
          <p className="mt-3 text-sm" role="status">
            {message}
          </p>
        )}

        {conflicts > 0 && (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl p-3 text-xs"
            style={{
              background: "color-mix(in srgb, var(--danger) 10%, transparent)",
              color: "var(--danger)",
            }}
          >
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <p>
              {conflicts} change{conflicts === 1 ? "" : "s"} could not be applied
              because the server rejected {conflicts === 1 ? "it" : "them"} (for
              example, the wallet was removed). Retry now after fixing the data,
              or discard the entry. Automatic sync will not loop on these.
            </p>
          </div>
        )}
      </div>

      <div className="sw-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Waiting to sync</h2>
          <span className="text-xs sw-muted">{items.length}</span>
        </div>

        {!online && nextRetryAt && (
          <p className="mb-3 text-xs sw-muted">
            {retryLabel(nextRetryAt, now)} once you are back online.
          </p>
        )}

        {loading ? (
          <p className="text-sm sw-muted">Checking this device…</p>
        ) : items.length === 0 ? (
          <p className="text-sm sw-muted">
            Nothing queued. Expenses you capture offline appear here until they
            reach the server.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => {
              const conflict = item.status === "conflict";

              return (
                <li
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border p-3"
                  style={{
                    borderColor: conflict ? "var(--danger)" : "var(--line)",
                    background: conflict
                      ? "color-mix(in srgb, var(--danger) 6%, transparent)"
                      : undefined,
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <b className="truncate text-sm">{item.name}</b>
                      <span className="shrink-0 text-sm font-semibold">
                        {item.type === "income" ? "+" : "−"}
                        {amountFormatter.format(item.amount)}
                      </span>
                    </div>
                    <div className="text-xs sw-muted">
                      {item.category} · {item.date}
                      {item.attempts > 0
                        ? ` · tried ${item.attempts} time${item.attempts === 1 ? "" : "s"}`
                        : ""}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      {conflict ? (
                        <span
                          className="rounded-full px-2 py-0.5 font-semibold"
                          style={{
                            background:
                              "color-mix(in srgb, var(--danger) 14%, transparent)",
                            color: "var(--danger)",
                          }}
                        >
                          Needs review
                        </span>
                      ) : item.nextAttemptAt && item.nextAttemptAt > now ? (
                        <span className="sw-muted">
                          {retryLabel(item.nextAttemptAt, now)}
                        </span>
                      ) : (
                        <span className="sw-muted">
                          {item.attempts > 0 ? "Will retry soon" : "Queued"}
                        </span>
                      )}
                    </div>
                    {item.lastError && (
                      <p
                        className="mt-1 text-xs"
                        style={{ color: conflict ? "var(--danger)" : "var(--warn)" }}
                      >
                        {item.lastError}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    {conflict && online && (
                      <button
                        type="button"
                        onClick={syncNow}
                        disabled={syncing}
                        className="rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-60"
                        style={{ borderColor: "var(--brand)", color: "var(--brand)" }}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => discard(item.id)}
                      aria-label={`Remove ${item.name} from the queue`}
                      className="grid size-8 place-items-center rounded-lg border"
                      style={{ borderColor: "var(--line)", color: "var(--danger)" }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
