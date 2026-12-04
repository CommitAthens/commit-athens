const CACHE_PREFIX = "polychronis-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const SHELL_ASSETS = [
  "/manifest.webmanifest",
  "/icons/polychronis-192.png",
  "/icons/polychronis-512.png",
  "/icons/polychronis-maskable.png",
];
const ASSET_PREFIXES = ["/_next/static/", "/images/", "/models/", "/cache/", "/hairline/"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function fetchAndCache(cache, request) {
  const response = await fetch(request);
  if (response.ok && response.status !== 206 && !response.redirected) {
    await cache.put(request, response.clone()).catch(() => {
      // The response can still be served if storage is unavailable or full.
    });
  }
  return response;
}

async function serve(request, isPage) {
  const cache = await caches.open(CACHE_NAME);
  if (isPage) {
    try {
      return await fetchAndCache(cache, request);
    } catch (error) {
      const cached = await cache.match(request);
      if (cached) return cached;
      throw error;
    }
  }

  return (await cache.match(request)) ?? fetchAndCache(cache, request);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  const isPage = request.mode === "navigate";
  const isAsset = SHELL_ASSETS.includes(url.pathname) ||
    ASSET_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
  if (isPage || isAsset) event.respondWith(serve(request, isPage));
});
