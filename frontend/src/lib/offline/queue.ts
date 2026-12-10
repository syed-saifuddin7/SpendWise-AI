"use client";

/**
 * Offline write queue for captured transactions.
 *
 * Entries live in IndexedDB so they survive reloads and app restarts. Each one
 * carries a client-generated id that doubles as the server-side idempotency
 * key, so replaying after a dropped response can never duplicate a row.
 */

export type QueuedTransaction = {
  id: string;
  type: "expense" | "income";
  name: string;
  amount: number;
  category: string;
  date: string;
  description: string;
  walletId: number | null;
  createdAt: number;
  attempts: number;
  lastError: string | null;
};

export const QUEUE_CHANGED_EVENT = "spendwise:queue-changed";

const DB_NAME = "spendwise-offline";
const DB_VERSION = 1;
const STORE = "transaction-queue";

export function createClientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function available() {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB is unavailable."));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("The offline queue failed."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("The offline queue failed."));
    });
  } finally {
    database.close();
  }
}

export function notifyQueueChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(QUEUE_CHANGED_EVENT));
}

export type EnqueueTransactionInput = Omit<
  QueuedTransaction,
  "id" | "createdAt" | "attempts" | "lastError"
> & { id?: string };

export async function enqueueTransaction(
  input: EnqueueTransactionInput,
): Promise<QueuedTransaction> {
  const entry: QueuedTransaction = {
    id: input.id ?? createClientId(),
    type: input.type,
    name: input.name,
    amount: input.amount,
    category: input.category,
    date: input.date,
    description: input.description,
    walletId: input.walletId,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  };

  if (!available()) {
    throw new Error("Offline storage is not available in this browser.");
  }

  await withStore("readwrite", (store) => store.put(entry));
  notifyQueueChanged();

  return entry;
}

export async function listQueuedTransactions(): Promise<QueuedTransaction[]> {
  if (!available()) return [];

  const entries = await withStore<QueuedTransaction[]>("readonly", (store) =>
    store.getAll(),
  );

  return entries
    .filter((entry): entry is QueuedTransaction => Boolean(entry?.id))
    .sort((left, right) => left.createdAt - right.createdAt);
}

export async function countQueuedTransactions(): Promise<number> {
  if (!available()) return 0;

  try {
    return await withStore<number>("readonly", (store) => store.count());
  } catch {
    return 0;
  }
}

export async function updateQueuedTransaction(
  id: string,
  patch: Partial<QueuedTransaction>,
): Promise<void> {
  if (!available()) return;

  const existing = await withStore<QueuedTransaction | undefined>("readonly", (store) =>
    store.get(id),
  );

  if (!existing) return;

  await withStore("readwrite", (store) =>
    store.put({ ...existing, ...patch, id }),
  );
  notifyQueueChanged();
}

export async function removeQueuedTransaction(id: string): Promise<void> {
  if (!available()) return;

  await withStore("readwrite", (store) => store.delete(id));
  notifyQueueChanged();
}

export async function clearQueuedTransactions(): Promise<void> {
  if (!available()) return;

  await withStore("readwrite", (store) => store.clear());
  notifyQueueChanged();
}
