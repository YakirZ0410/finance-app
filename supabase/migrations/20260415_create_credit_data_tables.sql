create table if not exists public.credit_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  provider_account_id text,
  display_name text not null,
  status text not null default 'pending',
  connection_mode text not null default 'aggregator',
  consent_expires_at timestamptz,
  last_synced_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists credit_connections_user_id_idx
  on public.credit_connections(user_id);

create unique index if not exists credit_connections_provider_account_unique_idx
  on public.credit_connections(user_id, provider, provider_account_id)
  where provider_account_id is not null;

create table if not exists public.credit_sync_runs (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.credit_connections(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending',
  sync_mode text not null default 'manual',
  started_at timestamptz not null default timezone('utc', now()),
  finished_at timestamptz,
  transactions_received integer not null default 0,
  transactions_inserted integer not null default 0,
  error_message text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists credit_sync_runs_user_id_idx
  on public.credit_sync_runs(user_id);

create index if not exists credit_sync_runs_connection_id_idx
  on public.credit_sync_runs(connection_id);

create table if not exists public.credit_transactions_raw (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.credit_connections(id) on delete cascade,
  sync_run_id uuid references public.credit_sync_runs(id) on delete set null,
  provider text not null,
  provider_transaction_id text not null,
  posted_at date not null,
  merchant_name text,
  description text not null,
  amount numeric(12,2) not null,
  currency text not null default 'ILS',
  status text not null default 'pending_review',
  imported_transaction_id uuid references public.transactions(id) on delete set null,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists credit_transactions_raw_user_id_idx
  on public.credit_transactions_raw(user_id);

create index if not exists credit_transactions_raw_connection_id_idx
  on public.credit_transactions_raw(connection_id);

create unique index if not exists credit_transactions_raw_provider_unique_idx
  on public.credit_transactions_raw(user_id, provider, provider_transaction_id);

alter table public.credit_connections enable row level security;
alter table public.credit_sync_runs enable row level security;
alter table public.credit_transactions_raw enable row level security;

drop policy if exists "credit_connections_select_own" on public.credit_connections;
create policy "credit_connections_select_own"
  on public.credit_connections
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "credit_connections_insert_own" on public.credit_connections;
create policy "credit_connections_insert_own"
  on public.credit_connections
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "credit_connections_update_own" on public.credit_connections;
create policy "credit_connections_update_own"
  on public.credit_connections
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "credit_connections_delete_own" on public.credit_connections;
create policy "credit_connections_delete_own"
  on public.credit_connections
  for delete
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "credit_sync_runs_select_own" on public.credit_sync_runs;
create policy "credit_sync_runs_select_own"
  on public.credit_sync_runs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "credit_sync_runs_insert_own" on public.credit_sync_runs;
create policy "credit_sync_runs_insert_own"
  on public.credit_sync_runs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "credit_sync_runs_update_own" on public.credit_sync_runs;
create policy "credit_sync_runs_update_own"
  on public.credit_sync_runs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "credit_transactions_raw_select_own" on public.credit_transactions_raw;
create policy "credit_transactions_raw_select_own"
  on public.credit_transactions_raw
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "credit_transactions_raw_insert_own" on public.credit_transactions_raw;
create policy "credit_transactions_raw_insert_own"
  on public.credit_transactions_raw
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "credit_transactions_raw_update_own" on public.credit_transactions_raw;
create policy "credit_transactions_raw_update_own"
  on public.credit_transactions_raw
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
