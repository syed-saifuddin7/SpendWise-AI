import { NextResponse } from "next/server";

import { listActivity } from "@/lib/ai/activity";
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
    const activity = await listActivity(user.id);
    return NextResponse.json({ ok: true, activity });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not load AI activity." },
      { status: 500 },
    );
  }
}
