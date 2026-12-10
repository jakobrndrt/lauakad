// Privacy-friendly analytics. No cookies, no storage, no IP, no names: an event is a name, a group id,
// a random id that lives only until the page closes, and a few small props. Rows land in public.events
// (supabase/migrations/20261210200000_analytics_events.sql), which only the project owner can read.
// Failing to report is always silent: analytics must never get in the way of the app.

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export type EventName = "app_open" | "group_created" | "group_joined" | "game_logged";

// made on page load, kept in memory only: it ties the steps of one visit together and is gone on reload
const visit = Math.random().toString(36).slice(2, 12);
let groupId: string | null = null;

/** The groups feature calls this when the group is known (its id, never the room code or invite link). */
export const setAnalyticsGroup = (id: string | null) => {
  groupId = id;
};

export const track = (name: EventName, extra: { night?: string; props?: Record<string, string | number | boolean> } = {}) => {
  if (!URL_ || !KEY || import.meta.env.DEV) return;
  try {
    void fetch(`${URL_}/rest/v1/events`, {
      method: "POST",
      keepalive: true,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ name, group_id: groupId, visit, night: extra.night ?? null, props: extra.props ?? {} }),
    }).catch(() => {});
  } catch {
    // never throws into the app
  }
};

/** Once per page load, when the app first shows. */
let opened = false;
export const trackAppOpen = () => {
  if (opened) return;
  opened = true;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  track("app_open", { props: { installed: standalone } });
};
