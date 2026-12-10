import Link from "next/link";
import { ArrowUpRight, Lightbulb, Sparkles } from "lucide-react";

import { Section } from "@/components/spendwise/ui";
import { deriveProactiveInsights } from "@/lib/ai/insights";
import type { DashboardData } from "@/lib/data/dashboard";

export function AiInsightsCard({ data }: { data: DashboardData }) {
  const insights = deriveProactiveInsights({
    currency: data.currency,
    budget: data.budget,
    budgetUsedPercent: data.budget > 0 ? data.budgetPercentage : null,
    budgetLeft: data.budgetLeft,
    categories: data.categories,
    upcomingBills: data.upcomingBills.map((bill) => ({
      name: bill.name,
      amount: bill.amount,
      daysUntil: bill.days,
    })),
    netCashFlow: data.netCashFlow,
  });

  return (
    <Section
      title="AI insights"
      action={
        <Link
          href="/ai"
          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
          style={{ color: "var(--ai)" }}
        >
          Ask AI
          <ArrowUpRight size={13} />
        </Link>
      }
    >
      {insights.length > 0 ? (
        <div className="space-y-2">
          {insights.map((insight) => (
            <Link
              key={insight.id}
              href={insight.href}
              className="flex items-start gap-3 rounded-xl p-3 transition hover:brightness-95"
              style={{ background: "var(--bg)" }}
            >
              <Sparkles
                size={16}
                className="mt-0.5 shrink-0"
                style={{ color: "var(--ai)" }}
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">
                  {insight.title}
                </span>
                <span className="block text-xs sw-muted">{insight.body}</span>
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div
          className="flex items-center gap-3 rounded-xl p-3"
          style={{ background: "var(--bg)" }}
        >
          <Lightbulb size={18} style={{ color: "var(--ai)" }} />
          <p className="text-sm sw-muted">
            Add spending, budgets or bills to unlock personalized insights.
          </p>
        </div>
      )}
    </Section>
  );
}
