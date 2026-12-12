// Takes crisp 2x pictures of the key moments of the real app (pretend backend from `npm run screens`) for the landing page,
// and notes where a finger would tap next. Output: <out>/NN-name.png and states.json
import { chromium } from "playwright";
import fs from "node:fs";
import { serve } from "./screens/server.mjs";
import { installMock, fakeSession, SESSION_KEY, makeGroup, gameRows, playerRows, scoreRows, playDayRows } from "./screens/mock.mjs";
const OUT = process.argv[2] ?? "/home/user/states2";
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const { port } = await serve(new URL("../.screens/site", import.meta.url).pathname);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "et-EE", timezoneId: "Europe/Tallinn" });
// a game night with three games already played tonight; the demo adds the fourth
const night = (day, games, startK) => games.map((g, gi) => ({ g, gi, day, k: startK + gi }));
const PL = [[4, 2, 3, 1], [1, 4, 2, 3], [3, 4, 1, 2], [2, 3, 4, 1], [4, 3, 1, 2], [2, 1, 4, 3], [3, 2, 4, 1], [4, 1, 2, 3], [1, 3, 4, 2], [3, 4, 2, 1], [2, 4, 3, 1], [4, 2, 1, 3], [3, 1, 4, 2], [4, 3, 2, 1], [1, 2, 3, 4]];
const NIGHTS2 = [["2026-10-09", ["Catan", "Uno"]], ["2026-10-23", ["Azul", "Carcassonne"]], ["2026-11-06", ["Splendor", "Catan", "Dos"]], ["2026-11-20", ["7 Wonders", "Azul"]], ["2026-11-27", ["Carcassonne", "Rummy", "Uno"]], ["2026-12-04", ["Catan", "Splendor"]], ["2026-12-11", ["Azul", "Carcassonne", "Splendor"]]];
const idf = (kind, n) => `00000000-0000-4000-8000-${kind}${String(n).padStart(11, "0")}`.slice(0, 36);
const rows = []; const roundOf = {}; let kk = 0;
for (const [day, games] of NIGHTS2) games.forEach((gn, gi) => {
  const game = gameRows.find((g) => g.name === gn); const round = (roundOf[game.id] = (roundOf[game.id] ?? -1) + 1); const pl = PL[kk++ % PL.length];
  playerRows.forEach((p, pi) => rows.push({ id: idf("d", rows.length + 1), game_id: game.id, player_id: p.id, round_number: round, score: pl[pi], created_at: `${day}T${14 + gi}:30:00+02:00` }));
});
const PART_B = process.argv[3] === "b";
if (PART_B) { const g = gameRows.find((x) => x.name === "Catan"); const round = 3; [2, 1, 3, 4].forEach((sc, pi) => rows.push({ id: idf("d", rows.length + 1), game_id: g.id, player_id: playerRows[pi].id, round_number: round, score: sc, created_at: "2026-12-11T19:30:00+02:00" })); }
const days = NIGHTS2.map(([d]) => ({ played_on: d, created_at: `${d}T12:00:00Z`, group_id: idf("c", 1) })).reverse();
await installMock(ctx, { group: makeGroup(), players: playerRows.map((p, i) => ({ ...p, color: ["green", "purple", "red", "blue"][i] })), games: gameRows, scores: rows, days });
await ctx.addInitScript(([k, s]) => { localStorage.setItem(k, s); localStorage.setItem("lauakad.launchDay", "2026-12-11"); }, [SESSION_KEY, JSON.stringify(fakeSession(false))]);
await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ".z-\\[10010\\]{display:none!important}"; document.head.appendChild(s); }));
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 120)));
const w = (ms) => p.waitForTimeout(ms);
const states = [];
const btn = (name, o = {}) => p.getByRole("button", { name, ...o }).first();
async function shot(name, target) {
  let tap = null;
  if (target) { const box = await target.boundingBox(); if (box) tap = { x: (box.x + box.width / 2) / 390, y: (box.y + box.height / 2) / 844 }; }
  const file = `${String(states.length + 1).padStart(2, "0")}-${name}.png`;
  await p.screenshot({ path: `${OUT}/${file}` });
  states.push({ name, file, tap });
  console.log("✓", file, tap ? `${tap.x.toFixed(2)},${tap.y.toFixed(2)}` : "");
}
await p.clock.install({ time: new Date("2026-12-11T20:30:00+02:00") });
await p.goto(`http://127.0.0.1:${port}/app/`); await w(1500);
await p.evaluate(() => { window.history.pushState(null, "", "/app/games"); window.dispatchEvent(new PopStateEvent("popstate")); }); await w(2200);
if (!PART_B) {
await shot("list", btn(/Catan/));
await btn(/Catan/).click(); await w(2200);
await shot("detail", btn("Alusta mängu"));
await btn("Alusta mängu").click(); await w(1800);
await shot("sujefa", btn("Toomas", { exact: true }));
await btn("Toomas", { exact: true }).click(); await w(300);
await p.clock.runFor(4200); await p.clock.fastForward("00:42:40"); await p.clock.runFor(1500); await w(900);
await shot("timer", btn("Lõpeta"));
await btn("Lõpeta").click(); await w(1800);
await shot("picker-0", btn("Toomas", { exact: true }));
await btn("Toomas", { exact: true }).click(); await w(900);
await shot("picker-1", btn("Liis", { exact: true }));
await btn("Liis", { exact: true }).click(); await w(900);
await shot("picker-2", btn("Mari", { exact: true }));
await btn("Mari", { exact: true }).click(); await w(1100);
await shot("picker-3", btn("Salvesta"));
await btn("Salvesta").click(); await w(2500);
await shot("saved");
await w(2000); await shot("after");
}
if (!PART_B) process.exit(0);
await w(1500);
await p.locator("[aria-label^='Vaheta leht']").count().then(async (c) => { if (c) await p.locator("[aria-label^='Vaheta leht']").click(); }); await w(2600);
await shot("standings", btn("Viimane õhtu"));
await btn("Viimane õhtu").click(); await w(2600);
for (let i = 1; i <= 14; i++) {
  await shot(`story-${i}`);
  const nx = p.getByRole("button", { name: "Järgmine" }); if (!(await nx.count())) break;
  await nx.click(); await w(2300);
}
fs.writeFileSync(`${OUT}/states.json`, JSON.stringify(states, null, 1));
await b.close(); process.exit(0);
