// Only immutable build output enters this cache. Invitations, drawings and network responses are never added at runtime.
const assets = new Set(FILES.map((file) => new URL(file, self.registration.scope).href));
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll([...assets])));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("qk-board-") && name !== VERSION) await caches.delete(name);
      await self.clients.claim();
    })()
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = request.url === self.registration.scope ? new URL("index.html", self.registration.scope).href : request.url;
  if (!assets.has(url)) return;
  event.respondWith(caches.open(VERSION).then(async (cache) => (await cache.match(url)) || fetch(request)));
});
