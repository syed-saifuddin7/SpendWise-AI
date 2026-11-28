import { daysUntil } from "@/lib/recurring";

export type AlertSeverity = "info" | "warning" | "danger";

export type AlertKind =
  | "budget"
  | "category"
  | "recurring"
  | "cashflow"
  | "goal";

export type SpendingAlert = {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  title: string;
  message: string;
  href: string;
  createdAt: string;
};

export type AlertInput = {
  monthKey: string;
  today: string;
  budget: number;
  totalSpent: number;
  categoryBudgets: Array<{
    name: string;
    spent: number;
    budget: number;
    percentage: number;
  }>;
  recurring: Array<{
    id: number;
    name: string;
    amount: number;
    nextRunDate: string;
    isActive: boolean;
    type: string | null;
  }>;
  goals: Array<{
    id: number;
    name: string;
    status: string;
    daysLeft: number | null;
  }>;
  monthlyIncome: number;
  netCashFlow: number;
};

const SEVERITY_ORDER: Record<AlertSeverity, number> = {
  danger: 0,
  warning: 1,
  info: 2,
};

/** Derived, read-only alerts. Nothing is stored, so there is no new RLS surface. */
export function evaluateAlerts(input: AlertInput): SpendingAlert[] {
  const alerts: SpendingAlert[] = [];
  const month = input.monthKey;

  if (input.budget > 0) {
    const used = (input.totalSpent / input.budget) * 100;
    if (used >= 100) {
      alerts.push({
        id: `budget:overall:${month}`,
        kind: "budget",
        severity: "danger",
        title: "Monthly budget exceeded",
        message: `You have spent ${Math.round(used)}% of this month's budget.`,
        href: "/budgets",
        createdAt: input.today,
      });
    } else if (used >= 80) {
      alerts.push({
        id: `budget:near:${month}`,
        kind: "budget",
        severity: "warning",
        title: "Approaching your budget",
        message: `${Math.round(used)}% of this month's budget is already spent.`,
        href: "/budgets",
        createdAt: input.today,
      });
    }
  }

  for (const category of input.categoryBudgets) {
    if (category.percentage >= 100) {
      alerts.push({
        id: `category:over:${category.name}:${month}`,
        kind: "category",
        severity: "danger",
        title: `${category.name} over budget`,
        message: `Category spending has reached ${Math.round(category.percentage)}% of its limit.`,
        href: "/budgets",
        createdAt: input.today,
      });
    } else if (category.percentage >= 80) {
      alerts.push({
        id: `category:near:${category.name}:${month}`,
        kind: "category",
        severity: "warning",
        title: `${category.name} nearing its limit`,
        message: `${Math.round(category.percentage)}% of the category budget is used.`,
        href: "/budgets",
        createdAt: input.today,
      });
    }
  }

  for (const plan of input.recurring) {
    if (!plan.isActive || plan.type === "income" || !plan.nextRunDate) continue;
    const days = daysUntil(plan.nextRunDate, input.today);

    if (days < 0) {
      alerts.push({
        id: `recurring:overdue:${plan.id}`,
        kind: "recurring",
        severity: "danger",
        title: `${plan.name} is overdue`,
        message: `This payment was due ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago.`,
        href: "/recurring",
        createdAt: input.today,
      });
    } else if (days <= 3) {
      alerts.push({
        id: `recurring:due:${plan.id}`,
        kind: "recurring",
        severity: "warning",
        title: `${plan.name} due soon`,
        message: days === 0 ? "This payment is due today." : `Due in ${days} day${days === 1 ? "" : "s"}.`,
        href: "/calendar",
        createdAt: input.today,
      });
    }
  }

  if (input.monthlyIncome > 0 && input.netCashFlow < 0) {
    alerts.push({
      id: `cashflow:${month}`,
      kind: "cashflow",
      severity: "warning",
      title: "Spending is ahead of income",
      message: "Your expenses this month have passed your recorded income.",
      href: "/analytics",
      createdAt: input.today,
    });
  }

  for (const goal of input.goals) {
    if (goal.status === "overdue" || goal.status === "behind") {
      alerts.push({
        id: `goal:${goal.id}`,
        kind: "goal",
        severity: "warning",
        title: `${goal.name} needs attention`,
        message:
          goal.status === "overdue"
            ? "The target date has passed and the goal is not complete."
            : "Current pace is behind the target date.",
        href: "/goals",
        createdAt: input.today,
      });
    }
  }

  const seen = new Set<string>();
  return alerts
    .filter((alert) => {
      if (seen.has(alert.id)) return false;
      seen.add(alert.id);
      return true;
    })
    .sort(
      (a, b) =>
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
        a.id.localeCompare(b.id),
    );
}
