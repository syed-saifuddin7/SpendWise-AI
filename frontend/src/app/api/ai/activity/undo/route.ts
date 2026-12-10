import { NextResponse } from "next/server";

import { undoActivity } from "@/lib/ai/activity";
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

  const id = Number((body as { id?: unknown })?.id);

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
