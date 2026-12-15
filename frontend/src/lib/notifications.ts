import type { AlertKind, SpendingAlert } from "@/lib/alerts";

export type NotificationPreferences = {
  budget: boolean;
  category: boolean;
  recurring: boolean;
  goal: boolean;
  cashflow: boolean;
  /** Ask the browser to surface alerts while SpendWise is in the background. */
  browser: boolean;
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  budget: true,
  category: true,
  recurring: true,
  goal: true,
  cashflow: true,
  browser: false,
};

const PREFS_KEY = "spendwise:notification-prefs:v1";
const READ_KEY = "spendwise:notification-read:v1";
const NOTIFIED_KEY = "spendwise:notification-notified:v1";
const MAX_READ = 400;

export const NOTIFICATION_PREFS_EVENT = "spendwise:notification-prefs-changed";
export const NOTIFICATION_READ_EVENT = "spendwise:notification-read-changed";

function storageAvailable() {
  return typeof window !== "undefined" && "localStorage" in window;
}

function readJson<T>(key: string, fallback: T): T {
  if (!storageAvailable()) return fallback;

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (!storageAvailable()) return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage — preferences stay in memory this session.
  }
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function normalizeNotificationPreferences(
  value: unknown,
): NotificationPreferences {
  const record =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  return {
    budget:
      typeof record.budget === "boolean"
        ? record.budget
        : DEFAULT_NOTIFICATION_PREFERENCES.budget,
    category:
      typeof record.category === "boolean"
        ? record.category
        : DEFAULT_NOTIFICATION_PREFERENCES.category,
    recurring:
      typeof record.recurring === "boolean"
        ? record.recurring
        : DEFAULT_NOTIFICATION_PREFERENCES.recurring,
    goal:
      typeof record.goal === "boolean"
        ? record.goal
        : DEFAULT_NOTIFICATION_PREFERENCES.goal,
    cashflow:
      typeof record.cashflow === "boolean"
        ? record.cashflow
        : DEFAULT_NOTIFICATION_PREFERENCES.cashflow,
    browser:
      typeof record.browser === "boolean"
        ? record.browser
        : DEFAULT_NOTIFICATION_PREFERENCES.browser,
  };
}

export function readNotificationPreferences(): NotificationPreferences {
  return normalizeNotificationPreferences(readJson(PREFS_KEY, null));
}

export function saveNotificationPreferences(prefs: NotificationPreferences) {
  writeJson(PREFS_KEY, prefs);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(NOTIFICATION_PREFS_EVENT));
  }
}

export function isAlertKindEnabled(
  kind: AlertKind,
  prefs: NotificationPreferences,
) {
  return prefs[kind] !== false;
}

export function filterAlertsByPreferences(
  alerts: SpendingAlert[],
  prefs: NotificationPreferences,
) {
  return alerts.filter((alert) => isAlertKindEnabled(alert.kind, prefs));
}

export function readReadAlertIds(): string[] {
  return stringArray(readJson<unknown>(READ_KEY, [])).slice(0, MAX_READ);
}

export function markAlertsRead(ids: string[]) {
  if (!storageAvailable() || ids.length === 0) return;

  const next = [...new Set([...ids, ...readReadAlertIds()])].slice(0, MAX_READ);
  writeJson(READ_KEY, next);
  window.dispatchEvent(new Event(NOTIFICATION_READ_EVENT));
}

export function clearReadAlerts() {
  writeJson(READ_KEY, []);

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(NOTIFICATION_READ_EVENT));
  }
}

export function readNotifiedAlertIds(): string[] {
  return stringArray(readJson<unknown>(NOTIFIED_KEY, [])).slice(0, MAX_READ);
}

export function markAlertsNotified(ids: string[]) {
  if (!storageAvailable() || ids.length === 0) return;

  const next = [...new Set([...ids, ...readNotifiedAlertIds()])].slice(
    0,
    MAX_READ,
  );
  writeJson(NOTIFIED_KEY, next);
}
