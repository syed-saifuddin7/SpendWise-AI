"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CloudOff, RefreshCw } from "lucide-react";

import { useOnlineStatus } from "@/hooks";
import {
  QUEUE_CHANGED_EVENT,
  listQueuedTransactions,
} from "@/lib/offline/queue";
import { syncQueuedTransactions } from "@/lib/offline/sync";

function retryLabel(nextRetryAt: number, now: number) {
  const seconds = Math.max(0, Math.round((nextRetryAt - now) / 1000));

  if (seconds < 60) return "in under a minute";
  const minutes = Math.round(seconds / 60);
  return `in ${minutes} min${minutes === 1 ? "" : "s"}`;
}

/**
 * Slim connectivity + sync bar shown under the app header. It is inert while
 * online with an empty queue, so it costs nothing during normal use.
 */
export function OfflineStatus() {
  const online = useOnlineStatus();
  const [pending, setPending] = useState(0);
  const [conflicts, setConflicts] = useState(0);
  const [nextRetryAt, setNextRetryAt] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [justSynced, setJustSynced] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;

    const refresh = () => {
      listQueuedTransactions()
        .then((items) => {
          if (!active) return;
          setPending(items.length);
          setConflicts(items.filter((item) => item.status === "conflict").length);
          const retryTimes = items
            .filter((item) => item.status !== "conflict" && item.nextAttemptAt)
            .map((item) => Number(item.nextAttemptAt));
          setNextRetryAt(retryTimes.length ? Math.min(...retryTimes) : null);
        })
        .catch(() => {});
    };

    refresh();
    window.addEventListener(QUEUE_CHANGED_EVENT, refresh);
    window.addEventListener("online", refresh);

    return () => {
      active = false;
      window.removeEventListener(QUEUE_CHANGED_EVENT, refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);

  useEffect(() => {
    if (!online) return;

    let cancelled = false;

    syncQueuedTransactions()
      .then((result) => {
        if (cancelled) return;
        if (result.synced > 0) setJustSynced(result.synced);
        setNextRetryAt(result.nextRetryAt);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [online]);

  // Wake up when the earliest backoff window elapses. Capped so a clock change
  // or a very long wait still re-checks periodically.
  useEffect(() => {
    if (!online || !nextRetryAt) return;

    const delay = Math.min(Math.max(nextRetryAt - Date.now(), 1000), 5 * 60_000);
    const timer = window.setTimeout(() => {
      syncQueuedTransactions()
        .then((result) => {
          if (result.synced > 0) setJustSynced(result.synced);
          setNextRetryAt(result.nextRetryAt);
        })
        .catch(() => {});
    }, delay);

    return () => window.clearTimeout(timer);
  }, [online, nextRetryAt]);

  // Keep the "retrying in N minutes" label honest without ticking every second.
  useEffect(() => {
    if (!nextRetryAt) return;

    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, [nextRetryAt]);

  useEffect(() => {
    if (justSynced <= 0) return;

    const timer = window.setTimeout(() => setJustSynced(0), 5000);
    return () => window.clearTimeout(timer);
  }, [justSynced]);

  async function retry() {
    setSyncing(true);
    try {
      const result = await syncQueuedTransactions({ force: true });
      if (result.synced > 0) setJustSynced(result.synced);
      setNextRetryAt(result.nextRetryAt);
    } finally {
      setSyncing(false);
    }
  }

  if (online && pending === 0 && justSynced === 0) return null;

  if (!online) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 border-b px-4 py-2 text-xs font-medium md:px-7"
        style={{
          borderColor: "var(--line)",
          background: "color-mix(in srgb, var(--warn) 14%, var(--panel))",
          color: "var(--warn)",
        }}
      >
        <CloudOff size={14} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          Offline — showing saved data.
          {pending > 0
            ? ` ${pending} change${pending === 1 ? "" : "s"} waiting to sync.`
            : ""}
        </span>
        <Link href="/offline" className="shrink-0 underline underline-offset-2">
          View
        </Link>
      </div>
    );
  }

  if (conflicts > 0) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 border-b px-4 py-2 text-xs font-medium md:px-7"
        style={{
          borderColor: "var(--line)",
          background: "color-mix(in srgb, var(--danger) 12%, var(--panel))",
          color: "var(--danger)",
        }}
      >
        <AlertTriangle size={14} className="shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          {conflicts} saved change{conflicts === 1 ? "" : "s"} need
          {conflicts === 1 ? "s" : ""} your review before syncing.
        </span>
        <Link href="/offline" className="shrink-0 underline underline-offset-2">
          Review
        </Link>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b px-4 py-2 text-xs font-medium md:px-7"
      style={{
        borderColor: "var(--line)",
        background: "var(--brand-soft)",
        color: "var(--brand)",
      }}
    >
      <RefreshCw size={14} className={syncing ? "shrink-0 animate-spin" : "shrink-0"} />
      <span className="min-w-0 flex-1 truncate">
        {pending > 0
          ? `${pending} change${pending === 1 ? "" : "s"} waiting to sync${
              nextRetryAt ? ` · retrying ${retryLabel(nextRetryAt, now)}` : ""
            }.`
          : `Synced ${justSynced} change${justSynced === 1 ? "" : "s"}.`}
      </span>
      {pending > 0 && (
        <button
          type="button"
          onClick={retry}
          disabled={syncing}
          className="shrink-0 rounded-lg border px-2 py-0.5 font-semibold disabled:opacity-60"
          style={{ borderColor: "currentColor" }}
        >
          {syncing ? "Syncing…" : "Sync now"}
        </button>
      )}
    </div>
  );
}
