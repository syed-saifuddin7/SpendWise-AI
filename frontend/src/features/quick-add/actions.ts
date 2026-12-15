"use server";

import { revalidatePath } from "next/cache";

import { captureCategoryOptions, categoryFitsKind } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";
import {
  captureTransaction,
  type CaptureResult,
  type CapturedTransactionInput,
} from "@/lib/transactions/capture";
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

export type { CaptureResult, CapturedTransactionInput };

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
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const result = await captureTransaction(supabase, user.id, input);

  if (result.ok) {
    revalidateCaptureAreas();
  }

  return result;
}
