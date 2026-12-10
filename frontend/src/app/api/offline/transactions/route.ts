import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import {
  captureTransaction,
  isValidClientId,
  type CapturedTransactionInput,
} from "@/lib/transactions/capture";

/**
 * Authenticated replay endpoint for the offline queue. The browser posts the
 * same `clientId` on every retry, so a response lost in transit cannot create a
 * second transaction row.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { ok: false, error: "Your session expired. Sign in again to sync." },
      { status: 401 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid sync request." },
      { status: 400 },
    );
  }

  const payload = body as { clientId?: unknown; transaction?: unknown };

  if (!isValidClientId(payload.clientId)) {
    return NextResponse.json(
      { ok: false, error: "That offline entry is missing its id." },
      { status: 400 },
    );
  }

  const raw =
    payload.transaction && typeof payload.transaction === "object"
      ? (payload.transaction as Record<string, unknown>)
      : null;

  if (!raw) {
    return NextResponse.json(
      { ok: false, error: "Invalid transaction." },
      { status: 400 },
    );
  }

  const type =
    raw.type === "income" ? "income" : raw.type === "expense" ? "expense" : null;

  if (!type) {
    return NextResponse.json(
      { ok: false, error: "Choose expense or income." },
      { status: 400 },
    );
  }

  const walletValue = raw.walletId;
  const walletId =
    walletValue == null || walletValue === "" ? null : Number(walletValue);

  const input: CapturedTransactionInput = {
    type,
    name: typeof raw.name === "string" ? raw.name : "",
    amount: Number(raw.amount),
    category: typeof raw.category === "string" ? raw.category : "",
    date: typeof raw.date === "string" ? raw.date : "",
    description: typeof raw.description === "string" ? raw.description : "",
    walletId: Number.isInteger(walletId) ? walletId : null,
    allowDuplicate: true,
    clientId: payload.clientId,
  };

  try {
    const result = await captureTransaction(supabase, user.id, input);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not sync that transaction right now." },
      { status: 500 },
    );
  }
}
