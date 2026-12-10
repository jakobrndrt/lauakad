-- Privacy-friendly analytics: one row per event, no cookies, no IP, no user ids.
-- Anyone may add an event (that is how the site and app report); only the project owner can read them
-- (Supabase dashboard > SQL editor, or the service role). Safe to run more than once.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  name text not null,
  -- the group an event belongs to; null for the landing page and for events before groups existed
  group_id text,
  -- a random id made when the page opens and never stored: it links the steps of one visit, nothing more
  visit text,
  -- the game night (yyyy-MM-dd, the evening counts until 06:00) for game_logged
  night date,
  props jsonb not null default '{}'::jsonb,
  constraint events_name_ok check (name in (
    'landing_view', 'cta_click', 'demo_step', 'demo_done', 'app_open', 'group_created', 'group_joined', 'game_logged'
  )),
  constraint events_size_ok check (
    char_length(coalesce(group_id, '')) <= 64 and char_length(coalesce(visit, '')) <= 32 and pg_column_size(props) <= 400
  )
);

create index if not exists events_name_at on public.events (name, at);
create index if not exists events_group on public.events (group_id, night) where name = 'game_logged';

alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant insert on public.events to anon, authenticated;
grant usage on sequence public.events_id_seq to anon, authenticated;
drop policy if exists anyone_can_report on public.events;
create policy anyone_can_report on public.events for insert to anon, authenticated with check (true);

-- THE number: of the groups whose first game night is at least 14 days old, how many logged a second night
-- within 14 days of the first? One row per week of first night, plus the groups still waiting.
create or replace view public.analytics_second_night as
with nights as (
  select coalesce(group_id, 'main') as grp, night
  from public.events where name = 'game_logged' and night is not null
  group by 1, 2
), firsts as (
  select grp, min(night) as first_night from nights group by grp
), seconds as (
  select f.grp, f.first_night, min(n.night) as second_night
  from firsts f left join nights n on n.grp = f.grp and n.night > f.first_night
  group by f.grp, f.first_night
)
select
  date_trunc('week', first_night)::date as week_of_first_night,
  count(*) as groups,
  count(*) filter (where second_night is not null and second_night - first_night <= 14) as came_back_within_14d,
  count(*) filter (where first_night > current_date - 14 and (second_night is null or second_night - first_night > 14)) as still_waiting,
  round(100.0 * count(*) filter (where second_night - first_night <= 14)
        / nullif(count(*) filter (where first_night <= current_date - 14 or second_night - first_night <= 14), 0), 0) as pct_back
from seconds
group by 1
order by 1 desc;

-- The landing page demo: how many visits reached each step, and how many pressed a button to create a group.
create or replace view public.analytics_landing_funnel as
select
  count(distinct visit) filter (where name = 'landing_view') as visits,
  count(distinct visit) filter (where name = 'demo_step' and (props->>'step')::int >= 1) as touched_demo,
  count(distinct visit) filter (where name = 'demo_done') as finished_demo,
  count(distinct visit) filter (where name = 'cta_click') as clicked_create,
  count(distinct visit) filter (where name = 'app_open') as opened_app
from public.events
where at > now() - interval '30 days';

create or replace view public.analytics_demo_steps as
select props->>'step' as step, props->>'label' as label, count(distinct visit) as visits
from public.events where name = 'demo_step'
group by 1, 2 order by (props->>'step')::int;

revoke all on public.analytics_second_night, public.analytics_landing_funnel, public.analytics_demo_steps from anon, authenticated;
