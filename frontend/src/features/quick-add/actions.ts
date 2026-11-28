"use server";

import { revalidatePath } from "next/cache";

import {
  captureCategoryOptions,
  categoryFitsKind,
  defaultCategoryKind,
  isBuiltInCategoryName,
} from "@/lib/categories";
import { isValidDateKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { isTransactionType } from "@/types";

export type CaptureOption = {
  id: number;
  name: string;
  kind: string | null;
};

export type CategoryHint = {
  name: string;
  category: string;
  type: "expense" | "income";
};

export type CaptureOptions = {
  categories: CaptureOption[];
  wallets: Array<{ id: number; name: string }>;
  /** Categories learned from the user's past entries, keyed by name. */
  hints: CategoryHint[];
};

export type CapturedTransactionInput = {
  type: "expense" | "income";
  name: string;
  amount: number;
  category: string;
  date: string;
  description: string;
  walletId?: number | null;
  allowDuplicate?: boolean;
};

export type CaptureResult = { ok: true } | { ok: false; error: string };

export async function getCaptureOptions(): Promise<CaptureOptions> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { categories: [], wallets: [], hints: [] };

  const [categoryResult, walletResult, historyResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id,name,kind")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("wallets")
      .select("id,name")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("name,category,type")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .limit(1000),
  ]);

  const categories = captureCategoryOptions(categoryResult.data ?? []);
  const categoryByName = new Map(
    categories.map((category) => [category.name.toLowerCase(), category]),
  );
  const hints = new Map<string, CategoryHint>();

  for (const row of historyResult.data ?? []) {
    const type = String(row.type);
    if (!isTransactionType(type) || type === "transfer") continue;

    const name = String(row.name ?? "").trim().toLowerCase();
    const category = categoryByName.get(String(row.category ?? "").toLowerCase());

    if (
      !name ||
      !category ||
      !categoryFitsKind(category.kind, type) ||
      hints.has(`${type}|${name}`)
    ) {
      continue;
    }

    hints.set(`${type}|${name}`, {
      name: String(row.name).trim(),
      category: category.name,
      type,
    });
  }

  return {
    categories,
    wallets: (walletResult.data ?? []).map((row) => ({
      id: Number(row.id),
      name: String(row.name),
    })),
    hints: [...hints.values()],
  };
}

function revalidateCaptureAreas() {
  revalidatePath("/transactions");
  revalidatePath("/wallets");
  revalidatePath("/dashboard");
  revalidatePath("/budgets");
  revalidatePath("/categories");
  revalidatePath("/analytics");
  revalidatePath("/monthly-summary");
  revalidatePath("/reports");
  revalidatePath("/import");
}

export async function saveCapturedTransaction(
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

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const { data: categoryRow, error: categoryError } = await supabase
    .from("categories")
    .select("id,kind")
    .eq("user_id", user.id)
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
      supabase
        .from("categories")
        .select("id,name,kind")
        .eq("user_id", user.id),
      supabase
        .from("transactions")
        .select("category")
        .eq("user_id", user.id)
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
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (walletError || !walletRow) {
      return { ok: false, error: "That wallet could not be found." };
    }
  }

  const { data: duplicates, error: duplicateError } = await supabase
    .from("transactions")
    .select("id")
    .eq("user_id", user.id)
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

  const { error: insertError } = await supabase.from("transactions").insert({
    user_id: user.id,
    type: input.type,
    name,
    amount,
    category: resolvedName,
    category_id: categoryId,
    description,
    date,
    wallet_id: walletId,
    transfer_wallet_id: null,
  });

  if (insertError) {
    return { ok: false, error: `Could not save the transaction: ${insertError.message}` };
  }

  revalidateCaptureAreas();

  return { ok: true };
}
