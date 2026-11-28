-- SpendWise AI — private receipt storage
--
-- Run once in the Supabase SQL editor.
--
-- Creates a private Storage bucket for receipts. Every object is stored under
-- "<auth.uid()>/<uuid>.<ext>", and the policies below restrict each authenticated
-- user to their own top-level folder. No public URLs are created.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- RLS is already enabled on storage.objects by Supabase. Do not ALTER that
-- managed table (SQLSTATE 42501); only the policies below are needed.
drop policy if exists "receipts_select_own" on storage.objects;
drop policy if exists "receipts_insert_own" on storage.objects;
drop policy if exists "receipts_delete_own" on storage.objects;

create policy "receipts_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (auth.uid())::text
  );

create policy "receipts_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (auth.uid())::text
  );

create policy "receipts_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (auth.uid())::text
  );

commit;
