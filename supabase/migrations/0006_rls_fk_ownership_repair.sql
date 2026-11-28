-- SpendWise AI — RLS foreign-key ownership repair
--
-- Run once in the Supabase SQL editor, after 0005_rls_fk_ownership.sql.
--
-- Why: an earlier copy of 0005 created the correct policy names but with only
-- `auth.uid() = user_id` checks. That protects rows, but it still lets a user
-- attach a child row to another user's wallet, category, or recurring plan.
-- This repair replaces those policies with the full ownership checks.
-- It is idempotent and modifies no data.

begin;

-- Legacy permissive policies have the same names on several tables. Because
-- permissive policies are ORed together, leaving them in place would keep the
-- weaker `auth.uid() = user_id` checks available even after the hardened
-- policies below are created. Drop them explicitly first.
drop policy if exists "Users can create own expenses" on public.expenses;
drop policy if exists "Users can delete own expenses" on public.expenses;
drop policy if exists "Users can update own expenses" on public.expenses;
drop policy if exists "Users can view own expenses" on public.expenses;

drop policy if exists "Users can create own recurring expenses" on public.recurring_expenses;
drop policy if exists "Users can delete own recurring expenses" on public.recurring_expenses;
drop policy if exists "Users can update own recurring expenses" on public.recurring_expenses;
drop policy if exists "Users can view own recurring expenses" on public.recurring_expenses;

drop policy if exists "Users can create own category budgets" on public.category_budgets;
drop policy if exists "Users can delete own category budgets" on public.category_budgets;
drop policy if exists "Users can update own category budgets" on public.category_budgets;
drop policy if exists "Users can view own category budgets" on public.category_budgets;

-- Transactions ---------------------------------------------------------------

drop policy if exists "transactions_select_own" on public.transactions;
drop policy if exists "transactions_insert_own" on public.transactions;
drop policy if exists "transactions_update_own" on public.transactions;
drop policy if exists "transactions_delete_own" on public.transactions;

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

-- Legacy expenses ------------------------------------------------------------

drop policy if exists "expenses_select_own" on public.expenses;
drop policy if exists "expenses_insert_own" on public.expenses;
drop policy if exists "expenses_update_own" on public.expenses;
drop policy if exists "expenses_delete_own" on public.expenses;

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

-- Recurring plans ------------------------------------------------------------

drop policy if exists "recurring_expenses_select_own" on public.recurring_expenses;
drop policy if exists "recurring_expenses_insert_own" on public.recurring_expenses;
drop policy if exists "recurring_expenses_update_own" on public.recurring_expenses;
drop policy if exists "recurring_expenses_delete_own" on public.recurring_expenses;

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

-- Category budgets -----------------------------------------------------------

drop policy if exists "category_budgets_select_own" on public.category_budgets;
drop policy if exists "category_budgets_insert_own" on public.category_budgets;
drop policy if exists "category_budgets_update_own" on public.category_budgets;
drop policy if exists "category_budgets_delete_own" on public.category_budgets;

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

notify pgrst, 'reload schema';

-- Verification (run separately):
--   select tablename, policyname, with_check
--   from pg_policies
--   where schemaname = 'public'
--     and tablename in ('transactions','expenses','recurring_expenses','category_budgets')
--   order by tablename, policyname;
