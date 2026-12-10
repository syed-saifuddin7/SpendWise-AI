import { NextResponse } from "next/server";

import { executeAction } from "@/lib/ai/actions";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const action = (body as { action?: unknown })?.action;

  if (!action || typeof action !== "object") {
    return NextResponse.json({ error: "No action to save." }, { status: 400 });
  }

  try {
    const result = await executeAction(user.id, action);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save that action right now." },
      { status: 500 },
    );
  }
}
