"use client";

import {
  listQueuedTransactions,
  notifyQueueChanged,
  removeQueuedTransaction,
  retryDelayMs,
  updateQueuedTransaction,
} from "./queue";

export type SyncSummary = {
  synced: number;
  failed: number;
  /** Entries the server rejected in a way retrying cannot fix. */
  conflicts: number;
  remaining: number;
  /** True when the session expired, so the user must sign in before retrying. */
  sessionExpired: boolean;
  /** When the next automatic retry becomes due, or `null` if none is queued. */
  nextRetryAt: number | null;
};

export type SyncOptions = {
  /** Manual sync: include conflict entries and ignore the backoff timer. */
  force?: boolean;
};

let inFlight: Promise<SyncSummary> | null = null;

export function isOnlineNow() {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function offlineSummary(items: { length: number }): SyncSummary {
  return {
    synced: 0,
    failed: 0,
    conflicts: 0,
    remaining: items.length,
    sessionExpired: false,
    nextRetryAt: null,
  };
}

/**
 * Only one tab or page may replay the queue at a time. Without this, a page
 * load that happens while a replay is still in flight could post the same
 * entry again before the first response removes it. The lock is released when
 * the document unloads, so a navigation cannot strand a queued entry.
 */
async function withSyncLock(run: () => Promise<SyncSummary>): Promise<SyncSummary> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;

  if (!locks?.request) return run();

  // The DOM typings do not model that the lock callback may be async, so this
  // awaits the nested promise the runtime flattens for us.
  return await locks.request("spendwise-offline-sync", run);
}

/**
 * Replays queued transactions against the authenticated sync route.
 *
 * Automatic calls share one run and respect the per-entry backoff timer.
 * A manual `force` call waits for any automatic run to finish, then retries
 * every entry — including ones the server previously rejected as conflicts.
 */
export function syncQueuedTransactions(
  options: SyncOptions = {},
): Promise<SyncSummary> {
  if (!isOnlineNow()) {
    return listQueuedTransactions().then(offlineSummary);
  }

  if (options.force) {
    const run = (inFlight ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => withSyncLock(() => runSync(true)))
      .finally(() => {
        if (inFlight === run) inFlight = null;
      });

    inFlight = run;
    return run;
  }

  if (!inFlight) {
    inFlight = withSyncLock(() => runSync(false)).finally(() => {
      inFlight = null;
    });
  }

  return inFlight;
}

async function runSync(force: boolean): Promise<SyncSummary> {
  let items;
  try {
    items = await listQueuedTransactions();
  } catch {
    return {
      synced: 0,
      failed: 0,
      conflicts: 0,
      remaining: 0,
      sessionExpired: false,
      nextRetryAt: null,
    };
  }

  const now = Date.now();
  let synced = 0;
  let failed = 0;
  let sessionExpired = false;

  for (const item of items) {
    if (!isOnlineNow()) break;

    // An automatic pass skips conflicts (they need a human decision) and
    // entries whose backoff window has not elapsed yet.
    if (!force) {
      if (item.status === "conflict") continue;
      if (item.nextAttemptAt && item.nextAttemptAt > now) continue;
    }

    try {
      const response = await fetch("/api/offline/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // A request that never settles would hold the cross-page sync lock and
        // block every other tab, so give each replay a hard deadline.
        signal: AbortSignal.timeout?.(20_000),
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

      const message = payload?.error ?? `Sync failed (${response.status}).`;
      const retryable =
        response.status === 408 ||
        response.status === 429 ||
        response.status >= 500;

      if (retryable) {
        failed += 1;
        await updateQueuedTransaction(item.id, {
          attempts: item.attempts + 1,
          lastError: message,
          status: "pending",
          nextAttemptAt: Date.now() + retryDelayMs(item.attempts + 1),
        });
      } else {
        // A 4xx (other than 401/408/429) is a semantic conflict: the record is
        // invalid against current data, so automatic retries would loop.
        await updateQueuedTransaction(item.id, {
          attempts: item.attempts + 1,
          lastError: message,
          status: "conflict",
          nextAttemptAt: null,
        });
      }
    } catch {
      failed += 1;
      await updateQueuedTransaction(item.id, {
        attempts: item.attempts + 1,
        lastError: "Could not reach SpendWise. It will retry when you are online.",
        status: "pending",
        nextAttemptAt: Date.now() + retryDelayMs(item.attempts + 1),
      });
      break;
    }
  }

  notifyQueueChanged();

  let remainingItems = items;
  try {
    remainingItems = await listQueuedTransactions();
  } catch {
    // Keep the pre-run snapshot as a best effort.
  }

  const pendingRetry = remainingItems
    .filter((item) => item.status !== "conflict" && item.nextAttemptAt)
    .map((item) => Number(item.nextAttemptAt));

  return {
    synced,
    failed,
    conflicts: remainingItems.filter((item) => item.status === "conflict").length,
    remaining: remainingItems.length,
    sessionExpired,
    nextRetryAt: pendingRetry.length ? Math.min(...pendingRetry) : null,
  };
}
