import { isSupportedCurrency } from "@/lib/settings";

/** Rounds to the nearest paisa/cent, avoiding float drift like 0.1 + 0.2. */
export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export type ForeignAmount = {
  /** What the user actually entered. */
  amount: number;
  /** Currency the user entered it in. */
  currency: string;
  /** The same money converted to the account's display currency. */
  base: number;
};

/**
 * Returns the original amount only when a real conversion was recorded. Legacy
 * rows (fx_rate = 1) are treated as display-currency rows, which keeps the
 * historical backfill from mislabelling old transactions.
 */
export function foreignAmountOf(
  transaction: {
    amount: number | string;
    original_amount?: number | string | null;
    original_currency?: string | null;
    fx_rate?: number | string | null;
  },
  displayCurrency: string,
): ForeignAmount | null {
  const display = (displayCurrency || "INR").toUpperCase();
  const currency = (transaction.original_currency ?? "").toUpperCase();
  const rate = Number(transaction.fx_rate ?? 1);
  const amount = Number(
    transaction.original_amount ?? transaction.amount ?? 0,
  );
  const base = Number(transaction.amount) || 0;

  if (
    !currency ||
    currency === display ||
    !isSupportedCurrency(currency) ||
    !Number.isFinite(rate) ||
    rate <= 0 ||
    rate === 1 ||
    !Number.isFinite(amount)
  ) {
    return null;
  }

  return { amount, currency, base };
}
