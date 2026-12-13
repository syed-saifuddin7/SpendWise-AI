export type TransactionType = "income" | "expense" | "transfer";

export type WalletType = "bank" | "cash" | "credit" | "wallet" | "investment";

export type TransactionRecord = {
  id: number;
  user_id: string;
  type: TransactionType;
  name: string;
  /** Normalised to the account's display currency. */
  amount: number | string;
  /** What the user typed, in `original_currency`. */
  original_amount?: number | string | null;
  original_currency?: string | null;
  /** Display-currency units per one original-currency unit. */
  fx_rate?: number | string | null;
  category: string;
  category_id?: number | null;
  description?: string | null;
  date: string;
  wallet_id: number | null;
  transfer_wallet_id: number | null;
  recurring_expense_id?: number | null;
  legacy_expense_id?: number | null;
  client_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type WalletRecord = {
  id: number;
  user_id: string;
  name: string;
  type: WalletType;
  currency: string;
  opening_balance: number | string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type GoalRecord = {
  id: number;
  user_id: string;
  name: string;
  emoji: string;
  target_amount: number | string;
  starting_amount: number | string;
  currency: string;
  target_date: string | null;
  note: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
};

export type GoalContributionRecord = {
  id: number;
  user_id: string;
  goal_id: number;
  amount: number | string;
  date: string;
  note: string;
  created_at?: string;
  updated_at?: string;
};

export const TRANSACTION_TYPES: TransactionType[] = [
  "expense",
  "income",
  "transfer",
];

export const WALLET_TYPES: WalletType[] = [
  "bank",
  "cash",
  "credit",
  "wallet",
  "investment",
];

export function isTransactionType(value: string): value is TransactionType {
  return TRANSACTION_TYPES.includes(value as TransactionType);
}

export function isWalletType(value: string): value is WalletType {
  return WALLET_TYPES.includes(value as WalletType);
}
