// Takes a phone-size picture of every screen in scenarios.mjs, against a pretend backend (mock.mjs),
// then writes one page to look at: .screens/overview.html (a single file, pictures inside).
//   npm run screens                 build, capture, write the page
//   npm run screens -- --no-build   reuse the last build
//   npm run screens -- --only=group,states   only some flows
import { chromium } from "playwright";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./server.mjs";
import { installMock, MOCK_URL, fakeSession, SESSION_KEY } from "./mock.mjs";
import { FLOWS, SCENARIOS } from "./scenarios.mjs";
import { writeOverview } from "./overview.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, ".screens");
const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const NOW = "2026-12-11T18:00:00+02:00";

if (!args.includes("--no-build")) {
  const env = { ...process.env, VITE_SUPABASE_URL: MOCK_URL, VITE_SUPABASE_PUBLISHABLE_KEY: "mock-key" };
  const run = (cmd) => execSync(cmd, { cwd: root, env, stdio: "inherit" });
  console.log("Building the app against the pretend backend…");
  run("npx vite build --outDir .screens/site/app --emptyOutDir --logLevel error");
  run("npx vite build -c vite.landing.config.ts --outDir ../.screens/site --logLevel error");
}

const { server, port } = await serve(path.join(out, "site"));
const base = `http://127.0.0.1:${port}`;
const browser = await chromium.launch();
const shots = [];
const failures = [];
const jpg = (buf) => `data:image/jpeg;base64,${buf.toString("base64")}`;

for (const [n, sc] of SCENARIOS.entries()) {
  if (only && !only.includes(sc.flow)) continue;
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: "et-EE", timezoneId: "Europe/Tallinn", permissions: ["clipboard-read", "clipboard-write"],
  });
  const state = sc.state?.() ?? {};
  await installMock(ctx, state);
  // the splash plays in full only on the first open of a day; everywhere else it is already seen
  await ctx.addInitScript(([key, session, signedIn, seen]) => {
    if (signedIn) localStorage.setItem(key, session);
    if (seen) localStorage.setItem("lauakad.launchDay", "2026-12-11");
  }, [SESSION_KEY, JSON.stringify(fakeSession(sc.anonymous)), !!sc.signedIn, !sc.splash]);
  // the splash is shown in its own scenario only; elsewhere it would cover the screen being photographed
  if (!sc.splash) await ctx.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent = ".z-\\[10010\\]{display:none!important}";
    document.head.appendChild(style);
  }));
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log(`  [page error] ${e.message.slice(0, 160)}`));
  await page.clock.install({ time: new Date(NOW) });
  const label = `${sc.flow} #${n + 1}`;
  const shot = async (id, title, note = "", opts = {}) => {
    const buf = await page.screenshot({ type: "jpeg", quality: 86, fullPage: !!opts.fullPage });
    shots.push({ flow: sc.flow, id, title, note, tall: !!opts.tall, src: jpg(buf) });
    process.stdout.write(`  ✓ ${id}\n`);
  };
  console.log(label);
  try {
    await page.goto(base + (sc.landing ? "/" : sc.url ?? "/app/"));
    // the app always opens on the standings, so a deeper page is reached the way a tap would: through the router
    if (sc.path) {
      await page.waitForTimeout(1500);
      await page.evaluate((to) => {
        window.history.pushState(null, "", to);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }, sc.path);
    }
    await sc.run(page, shot);
  } catch (e) {
    failures.push(`${label}: ${e.message.split("\n")[0]}`);
    console.log(`  ✗ ${e.message.split("\n")[0]}`);
    // a failed step still leaves a picture of where it got to
    await shot(`${sc.flow}-stuck-${n}`, "(this step failed)", e.message.split("\n")[0]).catch(() => {});
  }
  await ctx.close();
}

await browser.close();
server.close();

const commit = (() => { try { return execSync("git rev-parse --short HEAD", { cwd: root }).toString().trim(); } catch { return ""; } })();
const branch = (() => { try { return execSync("git rev-parse --abbrev-ref HEAD", { cwd: root }).toString().trim(); } catch { return ""; } })();
const file = writeOverview(path.join(out, "overview.html"), FLOWS, shots, { commit, branch });
console.log(`\n${shots.length} screens → ${file}`);
if (failures.length) {
  console.log(`\n${failures.length} step(s) did not work:\n- ${failures.join("\n- ")}`);
  process.exitCode = 1;
}
