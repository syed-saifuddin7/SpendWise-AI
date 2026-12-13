import type { SupabaseClient } from "@supabase/supabase-js";

import {
  captureCategoryOptions,
  categoryFitsKind,
  defaultCategoryKind,
  isBuiltInCategoryName,
} from "@/lib/categories";
import { isValidDateKey } from "@/lib/dates";
import { getDisplayCurrency } from "@/lib/currency-server";

export type CapturedTransactionInput = {
  type: "expense" | "income";
  name: string;
  amount: number;
  category: string;
  date: string;
  description: string;
  walletId?: number | null;
  allowDuplicate?: boolean;
  /**
   * Client-generated idempotency key. Offline replays send the same id again,
   * so a retry after a dropped response never inserts a second row.
   */
  clientId?: string;
};

export type CaptureResult =
  | { ok: true; id?: number; deduped?: boolean }
  | { ok: false; error: string };

const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;

export function isValidClientId(value: unknown): value is string {
  return typeof value === "string" && CLIENT_ID_PATTERN.test(value);
}

/** True when the database predates migration 0009 (no `client_id` column yet). */
export function isMissingClientIdColumn(
  error: { code?: string | null; message?: string | null } | null,
) {
  if (!error) return false;

  const message = error.message ?? "";

  return (
    error.code === "PGRST204" ||
    error.code === "42703" ||
    (/client_id/i.test(message) &&
      /(does not exist|schema cache|column)/i.test(message))
  );
}

/**
 * Validates and writes one captured expense or income. Shared by the quick
 * capture Server Action and the offline sync route so both enforce the same
 * rules. The caller owns auth and cache revalidation.
 */
