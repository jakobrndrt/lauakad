-- Visits and signups on your phone, straight from the database (no function, no keys).
-- Run once in the Supabase SQL editor. FIRST change YOUR_TOPIC below to your secret ntfy topic name.
-- Sends: a daily summary at 20:00 Tallinn time and an instant ping when a group is created.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema extensions;

create table if not exists public.notify_settings (id int primary key default 1 check (id = 1), topic text not null);
alter table public.notify_settings enable row level security;
revoke all on public.notify_settings from anon, authenticated;
insert into public.notify_settings (id, topic) values (1, 'YOUR_TOPIC')
  on conflict (id) do update set topic = excluded.topic;

create or replace function public.ntfy(title text, body text, tags text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare t text;
begin
  select topic into t from public.notify_settings where id = 1;
  if t is null then return; end if;
  perform net.http_post(
    url := 'https://ntfy.sh',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('topic', t, 'title', title, 'message', body, 'tags', jsonb_build_array(tags))
  );
end $$;
revoke all on function public.ntfy(text, text, text) from public, anon, authenticated;

create or replace function public.send_digest() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v int; c int; o int; gc int; gj int; gl int; ag int; gt int;
begin
  select count(distinct visit) filter (where name = 'landing_view'),
         count(distinct visit) filter (where name = 'cta_click'),
         count(distinct visit) filter (where name = 'app_open'),
         count(*) filter (where name = 'group_created'),
         count(*) filter (where name = 'group_joined'),
         count(*) filter (where name = 'game_logged'),
         count(distinct group_id) filter (where name = 'game_logged')
    into v, c, o, gc, gj, gl, ag
    from public.events where at > now() - interval '24 hours';
  select count(*) into gt from public.groups;
  perform public.ntfy('Lauakad: viimased 24 h',
    v || ' külastust, ' || c || ' vajutust "Loo oma grupp", ' || o || E' app''i avamist\n'
    || gc || ' uut gruppi, ' || gj || E' liitumist\n'
    || gl || ' mängu logitud (' || ag || E' aktiivset gruppi)\nGruppe kokku: ' || gt,
    'chart_with_upwards_trend');
end $$;
revoke all on function public.send_digest() from public, anon, authenticated;

create or replace function public.ping_new_group() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.name = 'group_created' then
    perform public.ntfy('Uus grupp Lauakadas', 'Gruppe kokku: ' || (select count(*) from public.groups), 'tada');
  end if;
  return new;
exception when others then
  return new; -- a failed ping must never block the event
end $$;
drop trigger if exists events_ping_new_group on public.events;
create trigger events_ping_new_group after insert on public.events
  for each row execute function public.ping_new_group();

-- 18:00 UTC = 20:00 Tallinn in winter (21:00 in summer)
select cron.unschedule('lauakad-digest') where exists (select 1 from cron.job where jobname = 'lauakad-digest');
select cron.schedule('lauakad-digest', '0 18 * * *', 'select public.send_digest()');

-- test now: select public.send_digest();
