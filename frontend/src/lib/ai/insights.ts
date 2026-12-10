import { formatMoney } from "@/lib/finance";

export type ProactiveInsight = {
  id: string;
  title: string;
  body: string;
  href: string;
};

export type InsightSeed = {
  currency: string;
  budget: number;
  budgetUsedPercent: number | null;
  budgetLeft: number;
  categories: Array<{ name: string; amount: number; percentage: number }>;
  upcomingBills: Array<{ name: string; amount: number; daysUntil: number }>;
  netCashFlow: number;
};

/**
 * Deterministic, grounded insights derived only from numbers the app already
 * shows. No model call and no writes, so this is safe to render anywhere.
 */
export function deriveProactiveInsights(seed: InsightSeed): ProactiveInsight[] {
  const insights: ProactiveInsight[] = [];
  const money = (value: number) => formatMoney(value, seed.currency);

  if (seed.budget > 0 && seed.budgetUsedPercent != null) {
    if (seed.budgetUsedPercent >= 100) {
      insights.push({
        id: "budget-over",
        title: "Budget exceeded",
        body: `You've used ${Math.round(seed.budgetUsedPercent)}% of your monthly budget. Review recent spending before adding discretionary purchases.`,
        href: "/budgets",
      });
    } else if (seed.budgetUsedPercent >= 80) {
      insights.push({
        id: "budget-tight",
        title: "Budget getting tight",
        body: `You've used ${Math.round(seed.budgetUsedPercent)}% of your budget with ${money(Math.max(seed.budgetLeft, 0))} left.`,
        href: "/budgets",
      });
    }
  }

  const top = seed.categories[0];
  if (top) {
    insights.push({
      id: "top-category",
      title: `${top.name} is your top category`,
      body: `${money(top.amount)} this month (${Math.round(top.percentage)}% of spending). Small cuts here have the biggest effect.`,
      href: "/analytics",
    });
  }

  if (seed.upcomingBills.length > 0) {
    const next = seed.upcomingBills[0];
    insights.push({
      id: "upcoming-bill",
      title: "Upcoming bill",
      body: `${next.name} is ${
        next.daysUntil <= 0
          ? "due now"
          : `due in ${next.daysUntil} day${next.daysUntil === 1 ? "" : "s"}`
      } for ${money(next.amount)}.`,
      href: "/bills",
    });
  }

  if (seed.netCashFlow < 0) {
    insights.push({
      id: "negative-cash-flow",
      title: "Cash flow is negative",
      body: `Spending is ${money(Math.abs(seed.netCashFlow))} above income this month. Check recent expenses and recurring commitments.`,
      href: "/transactions",
    });
  }

  return insights.slice(0, 3);
}
