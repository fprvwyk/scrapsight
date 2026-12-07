const CACHE_PREFIX = "scrapsight-";
const CACHE_NAME = CACHE_PREFIX + "0.3.1-v1";
const PRECACHE = [
  "./index.html",
  "./app.html",
  "./data.html",
  "./404.html",
  "./demo.html",
  "./manifest.webmanifest",
  "./LICENSE",
  "./LICENSE-DATA",
  "./examples/scenarios.json",
  "./schema/cues.json",
  "./data/manifest.json",
  "./engine/identify.mjs",
  "./assets/browse.js",
  "./assets/data.js",
  "./assets/demo.js",
  "./assets/dom.js",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/icon-maskable.svg",
  "./assets/logo-mark-512.png",
  "./assets/logo-mark.svg",
  "./assets/logo.svg",
  "./assets/pwa.js",
  "./assets/social-preview.png",
  "./assets/social-preview.svg",
  "./assets/style.css",
  "./data/materials/MAT-AL-CAN.json",
  "./data/materials/MAT-BRASS.json",
  "./data/materials/MAT-CARDBOARD.json",
  "./data/materials/MAT-COPPER.json",
  "./data/materials/MAT-EWASTE.json",
  "./data/materials/MAT-GLASS.json",
  "./data/materials/MAT-HDPE.json",
  "./data/materials/MAT-LDPE.json",
  "./data/materials/MAT-PET.json",
  "./data/materials/MAT-PP.json",
  "./data/materials/MAT-STEEL.json",
  "./data/offtakers/SAMPLE-OT-A.json",
  "./data/offtakers/SAMPLE-OT-B.json",
  "./data/offtakers/SAMPLE-OT-C.json",
  "./data/offtakers/SAMPLE-OT-D.json",
  "./data/offtakers/SAMPLE-OT-E.json",
  "./data/offtakers/SAMPLE-OT-F.json",
  "./data/offtakers/SAMPLE-OT-G.json",
  "./data/offtakers/SAMPLE-OT-H.json"
];

const scoped = path => new URL(path, self.registration.scope).href;
const shell = new Set(PRECACHE.map(scoped));

const PAGE_ALIASES = {
  [scoped("./")]: [scoped("./"), scoped("./index.html")],
  [scoped("./index.html")]: [scoped("./"), scoped("./index.html")],
  [scoped("./app")]: [scoped("./app"), scoped("./app.html")],
  [scoped("./app.html")]: [scoped("./app"), scoped("./app.html")],
  [scoped("./data")]: [scoped("./data"), scoped("./data.html")],
  [scoped("./data.html")]: [scoped("./data"), scoped("./data.html")],
};

function isNavigation(request, url) {
  if (request.mode === "navigate") return true;
  const accept = request.headers?.get?.("accept") || "";
  if (accept.includes("text/html")) return true;
  const last = url.pathname.split("/").pop();
  return !last || last.endsWith(".html") || !last.includes(".");
}

function cacheKeysFor(url) {
  const href = url.origin + url.pathname;
  const home = href === new URL("./", self.registration.scope).href || href === scoped("./index.html") || href === self.registration.scope;
  if (home) return PAGE_ALIASES[scoped("./index.html")];
  return PAGE_ALIASES[href] || PAGE_ALIASES[href + ".html"] || [href];
}

async function putCopy(cache, request, response) {
  if (!response || !response.ok || response.type === "opaqueredirect" || response.redirected && response.type === "opaqueredirect") return;
  // Never store a 3xx. If the host redirected, store a same-origin 200 copy under both pretty and file URLs.
  const body = await response.clone().blob();
  const clean = new Response(body, {status: 200, statusText: "OK", headers: response.headers});
  const keys = cacheKeysFor(new URL(request.url));
  await Promise.all(keys.map(key => cache.put(key, clean.clone())));
}

async function matchPage(cache, url) {
  for (const key of cacheKeysFor(url)) {
    const hit = await cache.match(key, {ignoreSearch: true});
    if (hit) return hit;
  }
  return undefined;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(PRECACHE.map(async path => {
      const request = new Request(scoped(path), {cache: "reload", redirect: "follow"});
      const response = await fetch(request);
      if (!response.ok) throw new Error(`Could not cache ${path}`);
      const body = await response.blob();
      const clean = new Response(body, {status: 200, statusText: "OK", headers: response.headers});
      await cache.put(scoped(path), clean.clone());
      const aliases = PAGE_ALIASES[scoped(path)];
      if (aliases) await Promise.all(aliases.map(key => cache.put(key, clean.clone())));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data !== "offline-status" || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const keys = new Set((await cache.keys()).map(request => request.url));
    const required = [scoped("./index.html"), scoped("./app.html"), scoped("./data.html"), scoped("./assets/style.css"), scoped("./assets/demo.js")];
    event.ports[0].postMessage(required.every(url => keys.has(url)) ? "offline-ready" : "offline-unavailable");
  })());
});

self.addEventListener("fetch", event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !/^https?:$/.test(url.protocol)) return;
  const navigation = isNavigation(request, url);
  if (!navigation && !shell.has(url.href) && !shell.has(url.origin + url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (navigation) {
      try {
        const fresh = await fetch(request, {cache: "no-store", redirect: "follow"});
        if (fresh.ok) await putCopy(cache, request, fresh);
        return fresh;
      } catch (error) {
        const cached = await matchPage(cache, url);
        if (cached) return cached;
        for (const page of ["./app.html", "./index.html", "./404.html"]) {
          const fallback = await cache.match(scoped(page));
          if (fallback) return fallback;
        }
        throw error;
      }
    }
    const cached = await cache.match(url.href, {ignoreSearch: true});
    if (cached) return cached;
    const fresh = await fetch(request);
    if (fresh.ok) await cache.put(url.href, fresh.clone());
    return fresh;
  })());
});
