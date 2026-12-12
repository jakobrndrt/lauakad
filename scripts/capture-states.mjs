// Takes crisp 2x pictures of the key moments of the real app (pretend backend from `npm run screens`) for the landing page,
// and notes where a finger would tap next. Output: <out>/NN-name.png and states.json
import { chromium } from "playwright";
import fs from "node:fs";
import { serve } from "./screens/server.mjs";
import { installMock, fakeSession, SESSION_KEY, makeGroup, gameRows, playerRows, scoreRows, playDayRows } from "./screens/mock.mjs";
const OUT = process.argv[2] ?? "/home/user/states";
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const { port } = await serve(new URL("../.screens/site", import.meta.url).pathname);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "et-EE", timezoneId: "Europe/Tallinn" });
await installMock(ctx, { group: makeGroup(), players: playerRows, games: gameRows, scores: scoreRows(), days: playDayRows() });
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
await p.goto(`http://127.0.0.1:${port}/app/`); await w(1500);
await p.evaluate(() => { window.history.pushState(null, "", "/app/games"); window.dispatchEvent(new PopStateEvent("popstate")); }); await w(2200);
await shot("list", btn(/Catan/));
await btn(/Catan/).click(); await w(2200);
await shot("detail", btn("Lisa tulemus"));
await btn("Lisa tulemus").click(); await w(1500);
await shot("sheet-0", btn("Toomas", { exact: true }));
await btn("Toomas", { exact: true }).click(); await w(900);
await shot("sheet-1", btn("Liis", { exact: true }));
await btn("Liis", { exact: true }).click(); await w(900);
await shot("sheet-2", btn("Mari", { exact: true }));
await btn("Mari", { exact: true }).click(); await w(1100);
await shot("sheet-3", p.getByRole("button", { name: "Lisa tulemus" }).last());
await p.getByRole("button", { name: "Lisa tulemus" }).last().click(); await w(1100);
await shot("saved");
await w(2400);
await shot("detail-after");
await btn("Sulge").click().catch(() => {}); await w(1200);
await p.locator("[aria-label^='Vaheta leht']").click(); await w(2400);
await shot("standings", btn("Viimane õhtu"));
await btn("Viimane õhtu").click(); await w(2400);
for (let i = 1; i <= 6; i++) {
  await shot(`story-${i}`);
  const nx = p.getByRole("button", { name: "Järgmine" }); if (!(await nx.count())) break;
  await nx.click(); await w(2300);
}
fs.writeFileSync(`${OUT}/states.json`, JSON.stringify(states, null, 1));
await b.close(); process.exit(0);
