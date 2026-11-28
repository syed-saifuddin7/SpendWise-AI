"use server";

import { callGeminiJson, friendlyAiError } from "@/lib/ai/gemini";
import {
  makeImportFingerprint,
  type ParsedImportRow,
} from "@/lib/capture/parse-csv";
import {
  captureCategoryOptions,
  categoryFitsKind,
  guessCategoryFromText,
} from "@/lib/categories";
import { isValidDateKey, todayKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type ReceiptExtraction = {
  name: string;
  amount: number;
  category: string;
  date: string;
  note: string;
};

export type ExtractReceiptResult =
  | { ok: true; draft: ReceiptExtraction }
  | { ok: false; error: string };

export type ExtractStatementResult =
  | { ok: true; rows: ParsedImportRow[]; skipped: number }
  | { ok: false; error: string };

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_STATEMENT_ROWS = 200;

type OwnedFileResult =
  | { ok: true; blob: Blob; mimeType: string }
  | { ok: false; error: string };

async function readOwnFile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  path: string,
): Promise<OwnedFileResult> {
  if (typeof path !== "string" || !path.startsWith(`${userId}/`)) {
    return { ok: false, error: "That receipt could not be found." };
  }

  const { data, error } = await supabase.storage.from("receipts").download(path);
  if (error || !data) {
    return { ok: false, error: "The uploaded receipt could not be opened." };
  }

  if (data.size > MAX_BYTES) {
    return { ok: false, error: "That receipt is too large to scan." };
  }

  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = MIME_BY_EXTENSION[extension] ?? data.type;
  if (!mimeType) {
    return { ok: false, error: "That receipt format cannot be scanned." };
  }

  return { ok: true, blob: data, mimeType };
}

function readText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function readAmount(value: unknown) {
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) && amount > 0 && amount <= 1_000_000_000
    ? Math.round(amount * 100) / 100
    : 0;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export async function extractReceipt(
  path: string,
): Promise<ExtractReceiptResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const [file, categoryResult] = await Promise.all([
    readOwnFile(supabase, user.id, path),
    supabase
      .from("categories")
      .select("id,name,kind")
      .eq("user_id", user.id),
  ]);

  if (!file.ok) return { ok: false, error: file.error };

  const categories = captureCategoryOptions(categoryResult.data ?? []).filter(
    (row) => categoryFitsKind(row.kind, "expense"),
  );
  const categoryByName = new Map(
    categories.map((row) => [row.name.toLowerCase(), row]),
  );
  const categoryNames = categories.map((row) => row.name);
  const prompt = [
    "Extract the purchase details from this receipt.",
    "Return JSON only, with exactly these string/number keys:",
    '{"name":"store or merchant","amount":number,"date":"YYYY-MM-DD","category":"one of the allowed categories or null","note":"short description or empty"}',
    `Allowed categories: ${categoryNames.join(", ") || "none"}.`,
    "Choose Food for restaurants, cafes, bakeries and food delivery; Groceries for supermarkets; Rent for rent; and the closest match otherwise.",
    "If a field is unreadable, use null for amount/date/category and an empty string for text.",
    "Do not invent a merchant or amount.",
  ].join("\n");

  let parsed: unknown;

  try {
    parsed = await callGeminiJson(prompt, {
      mimeType: file.mimeType,
      bytes: new Uint8Array(await file.blob.arrayBuffer()),
    });
  } catch (error) {
    return { ok: false, error: friendlyAiError(error) };
  }

  const result = asRecord(parsed);
  const amount = readAmount(result.amount);
  if (!amount) {
    return {
      ok: false,
      error: "The AI could not read an amount. Fill in the details manually.",
    };
  }

  const rawDate = readText(result.date, 10);
  const date = isValidDateKey(rawDate) ? rawDate : todayKey();

  const merchant = readText(result.name, 120) || "Receipt";
  const note = readText(result.note, 200);
  const requestedRow = categoryByName.get(
    readText(result.category, 60).toLowerCase(),
  );
  const hintedRow = categoryByName.get(
    guessCategoryFromText(`${merchant} ${note}`).toLowerCase(),
  );
  const category =
    (requestedRow && requestedRow.name !== "Other"
      ? requestedRow.name
      : undefined) ??
    hintedRow?.name ??
    categoryByName.get("other")?.name ??
    categoryNames[0] ??
    "Other";

  return {
    ok: true,
    draft: { name: merchant, amount, category, date, note },
  };
}

