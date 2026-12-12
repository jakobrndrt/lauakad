// Visits, signups and activity, read from public.events and public.groups with the function's service role.
// Shared by the lauakad-mcp tool get_activity and the lauakad-digest push summary.
const base = () => Deno.env.get("SUPABASE_URL")!;
const key = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const get = async <T>(table: string, select: string, filter: string): Promise<T[]> => {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${base()}/rest/v1/${table}?select=${select}&${filter}`, {
      headers: { apikey: key(), authorization: `Bearer ${key()}`, range: `${from}-${from + 999}`, "range-unit": "items" },
    });
    if (!res.ok) throw new Error(`Database read failed (${table}: ${res.status})`);
    const page = (await res.json()) as T[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
};

type Ev = { name: string; at: string; visit: string | null; group_id: string | null; night: string | null; props: Record<string, unknown> };

const window = (events: Ev[], from: number, to: number) => {
  const inside = events.filter((e) => { const t = Date.parse(e.at); return t >= from && t < to; });
  const visits = (name: string) => new Set(inside.filter((e) => e.name === name).map((e) => e.visit ?? e.at)).size;
  const count = (name: string) => inside.filter((e) => e.name === name).length;
  return {
    landing_visits: visits("landing_view"),
    demo_finished: visits("demo_done"),
    create_clicks: visits("cta_click"),
    app_opens: visits("app_open"),
    groups_created: count("group_created"),
    groups_joined: count("group_joined"),
    games_logged: count("game_logged"),
    active_groups: new Set(inside.filter((e) => e.name === "game_logged" && e.group_id).map((e) => e.group_id)).size,
  };
};

/** Activity for the last `days` days, the days before it for comparison, and totals. */
export const activity = async (days = 1) => {
  const now = Date.now();
  const span = days * 86400000;
  const since = new Date(now - 2 * span).toISOString();
  const [events, groups] = await Promise.all([
    get<Ev>("events", "name,at,visit,group_id,night,props", `at=gte.${since}&order=at.asc`),
    get<{ name: string; created_at: string }>("groups", "name,created_at", "order=created_at.desc"),
  ]);
  return {
    period_days: days,
    now: window(events, now - span, now + 1),
    before: window(events, now - 2 * span, now - span),
    groups_total: groups.length,
    newest_groups: groups.slice(0, 5).map((g) => ({ name: g.name, created: g.created_at })),
  };
};

/** One short Estonian line block for the push notification. */
export const digestText = (a: Awaited<ReturnType<typeof activity>>) => {
  const n = a.now;
  const lines = [
    `${n.landing_visits} külastust, ${n.create_clicks} vajutust "Loo oma grupp"`,
    `${n.groups_created} uut gruppi, ${n.groups_joined} liitumist`,
    `${n.games_logged} mängu logitud (${n.active_groups} aktiivset gruppi)`,
    `Gruppe kokku: ${a.groups_total}`,
  ];
  return lines.join("\n");
};
