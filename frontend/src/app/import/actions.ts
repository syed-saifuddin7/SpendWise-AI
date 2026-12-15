"use server";

import { revalidatePath } from "next/cache";

import { categoryFitsKind } from "@/lib/categories";
import { getDisplayCurrency } from "@/lib/currency-server";
import { isValidDateKey } from "@/lib/dates";
import {
  makeImportFingerprint,
  type ParsedImportRow,
} from "@/lib/capture/parse-csv";
import { createClient } from "@/lib/supabase/server";

export type ImportRowInput = ParsedImportRow & {
  walletId?: number | null;
};

export type ImportResult =
  | { ok: true; ids: number[]; inserted: number; skipped: number }
  | { ok: false; error: string };

export type UndoResult = { ok: true; deleted: number } | { ok: false; error: string };

function revalidateImportAreas() {
  revalidatePath("/import");
  revalidatePath("/transactions");
  revalidatePath("/wallets");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
  revalidatePath("/categories");
  revalidatePath("/analytics");
  revalidatePath("/monthly-summary");
  revalidatePath("/reports");
}

export async function importTransactions(
  rows: ImportRowInput[],
  allowDuplicates: boolean,
): Promise<ImportResult> {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, error: "No rows were selected." };
  }

  if (rows.length > 1000) {
    return { ok: false, error: "Imports are limited to 1000 rows." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const displayCurrency = await getDisplayCurrency(supabase, user.id);

  const [categoriesResult, walletsResult, existingResult] = await Promise.all([
    supabase.from("categories").select("id,name,kind").eq("user_id", user.id),
    supabase
      .from("wallets")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true),
    supabase
      .from("transactions")
      .select("name,amount,date,category")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .limit(5000),
  ]);

  if (categoriesResult.error || walletsResult.error || existingResult.error) {
    return { ok: false, error: "Could not validate your import data. Try again." };
  }

  const categories = categoriesResult.data ?? [];
  const categoryByName = new Map(
    categories.map((row) => [String(row.name).toLowerCase(), row]),
  );
  const fallbackCategory = categories.find((row) => categoryFitsKind(row.kind, "expense"));

  if (!fallbackCategory) {
    return { ok: false, error: "Add an expense category before importing." };
  }

  const ownedWalletIds = new Set((walletsResult.data ?? []).map((row) => Number(row.id)));
  const existing = new Set(
    (existingResult.data ?? []).map((row) =>
      makeImportFingerprint({
        name: String(row.name),
        amount: Number(row.amount),
        date: String(row.date).slice(0, 10),
      }),
    ),
  );

  // A corrected category in the ledger becomes the default for the same
  // merchant on future imports, without needing a separate rules table.
  const learnedCategories = new Map<string, string>();
  for (const row of existingResult.data ?? []) {
    const name = String(row.name ?? "").trim().toLowerCase();
    const category = categoryByName.get(String(row.category ?? "").toLowerCase());
    if (
      !name ||
      !category ||
      !categoryFitsKind(category.kind, "expense") ||
      learnedCategories.has(name)
    ) {
      continue;
    }
    learnedCategories.set(name, String(category.name));
  }

  const records: Array<Record<string, unknown>> = [];
  let skipped = 0;

  for (const row of rows) {
    const name = String(row.name ?? "").trim();
    const amount = Number(row.amount);
    const date = String(row.date ?? "").trim();

    if (
      !name ||
      name.length > 120 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !isValidDateKey(date)
    ) {
      skipped += 1;
      continue;
    }

    const fingerprint = makeImportFingerprint({ name, amount, date });
    if (existing.has(fingerprint) && !allowDuplicates) {
      skipped += 1;
      continue;
    }

    const requested = categoryByName.get(String(row.category ?? "").toLowerCase());
    const learnedName = learnedCategories.get(name.toLowerCase());
    const learned = learnedName
      ? categoryByName.get(learnedName.toLowerCase())
      : undefined;
    const category =
      requested && categoryFitsKind(requested.kind, "expense")
        ? requested
        : learned && categoryFitsKind(learned.kind, "expense")
          ? learned
          : fallbackCategory;

    const walletId =
      row.walletId != null && ownedWalletIds.has(Number(row.walletId))
        ? Number(row.walletId)
        : null;

    records.push({
      user_id: user.id,
      type: "expense",
      name: name.slice(0, 120),
      amount: Math.round(amount * 100) / 100,
      original_amount: Math.round(amount * 100) / 100,
      original_currency: displayCurrency,
      fx_rate: 1,
      category: String(category.name),
      category_id: Number(category.id),
      description: String(row.description ?? `Imported row ${row.rowNumber}`).slice(0, 500),
      date,
      wallet_id: walletId,
      transfer_wallet_id: null,
    });

    existing.add(fingerprint);
  }

  if (!records.length) {
    return {
      ok: false,
      error: "Every selected row was a duplicate or invalid. Nothing was imported.",
    };
  }

  const ids: number[] = [];

  for (let offset = 0; offset < records.length; offset += 100) {
    const chunk = records.slice(offset, offset + 100);
    const { data, error } = await supabase
      .from("transactions")
      .insert(chunk)
      .select("id");

    if (error) {
      if (ids.length) await undoImport(ids);
      return { ok: false, error: `Import failed: ${error.message}` };
    }

    ids.push(...(data ?? []).map((row) => Number(row.id)));
  }

  revalidateImportAreas();

  return { ok: true, ids, inserted: ids.length, skipped };
}

export async function undoImport(ids: number[]): Promise<UndoResult> {
  const cleanIds = [...new Set(ids)]
    .map((id) => Number(id))
    .filter((id) => Number.isInteger(id) && id > 0);

  if (!cleanIds.length) return { ok: false, error: "Nothing to undo." };

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("user_id", user.id)
    .in("id", cleanIds)
    .select("id");

  if (error) {
    return { ok: false, error: `Could not undo the import: ${error.message}` };
  }

  revalidateImportAreas();

  return { ok: true, deleted: data?.length ?? 0 };
}
