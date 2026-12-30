import "./lugu.css";

const BASE = import.meta.env.BASE_URL;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// installed app users go straight to the app
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) location.replace(`${BASE}app/`);
document.documentElement.classList.add("js");

// cookieless visit counting: a random id that lives only until the page closes (see src/lib/analytics.ts)
const SB = import.meta.env.VITE_SUPABASE_URL, SK = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const visit = Math.random().toString(36).slice(2, 12);
const track = (name, props = {}) => {
  if (!SB || !SK || location.hostname === "localhost") return;
  try {
    fetch(`${SB}/rest/v1/events`, {
      method: "POST", keepalive: true,
      headers: { apikey: SK, Authorization: `Bearer ${SK}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name, visit, props }),
    }).catch(() => {});
  } catch { /* never in the way */ }
};
// where the visit came from: ?utm_source / ?utm_medium / ?utm_campaign, else the referring site's host (never the full URL)
const clip = (v) => String(v || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
const source = () => {
  const q = new URLSearchParams(location.search);
  const props = {};
  const src = clip(q.get("utm_source") || q.get("src")), med = clip(q.get("utm_medium")), cam = clip(q.get("utm_campaign"));
  if (src) props.src = src;
  if (med) props.medium = med;
  if (cam) props.campaign = cam;
  if (!src && document.referrer) { try { const h = new URL(document.referrer).hostname.replace(/^www\./, ""); if (h && h !== location.hostname.replace(/^www\./, "")) props.ref = clip(h); } catch { /* ignore */ } }
  return props;
};
const from = source();
track("landing_view", from);
document.addEventListener("click", (e) => { const a = e.target.closest?.("[data-cta]"); if (a) track("cta_click", { where: a.dataset.cta, ...from }); });

$$(".split span").forEach((s, i) => s.style.setProperty("--i", i));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
$$(".rv").forEach((n, i) => { n.style.setProperty("--d", `${(i % 3) * 90}ms`); io.observe(n); });

/* ---- the scroll story: real screens of the real app, one moment at a time ---- */
// scene = which caption; tap = where a finger goes next (share of the screen), taken from the real screens
const STATES = [
  { scene: 0, tap: [0.5, 0.15] },       // shelf: open Catan
  { scene: 0, tap: [0.5, 0.52] },       // game: Alusta mängu
  { scene: 1, tap: [0.73, 0.81] },      // who starts
  { scene: 1, tap: [0.7, 0.93] },       // the timer runs: Lõpeta
  { scene: 2, tap: [0.5, 0.505] },      // game over: who won?
  { scene: 2, tap: [0.5, 0.4] },
  { scene: 2, tap: [0.5, 0.185] },
  { scene: 2, tap: [0.5, 0.93] },       // save
  { scene: 2, burst: true },            // saved
  { scene: 3, tap: [0.3, 0.15] },     // standings: Viimane õhtu
  ...Array.from({ length: 9 }, () => ({ scene: 4 })),
];
const BURST_AT = 8;
const N = STATES.length;
const layers = $$(".layer");
const accents = $$(".accents img"), caps = $$(".cap"), dots = $$(".dots li"), bgs = $$(".bgs i");
const scrolly = $(".scrolly"), device = $("#device"), tapEl = $("#tap");
scrolly.style.setProperty("--n", N);
let scene = -1, burstDone = false;
const SCENES = ["shelf", "timer", "result", "standings", "wrap"];
const seen = new Set();
const setScene = (s) => { if (s === scene) return; scene = s; if (!seen.has(s)) { seen.add(s); track("demo_step", { step: s, label: SCENES[s] || String(s) }); if (s === SCENES.length - 1) track("demo_done"); } caps.forEach((c, k) => c.classList.toggle("on", k === s)); dots.forEach((d, k) => d.classList.toggle("on", k === s)); accents.forEach((a, k) => a.classList.toggle("on", k === s)); };
setScene(0);
layers[0].style.opacity = 1;
// decode every screen up front so none of them pops in while you scroll
layers.forEach((l) => (l.decode ? l.decode().catch(() => {}) : 0));

let confettiFn;
async function burst() {
  const canvas = $("#confetti");
  if (reduce) return;
  confettiFn ??= (await import("canvas-confetti")).default.create(canvas, { resize: true, useWorker: false });
  const o = { particleCount: 70, spread: 80, startVelocity: 38, ticks: 140, scalar: 1, colors: ["#ffc46e", "#ff8f6b", "#f58fb0", "#7fb4ff", "#2a1f14"], origin: { x: 0.5, y: 0.45 } };
  confettiFn(o); setTimeout(() => confettiFn({ ...o, particleCount: 40, spread: 120, startVelocity: 28 }), 140);
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let loop = false, shown = -1, shownBlend = -1, sp = clamp01(-scrolly.getBoundingClientRect().top / Math.max(1, scrolly.offsetHeight - innerHeight));
function story() {
  const vh = innerHeight, r = scrolly.getBoundingClientRect();
  const target = clamp01(-r.top / (r.height - vh));
  sp += (target - sp) * 0.16; if (Math.abs(target - sp) < 0.0004) sp = target; else if (!loop) { loop = true; requestAnimationFrame(() => { loop = false; story(); }); }
  const prog = sp;
  const pos = Math.min(N - 1e-4, prog * N);
  const i = Math.floor(pos), f = pos - i;
  const blend = i < N - 1 ? smooth(0.66, 0.9, f) : 0;
  { const wide = i < N - 1 ? smooth(0.25, 1, f) : 0, sPos = STATES[i].scene * (1 - wide) + STATES[Math.min(N - 1, i + 1)].scene * wide; bgs.forEach((b, k) => { b.style.opacity = Math.max(0, 1 - Math.abs(sPos - k)).toFixed(3); }); }
  if (i !== shown || Math.abs(blend - shownBlend) > 0.002) {
    layers.forEach((l, k) => {
      if (k === i) { l.style.opacity = 1; l.style.transform = `scale(${1 - blend * 0.015})`; l.style.zIndex = 1; }
      else if (k === i + 1) { l.style.opacity = blend; l.style.transform = `scale(${1.02 - blend * 0.02})`; l.style.zIndex = 2; }
      else { l.style.opacity = 0; l.style.zIndex = 0; }
    });
    shown = i; shownBlend = blend;
    setScene(STATES[blend > 0.5 ? i + 1 : i].scene);
    // the colour behind the phone glides from one scene to the next over a long stretch of scroll, never switches
    const wide = i < N - 1 ? smooth(0.25, 1, f) : 0, sPos = STATES[i].scene * (1 - wide) + STATES[Math.min(N - 1, i + 1)].scene * wide;
    bgs.forEach((b, k) => { b.style.opacity = Math.max(0, 1 - Math.abs(sPos - k)); });
    const cur = blend > 0.5 ? i + 1 : i;
    if (STATES[cur].burst && !burstDone) { burstDone = true; burst(); }
    if (cur < BURST_AT) burstDone = false;
  }
  // the finger: appears on the screen it is about to tap, presses, and fades as the next screen arrives
  const t = STATES[i].tap;
  if (t && i < N - 1) {
    const a = smooth(0.12, 0.35, f) * (1 - smooth(0.66, 0.84, f));
    const press = 1 - 0.16 * smooth(0.5, 0.58, f) * (1 - smooth(0.6, 0.68, f));
    tapEl.style.left = `${t[0] * 100}%`; tapEl.style.top = `${t[1] * 100}%`;
    tapEl.style.opacity = a; tapEl.style.transform = `scale(${press})`;
  } else tapEl.style.opacity = 0;
}

const chrome = () => {};
let ticking = false;
const onScroll = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; chrome(); story(); }); };
addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll);
chrome(); story();
