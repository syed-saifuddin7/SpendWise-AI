-- Phase 30.9: per-transaction original currency and conversion metadata.
--
-- `amount` stays normalised to the account display currency so every existing
-- total, budget, chart and report keeps working without knowing about exchange
-- rates. `original_amount` / `original_currency` preserve what the user typed,
-- and `fx_rate` is display-currency units per one original-currency unit.
--
-- Legacy rows are treated as display-currency rows: they keep their `amount`,
-- get `original_amount = amount`, the account currency and `fx_rate = 1`, so the
-- historical backfill can never mislabel an old transaction as foreign.
--
-- Idempotent: safe to run once on staging/production and to replay on a fresh
-- database.

alter table public.transactions
  add column if not exists original_amount numeric(14, 2),
  add column if not exists original_currency text,
  add column if not exists fx_rate numeric(20, 8);

update public.transactions as t
set
  original_amount = coalesce(t.original_amount, t.amount),
  original_currency = coalesce(
    t.original_currency,
    (
      select coalesce(s.currency, 'INR')
      from public.user_settings as s
      where s.user_id = t.user_id
      limit 1
    ),
    'INR'
  ),
  fx_rate = case
    when t.fx_rate is null or t.fx_rate <= 0 then 1
    else t.fx_rate
  end
where
  t.original_amount is null
  or t.original_currency is null
  or t.fx_rate is null
  or t.fx_rate <= 0;

alter table public.transactions
  alter column original_amount set not null,
  alter column original_currency set not null,
  alter column fx_rate set not null;
