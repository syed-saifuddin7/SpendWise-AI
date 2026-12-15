"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type ReceiptUploadTicket =
  | { ok: true; path: string; token: string; signedUrl: string }
  | { ok: false; error: string };

export type ReceiptDeleteResult =
  | { ok: true; deleted: boolean }
  | { ok: false; error: string };

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Creates a short-lived signed upload URL. The file itself goes straight from
 * the browser to Supabase Storage, so phone photos are not limited by the
 * Server Action request body size (1 MB by default).
 */
export async function createReceiptUpload(input: {
  fileName: string;
  fileType: string;
  fileSize: number;
}): Promise<ReceiptUploadTicket> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const extension = ALLOWED_TYPES[String(input.fileType ?? "")];
  if (!extension) {
    return { ok: false, error: "Use a JPG, PNG, WEBP or PDF receipt." };
  }

  const size = Number(input.fileSize);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) {
    return { ok: false, error: "Receipts must be between 1 byte and 10 MB." };
  }

  // The Storage RLS migration requires the first folder to be the owner's UID.
  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { data, error } = await supabase.storage
    .from("receipts")
    .createSignedUploadUrl(path);

  if (error || !data) {
    return {
      ok: false,
      error: `Receipt upload could not be started: ${error?.message ?? "unknown error"}. Has 0007_receipt_storage.sql been run?`,
    };
  }

  return { ok: true, path, token: data.token, signedUrl: data.signedUrl };
}

export async function deleteReceipt(path: string): Promise<ReceiptDeleteResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  if (typeof path !== "string" || !path.startsWith(`${user.id}/`)) {
    return { ok: false, error: "That receipt could not be found." };
  }

  const { data, error } = await supabase.storage
    .from("receipts")
    .remove([path]);

  if (error) {
    return { ok: false, error: `Could not remove the receipt: ${error.message}` };
  }

  revalidatePath("/import");

  return { ok: true, deleted: (data ?? []).length > 0 };
}
