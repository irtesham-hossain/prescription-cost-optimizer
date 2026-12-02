/*
 * Service worker: lets the app open without internet.
 *
 * - Pages: from the network when online (and kept for later); from the
 *   cache when offline.
 * - /_next/static files (JS, CSS, fonts): these never change for a given
 *   name, so the cached copy is used first.
 * - The backend API (Render) is never cached here. The offline medicine list
 *   is stored by the app in IndexedDB, so it is not cached here either.
 *
 * The app registers this file as /sw.js?v=<build id>, so every new deploy
 * installs a fresh copy and deletes the old caches.
 */

const BUILD = new URL(self.location.href).searchParams.get("v") || "dev";
const PAGES = `pco-pages-${BUILD}`;
const STATIC = `pco-static-${BUILD}`;
const OTHER = `pco-other-${BUILD}`;
const SHELL = ["/", "/search", "/saved", "/settings", "/about", "/scan", "/pharmacy", "/login"];

async function precache() {
  const pages = await caches.open(PAGES);
  const statics = await caches.open(STATIC);
  await Promise.all(
    SHELL.map(async (path) => {
      try {
        const res = await fetch(path, { credentials: "same-origin" });
        if (!res.ok) return;
        await pages.put(path, res.clone());
        // Also keep the JS/CSS each page needs, so it works offline the first time
        const html = await res.text();
        const files = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
        await Promise.all([...files].map((f) => statics.add(f).catch(() => {})));
      } catch {
        /* offline while installing: the page is cached on the next visit */
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  const keep = [PAGES, STATIC, OTHER];
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith("pco-") && !keep.includes(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

async function pageResponse(request) {
  const url = new URL(request.url);
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(url.pathname, res.clone());
    return res;
  } catch {
    return (
      (await cache.match(url.pathname)) ||
      (await cache.match("/")) ||
      new Response("<h1>You are offline</h1><p>Open the app once with internet first.</p>", {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      })
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(OTHER);
  const hit = await cache.match(request);
  const fresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || fresh;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // backend API, Google, Supabase: not cached
  if (url.pathname.startsWith("/offline/")) return; // the app keeps this in IndexedDB

  if (request.mode === "navigate") {
    event.respondWith(pageResponse(request));
    return;
  }
  // In-app page changes ask for "RSC" data. Offline, this fails and Next.js
  // falls back to a normal page load, which is answered from the cache above.
  if (request.headers.get("RSC") || url.searchParams.has("_rsc")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});
