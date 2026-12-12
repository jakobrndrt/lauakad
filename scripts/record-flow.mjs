// Records the real app (against the pretend backend of `npm run screens`) as a series of crisp frames for the landing page.
//   npm run screens -- --only=none   (builds .screens/site first), then: node scripts/record-flow.mjs
// Output: /home/user/frames/raw/*.jpg + timeline.json (frame file, time in seconds), and scene marks.
import { chromium } from "playwright";
import fs from "node:fs";
import { serve } from "./screens/server.mjs";
import { installMock, fakeSession, SESSION_KEY, makeGroup, gameRows, playerRows, scoreRows, playDayRows } from "./screens/mock.mjs";
const SCALE = +(process.argv[3] ?? 2);
const OUT = process.argv[2] ?? "/home/user/frames";
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(`${OUT}/raw`, { recursive: true });
const { port } = await serve(new URL("../.screens/site", import.meta.url).pathname);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "et-EE", timezoneId: "Europe/Tallinn" });
await installMock(ctx, { group: makeGroup(), players: playerRows, games: gameRows, scores: scoreRows(), days: playDayRows() });
await ctx.addInitScript(([k, s]) => { localStorage.setItem(k, s); localStorage.setItem("lauakad.launchDay", "2026-12-11"); }, [SESSION_KEY, JSON.stringify(fakeSession(false))]);
await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ".z-\\[10010\\]{display:none!important}"; document.head.appendChild(s); }));
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 120)));
// the screencast API only delivers 1x pictures, so take real 2x screenshots back to back instead (about 10 per second)
const cdp = await ctx.newCDPSession(p);
const frames = []; let n = 0, capturing = false;
async function loop() {
  while (capturing) {
    const t = Date.now();
    const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 80, fromSurface: true, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 390, height: 844, scale: SCALE } });
    const f = `raw/${String(n++).padStart(5, "0")}.jpg`;
    fs.writeFileSync(`${OUT}/${f}`, Buffer.from(data, "base64"));
    frames.push({ f, t: (t - T00) / 1000 });
  }
}
let T00 = 0;
const marks = {}; const T0 = Date.now(); const mark = (k) => { marks[k] = (Date.now() - T0) / 1000; };
const w = (ms) => p.waitForTimeout(ms);
await p.goto(`http://127.0.0.1:${port}/app/`); await w(1500);
await p.evaluate(() => { window.history.pushState(null, "", "/app/games"); window.dispatchEvent(new PopStateEvent("popstate")); }); await w(1500);
T00 = Date.now(); capturing = true; const done = loop();
const t0 = T00; const rel = () => (Date.now() - t0) / 1000;
const M = {}; const m = (k) => { M[k] = rel(); };
m("list"); await w(1200);
await p.getByRole("button", { name: /Catan/ }).first().click(); m("detail"); await w(1500);
await p.getByRole("button", { name: "Lisa tulemus" }).first().click(); m("sheet"); await w(1100);
for (const nm of ["Toomas", "Liis", "Mari"]) { await p.getByRole("button", { name: nm, exact: true }).first().click(); await w(650); }
m("placed"); await w(500);
await p.getByRole("button", { name: "Lisa tulemus" }).last().click(); m("saved"); await w(3200);
await p.getByRole("button", { name: "Sulge" }).first().click().catch(() => {}); await w(1000);
await p.locator("[aria-label^='Vaheta leht']").click(); m("standings"); await w(2200);
await p.getByRole("button", { name: "Viimane õhtu" }).first().click(); m("story"); await w(2000);
for (let i = 0; i < 4; i++) { const nx = p.getByRole("button", { name: "Järgmine" }); if (!(await nx.count())) break; await nx.click(); await w(1700); }
m("end"); await w(600);
capturing = false; await done;
fs.writeFileSync(`${OUT}/timeline.json`, JSON.stringify({ frames, marks: M, startMs: t0 }));
console.log(frames.length, "frames", JSON.stringify(M));
await b.close(); process.exit(0);