export async function extractStatement(
  path: string,
): Promise<ExtractStatementResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const file = await readOwnFile(supabase, user.id, path);
  if (!file.ok) return { ok: false, error: file.error };

  if (file.mimeType !== "application/pdf") {
    return { ok: false, error: "Choose a PDF bank statement." };
  }

  const [categoryResult, historyResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id,name,kind")
      .eq("user_id", user.id),
    supabase
      .from("transactions")
      .select("name,category")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .order("date", { ascending: false })
      .limit(1000),
  ]);

  const categories = captureCategoryOptions(categoryResult.data ?? []).filter(
    (row) => categoryFitsKind(row.kind, "expense"),
  );
  const categoryByName = new Map(
    categories.map((row) => [row.name.toLowerCase(), row]),
  );
  const categoryNames = categories.map((row) => row.name);
  const learnedCategories = new Map<string, string>();

  for (const row of historyResult.data ?? []) {
    const name = String(row.name ?? "").trim().toLowerCase();
    const category = categoryByName.get(String(row.category ?? "").toLowerCase());
    if (!name || !category || learnedCategories.has(name)) continue;
    learnedCategories.set(name, String(category.name));
  }

  const prompt = [
    "Extract expense transactions from this bank statement PDF.",
    "Return JSON only, with exactly this shape:",
    '{"transactions":[{"name":"merchant or narration","amount":number,"date":"YYYY-MM-DD","category":"allowed category or null","description":"short note or empty"}]}',
    `Allowed categories: ${categoryNames.join(", ") || "none"}.`,
    `Return at most ${MAX_STATEMENT_ROWS} rows. Skip deposits, credits, interest and transfers.`,
    "Use positive amounts for money spent. Never invent a merchant, date or amount.",
  ].join("\n");

  let parsed: unknown;

  try {
    parsed = await callGeminiJson(prompt, {
      mimeType: "application/pdf",
      bytes: new Uint8Array(await file.blob.arrayBuffer()),
    });
  } catch (error) {
    return { ok: false, error: friendlyAiError(error) };
  }

  const entries = asRecord(parsed).transactions;
  if (!Array.isArray(entries)) {
    return {
      ok: false,
      error: "The AI could not read that statement. Try a clearer PDF.",
    };
  }

  const rows: ParsedImportRow[] = [];
  let skipped = 0;

  for (const entry of entries.slice(0, MAX_STATEMENT_ROWS)) {
    const item = asRecord(entry);
    const name = readText(item.name, 120);
    const amount = readAmount(item.amount);
    const date = readText(item.date, 10);

    if (!name || !amount || !isValidDateKey(date)) {
      skipped += 1;
      continue;
    }

    const requested = categoryByName.get(
      readText(item.category, 60).toLowerCase(),
    );
    const learnedName = learnedCategories.get(name.toLowerCase());
    const learned = learnedName
      ? categoryByName.get(learnedName.toLowerCase())
      : undefined;
    const hinted = categoryByName.get(guessCategoryFromText(name).toLowerCase());
    const category =
      requested?.name ??
      learned?.name ??
      hinted?.name ??
      categoryByName.get("other")?.name ??
      categoryNames[0] ??
      "Other";
    const description = readText(item.description, 200);
    const base = { name, amount, category, date, description };

    rows.push({
      rowNumber: rows.length + 1,
      ...base,
      fingerprint: makeImportFingerprint(base),
    });
  }

  if (rows.length === 0) {
    return {
      ok: false,
      error: "No usable expenses were found in that statement.",
    };
  }

  return { ok: true, rows, skipped };
}
