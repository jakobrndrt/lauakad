// Lauakad MCP server: a read-only remote MCP endpoint (Streamable HTTP, stateless JSON) as a Supabase Edge Function.
// Access: a private key in the Edge Function secret LAUAKAD_MCP_KEY, sent as `?key=...` or `Authorization: Bearer ...`.
// The shared PIN is never used here. Data is read with the function's built-in service role, never exposed to the caller.
import {
  type Data, type GameRow, type PlayerRow, type ScoreRow, type SujefaRow,
  currentYear, getNights, getPlays, inSeason, nameOf, nightSummary, playerStats, standings, getTotals,
} from "./stats.ts";
import { activity } from "./activity.ts";

const SUPPORTED = ["2025-06-18", "2025-03-26", "2024-11-05"];
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type, mcp-protocol-version, mcp-session-id",
  "access-control-allow-methods": "POST, OPTIONS",
};

const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const authorised = async (req: Request) => {
  const secret = Deno.env.get("LAUAKAD_MCP_KEY");
  if (!secret || secret.length < 24) return "not-configured" as const;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const given = bearer || new URL(req.url).searchParams.get("key") || "";
  const [a, b] = await Promise.all([sha(given), sha(secret)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0 ? ("ok" as const) : ("denied" as const);
};

// The connector serves one group: the one in the secret LAUAKAD_GROUP_ID, or else the oldest (the original group).
let groupId: string | undefined;
const theGroup = async () => {
  if (groupId) return groupId;
  const fromEnv = Deno.env.get("LAUAKAD_GROUP_ID");
  if (fromEnv) return (groupId = fromEnv);
  const rows = await rest<{ id: string }>("groups", "id", "order=created_at.asc&limit=1");
  if (!rows[0]) throw new Error("No group found");
  return (groupId = rows[0].id);
};

const rest = async <T>(table: string, select: string, filter = ""): Promise<T[]> => {
  const base = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${base}/rest/v1/${table}?select=${select}${filter ? `&${filter}` : ""}`, {
      headers: { apikey: key, authorization: `Bearer ${key}`, range: `${from}-${from + 999}`, "range-unit": "items" },
    });
    if (!res.ok) throw new Error(`Database read failed (${table}: ${res.status})`);
    const page = (await res.json()) as T[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
};

const load = async (): Promise<Data> => {
  const f = `group_id=eq.${await theGroup()}`;
  const [players, games, scores, sujefa] = await Promise.all([
    rest<PlayerRow>("players", "id,name,display_name", `${f}&is_guest=eq.false`),
    rest<GameRow>("games", "id,name,counted_in_total,is_small_game", f),
    rest<ScoreRow>("game_scores", "game_id,player_id,score,round_number,created_at", f),
    rest<SujefaRow>("sujefa_results", "player_id,created_at", f),
  ]);
  // visitors are not in the player list, and their rows stay out of the totals
  const own = new Set(players.map((p) => p.id));
  return { players, games, scores: scores.filter((r) => own.has(r.player_id)), sujefa };
};

const seasonArg = { type: ["integer", "string"], description: "Season year, e.g. 2026, or \"all\" for all time. Defaults to the current year." };
const parseSeason = (v: unknown): number | null => {
  if (v === undefined || v === null || v === "") return currentYear();
  if (v === "all") return null;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error('season must be a year like 2026 or "all"');
  return n;
};
const lower = (s: string) => s.trim().toLowerCase();

const TOOLS = [
  {
    name: "get_standings",
    description: "Season standings: points per player (counted games only), place, gap to the leader and sujefa wins. Points are placement points (big games 4-3-2-1, small games 1 for the winner).",
    inputSchema: { type: "object", properties: { season: seasonArg } },
  },
  {
    name: "list_game_nights",
    description: "Recent game nights, newest first, each with the games played, winners, scores and points earned. A new game within 6 hours of the last belongs to the same night.",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50, description: "How many nights (default 5)" }, season: seasonArg } },
  },
  {
    name: "get_game_night",
    description: "One game night in full. Without a date, the latest one.",
    inputSchema: { type: "object", properties: { date: { type: "string", description: "Night date, yyyy-MM-dd (evening before 06:00 counts to the previous day)" } } },
  },
  {
    name: "list_games",
    description: "All games with how many times each was played and who won most.",
    inputSchema: { type: "object", properties: { season: seasonArg } },
  },
  {
    name: "get_game_history",
    description: "Every recorded play of one game (name matched case-insensitively, partial ok), newest first, with scores and winners, plus win counts.",
    inputSchema: { type: "object", required: ["game"], properties: { game: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 100, description: "Default 20" }, season: seasonArg } },
  },
  {
    name: "get_player_stats",
    description: "One player's plays, wins, win rate, average place in big games, per-game record, nights played and sujefa wins.",
    inputSchema: { type: "object", required: ["player"], properties: { player: { type: "string" }, season: seasonArg } },
  },
  {
    name: "get_activity",
    description: "How the Lauakad site and app are doing: landing page visits, clicks on Loo oma grupp, app opens, groups created or joined, games logged, for the last N days and the N days before. Not about one group's scores.",
    inputSchema: { type: "object", properties: { days: { type: "integer", minimum: 1, maximum: 90, description: "Days to look back (default 7)" } } },
  },
];

const call = async (name: string, args: Record<string, unknown>) => {
  if (name === "get_activity") return await activity(Math.min(Math.max(Number(args.days ?? 7), 1), 90));
  const data = await load();
  const season = parseSeason(args.season);
  const label = season === null ? "all time" : String(season);
  switch (name) {
    case "get_standings": {
      const rows = standings(data, season);
      return { season: label, leader: rows[0]?.player ?? null, standings: rows };
    }
    case "list_game_nights": {
      const limit = Math.min(Math.max(Number(args.limit ?? 5), 1), 50);
      const nights = getNights(getPlays(data)).filter((n) => inSeason(n.start, season)).reverse().slice(0, limit);
      return { season: label, nights: nights.map(nightSummary) };
    }
    case "get_game_night": {
      const nights = getNights(getPlays(data));
      const date = args.date ? String(args.date) : null;
      const night = date ? nights.find((n) => n.day === date) : nights[nights.length - 1];
      if (!night) throw new Error(date ? `No game night on ${date}` : "No game nights recorded yet");
      return nightSummary(night);
    }
    case "list_games": {
      const plays = getPlays(data).filter((p) => inSeason(p.time, season));
      const names = [...new Set(data.games.map((g) => g.name))];
      return {
        season: label,
        games: names.map((game) => {
          const gp = plays.filter((p) => p.game === game);
          const wins: Record<string, number> = {};
          for (const p of gp) for (const w of p.winners) wins[w] = (wins[w] ?? 0) + 1;
          const top = Object.entries(wins).sort((a, b) => b[1] - a[1])[0];
          return { game, plays: gp.length, most_wins: top ? { player: top[0], wins: top[1] } : null };
        }).sort((a, b) => b.plays - a.plays),
      };
    }
    case "get_game_history": {
      const q = lower(String(args.game ?? ""));
      const matches = data.games.filter((g) => lower(g.name) === q);
      const found = matches.length ? matches : data.games.filter((g) => lower(g.name).includes(q));
      if (found.length !== 1) throw new Error(found.length ? `Several games match: ${found.map((g) => g.name).join(", ")}` : `No game called "${args.game}". Try list_games.`);
      const limit = Math.min(Math.max(Number(args.limit ?? 20), 1), 100);
      const plays = getPlays(data).filter((p) => p.game === found[0].name && inSeason(p.time, season));
      const wins: Record<string, number> = {};
      for (const p of plays) for (const w of p.winners) wins[w] = (wins[w] ?? 0) + 1;
      return {
        game: found[0].name, season: label, total_plays: plays.length, wins,
        plays: plays.slice().reverse().slice(0, limit).map((p) => ({ time: p.time.toISOString(), winners: p.winners, scores: p.scores })),
      };
    }
    case "get_player_stats": {
      const q = lower(String(args.player ?? ""));
      const p = data.players.find((x) => lower(nameOf(x)) === q || lower(x.name) === q);
      if (!p) throw new Error(`No player called "${args.player}". Players: ${data.players.map(nameOf).join(", ")}`);
      return { season: label, ...playerStats(data, nameOf(p), season), points_this_season: getTotals(data, season)[nameOf(p)] };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
};

const ok = (id: unknown, result: unknown) => ({ jsonrpc: "2.0", id, result });
const err = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped JSON-RPC input; this file runs on Deno
const handle = async (msg: any) => {
  const { id, method, params } = msg ?? {};
  if (id === undefined) return null; // notification
  switch (method) {
    case "initialize":
      return ok(id, {
        protocolVersion: SUPPORTED.includes(params?.protocolVersion) ? params.protocolVersion : SUPPORTED[0],
        capabilities: { tools: {} },
        serverInfo: { name: "lauakad", version: "0.1.0" },
        instructions: "Lauakad is a board game score tracker for one friend group. Scores are placement points, so only who finished where matters. All tools are read-only. get_activity reports site visits and signups, not scores. Texts in the app are Estonian; answer in the user's language.",
      });
    case "ping": return ok(id, {});
    case "tools/list": return ok(id, { tools: TOOLS.map((t) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: false } })) });
    case "tools/call": {
      if (!TOOLS.some((t) => t.name === params?.name)) return err(id, -32602, `Unknown tool: ${params?.name}`);
      try {
        const out = await call(params.name, params.arguments ?? {});
        return ok(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      } catch (e) {
        console.error(e);
        return ok(id, { isError: true, content: [{ type: "text", text: e instanceof Error ? e.message : "Something went wrong" }] });
      }
    }
    default: return err(id, -32601, `Method not found: ${method}`);
  }
};

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const auth = await authorised(req);
  if (auth === "not-configured") return json(err(null, -32000, "Server key not configured"), 503);
  if (auth === "denied") return json(err(null, -32001, "Unauthorized"), 401);
  if (req.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { ...CORS, allow: "POST" } });
  let body: unknown;
  try { body = await req.json(); } catch { return json(err(null, -32700, "Parse error"), 400); }
  if (Array.isArray(body)) {
    const replies = (await Promise.all(body.map(handle))).filter((r) => r !== null);
    return replies.length ? json(replies) : new Response(null, { status: 202, headers: CORS });
  }
  const reply = await handle(body);
  return reply ? json(reply) : new Response(null, { status: 202, headers: CORS });
});
