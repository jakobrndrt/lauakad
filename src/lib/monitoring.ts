// Error monitoring with Sentry. Off unless VITE_SENTRY_DSN is set (so forks and local runs send nothing).
// Loaded after the page is up, in its own chunk, so it never slows the first paint.
// Privacy: no user, no IP, no replay, no tracing, and no names or codes in the page address (see docs on /privaatsus/).

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

/** Drops everything after the path: ?kood=, ?kutse= and #-parts carry room codes and invite tokens. */
export const stripUrl = (value: string): string => {
  try {
    const url = new URL(value, window.location.origin);
    return url.origin + url.pathname;
  } catch {
    return value.split(/[?#]/)[0];
  }
};

export const initMonitoring = () => {
  if (!DSN || import.meta.env.DEV) return;
  const start = async () => {
    try {
      const Sentry = await import("@sentry/browser");
      Sentry.init({
        dsn: DSN,
        release: import.meta.env.VITE_RELEASE as string | undefined,
        environment: "production",
        tracesSampleRate: 0,
        // the browser's own noise: not ours to fix
        ignoreErrors: ["ResizeObserver loop", "Non-Error promise rejection captured", "Load failed", "Failed to fetch", "NetworkError"],
        // keep the first events of a failing page, not thousands of them
        maxBreadcrumbs: 20,
        beforeBreadcrumb: (crumb) => {
          if (crumb.category === "ui.input") return null;
          if (typeof crumb.data?.url === "string") crumb.data.url = stripUrl(crumb.data.url);
          if (typeof crumb.data?.to === "string") crumb.data.to = stripUrl(crumb.data.to);
          if (typeof crumb.data?.from === "string") crumb.data.from = stripUrl(crumb.data.from);
          return crumb;
        },
        beforeSend: (event) => {
          delete event.user;
          if (event.request) {
            if (event.request.url) event.request.url = stripUrl(event.request.url);
            delete event.request.query_string;
            delete event.request.cookies;
            delete event.request.headers;
          }
          return event;
        },
      });
    } catch {
      // monitoring must never get in the way of the app
    }
  };
  if (document.readyState === "complete") void start();
  else window.addEventListener("load", () => void start(), { once: true });
};
