const CACHE_PREFIX = "werewolves-clocktower-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v2`;
const APP_SHELL = [
  "/",
  "/index.html",
  "/favicon.ico",
  "/manifest.webmanifest",
  "/pwa-icon-192.png",
  "/pwa-icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function cachedResponse(request) {
  const cache = await caches.open(CACHE_NAME);
  return (await cache.match(request)) ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/lan/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => cachedResponse("/index.html")));
    return;
  }
  if (!APP_SHELL.includes(url.pathname) && !url.pathname.startsWith("/assets/")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && !response.redirected && response.status !== 206) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {
            // The successful network response is usable when the optional cache is unavailable.
          }));
        }
        return response;
      })
      .catch(() => cachedResponse(request)),
  );
});
