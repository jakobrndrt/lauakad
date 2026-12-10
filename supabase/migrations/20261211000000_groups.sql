-- Groups: many friend groups in one database. Run once, after the two earlier migrations.
-- Everything that exists today becomes the first group, so nothing is lost.
-- Roles: owner (signed up with email), editor (joined with the room code), viewer (opened the invite link).
-- Each account belongs to one group.

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  code text not null unique,
  invite_token text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now()
);
create index if not exists group_members_group_idx on public.group_members (group_id);
create unique index if not exists group_members_one_owner on public.group_members (group_id) where role = 'owner';

-- The tables are reached only through the functions below.
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
revoke all on public.groups, public.group_members from anon, authenticated;

-- Six letters and digits without look-alikes (no 0/O, 1/I/L).
create or replace function public.new_room_code()
returns text language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
  i int;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + get_byte(decode(left(replace(gen_random_uuid()::text, '-', ''), 2), 'hex'), 0) % length(alphabet), 1);
    end loop;
    exit when not exists (select 1 from public.groups where code = c);
  end loop;
  return c;
end $$;

create or replace function public.my_group_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select group_id from public.group_members where user_id = auth.uid() $$;

create or replace function public.can_edit()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((select role in ('owner', 'editor') from public.group_members where user_id = auth.uid()), false) $$;

-- Kept under its old name: the game-icons storage policy uses it. Now it means "may change data".
create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.can_edit() $$;

revoke all on function public.my_group_id(), public.can_edit(), public.is_member() from public, anon;
grant execute on function public.my_group_id(), public.can_edit(), public.is_member() to authenticated;

-- The first group: today's data, and today's accounts as editors.
do $$
declare
  gid uuid;
  t text;
begin
  select id into gid from public.groups order by created_at limit 1;
  if gid is null then
    insert into public.groups (name, code, invite_token)
    values ('Lauakad', public.new_room_code(), replace(gen_random_uuid()::text, '-', ''))
    returning id into gid;
  end if;

  insert into public.group_members (user_id, group_id, role)
  select user_id, gid, 'editor' from public.app_members
  on conflict (user_id) do nothing;

  foreach t in array array['players','games','game_scores','sujefa_results','app_settings','game_timers','play_sessions'] loop
    execute format('alter table public.%I add column if not exists group_id uuid references public.groups(id) on delete cascade', t);
    execute format('update public.%I set group_id = $1 where group_id is null', t) using gid;
    execute format('alter table public.%I alter column group_id set not null', t);
    execute format('alter table public.%I alter column group_id set default public.my_group_id()', t);
    execute format('create index if not exists %I on public.%I (group_id)', t || '_group_idx', t);

    execute format('drop policy if exists members_all on public.%I', t);
    execute format('drop policy if exists group_read on public.%I', t);
    execute format('drop policy if exists group_insert on public.%I', t);
    execute format('drop policy if exists group_update on public.%I', t);
    execute format('drop policy if exists group_delete on public.%I', t);
    execute format('create policy group_read on public.%I for select to authenticated using (group_id = public.my_group_id())', t);
    execute format('create policy group_insert on public.%I for insert to authenticated with check (group_id = public.my_group_id() and public.can_edit())', t);
    execute format('create policy group_update on public.%I for update to authenticated using (group_id = public.my_group_id() and public.can_edit()) with check (group_id = public.my_group_id() and public.can_edit())', t);
    execute format('create policy group_delete on public.%I for delete to authenticated using (group_id = public.my_group_id() and public.can_edit())', t);
  end loop;
end $$;

-- Names are unique within a group, not across the database.
alter table public.players drop constraint if exists players_name_key;
alter table public.games drop constraint if exists games_name_key;
alter table public.app_settings drop constraint if exists app_settings_key_key;
alter table public.play_sessions drop constraint if exists play_sessions_pkey;
create unique index if not exists players_group_name_key on public.players (group_id, name);
create unique index if not exists games_group_name_key on public.games (group_id, name);
create unique index if not exists app_settings_group_key_key on public.app_settings (group_id, key);
create unique index if not exists play_sessions_group_day_key on public.play_sessions (group_id, played_on);

-- A guest plays a round or two with the group. Guests have rows in game_scores but never count in the standings.
alter table public.players add column if not exists is_guest boolean not null default false;

