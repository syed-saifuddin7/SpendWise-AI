import "server-only";

import { createClient } from "@/lib/supabase/server";

import type { AiMemoryEntry, AiMemoryKind } from "./types";

const MEMORY_KINDS: AiMemoryKind[] = [
  "note",
  "preference",
  "goal",
  "constraint",
];

const MAX_CONTENT = 280;

export function isMemoryKind(value: unknown): value is AiMemoryKind {
  return (
    typeof value === "string" &&
    MEMORY_KINDS.includes(value as AiMemoryKind)
  );
}

type MemoryRow = {
  id: number;
  content: string | null;
  kind: string | null;
  created_at: string | null;
};

function mapMemory(row: MemoryRow): AiMemoryEntry {
  return {
    id: row.id,
    content: String(row.content ?? ""),
    kind: isMemoryKind(row.kind) ? row.kind : "note",
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

/** Returns [] if the table has not been migrated yet, so pages never crash. */
export async function listMemory(userId: string): Promise<AiMemoryEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_memory")
    .select("id, content, kind, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return [];

  return ((data ?? []) as MemoryRow[]).map(mapMemory);
}

export async function addMemory(
  userId: string,
  input: { content: unknown; kind: unknown },
): Promise<{ ok: true; entry: AiMemoryEntry } | { ok: false; error: string }> {
  const content = String(input.content ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CONTENT);

  if (!content) {
    return { ok: false, error: "Write something for the assistant to remember." };
  }

  const kind: AiMemoryKind = isMemoryKind(input.kind) ? input.kind : "note";

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_memory")
    .insert({ user_id: userId, content, kind })
    .select("id, content, kind, created_at")
    .single();

  if (error) {
    const missingTable =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      /schema cache/i.test(error.message);

    return {
      ok: false,
      error: missingTable
        ? "Financial memory needs migration 0008_ai_v3.sql to be run."
        : `Could not save that memory: ${error.message}`,
    };
  }

  return { ok: true, entry: mapMemory(data as MemoryRow) };
}

export async function deleteMemory(
  userId: string,
  id: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "That memory could not be found." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("ai_memory")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    return { ok: false, error: `Could not forget that: ${error.message}` };
  }

  return { ok: true };
}
