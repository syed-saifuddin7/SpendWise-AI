"use client";

import { useSyncExternalStore } from "react";

import {
  DASHBOARD_LAYOUT_EVENT,
  DEFAULT_DASHBOARD_LAYOUT,
  moveDashboardCard,
  readDashboardLayout,
  saveDashboardLayout,
  toggleDashboardCard,
  type DashboardCardId,
  type DashboardLayout,
} from "@/lib/dashboard-layout";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(DASHBOARD_LAYOUT_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(DASHBOARD_LAYOUT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// Snapshots must keep the same reference while the stored value is unchanged,
// otherwise useSyncExternalStore re-renders forever.
let layoutRaw = "";
let layoutValue: DashboardLayout = DEFAULT_DASHBOARD_LAYOUT;

function getSnapshot(): DashboardLayout {
  const next = readDashboardLayout();
  const raw = JSON.stringify(next);

  if (raw !== layoutRaw) {
    layoutRaw = raw;
    layoutValue = next;
  }

  return layoutValue;
}

function getServerSnapshot(): DashboardLayout {
  return DEFAULT_DASHBOARD_LAYOUT;
}

export function useDashboardLayout() {
  const layout = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  function move(id: DashboardCardId, direction: -1 | 1) {
    saveDashboardLayout(moveDashboardCard(readDashboardLayout(), id, direction));
  }

  function toggle(id: DashboardCardId) {
    saveDashboardLayout(toggleDashboardCard(readDashboardLayout(), id));
  }

  function reset() {
    saveDashboardLayout(DEFAULT_DASHBOARD_LAYOUT);
  }

  return { layout, move, toggle, reset };
}
