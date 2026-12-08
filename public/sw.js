// Lets the app open without a connection: the page itself and the files it is built from are kept on the device.
// Data is not handled here; the app keeps its own copy of the last results (see src/lib/cache.ts).
const SHELL = "lauakad-shell-v1";
const FILES = "lauakad-files-v1";
const MAX_FILES = 200;
const INDEX = new URL("./", self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.add(INDEX))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== SHELL && name !== FILES) await caches.delete(name);
      }
      // the hashed build files pile up with every release: keep the newest ones
      const cache = await caches.open(FILES);
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_FILES)).map((key) => cache.delete(key)));
      await self.clients.claim();
    })(),
  );
});

// Every address in the app is the same page, so the page is fetched once and shown for all of them.
// A slow connection does not hold the app up: after 3 s the kept copy is shown, and the fresh one is kept for next time.
async function page() {
  const cache = await caches.open(SHELL);
  const cached = await cache.match(INDEX);
  const network = fetch(INDEX, { cache: "no-cache" }).then((response) => {
    if (response.ok) cache.put(INDEX, response.clone());
    return response;
  });
  if (!cached) return network;
  const late = new Promise((resolve) => setTimeout(() => resolve(cached), 3000));
  return Promise.race([network, late]).catch(() => cached);
}

// built files have the hash in their name, so a kept one is never out of date
async function hashed(request) {
  const cache = await caches.open(FILES);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

// pictures and icons: shown from the device at once, refreshed in the background
async function pictures(request) {
  const cache = await caches.open(FILES);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || refresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // the database and everything else on other hosts goes straight to the network
  if (url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  if (request.mode === "navigate") {
    event.respondWith(page().catch(() => fetch(request)));
  } else if (url.pathname.includes("/assets/")) {
    event.respondWith(hashed(request));
  } else if (/\/(art|icons)\//.test(url.pathname) || /\.(webmanifest|ico)$/.test(url.pathname)) {
    event.respondWith(pictures(request));
  }
});
