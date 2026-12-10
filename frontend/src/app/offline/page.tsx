"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CloudOff, RefreshCw, Trash2, Wifi } from "lucide-react";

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

export default function OfflinePage() {
  const online = useOnlineStatus();
  const [items, setItems] = useState<QueuedTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState("");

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

  async function syncNow() {
    setSyncing(true);
    setMessage("");

    try {
      const result = await syncQueuedTransactions();

      if (result.sessionExpired) {
        setMessage("Your session expired. Sign in again, then sync.");
      } else if (result.synced > 0) {
        setMessage(
          `Synced ${result.synced} change${result.synced === 1 ? "" : "s"}.`,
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

  async function remove(id: string) {
    await removeQueuedTransaction(id);
    refresh();
  }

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
      </div>

      <div className="sw-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Waiting to sync</h2>
          <span className="text-xs sw-muted">{items.length}</span>
        </div>

        {loading ? (
          <p className="text-sm sw-muted">Checking this device…</p>
        ) : items.length === 0 ? (
          <p className="text-sm sw-muted">
            Nothing queued. Expenses you capture offline appear here until they
            reach the server.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-xl border p-3"
                style={{ borderColor: "var(--line)" }}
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
                  {item.lastError && (
                    <p className="mt-1 text-xs" style={{ color: "var(--danger)" }}>
                      {item.lastError}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  aria-label={`Remove ${item.name} from the queue`}
                  className="grid size-8 shrink-0 place-items-center rounded-lg border"
                  style={{ borderColor: "var(--line)", color: "var(--danger)" }}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
