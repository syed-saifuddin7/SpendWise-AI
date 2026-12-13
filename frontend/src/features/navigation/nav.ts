import {
  ArrowLeftRight,
  CalendarDays,
  ChartNoAxesCombined,
  CreditCard,
  FileText,
  LayoutDashboard,
  Repeat2,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Tags,
  Target,
  Upload,
  Wallet,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

type NavItem = readonly [label: string, href: string, icon: LucideIcon];

/**
 * Pages are searchable too. Keywords make "bills", "subs", "payments" and
 * similar words find the right screen even when they are not in its label.
 */
export const PAGE_SEARCH_KEYWORDS: Record<string, string> = {
  "/dashboard": "home overview balance this month insights alerts",
  "/transactions": "ledger income expense spending payments history",
  "/wallets": "accounts bank cash credit card balance",
  "/budgets": "monthly budget category limits spending",
  "/goals": "savings target contributions",
  "/bills": "subscriptions recurring payments due upcoming",
  "/calendar": "dates schedule bills transactions",
  "/analytics": "charts trends categories merchants reports",
  "/monthly-summary": "month review comparison savings highlights",
  "/simulator": "what if scenario projection planning",
  "/reports": "statements export summary pdf",
  "/recurring": "repeat plans income expense schedule",
  "/categories": "tags labels emoji kinds",
  "/import": "csv pdf bank statement upload",
  "/ai": "assistant chat insights actions memory",
  "/settings": "preferences profile currency notifications export account",
  "/search": "find universal command palette",
};

/** The single source of truth for both the sidebar and the mobile drawer. */
export const NAV_ITEMS: readonly NavItem[] = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["Transactions", "/transactions", ArrowLeftRight],
  ["Wallets", "/wallets", Wallet],
  ["Budgets", "/budgets", WalletCards],
  ["Goals", "/goals", Target],
  ["Bills & Subscriptions", "/bills", CreditCard],
  ["Calendar", "/calendar", CalendarDays],
  ["Analytics", "/analytics", ChartNoAxesCombined],
  ["Monthly Summary", "/monthly-summary", CalendarDays],
  ["Simulator", "/simulator", SlidersHorizontal],
  ["Reports", "/reports", FileText],
  ["Recurring", "/recurring", Repeat2],
  ["Categories", "/categories", Tags],
  ["Import", "/import", Upload],
  ["SpendWise AI", "/ai", Sparkles],
  ["Settings", "/settings", Settings],
];
