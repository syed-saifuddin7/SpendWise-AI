"use client";

import {
  ArrowLeftRight,
  ChevronRight,
  Compass,
  FileText,
  Repeat2,
  Search as SearchIcon,
  Target,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";

import { categoryEmoji } from "@/lib/categories";
import { foreignAmountOf } from "@/lib/currency";
import type { SearchData } from "@/lib/data/search";
import { formatExpenseDate } from "@/lib/dates";
import { formatMoney } from "@/lib/finance";
import { walletMeta } from "@/lib/wallets";

const RECENT_KEY = "spendwise:recent-searches:v1";
const RECENT_EVENT = "spendwise:recent-searches";

function readRecent(): string[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string").slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

function saveRecent(query: string) {
  if (!query) return;

  try {
    const next = [query, ...readRecent().filter((item) => item !== query)].slice(0, 6);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage — recent searches are a convenience only.
  }

  window.dispatchEvent(new Event(RECENT_EVENT));
}

function subscribeRecent(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(RECENT_EVENT, callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener(RECENT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// Snapshots must keep the same reference while the stored value is unchanged,
// otherwise useSyncExternalStore re-renders forever.
const EMPTY_RECENT: string[] = [];
let recentRaw = "\u0000";
let recentValue: string[] = EMPTY_RECENT;

function getRecentSnapshot(): string[] {
  const next = readRecent();
  const raw = next.join("\u0000");

  if (raw !== recentRaw) {
    recentRaw = raw;
    recentValue = next;
  }

  return recentValue;
}

function getRecentServerSnapshot(): string[] {
  return EMPTY_RECENT;
}

function GroupHeading({
  title,
  count,
}: {
  title: string;
  count: number;
}) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <h2 className="text-xs font-bold uppercase tracking-widest sw-muted">
        {title}
      </h2>
      <span className="text-xs sw-muted">{count}</span>
    </div>
  );
}

function ResultRow({
  icon,
  title,
  subtitle,
  href,
  meta,
  submeta,
  metaColor,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  href: string;
  meta?: string;
  submeta?: string;
  metaColor?: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-xl p-3 transition hover:bg-black/[0.035] dark:hover:bg-white/[0.04]"
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-xl"
        style={{ background: "var(--bg)" }}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{title}</span>
        <span className="block truncate text-xs sw-muted">{subtitle}</span>
      </span>
      {meta && (
        <span className="shrink-0 text-right">
          <span
            className="block text-sm font-semibold"
            style={{ color: metaColor }}
          >
            {meta}
          </span>
          {submeta && (
            <span className="block text-[10px] font-medium sw-muted">
              {submeta}
            </span>
          )}
        </span>
      )}
      <ChevronRight size={15} className="shrink-0 sw-muted" />
    </Link>
  );
}

export function SearchView({ data }: { data: SearchData }) {
  const router = useRouter();
  const [query, setQuery] = useState(data.query);
  const recent = useSyncExternalStore(
    subscribeRecent,
    getRecentSnapshot,
    getRecentServerSnapshot,
  );
  const [pending, startTransition] = useTransition();

  // Persist the searched term when arriving from a link or the header form.
  // The store subscription refreshes the recent list without local setState.
  useEffect(() => {
    saveRecent(data.query);
  }, [data.query]);

  function go(value: string) {
    const trimmed = value.trim();
    saveRecent(trimmed);
    startTransition(() => {
      router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
    });
  }

  const searched = Boolean(data.query);
  const groups = data.groups;

  const sections = [
    {
      key: "transactions",
      title: "Transactions",
      rows: groups.transactions.map((transaction) => {
        const foreign = foreignAmountOf(transaction, data.currency);
        const shown = foreign
          ? formatMoney(foreign.amount, foreign.currency)
          : formatMoney(Number(transaction.amount) || 0, data.currency);

        return {
          key: `txn:${transaction.id}`,
          icon:
            transaction.type === "income" ? (
              <ArrowLeftRight size={16} style={{ color: "var(--brand)" }} />
            ) : (
              <ArrowLeftRight size={16} />
            ),
          title: transaction.name,
          subtitle: [
            transaction.category,
            formatExpenseDate(transaction.date),
            transaction.walletName,
          ]
            .filter(Boolean)
            .join(" · "),
          href: `/transactions?month=${transaction.date.slice(0, 7)}&edit=${transaction.id}`,
          meta:
            transaction.type === "income"
              ? `+${shown}`
              : transaction.type === "transfer"
                ? shown
                : `−${shown}`,
          submeta: foreign
            ? `≈ ${formatMoney(Number(transaction.amount) || 0, data.currency)}`
            : undefined,
          metaColor:
            transaction.type === "income" ? "var(--brand)" : undefined,
        };
      }),
    },
    {
      key: "wallets",
      title: "Wallets",
      rows: groups.wallets.map((wallet) => ({
        key: `wallet:${wallet.id}`,
        icon: <Wallet size={16} />,
        title: wallet.name,
        subtitle: `${walletMeta(wallet.type).label} · ${wallet.currency}${
          wallet.isActive ? "" : " · archived"
        }`,
        href: "/wallets",
      })),
    },
    {
      key: "goals",
      title: "Goals",
      rows: groups.goals.map((goal) => ({
        key: `goal:${goal.id}`,
        icon: <Target size={16} />,
        title: `${goal.emoji} ${goal.name}`,
        subtitle: [
          `Target ${formatMoney(goal.targetAmount, data.currency)}`,
          goal.targetDate ? `by ${formatExpenseDate(goal.targetDate)}` : null,
          goal.isActive ? null : "completed",
        ]
          .filter(Boolean)
          .join(" · "),
        href: "/goals",
      })),
    },
    {
      key: "recurring",
      title: "Bills & recurring",
      rows: groups.recurring.map((plan) => ({
        key: `plan:${plan.id}`,
        icon: <Repeat2 size={16} />,
        title: plan.name,
        subtitle: [
          plan.type === "income" ? "Income" : "Expense",
          formatMoney(plan.amount, data.currency),
          plan.nextRunDate ? `next ${formatExpenseDate(plan.nextRunDate)}` : null,
          plan.isActive ? null : "paused",
        ]
          .filter(Boolean)
          .join(" · "),
        href: "/recurring",
      })),
    },
    {
      key: "categories",
      title: "Categories",
      rows: groups.categories.map((category) => ({
        key: `category:${category.id}`,
        icon: (
          <span aria-hidden>
            {category.emoji || categoryEmoji(category.name)}
          </span>
        ),
        title: category.name,
        subtitle: `${category.kind} category`,
        href: `/transactions?category=${encodeURIComponent(category.name)}`,
      })),
    },
    {
      key: "pages",
      title: searched ? "Pages" : "Jump to",
      rows: groups.pages.map((page) => ({
        key: page.id,
        icon: <FileText size={16} />,
        title: page.title,
        subtitle: page.subtitle,
        href: page.href,
      })),
    },
  ].filter((section) => section.rows.length > 0);

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          go(query);
        }}
        className="sw-card p-4"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div
            className="flex flex-1 items-center gap-2 rounded-xl border px-3"
            style={{ borderColor: "var(--line)", background: "var(--bg)" }}
          >
            <SearchIcon size={17} className="shrink-0 sw-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search everything in SpendWise…"
              aria-label="Search everything"
              autoComplete="off"
              className="w-full bg-transparent py-3 text-sm outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  go("");
                }}
                className="sw-muted"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--brand)" }}
          >
            {pending ? "Searching…" : "Search"}
          </button>
        </div>
        <p className="mt-2 px-1 text-xs sw-muted">
          Transactions, wallets, goals, categories, bills and pages — all in one
          place. Tip: press <kbd className="font-semibold">Ctrl</kbd>+
          <kbd className="font-semibold">K</kbd> from anywhere.
        </p>
      </form>

      {!searched && recent.length > 0 && (
        <div className="mt-4">
          <GroupHeading title="Recent searches" count={recent.length} />
          <div className="flex flex-wrap gap-2">
            {recent.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setQuery(item);
                  go(item);
                }}
                className="rounded-full border px-3 py-1.5 text-xs font-medium transition hover:border-[var(--brand)] hover:text-[var(--brand)]"
                style={{ borderColor: "var(--line)", background: "var(--panel)" }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}

      {searched && data.total === 0 ? (
        <div className="sw-card mt-4 py-12 text-center">
          <SearchIcon className="mx-auto sw-muted" size={30} />
          <p className="mt-3 font-semibold">No matches for “{data.query}”</p>
          <p className="mt-1 text-sm sw-muted">
            Try a shorter word, a merchant name, a category like Food, or a page
            like Budgets.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {sections.map((section) => (
            <section key={section.key} className="sw-card p-3">
              <GroupHeading title={section.title} count={section.rows.length} />
              <div className="space-y-0.5">
                {section.rows.map(({ key, ...row }) => (
                  <ResultRow key={key} {...row} />
                ))}
              </div>
            </section>
          ))}

          {!searched && sections.length === 1 && (
            <div className="sw-card p-5 text-center">
              <Compass className="mx-auto sw-muted" size={26} />
              <p className="mt-2 text-sm sw-muted">
                Type a name, amount, category or page to start searching.
              </p>
            </div>
          )}
        </div>
      )}

      {searched && data.total > 0 && (
        <p className="mt-3 px-1 text-xs sw-muted">
          {data.total} result{data.total === 1 ? "" : "s"} for “{data.query}”.
          Transactions show your 500 most recent entries.
        </p>
      )}
    </div>
  );
}
