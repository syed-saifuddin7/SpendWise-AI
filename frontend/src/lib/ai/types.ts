export type AiConfidence = "high" | "medium" | "low";

export type AiSource =
  | "transactions"
  | "budgets"
  | "categories"
  | "recurring"
  | "goals"
  | "wallets"
  | "forecast"
  | "alerts"
  | "memory";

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

// ---------------------------------------------------------------------------
// AI actions (propose → validate → preview → confirm)
// ---------------------------------------------------------------------------

export type AiTransactionDraft = {
  type: "expense" | "income";
  name: string;
  amount: number;
  category: string;
  date: string;
  description: string;
  walletId: number | null;
};

export type AiGoalDraft = {
  name: string;
  emoji: string;
  targetAmount: number;
  targetDate: string | null;
  note: string;
};

export type AiBudgetDraft = {
  month: string;
  amount: number;
};

export type AiActionDraft =
  | {
      type: "add_transaction";
      summary: string;
      transaction: AiTransactionDraft;
    }
  | {
      type: "create_goal";
      summary: string;
      goal: AiGoalDraft;
    }
  | {
      type: "set_monthly_budget";
      summary: string;
      budget: AiBudgetDraft;
    };

export type AiActionType = AiActionDraft["type"];

export type AiChatResponse = {
  answer: string;
  highlights: AiHighlight[];
  followUps: string[];
  sources: AiSource[];
  confidence: AiConfidence;
  mode: "ai" | "deterministic";
  actions: AiActionSuggestion[];
  action: AiActionDraft | null;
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
  memory: string[];
  forecast: {
    nextMonth: number;
    threeMonth: number;
    confidence: AiConfidence;
    monthsAnalyzed: number;
  } | null;
};

// ---------------------------------------------------------------------------
// Financial memory + activity log
// ---------------------------------------------------------------------------

export type AiMemoryKind = "note" | "preference" | "goal" | "constraint";

export type AiMemoryEntry = {
  id: number;
  content: string;
  kind: AiMemoryKind;
  createdAt: string;
};

export type AiActivityStatus = "completed" | "undone" | "failed";

export type AiActivityEntity = "transaction" | "goal" | "budget";

export type AiActivityEntry = {
  id: number;
  kind: "question" | "action" | "memory";
  title: string;
  detail: Record<string, unknown>;
  status: AiActivityStatus;
  undoable: boolean;
  createdAt: string;
  undoneAt: string | null;
};
