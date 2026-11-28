"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export type ReceiptUploadResult =
  | { ok: true; path: string }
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

export async function uploadReceipt(file: File): Promise<ReceiptUploadResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "Your session expired. Please sign in again." };
  }

  const extension = ALLOWED_TYPES[file.type];
  if (!extension) {
    return { ok: false, error: "Use a JPG, PNG, WEBP or PDF receipt." };
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return { ok: false, error: "Receipts must be between 1 byte and 10 MB." };
  }

  // The Storage RLS migration requires the first folder to be the owner's UID.
  const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("receipts")
    .upload(path, await file.arrayBuffer(), {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error: `Receipt upload failed: ${uploadError.message}. Has 0007_receipt_storage.sql been run?`,
    };
  }

  revalidatePath("/import");

  return { ok: true, path };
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
