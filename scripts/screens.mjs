// Screen overview: takes a phone screenshot of every key screen, including the whole first run, and writes
// screens/index.html to open. It needs no Supabase: a fake database answers the app's requests.
//
//   npm run build   (any VITE_SUPABASE_* values work; use https://mock.supabase.co)
//   npx vite preview --host 127.0.0.1 --port 4173 &
//   node scripts/screens.mjs            (needs `playwright` installed)
//
// Add a screen by adding a step to SCENES below.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.APP_URL ?? "http://127.0.0.1:4173/app/";
const OUT = process.env.OUT ?? "screens";
const SUPABASE = "https://mock.supabase.co";
mkdirSync(OUT, { recursive: true });

const ID = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const PLAYERS = ["Mari", "Karl", "Liis", "Joosep"].map((name, i) => ({
  id: ID(i + 1), name, color: "default", custom_colors: null, display_name: null, group_id: ID(900), is_guest: false, created_at: `2026-01-0${i + 1}T10:00:00Z`,
}));
const GAMES = ["CATAN", "Carcassonne", "Tiivulised", "Saboteur"].map((name, i) => ({
  id: ID(100 + i), name, counted_in_total: true, is_small_game: i === 3, created_at: `2026-02-0${i + 1}T10:00:00Z`, icon_url: null, rules_summary: null, youtube_url: null, group_id: ID(900),
}));
// every game played a few times, with a different winner each time
const SCORES = [];
let row = 0;
GAMES.forEach((g, gi) => {
  for (let round = 0; round < 3; round++) {
    const day = 5 + gi * 3 + round;
    const order = [0, 1, 2, 3].map((p) => (p + gi + round) % 4);
    PLAYERS.forEach((p, pi) => {
      const place = order.indexOf(pi);
      SCORES.push({
        id: ID(1000 + row++), game_id: g.id, player_id: p.id, round_number: round,
        score: g.is_small_game ? (place === 0 ? 1 : 0) : 4 - place,
        created_at: `2026-11-${String(day).padStart(2, "0")}T19:${10 + round}:00Z`, group_id: ID(900),
      });
    });
  }
});
const group = (role) => ({ id: ID(900), name: "Reede õhtu", role, code: role === "viewer" ? null : "K7M2QX", invite_token: "0ab0588c640d43eb921420fd3409abc7" });

/** What the fake database holds in a scene. */
const world = ({ role = "owner", players = PLAYERS, games = GAMES, scores = SCORES, grp = group(role) } = {}) => ({ grp, players, games, scores });

const session = (anonymous) => ({
  access_token: "mock", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 36000, refresh_token: "mock",
  user: { id: ID(500), aud: "authenticated", role: "authenticated", email: anonymous ? undefined : "mari@example.ee", is_anonymous: anonymous, app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
});

const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });

async function open(browser, { signedIn = null, data = null, dark = false }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: dark ? "dark" : "light" });
  const page = await ctx.newPage();
  if (signedIn !== null) {
    await page.addInitScript((s) => localStorage.setItem("sb-mock-auth-token", JSON.stringify(s)), session(signedIn === "anonymous"));
  }
  await page.route(`${SUPABASE}/**`, (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const path = url.pathname;
    if (path.endsWith("/rpc/my_group")) return json(route, data?.grp ?? null);
    if (path.includes("/rest/v1/")) {
      const table = path.split("/rest/v1/")[1];
      if (req.method() !== "GET") return json(route, [], 201);
      if (!data) return json(route, []);
      if (table === "players") return json(route, data.players);
      if (table === "games") return json(route, data.games);
      if (table === "game_scores") return json(route, data.scores);
      if (table === "play_sessions") return json(route, [...new Set(data.scores.map((s) => s.created_at.slice(0, 10)))].map((d) => ({ played_on: d })));
      return json(route, []);
    }
    return json(route, {});
  });
  // the launch splash plays once a day; this skips straight to the app
  await page.addInitScript(() => {
    const today = new Date().toDateString();
    localStorage.setItem("lauakad.launchDay", today);
  });
  return { ctx, page };
}

