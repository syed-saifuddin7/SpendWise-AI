import { NextResponse } from "next/server";

import { answerAiQuestion } from "@/lib/ai/chat";
import { getAiContext } from "@/lib/ai/context";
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

  const question =
    typeof (body as { question?: unknown })?.question === "string"
      ? (body as { question: string }).question
      : "";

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
