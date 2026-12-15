import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isSupportedCurrency } from "@/lib/settings";

/** The account-wide currency every stored `amount` is normalised to. */
export async function getDisplayCurrency(
  supabase: SupabaseClient,
  userId: string,
): Promise<string> {
  const { data } = await supabase
    .from("user_settings")
    .select("currency")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  const currency = (data as { currency?: string | null } | null)?.currency;

  return isSupportedCurrency(currency) ? String(currency) : "INR";
}
