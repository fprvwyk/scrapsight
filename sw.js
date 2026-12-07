const CACHE_PREFIX = "open-material-id-";
const CACHE_NAME = CACHE_PREFIX + "0.3.0-v2";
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
    // Static hosts may answer a page with a redirect (for example app.html -> /app). Browsers refuse to use
    // a redirected response for a navigation, so every response is stored as a clean copy.
    await Promise.all(PRECACHE.map(async path => {
      const response = await fetch(new Request(scoped(path), {cache: "reload"}));
      if (!response.ok) throw new Error(`Could not cache ${path}`);
      const clean = response.redirected
        ? new Response(await response.blob(), {status: 200, statusText: "OK", headers: response.headers})
        : response;
      await cache.put(scoped(path), clean);
    }));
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
    // Clean URLs: /app is served from the cached app.html, /data from data.html.
    const lastSegment = url.pathname.split("/").pop();
    const cleanPage = navigation && lastSegment && !lastSegment.includes(".") ? scoped(`./${lastSegment}.html`) : null;
    const cached = await cache.match(home ? scoped("./index.html") : (cleanPage && shell.has(cleanPage) ? cleanPage : url.href), {ignoreSearch: navigation});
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
