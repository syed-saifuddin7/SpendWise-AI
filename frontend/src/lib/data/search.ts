import "server-only";

import { redirect } from "next/navigation";

import { PAGE_SEARCH_KEYWORDS, NAV_ITEMS } from "@/features/navigation/nav";
import { defaultCategoryKind, isCategoryKind } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import type {
  GoalRecord,
  TransactionRecord,
  TransactionType,
  WalletRecord,
  WalletType,
} from "@/types";
import { isTransactionType } from "@/types";

export type SearchTransaction = {
  id: number;
  name: string;
  amount: number;
  type: TransactionType;
  category: string;
  date: string;
  walletName: string | null;
};

export type SearchWallet = {
  id: number;
  name: string;
  type: WalletType;
  currency: string;
  isActive: boolean;
};

export type SearchGoal = {
  id: number;
  name: string;
  emoji: string;
  targetAmount: number;
  targetDate: string | null;
  isActive: boolean;
};

export type SearchCategory = {
  id: number;
  name: string;
  emoji: string | null;
  kind: string;
};

export type SearchRecurring = {
  id: number;
  name: string;
  amount: number;
  type: string;
  nextRunDate: string | null;
  isActive: boolean;
};

export type SearchPage = {
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

export type SearchGroups = {
  transactions: SearchTransaction[];
  wallets: SearchWallet[];
  goals: SearchGoal[];
  categories: SearchCategory[];
  recurring: SearchRecurring[];
  pages: SearchPage[];
};

export type SearchData = {
  user: { id: string; email: string; name: string };
  currency: string;
  query: string;
  groups: SearchGroups;
  total: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function normalize(value: unknown) {
  return String(value ?? "").toLowerCase();
}

function matches(query: string, ...values: unknown[]) {
  return values.some((value) => normalize(value).includes(query));
}

function pageResults(query: string): SearchPage[] {
  const pages = NAV_ITEMS.map(([label, href]) => ({
    id: `page:${href}`,
    title: label,
    subtitle: "Page",
    href,
    haystack: `${label} ${href} ${PAGE_SEARCH_KEYWORDS[href] ?? ""}`,
  }));

  const filtered = query
    ? pages.filter((page) => normalize(page.haystack).includes(query))
    : pages;

  return filtered.slice(0, 8).map((page) => ({
    id: page.id,
    title: page.title,
    subtitle: page.subtitle,
    href: page.href,
  }));
}

export async function getSearchData(
  params: SearchParams,
): Promise<SearchData> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login?next=%2Fsearch");
  }

  const query = (first(params.q) ?? "").trim().slice(0, 80);
  const needle = query.toLowerCase();

  const [
    settingsResult,
    transactionsResult,
    walletsResult,
    goalsResult,
    categoriesResult,
    recurringResult,
  ] = await Promise.all([
    supabase
      .from("user_settings")
      .select("display_name, currency")
      .eq("user_id", user.id)
      .limit(1),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .order("id", { ascending: false })
      .limit(500),
    supabase
      .from("wallets")
      .select("*")
      .eq("user_id", user.id)
      .order("is_active", { ascending: false })
      .order("name"),
    supabase.from("goals").select("*").eq("user_id", user.id).order("name"),
    supabase
      .from("categories")
      .select("id, name, emoji, kind")
      .eq("user_id", user.id)
      .order("name"),
    supabase
      .from("recurring_expenses")
      .select("id, name, amount, type, next_run_date, is_active")
      .eq("user_id", user.id)
      .order("name"),
  ]);

  const errors = [
    settingsResult.error,
    transactionsResult.error,
    walletsResult.error,
    goalsResult.error,
    categoriesResult.error,
    recurringResult.error,
  ].filter(Boolean);

  if (errors.length) {
    throw new Error(`Could not search: ${errors[0]?.message ?? "unknown error"}`);
  }

  const settings = settingsResult.data?.[0];
  const currency = (settings?.currency as string | null) ?? "INR";

  const wallets = ((walletsResult.data ?? []) as WalletRecord[]).map((wallet) => ({
    id: Number(wallet.id),
    name: String(wallet.name),
    type: wallet.type,
    currency: String(wallet.currency ?? currency),
    isActive: Boolean(wallet.is_active),
  }));
  const walletNames = new Map(wallets.map((wallet) => [wallet.id, wallet.name]));

  const transactions: SearchTransaction[] = (
    (transactionsResult.data ?? []) as TransactionRecord[]
  )
    .map((transaction) => ({
      id: Number(transaction.id),
      name: String(transaction.name),
      amount: Number(transaction.amount) || 0,
      type: isTransactionType(String(transaction.type))
        ? (transaction.type as TransactionType)
        : "expense",
      category: String(transaction.category ?? "Other"),
      date: String(transaction.date),
      walletName: transaction.wallet_id
        ? walletNames.get(Number(transaction.wallet_id)) ?? null
        : null,
    }))
    .filter(
      (transaction) =>
        !needle ||
        matches(
          needle,
          transaction.name,
          transaction.category,
          transaction.walletName,
          transaction.type,
        ),
    )
    .slice(0, 12);

  const goalResults: SearchGoal[] = ((goalsResult.data ?? []) as GoalRecord[])
    .map((goal) => ({
      id: Number(goal.id),
      name: String(goal.name),
      emoji: String(goal.emoji ?? "🎯"),
      targetAmount: Number(goal.target_amount) || 0,
      targetDate: goal.target_date ? String(goal.target_date) : null,
      isActive: Boolean(goal.is_active),
    }))
    .filter(
      (goal) =>
        !needle ||
        matches(needle, goal.name, goal.emoji, goal.targetDate, goal.isActive),
    )
    .slice(0, 8);

  const categoryResults: SearchCategory[] = (
    (categoriesResult.data ?? []) as Array<{
      id: number;
      name: string;
      emoji: string | null;
      kind: string | null;
    }>
  )
    .map((category) => ({
      id: Number(category.id),
      name: String(category.name),
      emoji: category.emoji ?? null,
      kind: isCategoryKind(String(category.kind))
        ? String(category.kind)
        : defaultCategoryKind(String(category.name)),
    }))
    .filter((category) => !needle || matches(needle, category.name, category.kind))
    .slice(0, 8);

  const recurringResults: SearchRecurring[] = (
    (recurringResult.data ?? []) as Array<{
      id: number;
      name: string;
      amount: number | string | null;
      type: string | null;
      next_run_date: string | null;
      is_active: boolean | null;
    }>
  )
    .map((plan) => ({
      id: Number(plan.id),
      name: String(plan.name),
      amount: Number(plan.amount) || 0,
      type: String(plan.type ?? "expense"),
      nextRunDate: plan.next_run_date ? String(plan.next_run_date) : null,
      isActive: Boolean(plan.is_active),
    }))
    .filter(
      (plan) =>
        !needle ||
        matches(needle, plan.name, plan.type, plan.nextRunDate, plan.isActive),
    )
    .slice(0, 8);

  const walletResults = wallets
    .filter(
      (wallet) =>
        !needle ||
        matches(needle, wallet.name, wallet.type, wallet.currency, wallet.isActive),
    )
    .slice(0, 8);

  const pages = pageResults(needle);

  const groups: SearchGroups = {
    transactions,
    wallets: walletResults,
    goals: goalResults,
    categories: categoryResults,
    recurring: recurringResults,
    pages,
  };

  return {
    user: {
      id: user.id,
      email: user.email ?? "",
      name:
        (settings?.display_name as string | null)?.trim() ||
        user.email?.split("@")[0] ||
        "there",
    },
    currency,
    query,
    groups,
    total: Object.values(groups).reduce(
      (total, group) => total + group.length,
      0,
    ),
  };
}
