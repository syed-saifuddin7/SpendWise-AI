/*
 * SpendWise offline app shell.
 *
 * Strategy:
 *   - Full page navigations: network first, fall back to the last cached copy
 *     of that URL, then to the cached /offline screen.
 *   - Static build assets: cache first (they are content-hashed and immutable).
 *   - API, auth and the service worker itself are never intercepted.
 *
 * The runtime cache holds user-specific pages, so it is cleared whenever the
 * browser lands on /login (which is where sign-out redirects).
 */

const VERSION = "v2";
const PRECACHE = `spendwise-precache-${VERSION}`;
const RUNTIME = `spendwise-runtime-${VERSION}`;

const PRECACHE_URLS = [
  "/offline",
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/favicon.ico",
];

/**
 * The offline screen is static HTML but still needs its styles and scripts to
 * hydrate. Cache the build assets it references so it keeps working on a cold
 * start with no connection.
 */
async function precacheOfflineAssets(cache) {
  const response = await fetch("/offline", { cache: "reload" });
  if (!response.ok) return;

  await cache.put("/offline", response.clone());

  const html = await response.text();
  const assets = new Set();
  const pattern = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;

  for (const match of html.matchAll(pattern)) {
    assets.add(match[1]);
  }

  await Promise.allSettled(
    [...assets].map((url) => cache.add(new Request(url, { cache: "reload" }))),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      await Promise.allSettled(
        PRECACHE_URLS.filter((url) => url !== "/offline").map((url) =>
          cache.add(new Request(url, { cache: "reload" })),
        ),
      );
      await precacheOfflineAssets(cache);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== PRECACHE && key !== RUNTIME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }

  if (event.data === "CLEAR_CACHES") {
    event.waitUntil(caches.delete(RUNTIME));
  }
});

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    /\.(?:css|js|mjs|woff2?|ttf|otf|png|jpe?g|gif|webp|avif|svg|ico)$/i.test(
      pathname,
    )
  );
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  const response = await fetch(request);

  if (response && response.ok && response.type === "basic") {
    const cache = await caches.open(RUNTIME);
    cache.put(request, response.clone());
  }

  return response;
}

async function networkFirstNavigation(request, url) {
  const cache = await caches.open(RUNTIME);

  try {
    const response = await fetch(request);

    if (url.pathname === "/login") {
      // Sign-out lands here. Drop cached private pages before serving login.
      await caches.delete(RUNTIME);
      return response;
    }

    if (response && response.ok && response.type === "basic") {
      cache.put(request, response.clone());
    }

    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;

    const fallback = await caches.match("/offline");
    if (fallback) return fallback;

    return new Response(
      "<!doctype html><title>Offline</title><h1>You are offline</h1><p>Open SpendWise again when you have a connection.</p>",
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (
    url.pathname === "/sw.js" ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request, url));
    return;
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
