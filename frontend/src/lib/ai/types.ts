export type AiConfidence = "high" | "medium" | "low";

export type AiSource =
  | "transactions"
  | "budgets"
  | "categories"
  | "recurring"
  | "goals"
  | "wallets"
  | "forecast"
  | "alerts";

export type AiHighlight = {
  label: string;
  value: string;
  tone?: "good" | "warn" | "bad" | "neutral";
};

export type AiActionSuggestion = {
  label: string;
  href: string;
  kind: "navigate" | "review";
};

export type AiChatResponse = {
  answer: string;
  highlights: AiHighlight[];
  followUps: string[];
  sources: AiSource[];
  confidence: AiConfidence;
  mode: "ai" | "deterministic";
  actions: AiActionSuggestion[];
};

export type AiContextSnapshot = {
  monthKey: string;
  monthLabel: string;
  currency: string;
  totalSpent: number;
  monthlyIncome: number;
  netCashFlow: number;
  budget: number;
  budgetLeft: number;
  budgetUsedPercent: number | null;
  topCategories: Array<{ name: string; amount: number; percentage: number }>;
  recentTransactions: Array<{
    date: string;
    name: string;
    amount: number;
    type: "income" | "expense" | "transfer";
    category: string;
  }>;
  upcomingBills: Array<{
    name: string;
    amount: number;
    dueDate: string;
    daysUntil: number;
  }>;
  goals: Array<{
    name: string;
    saved: number;
    target: number;
    percentage: number;
    status: string;
  }>;
  walletCount: number;
  totalBalance: number;
  activeRecurringCount: number;
  recurringMonthlyExpense: number;
  alertTitles: string[];
  forecast: {
    nextMonth: number;
    threeMonth: number;
    confidence: AiConfidence;
    monthsAnalyzed: number;
  } | null;
};
