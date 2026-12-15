"use client";

import { useSyncExternalStore } from "react";

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_PREFS_EVENT,
  NOTIFICATION_READ_EVENT,
  readNotificationPreferences,
  readReadAlertIds,
  saveNotificationPreferences,
  type NotificationPreferences,
} from "@/lib/notifications";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(NOTIFICATION_PREFS_EVENT, callback);
  window.addEventListener(NOTIFICATION_READ_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(NOTIFICATION_PREFS_EVENT, callback);
    window.removeEventListener(NOTIFICATION_READ_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// Snapshots must keep the same reference while the stored value is unchanged,
// otherwise useSyncExternalStore re-renders forever.
let prefsRaw = "";
let prefsValue: NotificationPreferences = DEFAULT_NOTIFICATION_PREFERENCES;

function getPrefsSnapshot(): NotificationPreferences {
  const next = readNotificationPreferences();
  const raw = JSON.stringify(next);

  if (raw !== prefsRaw) {
    prefsRaw = raw;
    prefsValue = next;
  }

  return prefsValue;
}

function getPrefsServerSnapshot(): NotificationPreferences {
  return DEFAULT_NOTIFICATION_PREFERENCES;
}

const EMPTY_READS: string[] = [];
let readsRaw = "";
let readsValue: string[] = EMPTY_READS;

function getReadsSnapshot(): string[] {
  const next = readReadAlertIds();
  const raw = next.join("\u0000");

  if (raw !== readsRaw) {
    readsRaw = raw;
    readsValue = next;
  }

  return readsValue;
}

function getReadsServerSnapshot(): string[] {
  return EMPTY_READS;
}

/** Preferences are per-device and persist in localStorage; no schema change. */
export function useNotificationPreferences() {
  const prefs = useSyncExternalStore(
    subscribe,
    getPrefsSnapshot,
    getPrefsServerSnapshot,
  );

  function update(patch: Partial<NotificationPreferences>) {
    saveNotificationPreferences({
      ...readNotificationPreferences(),
      ...patch,
    });
  }

  return { prefs, update };
}

export function useReadAlerts() {
  return useSyncExternalStore(
    subscribe,
    getReadsSnapshot,
    getReadsServerSnapshot,
  );
}
