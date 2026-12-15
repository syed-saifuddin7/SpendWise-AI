export type DashboardCardId =
  | "metrics"
  | "alerts"
  | "charts"
  | "budget"
  | "recent"
  | "goals";

export type DashboardLayout = {
  hidden: DashboardCardId[];
  order: DashboardCardId[];
};

export type DashboardCard = {
  id: DashboardCardId;
  label: string;
  description: string;
};

export const DASHBOARD_CARDS: DashboardCard[] = [
  {
    id: "metrics",
    label: "Key metrics",
    description: "Balance, spending, income, cash flow and budget remaining.",
  },
  {
    id: "alerts",
    label: "Alerts & AI insights",
    description: "Budget, bill and goal alerts next to your AI summary.",
  },
  {
    id: "charts",
    label: "Daily spending & insight",
    description: "The month's daily chart and the standout spending insight.",
  },
  {
    id: "budget",
    label: "Budget & health",
    description: "Monthly budget progress, category budgets and health score.",
  },
  {
    id: "recent",
    label: "Recent activity",
    description: "Recent transactions, upcoming bills and top categories.",
  },
  {
    id: "goals",
    label: "Savings goals",
    description: "Progress across your active savings goals.",
  },
];

export const DASHBOARD_CARD_IDS = DASHBOARD_CARDS.map((card) => card.id);

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayout = {
  hidden: [],
  order: [...DASHBOARD_CARD_IDS],
};

export const DASHBOARD_LAYOUT_KEY = "spendwise:dashboard-layout:v1";
export const DASHBOARD_LAYOUT_EVENT = "spendwise:dashboard-layout-changed";

function isCardId(value: unknown): value is DashboardCardId {
  return DASHBOARD_CARD_IDS.includes(value as DashboardCardId);
}

export function normalizeDashboardLayout(value: unknown): DashboardLayout {
  const record =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  const storedOrder = Array.isArray(record.order)
    ? record.order.filter(isCardId)
    : [];
  const order = [...new Set(storedOrder), ...DASHBOARD_CARD_IDS].slice(
    0,
    DASHBOARD_CARD_IDS.length,
  );

  const hidden = Array.isArray(record.hidden)
    ? [...new Set(record.hidden.filter(isCardId))]
    : [];

  // Never let a corrupted preference hide everything.
  if (hidden.length >= DASHBOARD_CARD_IDS.length) {
    return DEFAULT_DASHBOARD_LAYOUT;
  }

  return { order, hidden };
}

export function readDashboardLayout(): DashboardLayout {
  if (typeof window === "undefined") return DEFAULT_DASHBOARD_LAYOUT;

  try {
    const raw = window.localStorage.getItem(DASHBOARD_LAYOUT_KEY);
    return raw
      ? normalizeDashboardLayout(JSON.parse(raw))
      : DEFAULT_DASHBOARD_LAYOUT;
  } catch {
    return DEFAULT_DASHBOARD_LAYOUT;
  }
}

export function saveDashboardLayout(layout: DashboardLayout) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      DASHBOARD_LAYOUT_KEY,
      JSON.stringify(normalizeDashboardLayout(layout)),
    );
  } catch {
    // Private mode or full storage — the layout stays in memory this session.
  }

  window.dispatchEvent(new Event(DASHBOARD_LAYOUT_EVENT));
}

export function moveDashboardCard(
  layout: DashboardLayout,
  id: DashboardCardId,
  direction: -1 | 1,
): DashboardLayout {
  const index = layout.order.indexOf(id);
  const next = index + direction;

  if (index < 0 || next < 0 || next >= layout.order.length) return layout;

  const order = [...layout.order];
  order.splice(index, 1);
  order.splice(next, 0, id);

  return { ...layout, order };
}

export function toggleDashboardCard(
  layout: DashboardLayout,
  id: DashboardCardId,
): DashboardLayout {
  const hidden = layout.hidden.includes(id)
    ? layout.hidden.filter((item) => item !== id)
    : [...layout.hidden, id];

  return normalizeDashboardLayout({ ...layout, hidden });
}
