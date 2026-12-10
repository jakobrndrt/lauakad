// Privacy-friendly analytics for the landing page: same idea as src/lib/analytics.ts.
// No cookies, no storage, no IP, no names. The visit id exists only until the tab closes or reloads.
// Rows go to public.events in Supabase (see supabase/migrations/20261210200000_analytics_events.sql).
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const visit = Math.random().toString(36).slice(2, 12);
const seen = new Set();

function send(name, props = {}) {
  if (!URL_ || !KEY || import.meta.env.DEV) return;
  try {
    fetch(`${URL_}/rest/v1/events`, {
      method: "POST",
      keepalive: true, // survives the click that leaves for the app
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name, visit, props }),
    }).catch(() => {});
  } catch { /* never gets in the way of the page */ }
}

/** Demo steps, in the order a visitor meets them. Each counts once per visit. */
const STEPS = { game: 1, sheet: 2, saved: 3, standings: 4, story: 5 };
export function demoStep(label) {
  const step = STEPS[label];
  if (!step || seen.has(label)) return;
  seen.add(label);
  send("demo_step", { step, label });
}
/** The visitor saw the last slide of the game night story. */
export function demoDone() {
  if (seen.has("done")) return;
  seen.add("done");
  send("demo_done");
}

send("landing_view", { w: Math.round(innerWidth / 100) * 100 });
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("[data-cta]");
  if (a) send("cta_click", { place: a.dataset.cta });
});
