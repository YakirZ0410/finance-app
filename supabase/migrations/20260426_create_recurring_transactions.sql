create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12,2) not null check (amount >= 0),
  category_id uuid references public.categories(id) on delete set null,
  frequency text not null check (frequency in ('monthly', 'yearly')),
  day_of_month integer not null check (day_of_month between 1 and 31),
  start_date date not null,
  end_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint recurring_transactions_end_date_check
    check (end_date is null or end_date >= start_date)
);

create index if not exists recurring_transactions_user_id_idx
  on public.recurring_transactions(user_id);

create index if not exists recurring_transactions_user_active_idx
  on public.recurring_transactions(user_id, is_active);

alter table public.transactions
  add column if not exists source_recurring_id uuid
    references public.recurring_transactions(id) on delete set null,
  add column if not exists source_recurring_period text;

create unique index if not exists transactions_recurring_period_unique_idx
  on public.transactions(user_id, source_recurring_id, source_recurring_period)
  where source_recurring_id is not null and source_recurring_period is not null;

alter table public.recurring_transactions enable row level security;

drop policy if exists "recurring_transactions_select_own" on public.recurring_transactions;
create policy "recurring_transactions_select_own"
  on public.recurring_transactions
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "recurring_transactions_insert_own" on public.recurring_transactions;
create policy "recurring_transactions_insert_own"
  on public.recurring_transactions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "recurring_transactions_update_own" on public.recurring_transactions;
create policy "recurring_transactions_update_own"
  on public.recurring_transactions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "recurring_transactions_delete_own" on public.recurring_transactions;
create policy "recurring_transactions_delete_own"
  on public.recurring_transactions
  for delete
  to authenticated
  using (auth.uid() = user_id);
