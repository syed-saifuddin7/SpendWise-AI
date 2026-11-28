# Phase 27 — external setup

Receipt vision and PDF statement import are wired in code. Two items must be
configured outside chat before they can be verified end to end.

## 1. Private Storage bucket

Run `supabase/migrations/0007_receipt_storage.sql` in the Supabase SQL editor.
It creates a private `receipts` bucket (images and PDFs, 10 MB limit) with RLS
policies that let each authenticated user access only their own top-level
folder. No public URLs are created.

## 2. AI key (server-only)

Create a Gemini API key in Google AI Studio and add it to the **Vercel staging**
environment as:

- `GEMINI_API_KEY` — required; never add this to a `NEXT_PUBLIC_*` variable.
- `GEMINI_MODEL` — optional override; defaults to `gemini-3.5-flash-lite`.

`gemini-3.5-flash-lite` supports image and PDF inputs, structured JSON output,
and a free tier (quota is per project and can be small). If the key is missing
or the quota is exhausted, the UI shows a friendly message and leaves manual
entry available.

Do **not** add a Supabase service-role key to Vercel, and do not paste any key
into chat. The Gemini key is read only in `src/lib/ai/gemini.ts` on the server
and sent in an `x-goog-api-key` header to Google.

## Verification once both are live

1. `/import` → Upload receipt → **Extract with AI** → check every field →
   Save transaction.
2. `/import` → Choose PDF statement → review extracted expense rows → import,
   then use **Undo import** if needed.
3. Confirm no unknown console errors and delete any test transactions or
   receipts created during verification.
