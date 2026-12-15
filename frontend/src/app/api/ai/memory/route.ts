import { NextResponse } from "next/server";

import { addMemory, deleteMemory, listMemory } from "@/lib/ai/memory";
import { readJsonBody } from "@/lib/http/read-json";
import { rateLimit } from "@/lib/http/rate-limit";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const memory = await listMemory(user.id);
    return NextResponse.json({ ok: true, memory });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not load financial memory." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const limit = rateLimit(`ai-memory:user:${user.id}`, 30, 60_000);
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

  const record = parsed.body as { content?: unknown; kind?: unknown };

  try {
    const result = await addMemory(user.id, {
      content: record?.content,
      kind: record?.kind,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save that memory right now." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const id = Number(new URL(request.url).searchParams.get("id"));

  try {
    const result = await deleteMemory(user.id, id);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not forget that memory right now." },
      { status: 500 },
    );
  }
}
