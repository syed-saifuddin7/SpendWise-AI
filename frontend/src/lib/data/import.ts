import "server-only";

import { redirect } from "next/navigation";

import { categoryFitsKind } from "@/lib/categories";
import type { CategoryHint } from "@/lib/capture/parse-csv";
import { createClient } from "@/lib/supabase/server";

export type ImportOption = {
  id: string;
  name: string;
  kind?: string | null;
};

export type ImportFingerprint = {
  name: string;
  amount: number;
  date: string;
};

export type ImportData = {
  user: {
    id: string;
    email: string;
    name: string;
  };
  categories: ImportOption[];
  wallets: ImportOption[];
  existingFingerprints: string[];
  categoryHints: CategoryHint[];
};

function fingerprint(row: ImportFingerprint) {
  return [row.name, Number(row.amount).toFixed(2), row.date]
    .map((value) => value.trim().toLowerCase())
    .join("|");
}

export async function getImportData(): Promise<ImportData> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login?next=%2Fimport");
  }

  const [settingsResult, categoriesResult, walletsResult, transactionsResult] =
    await Promise.all([
      supabase
        .from("user_settings")
        .select("display_name")
        .eq("user_id", user.id)
        .maybeSingle(),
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
        .select("name,amount,date,category,type")
        .eq("user_id", user.id)
        .order("date", { ascending: false })
        .limit(2000),
    ]);

  const email = user.email ?? "";
  const displayName =
    typeof settingsResult.data?.display_name === "string" &&
    settingsResult.data.display_name.trim()
      ? settingsResult.data.display_name.trim()
      : email.split("@")[0] || "SpendWise User";

  const categories = (categoriesResult.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    kind: row.kind == null ? null : String(row.kind),
  }));
  const categoryByName = new Map(
    categories.map((category) => [category.name.toLowerCase(), category]),
  );
  const categoryHints = new Map<string, CategoryHint>();

  for (const row of transactionsResult.data ?? []) {
    if (String(row.type) !== "expense") continue;

    const name = String(row.name ?? "").trim().toLowerCase();
    const category = categoryByName.get(String(row.category ?? "").toLowerCase());

    if (
      !name ||
      !category ||
      !categoryFitsKind(category.kind, "expense") ||
      categoryHints.has(name)
    ) {
      continue;
    }

    categoryHints.set(name, {
      name: String(row.name).trim(),
      category: category.name,
    });
  }

  return {
    user: { id: user.id, email, name: displayName },
    categories,
    wallets: (walletsResult.data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
    })),
    existingFingerprints: (transactionsResult.data ?? []).map((row) =>
      fingerprint({
        name: String(row.name),
        amount: Number(row.amount),
        date: String(row.date).slice(0, 10),
      }),
    ),
    categoryHints: [...categoryHints.values()],
  };
}
