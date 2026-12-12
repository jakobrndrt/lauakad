-- Instant "new group" ping on the phone. Run once in the Supabase SQL editor.
-- BEFORE running: replace YOUR_PROJECT_REF (the part before .supabase.co) and YOUR_MCP_KEY (same value as the secret LAUAKAD_MCP_KEY).
-- Needs the lauakad-digest function deployed with secrets LAUAKAD_MCP_KEY and NTFY_TOPIC.
create extension if not exists pg_net with schema extensions;

create or replace function public.ping_new_group() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.name = 'group_created' then
    perform net.http_post(
      url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/lauakad-digest?key=YOUR_MCP_KEY',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := '{}'::jsonb
    );
  end if;
  return new;
exception when others then
  return new; -- a failed ping must never block the event
end $$;

drop trigger if exists events_ping_new_group on public.events;
create trigger events_ping_new_group after insert on public.events
  for each row execute function public.ping_new_group();
