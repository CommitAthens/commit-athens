-- Example table. Paste this in Supabase > SQL Editor > Run.
-- Each user can only see and change their own rows (Row Level Security).

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

create policy "Users read own items"
  on public.items for select
  using (auth.uid() = user_id);

create policy "Users add own items"
  on public.items for insert
  with check (auth.uid() = user_id);

create policy "Users update own items"
  on public.items for update
  using (auth.uid() = user_id);

create policy "Users delete own items"
  on public.items for delete
  using (auth.uid() = user_id);

create index if not exists items_user_id_idx on public.items (user_id);