-- What the app asks first: which group am I in, and what may I do there?
-- Only owners and editors get the room code; the invite link is read-only, so everyone may see it.
create or replace function public.my_group()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'role', m.role,
    'code', case when m.role <> 'viewer' then g.code end,
    'invite_token', g.invite_token
  )
  from public.group_members m join public.groups g on g.id = m.group_id
  where m.user_id = auth.uid()
$$;

-- Needs a real account (email), not a guest session.
create or replace function public.create_group(group_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := btrim(coalesce(group_name, ''));
  gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'account_required'; end if;
  if exists (select 1 from public.group_members where user_id = uid) then raise exception 'already_in_group'; end if;
  if char_length(clean) not between 1 and 60 then raise exception 'bad_name'; end if;
  insert into public.groups (name, code, invite_token)
  values (clean, public.new_room_code(), replace(gen_random_uuid()::text, '-', ''))
  returning id into gid;
  insert into public.group_members (user_id, group_id, role) values (uid, gid, 'owner');
  return public.my_group();
end $$;

create or replace function public.join_with_code(room_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(room_code, ''), '[^A-Za-z0-9]', '', 'g'));
  gid uuid;
  current_gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select id into gid from public.groups where code = clean;
  if gid is null then raise exception 'unknown_code'; end if;
  select group_id into current_gid from public.group_members where user_id = uid;
  if current_gid is not null and current_gid <> gid then raise exception 'already_in_group'; end if;
  insert into public.group_members (user_id, group_id, role) values (uid, gid, 'editor') on conflict (user_id) do nothing;
  return public.my_group();
end $$;

create or replace function public.join_with_invite(token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  gid uuid;
  current_gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select id into gid from public.groups where invite_token = btrim(coalesce(token, ''));
  if gid is null then raise exception 'unknown_invite'; end if;
  select group_id into current_gid from public.group_members where user_id = uid;
  if current_gid is not null and current_gid <> gid then raise exception 'already_in_group'; end if;
  insert into public.group_members (user_id, group_id, role) values (uid, gid, 'viewer') on conflict (user_id) do nothing;
  return public.my_group();
end $$;

create or replace function public.rename_group(new_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare clean text := btrim(coalesce(new_name, ''));
begin
  if char_length(clean) not between 1 and 60 then raise exception 'bad_name'; end if;
  update public.groups set name = clean
  where id = (select group_id from public.group_members where user_id = auth.uid() and role = 'owner');
  if not found then raise exception 'owner_only'; end if;
  return public.my_group();
end $$;

-- New room code and invite link; people already in the group stay in.
create or replace function public.reset_group_codes()
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  update public.groups set code = public.new_room_code(), invite_token = replace(gen_random_uuid()::text, '-', '')
  where id = (select group_id from public.group_members where user_id = auth.uid() and role = 'owner');
  if not found then raise exception 'owner_only'; end if;
  return public.my_group();
end $$;

revoke all on function public.my_group(), public.create_group(text), public.join_with_code(text), public.join_with_invite(text),
  public.rename_group(text), public.reset_group_codes(), public.new_room_code() from public, anon;
grant execute on function public.my_group(), public.create_group(text), public.join_with_code(text), public.join_with_invite(text),
  public.rename_group(text), public.reset_group_codes() to authenticated;

-- One-off, from the SQL editor only: makes an email account the owner of the first group (today's data).
-- Sign up in the app first, then run:  select public.claim_first_group('you@example.com');
create or replace function public.claim_first_group(owner_email text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid;
  first_gid uuid;
  old_gid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(btrim(owner_email));
  if uid is null then raise exception 'No account with that email. Sign up in the app first.'; end if;
  select id into first_gid from public.groups order by created_at limit 1;

  select group_id into old_gid from public.group_members where user_id = uid;
  if old_gid is not null and old_gid <> first_gid then
    delete from public.group_members where user_id = uid;
    -- the empty group made while signing up goes too, but never one that has players
    delete from public.groups g where g.id = old_gid
      and not exists (select 1 from public.players p where p.group_id = g.id)
      and not exists (select 1 from public.group_members m where m.group_id = g.id);
  end if;

  update public.group_members set role = 'editor' where group_id = first_gid and role = 'owner' and user_id <> uid;
  insert into public.group_members (user_id, group_id, role) values (uid, first_gid, 'owner')
  on conflict (user_id) do update set group_id = excluded.group_id, role = 'owner';

  return (select code from public.groups where id = first_gid);
end $$;
revoke all on function public.claim_first_group(text) from public, anon, authenticated;
