import { NextResponse } from "next/server";

import { answerAiQuestion } from "@/lib/ai/chat";
import { getAiContext } from "@/lib/ai/context";
import { readJsonBody } from "@/lib/http/read-json";
import { clientIp, rateLimit } from "@/lib/http/rate-limit";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function tooMany(retryAfterSeconds: number) {
  return NextResponse.json(
    { error: "Too many requests. Please wait a moment." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}

export async function POST(request: Request) {
  const ipLimit = rateLimit(`ai-chat:ip:${clientIp(request)}`, 60, 60_000);
  if (!ipLimit.ok) return tooMany(ipLimit.retryAfterSeconds);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const userLimit = rateLimit(`ai-chat:user:${user.id}`, 30, 60_000);
  if (!userLimit.ok) return tooMany(userLimit.retryAfterSeconds);

  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }

  const body = parsed.body as { question?: unknown };
  const question = typeof body?.question === "string" ? body.question : "";

  try {
    const { context } = await getAiContext();
    const result = await answerAiQuestion({ question, context });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Could not answer that right now." },
      { status: 500 },
    );
  }
}
