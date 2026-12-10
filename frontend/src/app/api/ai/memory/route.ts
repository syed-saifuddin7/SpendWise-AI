import { NextResponse } from "next/server";

import { addMemory, deleteMemory, listMemory } from "@/lib/ai/memory";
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const record = body as { content?: unknown; kind?: unknown };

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
