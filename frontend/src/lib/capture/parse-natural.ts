import { todayKey } from "@/lib/dates";

export type CapturedDraft = {
  type: "expense" | "income";
  name: string;
  amount: number;
  category: string;
  date: string;
  description: string;
};

type ParseResult =
  | { ok: true; draft: CapturedDraft }
  | { ok: false; error: string };

const CATEGORY_HINTS: Array<[RegExp, string]> = [
  [/\b(salary|paycheck|pay cheque|credited)\b/i, "Salary"],
  [/\b(freelance|client payment|invoice)\b/i, "Freelance"],
  [/\b(interest|dividend)\b/i, "Interest"],
  [/\b(gift|present)\b/i, "Gift"],
  [/\b(lunch|dinner|breakfast|brunch|swiggy|zomato|coffee|tea|pizza|restaurant|food|snack)\b/i, "Food"],
  [/\b(grocery|groceries|supermarket|vegetables|milk|fruits)\b/i, "Groceries"],
  [/\b(uber|ola|taxi|cab|metro|bus|train|flight|travel)\b/i, "Travel"],
  [/\b(petrol|fuel|gas station)\b/i, "Transport"],
  [/\b(amazon|flipkart|shopping|clothes|shoes|electronics)\b/i, "Shopping"],
  [/\b(movie|netflix|spotify|game|concert|entertainment)\b/i, "Entertainment"],
  [/\b(rent|landlord)\b/i, "Rent"],
  [/\b(electricity|water|internet|wifi|broadband|phone|bill)\b/i, "Bills"],
  [/\b(medicine|pharmacy|doctor|hospital|clinic|health)\b/i, "Health"],
  [/\b(book|books|course|tuition|class|education)\b/i, "Education"],
];

const INCOME_WORDS =
  /\b(salary|paycheck|pay cheque|credited|received|refund|cashback|earned|income|freelance|sold|got paid)\b/i;
const EXPENSE_WORDS =
  /\b(spent|paid|bought|buy|ordered|shopped|gave|sent|purchase|purchased)\b/i;

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function dateFromDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function extractDate(text: string) {
  if (/\byesterday\b/i.test(text)) return dateFromDaysAgo(1);
  if (/\btoday\b/i.test(text)) return todayKey();

  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/);
  if (slash) {
    const day = Number(slash[1]);
    const month = Number(slash[2]);
    const rawYear = Number(slash[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return `${year}-${pad(month)}-${pad(day)}`;
    }
  }

  const ordinal = text.match(/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(st|nd|rd|th)\b/i);
  if (ordinal) {
    const day = Number(ordinal[1]);
    if (day >= 1 && day <= 31) {
      const now = new Date();
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(day)}`;
    }
  }

  return todayKey();
}

function extractAmount(text: string) {
  const withSymbol = text.match(
    /(?:₹|rs\.?|inr|\$|usd)\s*([\d,]+(?:\.\d{1,2})?)/i,
  );
  if (withSymbol) return Number(withSymbol[1].replace(/,/g, ""));

  const candidates = [
    ...text.matchAll(
      /(?<!\d)(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)(?!\d)(?![a-z])/gi,
    ),
  ]
    .map((match) => match[1])
    .filter((value) => !/^\d{4}-\d{2}-\d{2}$/.test(value));

  return candidates.length ? Number(candidates[0].replace(/,/g, "")) : Number.NaN;
}

function guessCategory(text: string, type: "expense" | "income") {
  for (const [pattern, category] of CATEGORY_HINTS) {
    if (pattern.test(text)) return category;
  }
  return type === "income" ? "Other" : "Other";
}

function extractName(text: string, type: "expense" | "income", category: string) {
  let cleaned = text
    .replace(/(?:₹|rs\.?|inr|\$|usd)\s*[\d,]+(?:\.\d{1,2})?/gi, " ")
    .replace(/\b\d{1,3}(?:,\d{3})+|\b\d+(?:\.\d{1,2})?\b/g, " ")
    .replace(/\b\d{1,2}(st|nd|rd|th)\b/gi, " ")
    .replace(/\b(today|yesterday|tomorrow)\b/gi, " ")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b\d{1,2}\/\d{1,2}\/(?:\d{2}|\d{4})\b/g, " ")
    .replace(/^(i\s+)?(spent|paid|bought|buy|ordered|shopped|gave|sent|purchased?|got|received|earned|credited)\s+/i, " ")
    .replace(/\b(on|for|at|to|from|with|about)\b/gi, " ")
    .replace(/[^\p{L}\p{N}\s&.'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    cleaned = type === "income" ? category : category;
  }

  const trimmed = cleaned.length > 60 ? cleaned.slice(0, 60).trim() : cleaned;
  return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : trimmed;
}

/**
 * Parses a spoken/typed sentence into a transaction draft without calling an
 * AI provider. This keeps voice and natural-language quick add usable before
 * a provider key is configured, and gives the server a reviewable draft.
 */
export function parseNaturalTransaction(input: string): ParseResult {
  const text = input.trim();
  if (!text) return { ok: false, error: "Say or type what you spent." };
  if (text.length > 240) {
    return { ok: false, error: "Keep it under 240 characters." };
  }

  const amount = extractAmount(text);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "I couldn't find an amount in that sentence." };
  }
  if (amount > 1_000_000_000) {
    return { ok: false, error: "That amount looks too large." };
  }

  const type: "expense" | "income" = INCOME_WORDS.test(text) ? "income" : "expense";
  const category = guessCategory(text, type);
  const name = extractName(text, type, category);

  return {
    ok: true,
    draft: {
      type,
      name,
      amount: Math.round(amount * 100) / 100,
      category,
      date: extractDate(text),
      description: `Captured from: ${text.slice(0, 240)}`,
    },
  };
}

export function isExpensePhrase(input: string) {
  return EXPENSE_WORDS.test(input) && !INCOME_WORDS.test(input);
}
