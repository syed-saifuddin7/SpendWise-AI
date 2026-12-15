import { createClient as createBrowserClient } from "@/lib/supabase/client";

import { createReceiptUpload } from "./receipt-actions";

export type ReceiptUploadResult =
  | { ok: true; path: string }
  | { ok: false; error: string };

/**
 * Uploads a receipt directly to the private Storage bucket using a signed URL
 * issued by the server. This keeps large phone photos out of Server Action
 * request bodies while preserving the per-user folder enforced by RLS.
 */
export async function uploadReceiptFile(
  file: File,
): Promise<ReceiptUploadResult> {
  const ticket = await createReceiptUpload({
    fileName: file.name,
    fileType: file.type,
    fileSize: file.size,
  });

  if (!ticket.ok) return ticket;

  const supabase = createBrowserClient();
  const { error } = await supabase.storage
    .from("receipts")
    .uploadToSignedUrl(ticket.path, ticket.token, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return { ok: false, error: `Receipt upload failed: ${error.message}` };
  }

  return { ok: true, path: ticket.path };
}
