-- SpendWise AI — RLS foreign-key ownership hardening
--
-- Run once in the Supabase SQL editor, after 0004_category_colors_kinds.sql.
--
-- Why: Phase 25.7 / 31.1. Row policies already scope every table to auth.uid(),
-- but inserts could still reference another user's wallet, category, or
-- recurring plan through a foreign key. That does not expose the other user's
-- rows, but it creates cross-account links. This migration makes writes prove
-- that referenced rows belong to the signed-in user too.
--
-- It only changes policies. No data is modified.

begin;

-- ---------------------------------------------------------------------------
-- Helper: drop existing policies on the affected tables so this file is safe
-- to re-run and does not depend on legacy policy names.
-- ---------------------------------------------------------------------------

do $$
declare
  policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'transactions',
        'expenses',
        'recurring_expenses',
        'category_budgets'
      )
  loop
    execute format(
      'drop policy %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Transactions
-- ---------------------------------------------------------------------------

alter table public.transactions enable row level security;

create policy "transactions_select_own" on public.transactions
  for select using (auth.uid() = user_id);

create policy "transactions_insert_own" on public.transactions
  for insert with check (
    auth.uid() = user_id
    and (wallet_id is null or exists (
      select 1 from public.wallets w
      where w.id = wallet_id and w.user_id = auth.uid()
    ))
    and (transfer_wallet_id is null or exists (
      select 1 from public.wallets w
      where w.id = transfer_wallet_id and w.user_id = auth.uid()
    ))
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
    and (recurring_expense_id is null or exists (
      select 1 from public.recurring_expenses r
      where r.id = recurring_expense_id and r.user_id = auth.uid()
    ))
  );

create policy "transactions_update_own" on public.transactions
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (wallet_id is null or exists (
      select 1 from public.wallets w
      where w.id = wallet_id and w.user_id = auth.uid()
    ))
    and (transfer_wallet_id is null or exists (
      select 1 from public.wallets w
      where w.id = transfer_wallet_id and w.user_id = auth.uid()
    ))
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
    and (recurring_expense_id is null or exists (
      select 1 from public.recurring_expenses r
      where r.id = recurring_expense_id and r.user_id = auth.uid()
    ))
  );

create policy "transactions_delete_own" on public.transactions
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Legacy expenses
-- ---------------------------------------------------------------------------

alter table public.expenses enable row level security;

create policy "expenses_select_own" on public.expenses
  for select using (auth.uid() = user_id);

create policy "expenses_insert_own" on public.expenses
  for insert with check (
    auth.uid() = user_id
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
    and (recurring_expense_id is null or exists (
      select 1 from public.recurring_expenses r
      where r.id = recurring_expense_id and r.user_id = auth.uid()
    ))
  );

create policy "expenses_update_own" on public.expenses
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
    and (recurring_expense_id is null or exists (
      select 1 from public.recurring_expenses r
      where r.id = recurring_expense_id and r.user_id = auth.uid()
    ))
  );

create policy "expenses_delete_own" on public.expenses
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Recurring plans
-- ---------------------------------------------------------------------------

alter table public.recurring_expenses enable row level security;

create policy "recurring_expenses_select_own" on public.recurring_expenses
  for select using (auth.uid() = user_id);

create policy "recurring_expenses_insert_own" on public.recurring_expenses
  for insert with check (
    auth.uid() = user_id
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
  );

create policy "recurring_expenses_update_own" on public.recurring_expenses
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
  );

create policy "recurring_expenses_delete_own" on public.recurring_expenses
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Category budgets
-- ---------------------------------------------------------------------------

alter table public.category_budgets enable row level security;

create policy "category_budgets_select_own" on public.category_budgets
  for select using (auth.uid() = user_id);

create policy "category_budgets_insert_own" on public.category_budgets
  for insert with check (
    auth.uid() = user_id
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
  );

create policy "category_budgets_update_own" on public.category_budgets
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (category_id is null or exists (
      select 1 from public.categories c
      where c.id = category_id and c.user_id = auth.uid()
    ))
  );

create policy "category_budgets_delete_own" on public.category_budgets
  for delete using (auth.uid() = user_id);

commit;

-- Verification (run separately):
--   select tablename, policyname from pg_policies
--    where schemaname = 'public'
--      and tablename in ('transactions','expenses','recurring_expenses','category_budgets')
--    order by tablename, policyname;
