import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Landmark,
  PiggyBank,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { Shell } from "@/components/spendwise/shell";
import {
  Bars,
  EmptyState,
  Metric,
  Progress,
  Ring,
  Section,
  TransactionRows,
} from "@/components/spendwise/ui";
import { monthLabel } from "@/lib/dates";
import { getAnalyticsData } from "@/lib/data/analytics";
import { formatMoney } from "@/lib/finance";

type PageProps = {
  searchParams: Promise<{ month?: string | string[] }>;
};

function signedPercent(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "No prior data";
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function change(current: number, previous: number) {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

function CashFlowChart({
  trend,
  currency,
}: {
  trend: Array<{ monthKey: string; label: string; income: number; expense: number }>;
  currency: string;
}) {
  const max = Math.max(
    1,
    ...trend.flatMap((item) => [item.income, item.expense]),
  );

  return (
    <div>
      <div className="flex h-44 items-end gap-2 sm:gap-4">
        {trend.map((item) => (
          <div
            key={item.monthKey}
            className="flex h-full flex-1 flex-col justify-end gap-2"
          >
            <div className="flex h-full items-end justify-center gap-1">
              <div
                className="sw-bar w-2 max-w-[45%] rounded-t-md sm:w-4"
                title={`Income: ${formatMoney(item.income, currency)}`}
                style={{
                  height: `${(item.income / max) * 100}%`,
                  minHeight: item.income > 0 ? 4 : 0,
                  background: "var(--brand)",
                }}
              />
              <div
                className="sw-bar w-2 max-w-[45%] rounded-t-md sm:w-4"
                title={`Expense: ${formatMoney(item.expense, currency)}`}
                style={{
                  height: `${(item.expense / max) * 100}%`,
                  minHeight: item.expense > 0 ? 4 : 0,
                  background: "color-mix(in srgb, var(--ai) 75%, var(--warn))",
                }}
              />
            </div>
            <span className="text-center text-[11px] sw-muted">
              {item.label}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs sw-muted">
        <span className="flex items-center gap-2">
          <span
            className="inline-block size-2.5 rounded-sm"
            style={{ background: "var(--brand)" }}
          />
          Income
        </span>
        <span className="flex items-center gap-2">
          <span
            className="inline-block size-2.5 rounded-sm"
            style={{
              background: "color-mix(in srgb, var(--ai) 75%, var(--warn))",
            }}
          />
          Expenses
        </span>
      </div>
    </div>
  );
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const requested = Array.isArray(params.month) ? params.month[0] : params.month;
  const data = await getAnalyticsData(requested);

  const spendChange = change(data.totalSpent, data.previous.totalSpent);
  const incomeChange = change(data.monthlyIncome, data.previous.monthlyIncome);
  const netChange = change(data.netCashFlow, data.previous.netCashFlow);
  const topCategory = data.categories[0];
  const monthHref = (month: string) => `/analytics?month=${month}`;

  const insight = data.expenseCount
    ? `${topCategory?.name ?? "Your top category"} is ${
        topCategory ? Math.round(topCategory.percentage) : 0
      }% of ${data.monthLabel} spending. You are averaging ${formatMoney(
        data.dailyAverage,
        data.currency,
      )} a day across ${data.expenseCount} expense${
        data.expenseCount === 1 ? "" : "s"
      }.`
    : `No expenses recorded in ${data.monthLabel} yet. Add a transaction to start seeing patterns.`;

  return (
    <Shell
      title="Analytics"
      subtitle={`A clearer picture of your money in ${data.monthLabel}.`}
      user={{ name: data.user.name, email: data.user.email }}
    >
      <div
        className="mb-4 flex items-center justify-between gap-3 rounded-2xl p-2"
        style={{ background: "var(--panel)", border: "1px solid var(--line)" }}
      >
        <Link
          href={monthHref(data.previousMonth)}
          scroll={false}
          aria-label={`Previous month (${monthLabel(data.previousMonth)})`}
          className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
        >
          <ChevronLeft size={17} />
        </Link>
        <div className="text-center">
          <div className="font-bold">{data.monthLabel}</div>
          <div className="text-xs sw-muted">Month over month analytics</div>
        </div>
        {data.nextDisabled ? (
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-lg opacity-30"
          >
            <ChevronRight size={17} />
          </span>
        ) : (
          <Link
            href={monthHref(data.nextMonth)}
            scroll={false}
            aria-label={`Next month (${monthLabel(data.nextMonth)})`}
            className="grid size-9 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ChevronRight size={17} />
          </Link>
        )}
      </div>

      <div className="sw-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Total spent"
          value={formatMoney(data.totalSpent, data.currency)}
          note={`${data.expenseCount} expense${data.expenseCount === 1 ? "" : "s"}`}
          icon={<Wallet size={17} />}
        />
        <Metric
          label="Income"
          value={formatMoney(data.monthlyIncome, data.currency)}
          note={`${data.incomeCount} income entr${data.incomeCount === 1 ? "y" : "ies"}`}
          icon={<Landmark size={17} />}
        />
        <Metric
          label="Net cash flow"
          value={formatMoney(data.netCashFlow, data.currency)}
          note={`${Math.round(data.savingsRate ?? 0)}% savings rate`}
          good={data.netCashFlow >= 0}
          icon={<TrendingUp size={17} />}
        />
        <Metric
          label="Daily average"
          value={formatMoney(data.dailyAverage, data.currency)}
          note={`${data.daysInMonth} days in month`}
          icon={<ReceiptText size={17} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Section title="Spending rhythm" className="lg:col-span-2">
          <Bars values={data.dailyTotals} currency={data.currency} />
          <p className="mt-2 text-xs sw-muted">
            Daily expenses from day 1 to {data.daysInMonth}. Hover a bar for the
            exact amount.
          </p>
        </Section>
        <Section title="Budget pulse">
          <div className="flex items-center gap-5">
            <Ring
              value={data.budgetPercentage}
              ariaLabel={`${Math.round(data.budgetPercentage)}% of budget used`}
            >
              <span className="text-lg font-bold">
                {Math.round(data.budgetPercentage)}%
              </span>
            </Ring>
            <div className="min-w-0">
              <p className="font-semibold">
                {data.budget > 0
                  ? formatMoney(Math.abs(data.budgetLeft), data.currency)
                  : "No budget set"}
              </p>
              <p className="text-sm sw-muted">
                {data.budget > 0
                  ? data.budgetLeft >= 0
                    ? "left to spend this month"
                    : "over your monthly budget"
                  : "Add a budget to track your pace."}
              </p>
            </div>
          </div>
          <p className="mt-4 rounded-xl p-3 text-sm leading-6"
            style={{
              background: "color-mix(in srgb, var(--brand) 8%, transparent)",
              color: "var(--text)",
            }}
          >
            {insight}
          </p>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="6-month cash flow">
          <CashFlowChart trend={data.trend} currency={data.currency} />
        </Section>
        <Section title="Compared with last month">
          <div className="space-y-3">
            {[
              {
                label: "Spending",
                value: spendChange,
                good: (spendChange ?? 0) <= 0,
                icon: <Wallet size={15} />,
              },
              {
                label: "Income",
                value: incomeChange,
                good: (incomeChange ?? 0) >= 0,
                icon: <Landmark size={15} />,
              },
              {
                label: "Net cash flow",
                value: netChange,
                good: (netChange ?? 0) >= 0,
                icon: <PiggyBank size={15} />,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 rounded-xl p-3"
                style={{ background: "var(--bg)" }}
              >
                <span className="flex items-center gap-2 text-sm sw-muted">
                  {item.icon}
                  {item.label}
                </span>
                <span
                  className="flex items-center gap-1 font-bold"
                  style={{
                    color:
                      item.value == null
                        ? "var(--muted)"
                        : item.good
                          ? "var(--brand)"
                          : "var(--danger)",
                  }}
                >
                  {item.value != null &&
                    (item.value >= 0 ? (
                      <ArrowUpRight size={14} />
                    ) : (
                      <ArrowDownRight size={14} />
                    ))}
                  {signedPercent(item.value)}
                </span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Section title="Category breakdown">
          {data.categories.length === 0 ? (
            <EmptyState
              title="No category spending yet"
              description="Expenses you add will be grouped by category here."
            />
          ) : (
            <div className="space-y-4">
              {data.categories.map((category) => (
                <div key={category.name}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      {category.emoji} {category.name}
                      <span className="ml-2 text-xs sw-muted">
                        {Math.round(category.percentage)}%
                      </span>
                    </span>
                    <span className="font-bold">
                      {formatMoney(category.amount, data.currency)}
                      {category.change != null && (
                        <span
                          className="ml-2 text-xs"
                          style={{
                            color:
                              category.change > 0
                                ? "var(--danger)"
                                : "var(--brand)",
                          }}
                        >
                          {signedPercent(category.change)}
                        </span>
                      )}
                    </span>
                  </div>
                  <Progress value={category.percentage} color={category.color} />
                  {category.budget > 0 && (
                    <div className="mt-1 text-xs sw-muted">
                      {Math.round(category.budgetPercentage)}% of{" "}
                      {formatMoney(category.budget, data.currency)} category budget
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Section>
        <Section title="Top merchants">
          {data.merchants.length === 0 ? (
            <EmptyState
              title="No merchants yet"
              description="Your most frequent expenses will appear here."
            />
          ) : (
            <ol className="space-y-3 text-sm">
              {data.merchants.map((merchant, index) => (
                <li
                  key={merchant.name}
                  className="flex items-center gap-3 rounded-xl p-2"
                  style={{ background: "var(--bg)" }}
                >
                  <span className="grid size-7 place-items-center rounded-lg text-sm sw-muted">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {merchant.emoji} {merchant.name}
                    </span>
                    <span className="text-xs sw-muted">
                      {merchant.category} · {merchant.count} payment
                      {merchant.count === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="font-bold">
                    {formatMoney(merchant.amount, data.currency)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>
      </div>

      <div className="mt-4">
        <Section title="Recent activity">
          <TransactionRows transactions={data.recent} currency={data.currency} />
        </Section>
      </div>
    </Shell>
  );
}