const shots = [];
const shoot = async (page, id, title, note = "") => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${id}.png` });
  shots.push({ id, title, note });
};
const wait = (page, ms = 6500) => page.waitForTimeout(ms);
const tap = async (page, name) => page.getByRole("button", { name }).first().click();

const SCENES = [
  {
    section: "First visit",
    run: async (b) => {
      const { ctx, page } = await open(b, {});
      await page.goto(BASE);
      await wait(page);
      await shoot(page, "01-start", "Start", "What a new visitor sees first.");
      await tap(page, "Liitu koodiga");
      await shoot(page, "02-code", "Join with a room code");
      await page.goto(`${BASE}?loo=1`);
      await wait(page, 2500);
      await shoot(page, "03-signup", "Create account", "Opened from the landing page button.");
      await ctx.close();
    },
  },
  {
    section: "Setting up a group",
    run: async (b) => {
      let { ctx, page } = await open(b, { signedIn: "email", data: world({ grp: null }) });
      await page.goto(BASE);
      await wait(page);
      await shoot(page, "04-group-name", "Step 1: name the group");
      await ctx.close();
      ({ ctx, page } = await open(b, { signedIn: "email", data: world({ players: [], games: [], scores: [] }) }));
      await page.goto(BASE);
      await wait(page);
      await shoot(page, "05-players", "Step 2: who plays");
      await page.getByLabel("Mängija 1").fill("Mari");
      await page.getByLabel("Mängija 2").fill("Karl");
      await shoot(page, "06-players-filled", "Step 2, filled in");
      await ctx.close();
      ({ ctx, page } = await open(b, { signedIn: "email", data: world({ games: [], scores: [] }) }));
      await page.goto(BASE);
      await wait(page);
      await shoot(page, "07-first-game", "Step 3: pick the game you played");
      await page.getByText("CATAN").first().click();
      await shoot(page, "08-first-result", "Step 3: who finished where");
      await page.getByRole("button", { name: /Mari/ }).first().click();
      await page.getByRole("button", { name: /Karl/ }).first().click();
      await shoot(page, "09-first-result-placed", "Step 3: places tapped");
      await ctx.close();
    },
  },
  {
    section: "The app (owner)",
    run: async (b) => {
      const { ctx, page } = await open(b, { signedIn: "email", data: world() });
      await page.goto(BASE);
      await wait(page);
      await shoot(page, "10-standings", "Standings (Üldseis)");
      await page.getByRole("button", { name: /Grupp/ }).click();
      await shoot(page, "11-group-sheet", "Group sheet", "Room code, links, sign out.");
      await page.keyboard.press("Escape");
      await tap(page, /Vaheta leht/);
      await page.waitForTimeout(1500);
      await shoot(page, "12-games", "Games shelf");
      await page.getByText("CATAN").first().click();
      await shoot(page, "13-game", "A game");
      await tap(page, /Lisa tulemus/);
      await shoot(page, "14-add-result", "Add a result");
      await page.getByRole("button", { name: /Külaline/ }).first().click();
      await page.getByLabel("Külalise nimi").fill("Peeter");
      await page.getByLabel("Külalise nimi").press("Enter");
      await shoot(page, "15-guest", "Add a result with a guest");
      await ctx.close();
    },
  },
  {
    section: "Read-only link",
    run: async (b) => {
      const { ctx, page } = await open(b, { signedIn: "anonymous", data: world({ role: "viewer" }) });
      await page.goto(BASE);
      await wait(page);
      await shoot(page, "16-viewer-standings", "Viewer: standings");
      await tap(page, /Vaheta leht/);
      await page.waitForTimeout(1500);
      await page.getByText("CATAN").first().click();
      await shoot(page, "17-viewer-game", "Viewer: a game", "No add, edit or settings controls.");
      await ctx.close();
    },
  },
];

const browser = await chromium.launch();
const sections = [];
for (const scene of SCENES) {
  const before = shots.length;
  try {
    await scene.run(browser);
  } catch (error) {
    console.error(`Scene "${scene.section}" stopped:`, error.message.split("\n")[0]);
  }
  sections.push({ name: scene.section, items: shots.slice(before) });
}
await browser.close();

const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lauakad screens</title><meta name="claude:search" content="A contact sheet of phone screenshots of every key screen of a board game score tracker app: first visit, setting up a group, standings, games, adding a result with a guest, and the read-only view. Scroll sideways through each row.">
<style>body{font:15px system-ui;margin:0;background:#f4efe8;color:#2a211b}main{max-width:1500px;margin:auto;padding:28px 20px}
h1{font-size:26px;margin:0 0 4px}h2{margin:36px 0 12px;font-size:19px}.row{display:flex;gap:18px;overflow-x:auto;padding-bottom:12px}
figure{margin:0;flex:0 0 240px}img{width:240px;border-radius:22px;box-shadow:0 8px 24px -10px #0006;display:block}
figcaption{margin-top:8px;font-weight:600}figcaption small{display:block;font-weight:400;opacity:.65}</style>
<main><h1>Lauakad screens</h1><p>${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC, phone size, with sample data.</p>
${sections.map((s) => `<h2>${s.name}</h2><div class="row">${s.items.map((i) => `<figure><img src="${i.id}.png" alt=""><figcaption>${i.title}<small>${i.note}</small></figcaption></figure>`).join("")}</div>`).join("")}</main>`;
writeFileSync(`${OUT}/index.html`, html);
console.log(`${shots.length} screens in ${OUT}/index.html`);
