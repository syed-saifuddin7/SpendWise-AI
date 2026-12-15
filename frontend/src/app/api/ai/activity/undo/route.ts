import { NextResponse } from "next/server";

import { undoActivity } from "@/lib/ai/activity";
import { readJsonBody } from "@/lib/http/read-json";
import { rateLimit } from "@/lib/http/rate-limit";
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

  const limit = rateLimit(`ai-undo:user:${user.id}`, 30, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please wait a moment." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const id = Number((parsed.body as { id?: unknown })?.id);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "That action could not be found." }, { status: 400 });
  }

  try {
    const result = await undoActivity(user.id, id);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not undo that action right now." },
      { status: 500 },
    );
  }
}
