import {
  Archive,
  ArrowLeftRight,
  Bell,
  Bot,
  Database,
  FileJson,
  FileSpreadsheet,
  LogOut,
  Repeat2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tags,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import Link from "next/link";

import { NoticeToast } from "@/components/spendwise/notice-toast";
import { Section } from "@/components/spendwise/ui";
import type { SettingsData } from "@/lib/data/settings";
import { formatExpenseDate } from "@/lib/dates";

import { NotificationPreferencesForm } from "./notification-preferences";
import { AiForm, FinanceForm, ProfileForm, ThemePicker } from "./settings-forms";

function ExportLink({
  href,
  label,
  description,
  badge,
  icon,
}: {
  href: string;
  label: string;
  description: string;
  badge: string;
  icon: React.ReactNode;
}) {
  return (
    <a
      href={href}
      className="flex items-start gap-2 rounded-xl border p-3 transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:text-[var(--brand)]"
      style={{ borderColor: "var(--line)" }}
    >
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <b className="text-sm">{label}</b>
          <span
            className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={{ background: "var(--bg)", color: "var(--muted)" }}
          >
            {badge}
          </span>
        </span>
        <span className="mt-0.5 block text-[11px] leading-4 sw-muted">
          {description}
        </span>
      </span>
    </a>
  );
}

function StatTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl border p-3"
      style={{ borderColor: "var(--line)", background: "var(--bg)" }}
    >
      <div className="flex items-center gap-2 text-xs sw-muted">
        <span style={{ color: "var(--brand)" }}>{icon}</span>
        {label}
      </div>
      <div className="mt-1 text-lg font-bold">{value}</div>
    </div>
  );
}

export function SettingsView({ data }: { data: SettingsData }) {
  const memberSince = data.memberSince
    ? formatExpenseDate(data.memberSince.slice(0, 10))
    : null;

  return (
    <div>
      {data.notice && (
        <NoticeToast type={data.notice.type} message={data.notice.message} />
      )}
      {data.notice && (
        <div
          className="sw-enter mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm"
          style={{
            background: `color-mix(in srgb, var(--${
              data.notice.type === "error" ? "danger" : "brand"
            }) 10%, transparent)`,
            color: `var(--${data.notice.type === "error" ? "danger" : "brand"})`,
          }}
        >
          {data.notice.message}
          <Link href="/settings" aria-label="Dismiss" className="ml-auto">
            <X size={15} />
          </Link>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm sw-muted">
          <span className="sw-dot mr-2 align-middle" />
          Signed in as <b style={{ color: "var(--text)" }}>{data.user.email}</b>
        </p>
        <span
          className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs sw-muted"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          <ShieldCheck size={14} style={{ color: "var(--brand)" }} />
          Private to your account
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Section
          title="Profile"
          action={<UserRound size={17} className="sw-muted" />}
        >
          <ProfileForm
            displayName={data.displayName}
            email={data.user.email}
          />
        </Section>

        <Section
          title="Financial preferences"
          action={<SlidersHorizontal size={17} className="sw-muted" />}
        >
          <FinanceForm
            currency={data.currency}
            defaultMonthlyBudget={data.defaultMonthlyBudget}
            currentBudget={data.currentBudget}
            currentMonthLabel={data.currentMonthLabel}
          />

          <div
            className="my-5 border-t"
            style={{ borderColor: "var(--line)" }}
          />

          <ThemePicker />
        </Section>

        <Section
          title="SpendWise AI"
          action={<Bot size={17} className="sw-muted" />}
        >
          <AiForm
            responseStyle={data.aiResponseStyle}
            proactiveTips={data.aiProactiveTips}
          />

          <div
            className="mt-4 flex items-start gap-2 rounded-xl p-3 text-xs sw-muted"
            style={{ background: "var(--bg)" }}
          >
            <Sparkles
              size={14}
              className="mt-0.5 shrink-0"
              style={{ color: "var(--ai)" }}
            />
            <p>
              These preferences shape how SpendWise AI talks to you. They never
              send your financial data anywhere outside your account.
            </p>
          </div>
        </Section>

        <div id="notifications" className="scroll-mt-24">
          <Section
            title="Notifications"
            action={<Bell size={17} className="sw-muted" />}
          >
            <NotificationPreferencesForm />
          </Section>
        </div>

        <Section
          title="Data & account"
          action={<Database size={17} className="sw-muted" />}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <StatTile
              label="Transactions"
              value={String(data.counts.transactions)}
              icon={<ArrowLeftRight size={14} />}
            />
            <StatTile
              label="Wallets"
              value={String(data.counts.wallets)}
              icon={<WalletCards size={14} />}
            />
            <StatTile
              label="Categories"
              value={String(data.counts.categories)}
              icon={<Tags size={14} />}
            />
            <StatTile
              label="Recurring plans"
              value={String(data.counts.recurring)}
              icon={<Repeat2 size={14} />}
            />
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <ExportLink
              href="/settings/export?format=zip"
              label="Full archive"
              description="Every table as CSV plus a complete JSON snapshot."
              badge="ZIP"
              icon={<Archive size={16} />}
            />
            <ExportLink
              href="/settings/export?format=json"
              label="JSON snapshot"
              description="All account data in one structured file."
              badge="JSON"
              icon={<FileJson size={16} />}
            />
            <ExportLink
              href="/settings/export?format=csv"
              label="Transactions"
              description="A spreadsheet-ready ledger of every transaction."
              badge="CSV"
              icon={<FileSpreadsheet size={16} />}
            />
          </div>
          <p className="mt-1 text-xs sw-muted">
            Exports are generated on demand and contain only your account&apos;s
            rows. The ZIP includes transactions, wallets, goals, budgets,
            categories, recurring plans, chat history and settings.
          </p>

          <div
            className="mt-4 border-t pt-4 text-xs sw-muted"
            style={{ borderColor: "var(--line)" }}
          >
            <p>
              Account email: <b style={{ color: "var(--text)" }}>{data.user.email}</b>
            </p>
            {memberSince && <p className="mt-1">Member since {memberSince}</p>}
            {data.earliestTransactionDate && (
              <p className="mt-1">
                Tracking transactions since{" "}
                {formatExpenseDate(data.earliestTransactionDate)}
              </p>
            )}
          </div>

          <form action="/auth/signout" method="post" className="mt-4">
            <button
              type="submit"
              className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:border-[var(--danger)] hover:text-[var(--danger)]"
              style={{ borderColor: "var(--line)" }}
            >
              <LogOut size={16} />
              Sign out
            </button>
          </form>

          <p className="mt-3 text-xs sw-muted">
            Account deletion is not available in the web app yet.
          </p>
        </Section>
      </div>
    </div>
  );
}
