"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CloudOff, RefreshCw } from "lucide-react";

import { useOnlineStatus } from "@/hooks";
import {
  QUEUE_CHANGED_EVENT,
  countQueuedTransactions,
} from "@/lib/offline/queue";
import { syncQueuedTransactions } from "@/lib/offline/sync";

/**
 * Slim connectivity + sync bar shown under the app header. It is inert while
 * online with an empty queue, so it costs nothing during normal use.
 */
export function OfflineStatus() {
  const online = useOnlineStatus();
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [justSynced, setJustSynced] = useState(0);

  useEffect(() => {
    let active = true;

    const refresh = () => {
      countQueuedTransactions()
        .then((count) => {
          if (active) setPending(count);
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
        if (!cancelled && result.synced > 0) setJustSynced(result.synced);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [online]);

  useEffect(() => {
    if (justSynced <= 0) return;

    const timer = window.setTimeout(() => setJustSynced(0), 5000);
    return () => window.clearTimeout(timer);
  }, [justSynced]);

  async function retry() {
    setSyncing(true);
    try {
      const result = await syncQueuedTransactions();
      if (result.synced > 0) setJustSynced(result.synced);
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
          ? `${pending} change${pending === 1 ? "" : "s"} waiting to sync.`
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