export async function captureTransaction(
  supabase: SupabaseClient,
  userId: string,
  input: CapturedTransactionInput,
): Promise<CaptureResult> {
  if (input.type !== "expense" && input.type !== "income") {
    return { ok: false, error: "Choose expense or income." };
  }

  const name = String(input.name ?? "").trim();
  const category = String(input.category ?? "").trim();
  const date = String(input.date ?? "").trim();
  const description = String(input.description ?? "").trim();
  const amount = Number(input.amount);

  if (!name || name.length > 120) {
    return { ok: false, error: "Give this transaction a name under 120 characters." };
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) {
    return { ok: false, error: "Enter a valid amount greater than 0." };
  }

  if (!category || category.length > 60) {
    return { ok: false, error: "Choose a category." };
  }

  if (!isValidDateKey(date)) {
    return { ok: false, error: "Choose a valid date." };
  }

  if (description.length > 500) {
    return { ok: false, error: "The captured note is too long." };
  }

  const clientId =
    typeof input.clientId === "string" && input.clientId.trim()
      ? input.clientId.trim()
      : null;

  if (clientId && !isValidClientId(clientId)) {
    return { ok: false, error: "That offline entry could not be identified." };
  }

  // Idempotency: if this exact offline entry already reached the database, treat
  // the replay as success instead of inserting a duplicate.
  let supportsClientId = true;

  if (clientId) {
    const { data: existing, error: existingError } = await supabase
      .from("transactions")
      .select("id")
      .eq("user_id", userId)
      .eq("client_id", clientId)
      .maybeSingle();

    if (existingError) {
      if (!isMissingClientIdColumn(existingError)) {
        return {
          ok: false,
          error: `Could not check for a duplicate save: ${existingError.message}`,
        };
      }

      // Migration 0009 has not been applied yet. Keep working without
      // idempotency rather than failing the user's save.
      supportsClientId = false;
    } else if (existing) {
      return { ok: true, id: Number(existing.id), deduped: true };
    }
  }

  const { data: categoryRow, error: categoryError } = await supabase
    .from("categories")
    .select("id,kind")
    .eq("user_id", userId)
    .eq("name", category)
    .maybeSingle();

  if (categoryError) {
    return { ok: false, error: `Could not check that category: ${categoryError.message}` };
  }

  let resolvedName = category;
  let categoryId: number | null = null;

  if (categoryRow && categoryFitsKind(categoryRow.kind, input.type)) {
    categoryId = Number(categoryRow.id);
  } else if (
    isBuiltInCategoryName(category) &&
    categoryFitsKind(defaultCategoryKind(category), input.type)
  ) {
    // Built-in categories are virtual; the main transaction form saves them
    // with a null category_id, so quick capture must not remap them either.
    categoryId = null;
  } else {
    const [allCategoriesResult, learnedResult] = await Promise.all([
      supabase.from("categories").select("id,name,kind").eq("user_id", userId),
      supabase
        .from("transactions")
        .select("category")
        .eq("user_id", userId)
        .eq("name", name)
        .order("date", { ascending: false })
        .limit(5),
    ]);

    if (allCategoriesResult.error) {
      return {
        ok: false,
        error: `Could not choose a category: ${allCategoriesResult.error.message}`,
      };
    }

    const allCategories = captureCategoryOptions(allCategoriesResult.data ?? []);
    const categoriesByName = new Map(
      allCategories.map((row) => [row.name.toLowerCase(), row]),
    );
    const learned = (learnedResult.data ?? [])
      .map((row) => categoriesByName.get(String(row.category ?? "").toLowerCase()))
      .find((row) => row && categoryFitsKind(row.kind, input.type));
    const fallback =
      learned ??
      allCategories.find((row) => categoryFitsKind(row.kind, input.type)) ??
      null;

    if (!fallback) {
      return { ok: false, error: "Add a category for this transaction type first." };
    }

    resolvedName = fallback.name;
    categoryId = fallback.id < 0 ? null : fallback.id;
  }

  let walletId: number | null = null;
  if (input.walletId != null) {
    walletId = Number(input.walletId);
    if (!Number.isInteger(walletId)) {
      return { ok: false, error: "Choose a valid wallet." };
    }

    const { data: walletRow, error: walletError } = await supabase
      .from("wallets")
      .select("id")
      .eq("id", walletId)
      .eq("user_id", userId)
      .eq("is_active", true)
      .maybeSingle();

    if (walletError || !walletRow) {
      return { ok: false, error: "That wallet could not be found." };
    }
  }

  const { data: duplicates, error: duplicateError } = await supabase
    .from("transactions")
    .select("id")
    .eq("user_id", userId)
    .eq("name", name)
    .eq("amount", amount)
    .eq("date", date)
    .limit(1);

  if (duplicateError) {
    return { ok: false, error: `Could not check duplicates: ${duplicateError.message}` };
  }

  if (duplicates?.length && !input.allowDuplicate) {
    return {
      ok: false,
      error: "That looks like a duplicate. Confirm again to save it anyway.",
    };
  }

  const record: Record<string, unknown> = {
    user_id: userId,
    type: input.type,
    name,
    amount,
    original_amount: amount,
    original_currency: await getDisplayCurrency(supabase, userId),
    fx_rate: 1,
    category: resolvedName,
    category_id: categoryId,
    description,
    date,
    wallet_id: walletId,
    transfer_wallet_id: null,
  };

  if (clientId && supportsClientId) {
    record.client_id = clientId;
  }

  let inserted: { id: number | string } | null = null;
  let insertError: { message: string; code?: string | null } | null = null;

  {
    const { data, error } = await supabase
      .from("transactions")
      .insert(record)
      .select("id")
      .single();
    inserted = data;
    insertError = error;
  }

  if (insertError && clientId && supportsClientId && isMissingClientIdColumn(insertError)) {
    delete record.client_id;

    const { data, error } = await supabase
      .from("transactions")
      .insert(record)
      .select("id")
      .single();
    inserted = data;
    insertError = error;
  }

  if (insertError) {
    return { ok: false, error: `Could not save the transaction: ${insertError.message}` };
  }

  return { ok: true, id: inserted?.id ? Number(inserted.id) : undefined };
}
