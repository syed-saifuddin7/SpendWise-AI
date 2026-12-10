-- SpendWise AI — offline sync (idempotent transaction replay)
--
-- Run once in the Supabase SQL editor, after 0008_ai_v3.sql. This migration is
-- purely additive: it adds one nullable column and one partial unique index and
-- never touches existing rows.
--
-- Why:
--   The app queues confirmed expenses captured while offline, then replays them
--   when the connection returns. Each queue entry carries a client-generated
--   id. Storing it here lets the server recognise a retry (for example, when the
--   insert succeeded but the response was lost) and return success instead of
--   inserting the same transaction twice.
--
--   `null` is allowed and means "not from the offline queue", so every existing
--   row and every online save keeps working unchanged.

begin;

alter table public.transactions
  add column if not exists client_id text;

create unique index if not exists transactions_user_client_id_key
  on public.transactions (user_id, client_id)
  where client_id is not null;

commit;

-- Verification (run separately):
--   select column_name, data_type
--     from information_schema.columns
--    where table_schema = 'public'
--      and table_name = 'transactions'
--      and column_name = 'client_id';
--   select indexname from pg_indexes
--    where schemaname = 'public'
--      and tablename = 'transactions'
--      and indexname = 'transactions_user_client_id_key';
