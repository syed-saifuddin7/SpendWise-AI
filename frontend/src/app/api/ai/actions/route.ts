import { NextResponse } from "next/server";

import { executeAction } from "@/lib/ai/actions";
import { readJsonBody } from "@/lib/http/read-json";
import { clientIp, rateLimit } from "@/lib/http/rate-limit";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function tooMany(retryAfterSeconds: number) {
  return NextResponse.json(
    { ok: false, error: "Too many requests. Please wait a moment." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}

export async function POST(request: Request) {
  const ipLimit = rateLimit(`ai-actions:ip:${clientIp(request)}`, 40, 60_000);
  if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSeconds);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const userLimit = rateLimit(`ai-actions:user:${user.id}`, 20, 60_000);
  if (!userLimit.ok) return tooMany(userLimit.retryAfterSeconds);

  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const action = (parsed.body as { action?: unknown })?.action;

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
