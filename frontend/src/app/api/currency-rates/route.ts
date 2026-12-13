import { NextResponse, type NextRequest } from "next/server";

import { getCurrencyRates } from "@/lib/currency-rates";
import { getDisplayCurrency } from "@/lib/currency-server";
import { isSupportedCurrency } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Sign in to look up exchange rates." },
      { status: 401 },
    );
  }

  const requested = request.nextUrl.searchParams.get("base");
  const base = isSupportedCurrency(requested)
    ? String(requested).toUpperCase()
    : await getDisplayCurrency(supabase, user.id);

  const rates = await getCurrencyRates(base);

  return NextResponse.json(rates, {
    headers: {
      "Cache-Control": "private, max-age=21600",
    },
  });
}
