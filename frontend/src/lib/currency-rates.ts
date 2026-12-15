import "server-only";

import { SUPPORTED_CURRENCIES } from "@/lib/settings";

export type CurrencyRates = {
  base: string;
  date: string;
  source: "live" | "fallback";
  rates: Record<string, number>;
};

const SUPPORTED = SUPPORTED_CURRENCIES.map((currency) => currency.code);
const SUPPORTED_SET = new Set<string>(SUPPORTED);
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

// Approximate mid-market rates against USD, used only when the rate service is
// unreachable. They are deliberately conservative and marked as fallback.
const USD_RATES: Record<string, number> = {
  USD: 1,
  INR: 83.3,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.6725,
  SGD: 1.34,
};

let cache: { base: string; at: number; value: CurrencyRates } | null = null;

function fallbackRates(base: string): Record<string, number> {
  const baseInUsd = USD_RATES[base] ?? 1;
  const rates: Record<string, number> = {};

  for (const code of SUPPORTED) {
    rates[code] = (USD_RATES[code] ?? 1) / baseInUsd;
  }

  return rates;
}

/**
 * Daily exchange rates for the six supported currencies. The free
 * exchangerate-api feed needs no key, includes AED (the ECB feed does not),
 * and is cached in-process for 12 hours.
 */
export async function getCurrencyRates(base: string): Promise<CurrencyRates> {
  const code = SUPPORTED_SET.has(base.toUpperCase())
    ? base.toUpperCase()
    : "INR";

  if (cache && cache.base === code && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.value;
  }

  try {
    const response = await fetch(
      `https://open.er-api.com/v6/latest/${encodeURIComponent(code)}`,
      { signal: AbortSignal.timeout(6000) },
    );

    if (!response.ok) throw new Error(`Rate service returned ${response.status}`);

    const payload = (await response.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, unknown>;
    };

    if (payload.result !== "success" || !payload.rates) {
      throw new Error("Rate service returned an unexpected payload");
    }

    const rates: Record<string, number> = {};

    for (const supported of SUPPORTED) {
      const value = Number(payload.rates[supported]);
      if (Number.isFinite(value) && value > 0) rates[supported] = value;
    }

    if (!rates[code]) rates[code] = 1;

    const value: CurrencyRates = {
      base: code,
      date: payload.time_last_update_utc
        ? String(payload.time_last_update_utc)
        : "today",
      source: "live",
      rates,
    };

    cache = { base: code, at: Date.now(), value };
    return value;
  } catch {
    const value: CurrencyRates = {
      base: code,
      date: "offline",
      source: "fallback",
      rates: fallbackRates(code),
    };

    // Keep a successful snapshot longer than a failure snapshot.
    if (!cache || cache.base !== code) {
      cache = { base: code, at: Date.now(), value };
    }

    return value;
  }
}
