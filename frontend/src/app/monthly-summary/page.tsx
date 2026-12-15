import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Landmark,
  PiggyBank,
  ReceiptText,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { Shell } from "@/components/spendwise/shell";
import { PrintReportButton } from "./print-report-button";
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
import { getMonthlySummaryData } from "@/lib/data/monthly-summary";
import { formatMoney } from "@/lib/finance";

type PageProps = {
  searchParams: Promise<{ month?: string | string[] }>;
};

function signedPercent(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "No prior data";
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function Highlight({
  icon,
  label,
  value,
  note,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div
      className="flex items-center gap-3 rounded-xl p-3"
      style={{ background: "var(--bg)" }}
    >
      <span
        className="grid size-9 shrink-0 place-items-center rounded-lg"
        style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs sw-muted">{label}</span>
        <span className="block truncate font-semibold">{value}</span>
        <span className="block truncate text-xs sw-muted">{note}</span>
      </span>
    </div>
  );
}

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const requested = Array.isArray(params.month) ? params.month[0] : params.month;
  const data = await getMonthlySummaryData(requested);

  const changeText =
    data.previous.change == null
      ? ""
      : `, ${data.previous.change >= 0 ? "up" : "down"} ${Math.abs(
          data.previous.change,
        ).toFixed(1)}% from ${data.previousMonthLabel}`;
  const review = data.expenseCount
    ? `${data.monthLabel} in review: you spent ${formatMoney(
        data.totalSpent,
        data.currency,
      )} across ${data.expenseCount} expense${
        data.expenseCount === 1 ? "" : "s"
      }${changeText}. ${
        data.topCategory
          ? `${data.topCategory.emoji} ${data.topCategory.name} led the way at ${Math.round(
              data.topCategory.percentage,
            )}% of spending.`
          : ""
      } You had spending on ${data.daysWithSpending} of ${
        data.daysInMonth
      } days.`
    : `No expenses recorded in ${data.monthLabel} yet. Add a transaction to start your monthly review.`;

  const comparisonMax = Math.max(
    data.totalSpent,
    data.previous.totalSpent,
    1,
  );
  const spentShareOfIncome =
    data.monthlyIncome > 0 ? (data.totalSpent / data.monthlyIncome) * 100 : 0;
  const monthHref = (month: string) => `/monthly-summary?month=${month}`;
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <Shell
      title="Monthly Summary"
      subtitle={`A concise review of your money in ${data.monthLabel}.`}
      user={{ name: data.user.name, email: data.user.email }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl p-2"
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
            <div className="text-xs sw-muted">Monthly review</div>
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
        <PrintReportButton />
      </div>

      <div
        className="sw-card sw-card-lift mb-4 flex gap-3 p-5"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--brand) 12%, var(--panel)), var(--panel))",
        }}
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl"
          style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
        >
          <Sparkles size={19} />
        </span>
        <div>
          <p className="text-sm font-bold">{data.user.name}&apos;s month in review</p>
          <p className="mt-1 text-sm leading-7 sw-muted">{review}</p>
        </div>
      </div>

      <div className="sw-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Metric
          label="Total spent"
          value={formatMoney(data.totalSpent, data.currency)}
          note={`${data.expenseCount} expense${data.expenseCount === 1 ? "" : "s"}`}
          icon={<Wallet size={17} />}
        />
        <Metric
          label="Transactions"
          value={String(data.transactionCount)}
          note={`${data.incomeCount} income entr${data.incomeCount === 1 ? "y" : "ies"}`}
          icon={<ReceiptText size={17} />}
        />
        <Metric
          label="Average expense"
          value={formatMoney(data.averageExpense, data.currency)}
          note="per expense"
          icon={<TrendingUp size={17} />}
        />
        <Metric
          label="Top category"
          value={data.topCategory?.name ?? "—"}
          note={
            data.topCategory
              ? `${Math.round(data.topCategory.percentage)}% of spending`
              : "No spending yet"
          }
          icon={<Target size={17} />}
        />
        <Metric
          label="Budget left"
          value={
            data.budget > 0
              ? formatMoney(Math.abs(data.budgetLeft), data.currency)
              : "—"
          }
          note={data.budget > 0 ? `of ${formatMoney(data.budget, data.currency)}` : "No budget set"}
          good={data.budget <= 0 || data.budgetLeft >= 0}
          icon={<PiggyBank size={17} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <Section title="Budget performance">
          <div className="flex items-center gap-5">
            <Ring
              value={data.budgetPercentage}
              color={data.budgetPercentage > 100 ? "var(--danger)" : "var(--brand)"}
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
          {data.categoryBudgets.length > 0 && (
            <div className="mt-5 space-y-3 border-t pt-4" style={{ borderColor: "var(--line)" }}>
              <p className="text-xs font-semibold sw-muted">Category budgets</p>
              {data.categoryBudgets.map((item) => (
                <div key={item.name}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">
                      {item.emoji} {item.name}
                    </span>
                    <span className="sw-muted">
                      {formatMoney(item.spent, data.currency)} /{" "}
                      {formatMoney(item.budget, data.currency)}
                    </span>
                  </div>
                  <Progress
                    value={item.percentage}
                    color={item.percentage > 100 ? "var(--danger)" : item.color}
                  />
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section
          title="Previous month comparison"
          action={
            <span
              className="rounded-lg px-2 py-1 text-xs font-bold"
              style={{
                color:
                  data.previous.change == null
                    ? "var(--muted)"
                    : data.previous.change > 0
                      ? "var(--danger)"
                      : "var(--brand)",
                background:
                  data.previous.change == null
                    ? "var(--bg)"
                    : data.previous.change > 0
                      ? "color-mix(in srgb, var(--danger) 12%, transparent)"
                      : "var(--brand-soft)",
              }}
            >
              {signedPercent(data.previous.change)}
            </span>
          }
        >
          <div className="space-y-4">
            {[
              { label: data.monthLabel, amount: data.totalSpent },
              { label: data.previousMonthLabel, amount: data.previous.totalSpent },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="sw-muted">{row.label}</span>
                  <span className="font-bold">
                    {formatMoney(row.amount, data.currency)}
                  </span>
                </div>
                <Progress value={(row.amount / comparisonMax) * 100} />
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-xl p-3 text-sm leading-6" style={{ background: "var(--bg)" }}>
            {data.previous.biggestIncrease
              ? `${data.previous.biggestIncrease.name} grew by ${formatMoney(
                  data.previous.biggestIncrease.delta,
                  data.currency,
                )} and drove most of the month-over-month change.`
              : data.previous.totalSpent > 0
                ? "No category increased versus last month. Nice work keeping spending in check."
                : "No previous month data to compare yet."}
          </p>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Top spending categories">
          {data.categories.length === 0 ? (
            <EmptyState
              title="No categories yet"
              description="Expenses you add will be grouped by category here."
            />
          ) : (
            <ol className="space-y-4">
              {data.categories.slice(0, 5).map((category, index) => (
                <li key={category.name}>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold">
                      <span className="mr-2">{medals[index] ?? index + 1}</span>
                      {category.emoji} {category.name}
                      <span className="ml-2 text-xs sw-muted">
                        {Math.round(category.percentage)}%
                      </span>
                    </span>
                    <span className="flex items-center gap-2 font-bold">
                      {formatMoney(category.amount, data.currency)}
                      {category.change != null && (
                        <span
                          className="text-xs"
                          style={{
                            color:
                              category.change > 0 ? "var(--danger)" : "var(--brand)",
                          }}
                        >
                          {signedPercent(category.change)}
                        </span>
                      )}
                    </span>
                  </div>
                  <Progress value={category.percentage} color={category.color} />
                </li>
              ))}
            </ol>
          )}
        </Section>

        <Section title="Income & savings">
          <div className="grid grid-cols-2 gap-3">
            {[
              {
                label: "Income",
                value: formatMoney(data.monthlyIncome, data.currency),
                icon: <Landmark size={15} />,
              },
              {
                label: "Net saved",
                value: formatMoney(data.netSaved, data.currency),
                icon: <PiggyBank size={15} />,
              },
            ].map((item) => (
              <div key={item.label} className="rounded-xl p-3" style={{ background: "var(--bg)" }}>
                <span className="flex items-center gap-2 text-xs sw-muted">
                  {item.icon}
                  {item.label}
                </span>
                <span
                  className="mt-1 block text-lg font-bold"
                  style={{
                    color:
                      item.label === "Net saved" && data.netSaved < 0
                        ? "var(--danger)"
                        : "var(--text)",
                  }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="sw-muted">Spent share of income</span>
              <span className="font-semibold">{Math.round(spentShareOfIncome)}%</span>
            </div>
            <Progress value={spentShareOfIncome} color="var(--warn)" />
            <p className="mt-2 text-xs sw-muted">
              {data.savingsRate == null
                ? "Add income to calculate your savings rate."
                : `${Math.round(data.savingsRate)}% savings rate this month.`}
            </p>
          </div>
          <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--line)" }}>
            <p className="mb-2 text-xs font-semibold sw-muted">Income sources</p>
            {data.incomeSources.length === 0 ? (
              <p className="text-sm sw-muted">No income recorded this month.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.incomeSources.map((source) => (
                  <li key={source.name} className="flex items-center justify-between gap-2">
                    <span className="truncate">{source.name}</span>
                    <span className="font-bold">
                      {formatMoney(source.amount, data.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Daily spending">
          <Bars values={data.dailyTotals} currency={data.currency} />
          <p className="mt-2 text-xs sw-muted">
            {data.busiestDay
              ? `${data.busiestDay.label} was your biggest spending day at ${formatMoney(
                  data.busiestDay.amount,
                  data.currency,
                )}.`
              : "No daily spending to chart yet."}
          </p>
        </Section>

        <Section title="Month highlights">
          <div className="space-y-3">
            {data.largestExpense && (
              <Highlight
                icon={<ReceiptText size={17} />}
                label="Largest expense"
                value={data.largestExpense.name}
                note={`${formatMoney(
                  Number(data.largestExpense.amount),
                  data.currency,
                )} · ${data.largestExpense.category}`}
              />
            )}
            {data.largestIncome && (
              <Highlight
                icon={<Landmark size={17} />}
                label="Largest income"
                value={data.largestIncome.name}
                note={formatMoney(Number(data.largestIncome.amount), data.currency)}
              />
            )}
            {data.frequentMerchant && (
              <Highlight
                icon={<Wallet size={17} />}
                label="Most frequent merchant"
                value={data.frequentMerchant.name}
                note={`${data.frequentMerchant.count} payment${
                  data.frequentMerchant.count === 1 ? "" : "s"
                } · ${formatMoney(data.frequentMerchant.amount, data.currency)}`}
              />
            )}
            {data.goalContributions.count > 0 && (
              <Highlight
                icon={<Target size={17} />}
                label="Goal contributions"
                value={
                  data.goalContributions.topGoal
                    ? `${data.goalContributions.topGoal.emoji} ${data.goalContributions.topGoal.name}`
                    : `${data.goalContributions.count} contribution${
                        data.goalContributions.count === 1 ? "" : "s"
                      }`
                }
                note={`${formatMoney(
                  data.goalContributions.total,
                  data.currency,
                )} saved toward goals`}
              />
            )}
            {!data.largestExpense &&
              !data.largestIncome &&
              !data.frequentMerchant &&
              data.goalContributions.count === 0 && (
                <EmptyState
                  title="Nothing to highlight yet"
                  description="Add transactions and goal contributions to build your review."
                />
              )}
          </div>
        </Section>
      </div>

      <div className="mt-4">
        <Section
          title="Recent activity"
          action={<CalendarDays size={16} className="sw-muted" />}
        >
          <TransactionRows transactions={data.recent} currency={data.currency} />
        </Section>
      </div>
    </Shell>
  );
}
