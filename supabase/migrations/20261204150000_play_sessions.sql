-- One row per game night. Safe to run more than once.
create table if not exists public.play_sessions (
  played_on date primary key,
  created_at timestamptz not null default now()
);

alter table public.play_sessions enable row level security;
revoke all on public.play_sessions from anon;
grant select, insert, update, delete on public.play_sessions to authenticated, service_role;
drop policy if exists members_all on public.play_sessions;
create policy members_all on public.play_sessions for all to authenticated
  using (public.is_member()) with check (public.is_member());

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'play_sessions') then
    alter publication supabase_realtime add table public.play_sessions;
  end if;
end $$;

-- Backfill past nights, only while the table is empty so removed days stay removed.
-- Results entered before 06:00 count towards the previous evening.
-- Entries up to 2025-10-12 were bulk-loaded and are not real game nights.
insert into public.play_sessions (played_on)
select d from (
  select ((created_at at time zone 'Europe/Tallinn') - interval '6 hours')::date as d from public.game_scores
  union
  select ((created_at at time zone 'Europe/Tallinn') - interval '6 hours')::date from public.sujefa_results
  union
  select ((value #>> '{}')::timestamptz at time zone 'Europe/Tallinn')::date
  from public.app_settings where key = 'last_played_date' and jsonb_typeof(value) = 'string'
) days
where d > date '2025-10-12' and not exists (select 1 from public.play_sessions)
on conflict do nothing;
