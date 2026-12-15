import Link from "next/link";
import { Pencil, Plus } from "lucide-react";

import { EmptyState, Metric, Section } from "@/components/spendwise/ui";
import { formatMoney } from "@/lib/finance";
import { dueLabel } from "@/lib/recurring";
import type { RecurringItem } from "@/lib/data/recurring";
import type { BillsData } from "@/lib/data/bills";

import { RecurringToggleForm } from "../recurring/recurring-forms";

function BillRows({
  items,
  currency,
}: {
  items: RecurringItem[];
  currency: string;
}) {
  if (!items.length) {
    return (
      <EmptyState
        title="Nothing here yet"
        description="Add a recurring plan to see it in this list."
      />
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center gap-3 rounded-xl p-3"
          style={{ background: "var(--bg)" }}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg text-lg">
            {item.emoji}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{item.name}</span>
            <span className="block text-xs sw-muted">
              {item.cadence} · {dueLabel(item.daysUntilNext)}
            </span>
          </span>
          <span className="text-right">
            <span className="block font-bold">
              {formatMoney(item.amount, currency)}
            </span>
            <span className="block text-xs sw-muted">
              {formatMoney(item.monthlyAmount, currency)}/mo
            </span>
          </span>
          <Link
            href={`/recurring?edit=${item.id}`}
            aria-label={`Edit ${item.name}`}
            className="grid size-8 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Pencil size={15} />
          </Link>
          <RecurringToggleForm item={item} />
        </div>
      ))}
    </div>
  );
}

export function BillsView({ data }: { data: BillsData }) {
  return (
    <div className="sw-stagger">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Monthly subscriptions"
          value={formatMoney(data.monthlySubscriptionTotal, data.currency)}
          note={`${data.activeSubscriptionCount} active`}
        />
        <Metric
          label="Annual subscription cost"
          value={formatMoney(data.annualSubscriptionTotal, data.currency)}
          note="at current cadence"
        />
        <Metric
          label="Upcoming in 7 days"
          value={formatMoney(data.upcomingIn7DaysTotal, data.currency)}
          note={`${data.upcomingIn7DaysCount} payment${data.upcomingIn7DaysCount === 1 ? "" : "s"}`}
        />
        <Metric
          label="Other recurring bills"
          value={formatMoney(
            data.bills.reduce((total, item) => total + item.monthlyAmount, 0),
            data.currency,
          )}
          note={`${data.activeBillCount} active`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section
          title="Subscriptions"
          action={
            <Link
              href="/recurring?add=1"
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
              style={{ color: "var(--brand)" }}
            >
              <Plus size={14} />
              Add plan
            </Link>
          }
        >
          <BillRows items={data.subscriptions} currency={data.currency} />
        </Section>

        <Section title="Other recurring bills">
          <BillRows items={data.bills} currency={data.currency} />
        </Section>
      </div>

      <p className="mt-4 text-xs sw-muted">
        SpendWise groups recurring expense plans by name — service-like names
        land in Subscriptions, everything else stays a bill. Edit or pause any
        plan on the{" "}
        <Link href="/recurring" className="font-semibold hover:underline">
          Recurring page
        </Link>
        .
      </p>
    </div>
  );
}
