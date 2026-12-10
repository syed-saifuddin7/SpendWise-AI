"use client";

import {
  listQueuedTransactions,
  notifyQueueChanged,
  removeQueuedTransaction,
  updateQueuedTransaction,
} from "./queue";

export type SyncSummary = {
  synced: number;
  failed: number;
  remaining: number;
  /** True when the session expired, so the user must sign in before retrying. */
  sessionExpired: boolean;
};

let inFlight: Promise<SyncSummary> | null = null;

export function isOnlineNow() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

/**
 * Replays queued transactions against the authenticated sync route. Safe to
 * call often: concurrent calls share one run, and a run stops early if the
 * network drops so it never hammers the server.
 */
export function syncQueuedTransactions(): Promise<SyncSummary> {
  if (!isOnlineNow()) {
    return listQueuedTransactions().then((items) => ({
      synced: 0,
      failed: 0,
      remaining: items.length,
      sessionExpired: false,
    }));
  }

  if (!inFlight) {
    inFlight = runSync().finally(() => {
      inFlight = null;
    });
  }

  return inFlight;
}

async function runSync(): Promise<SyncSummary> {
  let items;
  try {
    items = await listQueuedTransactions();
  } catch {
    return { synced: 0, failed: 0, remaining: 0, sessionExpired: false };
  }

  let synced = 0;
  let failed = 0;
  let sessionExpired = false;

  for (const item of items) {
    if (!isOnlineNow()) break;

    try {
      const response = await fetch("/api/offline/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: item.id,
          transaction: {
            type: item.type,
            name: item.name,
            amount: item.amount,
            category: item.category,
            date: item.date,
            description: item.description,
            walletId: item.walletId,
            // The user already reviewed and confirmed this entry offline. The
            // idempotency key protects against double inserts on retry.
            allowDuplicate: true,
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (response.ok && payload?.ok) {
        await removeQueuedTransaction(item.id);
        synced += 1;
        continue;
      }

      if (response.status === 401) {
        sessionExpired = true;
        break;
      }

      await updateQueuedTransaction(item.id, {
        attempts: item.attempts + 1,
        lastError: payload?.error ?? `Sync failed (${response.status}).`,
      });
      failed += 1;
    } catch {
      await updateQueuedTransaction(item.id, {
        attempts: item.attempts + 1,
        lastError: "Could not reach SpendWise. It will retry when you are online.",
      });
      failed += 1;
      break;
    }
  }

  notifyQueueChanged();

  let remaining = 0;
  try {
    remaining = (await listQueuedTransactions()).length;
  } catch {
    remaining = items.length - synced;
  }

  return { synced, failed, remaining, sessionExpired };
}
