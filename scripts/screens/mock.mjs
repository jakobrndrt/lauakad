// A pretend Supabase for the screen overview: fixed data, nothing leaves the machine.
// The app is built against MOCK_URL, and the browser answers every request to it from here.
export const MOCK_URL = "https://mock.supabase.test";
const REF = "mock"; // supabase-js keeps the session under sb-<first part of the host>-auth-token

export const PLAYERS = ["Mari", "Karl", "Liis", "Toomas"];
const GAMES = [
  ["Catan", true], ["Azul", true], ["Uno", false], ["Carcassonne", true],
  ["7 Wonders", true], ["Splendor", true], ["Dos", false], ["Rummy", false],
];

// Game nights, oldest first: [date, [game, ...]]. A place is worth 4-3-2-1; each row of PLACES is one round, in PLAYERS order.
const NIGHTS = [
  ["2026-10-09", ["Catan", "Uno"]],
  ["2026-10-23", ["Azul", "Carcassonne"]],
  ["2026-11-06", ["Splendor", "Catan", "Dos"]],
  ["2026-11-20", ["7 Wonders", "Azul"]],
  ["2026-11-27", ["Carcassonne", "Rummy", "Uno"]],
  ["2026-12-04", ["Catan", "Splendor"]],
  ["2026-12-10", ["Catan", "Azul", "Uno"]],
];
const PLACES = [
  [4, 2, 3, 1], [1, 4, 2, 3], [3, 4, 1, 2], [2, 3, 4, 1], [4, 3, 1, 2], [2, 1, 4, 3], [3, 2, 4, 1],
  [4, 1, 2, 3], [1, 3, 4, 2], [3, 4, 2, 1], [2, 4, 3, 1], [4, 2, 1, 3], [3, 1, 4, 2], [4, 3, 2, 1], [1, 2, 3, 4],
];

const id = (kind, n) => `00000000-0000-4000-8000-${kind}${String(n).padStart(11, "0")}`.slice(0, 36);
export const gameRows = GAMES.map(([name, counted], i) => ({
  id: id("a", i + 1), name, counted_in_total: counted, is_small_game: name === "Uno" || name === "Dos" || name === "Rummy",
  icon_url: null, rules_summary: null, youtube_url: null, created_at: `2026-10-0${i + 1}T10:00:00Z`,
}));
export const playerRows = PLAYERS.map((name, i) => ({
  id: id("b", i + 1), name, color: ["default", "default", "default", "default"][i], custom_colors: null, display_name: null,
  group_id: id("c", 1), is_guest: false, created_at: `2026-10-0${i + 1}T10:00:00Z`,
}));

export function scoreRows() {
  const rows = [];
  const roundOf = {};
  let k = 0;
  for (const [day, games] of NIGHTS) {
    games.forEach((gameName, gi) => {
      const game = gameRows.find((g) => g.name === gameName);
      const round = (roundOf[game.id] = (roundOf[game.id] ?? -1) + 1);
      const places = PLACES[k++ % PLACES.length];
      const when = `${day}T${18 + gi}:30:00+02:00`;
      playerRows.forEach((p, pi) => rows.push({ id: id("d", rows.length + 1), game_id: game.id, player_id: p.id, round_number: round, score: places[pi], created_at: when }));
    });
  }
  return rows;
}
export const playDayRows = () => NIGHTS.map(([d]) => ({ played_on: d, created_at: `${d}T12:00:00Z`, group_id: id("c", 1) })).reverse();

export const makeGroup = (role = "owner", name = "Reede õhtu") => ({
  id: id("c", 1), name, role, code: role === "viewer" ? null : "K7M2QX", invite_token: "demo-invite-token",
});

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const FAR = Math.floor(Date.parse("2030-01-01") / 1000);
export const fakeSession = (anonymous = false) => ({
  access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id("e", 1), role: "authenticated", exp: FAR, is_anonymous: anonymous })}.sig`,
  refresh_token: "mock-refresh", token_type: "bearer", expires_in: 3600 * 24 * 365, expires_at: FAR,
  user: { id: id("e", 1), aud: "authenticated", role: "authenticated", email: anonymous ? undefined : "demo@example.com", is_anonymous: anonymous, app_metadata: {}, user_metadata: {}, created_at: "2026-10-01T10:00:00Z" },
});
export const SESSION_KEY = `sb-${REF}-auth-token`;

/**
 * state: { group: Group|null, players: rows, games: rows, scores: rows, days: rows, signUpOk: bool }
 * Writes (insert, update, delete) are answered but do not change anything, so every screenshot starts from the same data.
 */
export async function installMock(context, state) {
  await context.route(`${MOCK_URL}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const path = url.pathname;
    if (state.failRest && path.startsWith("/rest/v1/")) return route.abort("failed");
    if (state.stallRpc && path.startsWith("/rest/v1/")) return; // never answered: the loading state stays on screen
    if (path.startsWith("/auth/v1/")) {
      if (path.endsWith("/signup") || path.endsWith("/token") || path.endsWith("/user")) return json(path.endsWith("/user") ? fakeSession().user : { ...fakeSession(), ...(state.signUpOk ? {} : { access_token: undefined }) });
      return json({});
    }
    if (path.startsWith("/storage/v1/")) return json([]);
    if (path.startsWith("/rest/v1/rpc/")) {
      const fn = path.split("/").pop();
      const failure = state.rpcError?.[fn];
      if (failure) return json({ message: failure, code: "P0001" }, 400);
      if (fn === "my_group") return json(state.group);
      if (fn === "my_groups") return json(state.groups ?? (state.group ? [{ id: state.group.id, name: state.group.name, role: state.group.role }] : []));
      if (state.groupAfter && ["create_group", "join_with_code", "join_with_invite"].includes(fn)) return json(state.groupAfter);
      return json(state.group ?? makeGroup());
    }
    if (path.startsWith("/rest/v1/")) {
      const table = path.split("/").pop();
      if (req.method() !== "GET") return route.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" }, body: "" });
      let rows = { games: state.games, players: state.players, game_scores: state.scores, play_sessions: state.days, sujefa_results: [], game_timers: [] }[table] ?? [];
      if (url.searchParams.get("is_guest") === "eq.false") rows = rows.filter((r) => !r.is_guest);
      if (/pgrst\.object/.test(req.headers()["accept"] ?? "")) return json(rows[0] ?? null);
      return json(rows);
    }
    return json({});
  });
  // the live-update socket is not part of the picture
  await context.routeWebSocket(/mock\.supabase\.test/, (ws) => ws.close());
}
