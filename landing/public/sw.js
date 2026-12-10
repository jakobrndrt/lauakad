// The app used to be served from /lauakad/ with its own service worker. It now lives in /lauakad/app/.
// Phones that still have the old worker pick up this one, which clears the old copies and steps aside,
// so the landing page and the app are both fetched fresh.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) await caches.delete(name);
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: "window" })) client.navigate(client.url);
    })(),
  );
});
