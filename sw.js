const CACHE_PREFIX = "open-material-id-";
const CACHE_NAME = CACHE_PREFIX + "0.3.0-v1";
const PRECACHE = [
  "./index.html",
  "./app.html",
  "./data.html",
  "./404.html",
  "./demo.html",
  "./site/index.html",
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

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(PRECACHE.map(path => new Request(scoped(path), {cache: "reload"})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const outdated = keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
    await Promise.all(outdated.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data !== "offline-status" || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const keys = new Set((await cache.keys()).map(request => request.url));
    event.ports[0].postMessage([...shell].every(url => keys.has(url)) ? "offline-ready" : "offline-unavailable");
  })());
});

self.addEventListener("fetch", event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !/^https?:$/.test(url.protocol)) return;
  const navigation = request.mode === "navigate";
  if (!navigation && !shell.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const home = url.origin + url.pathname === self.registration.scope;
    const cached = await cache.match(home ? scoped("./index.html") : url.href, {ignoreSearch: navigation});
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      if (!navigation) throw error;
      for (const page of ["./app.html", "./index.html", "./404.html"]) {
        const fallbackURL = scoped(page);
        const fallback = await cache.match(fallbackURL);
        if (!fallback) continue;
        if (new URL("./", url).href === self.registration.scope) return fallback;
        return Response.redirect(fallbackURL);
      }
      return Response.error();
    }
  })());
});
