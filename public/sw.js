const cacheName = "contabilita-shell-v1";
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll([
    "/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/mask-192.png", "/mask-512.png",
  ])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((key) => key.startsWith("contabilita-shell-") && key !== cacheName)
    .map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (event) => {
  if (event.data?.type !== "CACHE_SHELL" || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.slice(0, 100).filter((url) => typeof url === "string" && url.startsWith("/_next/static/"));
  event.waitUntil(caches.open(cacheName).then((cache) => Promise.allSettled(urls.map((url) => cache.add(url)))));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const staticFile = url.pathname.startsWith("/_next/static/") || /^\/(icon|mask)-\d+\.png$/.test(url.pathname);
  const navigation = request.mode === "navigate" && url.pathname === "/";
  if (!staticFile && !navigation) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (staticFile) {
      const hit = await cache.match(request);
      if (hit) return hit;
    }
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(navigation ? "/" : request, response.clone());
      return response;
    } catch {
      return (await cache.match(navigation ? "/" : request)) ?? Response.error();
    }
  })());
});
