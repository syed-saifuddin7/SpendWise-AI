import {
  ArrowDownRight,
  ArrowLeftRight,
  CalendarClock,
  Landmark,
  Plus,
  Search,
  Sparkles,
  Target,
  TrendingDown,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import {
  Bars,
  Metric,
  Progress,
  Ring,
  Section,
  TransactionRows,
} from "@/components/spendwise/ui";
import { Shell } from "@/components/spendwise/shell";
import { categoryEmoji } from "@/lib/categories";
import { getDashboardData } from "@/lib/data/dashboard";
import { formatMoney } from "@/lib/finance";
import { dueLabel } from "@/lib/recurring";

import { AlertsCard } from "./alerts-card";
import { AiInsightsCard } from "./ai-insights-card";
import { DashboardCustomizer } from "./dashboard-customizer";
import { DashboardSlot } from "./dashboard-slot";

export default async function Page() {
  const data = await getDashboardData();

  const firstName = data.user.name.split(" ")[0] || "there";
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 18
        ? "Good afternoon"
        : "Good evening";

  const topCategory = data.categories[0];
  const budgetAvailable = data.budget > 0;
  const budgetStatus =
    data.budgetLeft < 0
      ? `You are ${formatMoney(
          Math.abs(data.budgetLeft),
          data.currency,
        )} over budget this month.`
      : budgetAvailable
        ? `You have ${formatMoney(
            data.budgetLeft,
            data.currency,
          )} left in your budget.`
        : "Set a monthly budget to unlock budget tracking and your health score.";

  const insight = data.expenseCount
    ? `${
        topCategory?.name ?? "Your top category"
      } accounts for ${Math.round(
        topCategory?.percentage ?? 0,
      )}% of this month's spending. ${budgetStatus}`
    : "No expenses recorded this month yet. Add your first expense to start seeing spending insights.";

  const healthColor =
    !data.health.available
      ? "var(--line)"
      : data.health.score! >= 75
        ? "var(--brand)"
        : data.health.score! >= 40
          ? "var(--warn)"
          : "var(--danger)";

  return (
    <Shell
      title={`${greeting}, ${firstName} 👋`}
      subtitle="Here's how your money is looking this month."
      user={{ name: data.user.name, email: data.user.email }}
    >
      <div className="mb-3 flex justify-end">
        <DashboardCustomizer />
      </div>

      {/* Mobile-first shortcuts: the four actions people reach for most. */}
      <div className="grid grid-cols-2 gap-2 sm:hidden">
        {(
          [
            ["Add expense", "/transactions?add=1&kind=expense", Plus],
            ["Search", "/search", Search],
            ["Add income", "/transactions?add=1&kind=income", ArrowDownRight],
            ["Transfer", "/transactions?add=1&kind=transfer", ArrowLeftRight],
          ] as const
        ).map(([label, href, Icon]) => (
          <Link
            key={label}
            href={href}
            className="flex items-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold"
            style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          >
            <span
              className="grid size-8 shrink-0 place-items-center rounded-lg"
              style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
            >
              <Icon size={16} />
            </span>
            {label}
          </Link>
        ))}
      </div>

      <div className="flex flex-col">
        <DashboardSlot id="metrics">
          <div className="sw-stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Metric
          label="Total balance"
          value={formatMoney(data.totalBalance, data.currency)}
          note={`${data.walletCount} wallet${
            data.walletCount === 1 ? "" : "s"
          } · opening balances included`}
          good={data.totalBalance >= 0}
          icon={<Landmark size={17} />}
        />
        <Metric
          label="Spent this month"
          value={formatMoney(data.totalSpent, data.currency)}
          note={`${data.expenseCount} expense${
            data.expenseCount === 1 ? "" : "s"
          }`}
          icon={<Wallet size={17} />}
        />
        <Metric
          label="Income this month"
          value={formatMoney(data.monthlyIncome, data.currency)}
          note={`${data.incomeCount} income entr${
            data.incomeCount === 1 ? "y" : "ies"
          }`}
          icon={<ArrowDownRight size={17} />}
        />
        <Metric
          label="Net cash flow"
          value={formatMoney(data.netCashFlow, data.currency)}
          note={
            data.savingsRate === null
              ? "income minus spending"
              : `${Math.round(data.savingsRate)}% of income kept`
          }
          good={data.netCashFlow >= 0}
          icon={<ArrowLeftRight size={17} />}
        />
        <Metric
          label="Budget remaining"
          value={
            budgetAvailable
              ? formatMoney(data.budgetLeft, data.currency)
              : "Not set"
          }
          note={
            budgetAvailable
              ? `${Math.round(data.budgetPercentage)}% of budget used`
              : "Add a budget to track progress"
          }
          good={budgetAvailable ? data.budgetLeft >= 0 : false}
          icon={<TrendingDown size={17} />}
        />
          </div>
        </DashboardSlot>

        <DashboardSlot id="alerts">
          <div className="grid gap-4 xl:grid-cols-2">
            <AlertsCard />
        <AiInsightsCard data={data} />
          </div>
        </DashboardSlot>

        <DashboardSlot id="charts">
          <div className="sw-stagger grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Section
          title="Daily Spending"
          action={<span className="text-xs sw-muted">{data.monthLabel}</span>}
        >
          <Bars values={data.dailyTotals} currency={data.currency} />
          <div className="mt-3 flex justify-between text-xs sw-muted">
            <span>1</span>
            <span>{Math.ceil(data.daysInMonth / 2)}</span>
            <span>{data.daysInMonth}</span>
          </div>
          <div className="mt-2 text-xs sw-muted">
            {data.monthLabel} · {formatMoney(data.totalSpent, data.currency)}{" "}
            spent · {formatMoney(data.dailyAverage, data.currency)}/day
          </div>
        </Section>

        <Section
          title="Spending Insight"
          action={<Sparkles size={18} style={{ color: "var(--ai)" }} />}
        >
          <div
            className="rounded-2xl p-4"
            style={{
              background: "color-mix(in srgb,var(--ai) 9%,transparent)",
            }}
          >
            <b>
              {data.transactionCount
                ? "Here's what stands out this month."
                : "Your month is a blank slate."}
            </b>
            <p className="mt-2 text-sm leading-6 sw-muted">{insight}</p>
            <p className="mt-4 text-xs font-semibold" style={{ color: "var(--ai)" }}>
              Live insights are generated from your Supabase data.
            </p>
          </div>
        </Section>
      </div>
        </DashboardSlot>

        <DashboardSlot id="budget">
          <div className="sw-stagger grid gap-4 xl:grid-cols-2">
        <Section
          title="Monthly Budget"
          action={
            budgetAvailable ? (
              <b className="text-sm">
                {formatMoney(data.totalSpent, data.currency)} /{" "}
                {formatMoney(data.budget, data.currency)}
              </b>
            ) : (
              <span className="text-xs sw-muted">Not configured</span>
            )
          }
        >
          {budgetAvailable ? (
            <>
              <Progress value={data.budgetPercentage} />
              <div className="mt-3 flex justify-between text-sm">
                <span className="sw-muted">
                  {Math.round(data.budgetPercentage)}% used
                </span>
                <b
                  style={{
                    color:
                      data.budgetLeft < 0 ? "var(--danger)" : "var(--text)",
                  }}
                >
                  {data.budgetLeft < 0 ? "Over by " : "Left: "}
                  {formatMoney(Math.abs(data.budgetLeft), data.currency)}
                </b>
              </div>

              {data.categoryBudgets.length > 0 && (
                <div
                  className="mt-4 space-y-3 border-t pt-4"
                  style={{ borderColor: "var(--line)" }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Category budgets</span>
                    <span className="sw-muted">
                      {data.categoryBudgets.length} active
                    </span>
                  </div>
                  {data.categoryBudgets.slice(0, 3).map((categoryBudget) => (
                    <div key={categoryBudget.name}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span>
                          {categoryEmoji(categoryBudget.name)}{" "}
                          {categoryBudget.name}
                        </span>
                        <span
                          className="sw-muted"
                          style={{
                            color:
                              categoryBudget.percentage >= 100
                                ? "var(--danger)"
                                : undefined,
                          }}
                        >
                          {Math.round(categoryBudget.percentage)}%
                        </span>
                      </div>
                      <Progress value={categoryBudget.percentage} />
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-sm sw-muted">
              Add a monthly budget in the Budgets page to see progress, alerts,
              and your Financial Health Score.
            </p>
          )}
        </Section>

        <Section
          title="Financial Health"
          action={
            data.health.available ? (
              <span className="text-xs font-semibold sw-muted">
                {data.health.rating}
              </span>
            ) : undefined
          }
        >
          <div className="flex items-center gap-5">
            <Ring
              value={data.health.score ?? 0}
              size={104}
              stroke={10}
              color={healthColor}
              ariaLabel={
                data.health.available
                  ? `Financial health ${data.health.score} out of 100`
                  : "Financial health unavailable"
              }
            >
              <div className="text-center">
                <div className="text-2xl font-black leading-none">
                  {data.health.available ? data.health.score : "—"}
                </div>
                <div className="mt-1 text-[9px] font-bold uppercase tracking-widest sw-muted">
                  score
                </div>
              </div>
            </Ring>
            <div>
              {data.health.available ? (
                <>
                  <b className="text-lg">{data.health.rating}</b>
                  <p className="mt-1 text-sm leading-6 sw-muted">
                    Health v2 weighs your budget, category budgets, recurring
                    commitments ({formatMoney(
                      data.health.recurringMonthlyExpense,
                      data.currency,
                    )}
                    /month) and {data.health.goalsTracked} active goal
                    {data.health.goalsTracked === 1 ? "" : "s"}.
                  </p>
                  {(data.health.attentionFactors[0] ||
                    data.health.positiveFactors[0]) && (
                    <p className="mt-2 text-xs sw-muted">
                      {data.health.attentionFactors[0] ??
                        data.health.positiveFactors[0]}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm leading-6 sw-muted">
                  {data.health.reason}
                </p>
              )}
            </div>
          </div>
        </Section>
      </div>
        </DashboardSlot>

        <DashboardSlot id="recent">
          <div className="sw-stagger grid gap-4 xl:grid-cols-3">
        <Section
          title="Recent Transactions"
          action={
            <span className="text-xs sw-muted">{data.monthLabel}</span>
          }
        >
          <TransactionRows
            transactions={data.recent}
            currency={data.currency}
          />
        </Section>

        <Section
          title="Upcoming Bills"
          action={
            <Link
              href="/recurring"
              scroll={false}
              className="text-xs font-semibold"
              style={{ color: "var(--brand)" }}
            >
              Manage plans
            </Link>
          }
        >
          {data.upcomingBills.length ? (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 sw-muted">
                  <CalendarClock size={16} />
                  {data.upcomingBillCount} bill
                  {data.upcomingBillCount === 1 ? "" : "s"} due in the next 7
                  days
                </span>
                <b>
                  {formatMoney(data.upcomingBillsTotal, data.currency)}
                </b>
              </div>

              <div className="space-y-2">
                {data.upcomingBills.map((bill) => {
                  const urgent = bill.days <= 2;

                  return (
                    <div
                      key={bill.id}
                      data-bill={bill.name}
                      data-days={bill.days}
                      className="flex items-center gap-3 rounded-xl border px-3 py-2"
                      style={{
                        borderColor: urgent ? "var(--warn)" : "var(--line)",
                        background: urgent
                          ? "color-mix(in srgb, var(--warn) 8%, transparent)"
                          : "transparent",
                      }}
                    >
                      <span
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-lg"
                        style={{ background: "var(--panel)" }}
                      >
                        {bill.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">
                          {bill.name}
                        </div>
                        <div className="text-xs sw-muted">
                          {bill.category} · {bill.frequency}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-bold">
                          {formatMoney(bill.amount, data.currency)}
                        </div>
                        <div
                          className="text-[11px] font-semibold"
                          style={{
                            color:
                              bill.days < 0
                                ? "var(--danger)"
                                : urgent
                                  ? "var(--warn)"
                                  : "var(--muted)",
                          }}
                        >
                          {dueLabel(bill.days)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {data.upcomingBillCount > data.upcomingBills.length && (
                <p className="mt-3 text-xs sw-muted">
                  +{data.upcomingBillCount - data.upcomingBills.length} more due
                  this week
                </p>
              )}
            </>
          ) : (
            <p className="py-8 text-center text-sm sw-muted">
              Nothing due in the next 7 days.{" "}
              <Link
                href="/recurring"
                scroll={false}
                className="font-semibold"
                style={{ color: "var(--brand)" }}
              >
                Add a recurring plan
              </Link>{" "}
              and it will show up here before it lands.
            </p>
          )}
        </Section>

        <Section
          title="Top Categories"
          action={
            <span className="text-xs sw-muted">
              {data.categories.length} categor
              {data.categories.length === 1 ? "y" : "ies"}
            </span>
          }
        >
          {data.categories.length ? (
            <div className="space-y-4">
              {data.categories.slice(0, 5).map((category) => (
                <div key={category.name}>
                  <div className="mb-2 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-medium">
                      <span className="text-base">
                        {categoryEmoji(category.name)}
                      </span>
                      {category.name}
                    </span>
                    <span className="sw-muted">
                      {formatMoney(category.amount, data.currency)} ·{" "}
                      {Math.round(category.percentage)}%
                    </span>
                  </div>
                  <Progress value={category.percentage} />
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm sw-muted">
              Category breakdown will appear once you add expenses.
            </p>
          )}
        </Section>
      </div>
        </DashboardSlot>

        <DashboardSlot id="goals">
          <div className="sw-stagger">
        <Section
          title="Savings Goals"
          action={
            <Link
              href="/goals"
              scroll={false}
              className="text-xs font-semibold"
              style={{ color: "var(--brand)" }}
            >
              Manage goals
            </Link>
          }
        >
          {data.goals.length ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 sw-muted">
                  <Target size={16} />
                  {data.goals.length} active goal
                  {data.goals.length === 1 ? "" : "s"} ·{" "}
                  {Math.round(
                    data.goalsTarget > 0
                      ? (data.goalsSaved / data.goalsTarget) * 100
                      : 0,
                  )}
                  % funded
                </span>
                <b>
                  {formatMoney(data.goalsSaved, data.currency)} /{" "}
                  {formatMoney(data.goalsTarget, data.currency)}
                </b>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {data.goals.slice(0, 3).map((goal) => (
                  <div key={goal.id}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2 font-medium">
                        <span className="text-base">{goal.emoji}</span>
                        <span className="truncate">{goal.name}</span>
                      </span>
                      <span className="shrink-0 text-xs sw-muted">
                        {Math.round(goal.percentage)}%
                      </span>
                    </div>
                    <div className="mt-2">
                      <Progress value={goal.progress} />
                    </div>
                    <div className="mt-2 text-xs sw-muted">
                      {formatMoney(goal.saved, data.currency)} of{" "}
                      {formatMoney(goal.target, data.currency)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="py-6 text-center text-sm sw-muted">
              No savings goals yet.{" "}
              <Link
                href="/goals"
                scroll={false}
                className="font-semibold"
                style={{ color: "var(--brand)" }}
              >
                Create one
              </Link>{" "}
              and it will show up here with its progress.
            </p>
          )}
        </Section>
          </div>
        </DashboardSlot>
      </div>
    </Shell>
  );
}
