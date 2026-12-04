-- Lauakad schema. Contains no data and no credentials. Safe to run more than once.

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  created_at timestamptz default now(),
  color text default 'default',
  custom_colors jsonb,
  display_name text
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  counted_in_total boolean default true,
  created_at timestamptz default now(),
  is_small_game boolean default false,
  rules_summary text,
  youtube_url text,
  icon_url text
);

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  score integer not null default 0,
  round_number integer not null,
  created_at timestamptz default now()
);

create table if not exists public.sujefa_results (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  value jsonb not null,
  updated_at timestamptz default now()
);
insert into public.app_settings (key, value)
values ('last_played_date', 'null'::jsonb) on conflict (key) do nothing;

create table if not exists public.game_timers (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer,
  game_id uuid references public.games(id) on delete cascade,
  created_at timestamptz not null default now(),
  player_times jsonb default '{}'::jsonb
);

-- Only accounts listed here can read or change data.
create table if not exists public.app_members (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.app_members enable row level security;
revoke all on public.app_members from anon, authenticated;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.app_members where user_id = auth.uid()) $$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['players','games','game_scores','sujefa_results','app_settings','game_timers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    execute format('drop policy if exists members_all on public.%I', t);
    execute format('create policy members_all on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Called by the scheduled GitHub workflow so the free project sees activity.
create or replace function public.ping()
returns bigint language sql stable security definer set search_path = ''
as $$ select count(*) * 0 + 1 from public.app_settings $$;
grant execute on function public.ping() to anon;

-- Public bucket for game illustrations; only members can change it.
insert into storage.buckets (id, name, public)
values ('game-icons', 'game-icons', true) on conflict (id) do nothing;

drop policy if exists lauakad_icons_write on storage.objects;
create policy lauakad_icons_write on storage.objects for all to authenticated
using (bucket_id = 'game-icons' and public.is_member())
with check (bucket_id = 'game-icons' and public.is_member());
