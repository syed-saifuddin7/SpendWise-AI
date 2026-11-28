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
