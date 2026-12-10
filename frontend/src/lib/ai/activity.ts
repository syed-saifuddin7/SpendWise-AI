import "server-only";

import { revalidatePath } from "next/cache";

import { currentMonthKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

import type {
  AiActivityEntry,
  AiActivityStatus,
} from "./types";

type ActivityRow = {
  id: number;
  kind: string | null;
  title: string | null;
  detail: unknown;
  status: string | null;
  undoable: boolean | null;
  created_at: string | null;
  undone_at: string | null;
};

function isStatus(value: unknown): value is AiActivityStatus {
  return value === "completed" || value === "undone" || value === "failed";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function mapActivity(row: ActivityRow): AiActivityEntry {
  return {
    id: row.id,
    kind:
      row.kind === "question" || row.kind === "memory" ? row.kind : "action",
    title: String(row.title ?? ""),
    detail: asRecord(row.detail),
    status: isStatus(row.status) ? row.status : "completed",
    undoable: Boolean(row.undoable),
    createdAt: row.created_at ?? new Date().toISOString(),
    undoneAt: row.undone_at ?? null,
  };
}

export function revalidateAiAreas() {
  revalidatePath("/ai");
  revalidatePath("/dashboard");
  revalidatePath("/transactions");
  revalidatePath("/wallets");
  revalidatePath("/budgets");
  revalidatePath("/goals");
  revalidatePath("/analytics");
  revalidatePath("/monthly-summary");
  revalidatePath("/reports");
}

/** Returns [] if the table has not been migrated yet, so pages never crash. */
export async function listActivity(
  userId: string,
): Promise<AiActivityEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_activity")
    .select("id, kind, title, detail, status, undoable, created_at, undone_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) return [];

  return ((data ?? []) as ActivityRow[]).map(mapActivity);
}

/** Removes one activity entry owned by the user (used by the activity list). */
export async function deleteActivity(
  userId: string,
  id: number,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "That activity could not be found." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("ai_activity")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) {
    return { ok: false, error: `Could not remove that activity: ${error.message}` };
  }

  revalidatePath("/ai");

  return { ok: true };
}

export async function recordActivity(
  userId: string,
  input: {
    title: string;
    detail: Record<string, unknown>;
    undoable?: boolean;
    kind?: "question" | "action" | "memory";
  },
): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_activity")
    .insert({
      user_id: userId,
      kind: input.kind ?? "action",
      title: input.title.slice(0, 160),
      detail: input.detail,
      status: "completed",
      undoable: input.undoable ?? false,
    })
    .select("id")
    .single();

  if (error) {
    const missingTable =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      /schema cache/i.test(error.message);

    return {
      ok: false,
      error: missingTable
        ? "AI actions need migration 0008_ai_v3.sql to be run."
        : `Could not log the action: ${error.message}`,
    };
  }

  return { ok: true, id: Number((data as { id: number }).id) };
}

export async function undoActivity(
  userId: string,
  id: number,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "That activity could not be found." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_activity")
    .select("id, detail, status, undoable")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return { ok: false, error: `Could not load that activity: ${error.message}` };
  }

  if (!data) {
    return { ok: false, error: "That activity could not be found." };
  }

  if (data.status === "undone") {
    return { ok: false, error: "That action was already undone." };
  }

  if (!data.undoable) {
    return { ok: false, error: "That action can't be undone." };
  }

  const detail = asRecord(data.detail);
  const entity = detail.entity;

  if (entity === "transaction") {
    const recordId = Number(detail.recordId);
    if (!Number.isInteger(recordId) || recordId <= 0) {
      return { ok: false, error: "That transaction could not be found." };
    }

    const { error: deleteError } = await supabase
      .from("transactions")
      .delete()
      .eq("id", recordId)
      .eq("user_id", userId);

    if (deleteError) {
      return { ok: false, error: `Could not undo the transaction: ${deleteError.message}` };
    }
  } else if (entity === "goal") {
    const recordId = Number(detail.recordId);
    if (!Number.isInteger(recordId) || recordId <= 0) {
      return { ok: false, error: "That goal could not be found." };
    }

    const { data: contributions, error: contributionError } = await supabase
      .from("goal_contributions")
      .select("id")
      .eq("goal_id", recordId)
      .eq("user_id", userId)
      .limit(1);

    if (contributionError) {
      return {
        ok: false,
        error: `Could not check the goal: ${contributionError.message}`,
      };
    }

    if ((contributions ?? []).length > 0) {
      return {
        ok: false,
        error:
          "This goal already has contributions, so it can't be auto-removed. Archive or delete it from Goals instead.",
      };
    }

    const { error: deleteError } = await supabase
      .from("goals")
      .delete()
      .eq("id", recordId)
      .eq("user_id", userId);

    if (deleteError) {
      return { ok: false, error: `Could not undo the goal: ${deleteError.message}` };
    }
  } else if (entity === "budget") {
    const month =
      typeof detail.month === "string" ? detail.month : currentMonthKey();
    const hasPrevious = detail.previous !== null && detail.previous !== undefined;
    const previous = Number(detail.previous);

    if (hasPrevious && Number.isFinite(previous)) {
      const { error: restoreError } = await supabase.from("budgets").upsert(
        { user_id: userId, month, amount: previous },
        { onConflict: "user_id,month" },
      );

      if (restoreError) {
        return {
          ok: false,
          error: `Could not restore the previous budget: ${restoreError.message}`,
        };
      }
    } else {
      const { error: deleteError } = await supabase
        .from("budgets")
        .delete()
        .eq("user_id", userId)
        .eq("month", month);

      if (deleteError) {
        return { ok: false, error: `Could not remove the budget: ${deleteError.message}` };
      }
    }
  } else {
    return { ok: false, error: "That action can't be undone." };
  }

  const { error: updateError } = await supabase
    .from("ai_activity")
    .update({ status: "undone", undone_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);

  if (updateError) {
    return {
      ok: false,
      error: `The change was reversed but the log could not be updated: ${updateError.message}`,
    };
  }

  revalidateAiAreas();

  return { ok: true, message: "Action undone." };
}
