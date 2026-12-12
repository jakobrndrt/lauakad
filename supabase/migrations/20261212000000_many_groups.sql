-- Many groups per account. Run once, after 20261211000000_groups.sql.
-- An account may now be in several groups; one of them is "active" and is what the app shows.
-- Nothing is lost: today's memberships stay and become the active group.

-- Membership is per (account, group) now.
alter table public.group_members drop constraint if exists group_members_pkey;
alter table public.group_members add primary key (user_id, group_id);

-- Which group the account is looking at.
create table if not exists public.active_group (
  user_id uuid primary key references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade
);
alter table public.active_group enable row level security;
revoke all on public.active_group from anon, authenticated;

-- The active group, or else the oldest one the account is in. RLS on every data table keeps using this.
create or replace function public.my_group_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select a.group_id from public.active_group a
       join public.group_members m on m.group_id = a.group_id and m.user_id = a.user_id
      where a.user_id = auth.uid()),
    (select group_id from public.group_members where user_id = auth.uid() order by created_at limit 1)
  )
$$;

create or replace function public.can_edit()
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select role in ('owner', 'editor') from public.group_members
                   where user_id = auth.uid() and group_id = public.my_group_id()), false)
$$;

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
  where m.user_id = auth.uid() and m.group_id = public.my_group_id()
$$;

-- Every group the account is in, for the switcher.
create or replace function public.my_groups()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'role', m.role) order by m.created_at), '[]'::jsonb)
  from public.group_members m join public.groups g on g.id = m.group_id
  where m.user_id = auth.uid()
$$;

create or replace function public.switch_group(target uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.group_members where user_id = uid and group_id = target) then raise exception 'not_a_member'; end if;
  insert into public.active_group (user_id, group_id) values (uid, target)
  on conflict (user_id) do update set group_id = excluded.group_id;
  return public.my_group();
end $$;

-- A non-owner may leave. An owner cannot, because the group would have nobody to run it.
create or replace function public.leave_group(target uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if exists (select 1 from public.group_members where user_id = uid and group_id = target and role = 'owner') then raise exception 'owner_cannot_leave'; end if;
  delete from public.group_members where user_id = uid and group_id = target;
  delete from public.active_group where user_id = uid and group_id = target;
  return public.my_group();
end $$;

-- Needs a real account (email). The new group becomes the active one.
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
  if char_length(clean) not between 1 and 60 then raise exception 'bad_name'; end if;
  insert into public.groups (name, code, invite_token)
  values (clean, public.new_room_code(), replace(gen_random_uuid()::text, '-', ''))
  returning id into gid;
  insert into public.group_members (user_id, group_id, role) values (uid, gid, 'owner');
  insert into public.active_group (user_id, group_id) values (uid, gid)
  on conflict (user_id) do update set group_id = excluded.group_id;
  return public.my_group();
end $$;

-- Joining a group you are already in just opens it, and never lowers your role.
create or replace function public.join_with_code(room_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  clean text := upper(regexp_replace(coalesce(room_code, ''), '[^A-Za-z0-9]', '', 'g'));
  gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select id into gid from public.groups where code = clean;
  if gid is null then raise exception 'unknown_code'; end if;
  insert into public.group_members (user_id, group_id, role) values (uid, gid, 'editor')
  on conflict (user_id, group_id) do update set role = case when public.group_members.role = 'viewer' then 'editor' else public.group_members.role end;
  insert into public.active_group (user_id, group_id) values (uid, gid)
  on conflict (user_id) do update set group_id = excluded.group_id;
  return public.my_group();
end $$;

create or replace function public.join_with_invite(token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  gid uuid;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  select id into gid from public.groups where invite_token = btrim(coalesce(token, ''));
  if gid is null then raise exception 'unknown_invite'; end if;
  insert into public.group_members (user_id, group_id, role) values (uid, gid, 'viewer')
  on conflict (user_id, group_id) do nothing;
  insert into public.active_group (user_id, group_id) values (uid, gid)
  on conflict (user_id) do update set group_id = excluded.group_id;
  return public.my_group();
end $$;

create or replace function public.rename_group(new_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare clean text := btrim(coalesce(new_name, ''));
begin
  if char_length(clean) not between 1 and 60 then raise exception 'bad_name'; end if;
  update public.groups set name = clean
  where id = public.my_group_id()
    and exists (select 1 from public.group_members where user_id = auth.uid() and group_id = public.my_group_id() and role = 'owner');
  if not found then raise exception 'owner_only'; end if;
  return public.my_group();
end $$;

create or replace function public.reset_group_codes()
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  update public.groups set code = public.new_room_code(), invite_token = replace(gen_random_uuid()::text, '-', '')
  where id = public.my_group_id()
    and exists (select 1 from public.group_members where user_id = auth.uid() and group_id = public.my_group_id() and role = 'owner');
  if not found then raise exception 'owner_only'; end if;
  return public.my_group();
end $$;

-- The one-off for the first group, adjusted: it no longer removes the owner's other groups.
create or replace function public.claim_first_group(owner_email text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid;
  first_gid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(btrim(owner_email));
  if uid is null then raise exception 'No account with that email. Sign up in the app first.'; end if;
  select id into first_gid from public.groups order by created_at limit 1;
  update public.group_members set role = 'editor' where group_id = first_gid and role = 'owner' and user_id <> uid;
  insert into public.group_members (user_id, group_id, role) values (uid, first_gid, 'owner')
  on conflict (user_id, group_id) do update set role = 'owner';
  return (select code from public.groups where id = first_gid);
end $$;

revoke all on function public.my_groups(), public.switch_group(uuid), public.leave_group(uuid) from public, anon;
grant execute on function public.my_groups(), public.switch_group(uuid), public.leave_group(uuid) to authenticated;
revoke all on function public.claim_first_group(text) from public, anon, authenticated;
