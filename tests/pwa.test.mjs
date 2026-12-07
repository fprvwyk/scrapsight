import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import vm from "node:vm";
import {loadDataset} from "../engine/node.mjs";

const root = new URL("../", import.meta.url);
const script = await readFile(new URL("sw.js", root), "utf8");
const scope = "https://example.test/scrap/";
const url = path => new URL(path, scope).href;

function worker() {
  const listeners = new Map();
  const cachesByName = new Map([["scrapsight-old", new Map()], ["unrelated", new Map()], ["scrapsight-model-v1", new Map()]]);
  const installs = [];
  const network = [];
  let offline = false;
  let claimed = false;
  let waitingSkipped = false;

  vm.runInNewContext(script, {
    URL, Response, Request,
    self: {
      registration: {scope}, location: {origin: new URL(scope).origin},
      addEventListener: (type, listener) => listeners.set(type, listener),
      skipWaiting: () => { waitingSkipped = true; },
      clients: {claim: () => { claimed = true; }},
    },
    caches: {
      keys: async () => [...cachesByName.keys()],
      delete: async name => cachesByName.delete(name),
      open: async name => {
        if (!cachesByName.has(name)) cachesByName.set(name, new Map());
        const entries = cachesByName.get(name);
        return {
          addAll: async requests => {
            const files = await Promise.all(Array.from(requests, async request => {
              assert.ok(request.url.startsWith(scope));
              const path = request.url.slice(scope.length);
              return [request.url, await readFile(new URL(path, root))];
            }));
            for (const [href, contents] of files) {
              entries.set(href, contents);
              installs.push(href);
            }
          },
          put: async (href, response) => {
            entries.set(href, Buffer.from(await response.arrayBuffer()));
            installs.push(href);
          },
          keys: async () => [...entries.keys()].map(href => ({url: href})),
          match: async (href, options) => {
            const key = options?.ignoreSearch ? href.split("?")[0] : href;
            const body = entries.get(key);
            return body && new Response(body);
          },
        };
      },
    },
    fetch: async request => {
      if (request.cache === "reload") {
        // Install-time precache fetch: serve the file from disk, not counted as a runtime network call.
        assert.ok(request.url.startsWith(scope));
        return new Response(await readFile(new URL(request.url.slice(scope.length), root)));
      }
      network.push(request.url);
      if (offline) throw new TypeError("Network unavailable");
      return new Response("Network response");
    },
  });

  const event = async (type, input = {}) => {
    let pending;
    listeners.get(type)({...input, waitUntil: task => { pending = task; }, respondWith: task => { pending = task; }});
    return pending;
  };
  const request = (href, mode = "same-origin", method = "GET") =>
    event("fetch", {request: {url: href, mode, method}});
  const readiness = async () => {
    let answer;
    await event("message", {data: "offline-status", ports: [{postMessage: value => { answer = value; }}]});
    return answer;
  };
  return {
    event, request, readiness, installs, cachesByName, network,
    goOffline: () => { offline = true; },
    activated: () => claimed && waitingSkipped,
  };
}

test("precache paths exist and include the app shell, icons and entire dataset", async () => {
  const sim = worker();
  assert.equal(await sim.readiness(), "offline-unavailable");
  await sim.event("install");
  await sim.event("activate");
  assert.equal(await sim.readiness(), "offline-ready");
  assert.ok(sim.activated());
  assert.equal(sim.cachesByName.has("scrapsight-old"), false);
  assert.equal(sim.cachesByName.has("unrelated"), true);
  assert.equal(sim.cachesByName.has("scrapsight-model-v1"), true);
  assert.equal(sim.cachesByName.has("scrapsight-0.4.0-v6"), true);

  const {manifest} = await loadDataset();
  const pwa = JSON.parse(await readFile(new URL("manifest.webmanifest", root), "utf8"));
  const paths = [
    "app.html", "index.html", "data.html", "404.html", "demo.html", "manifest.webmanifest",
    "assets/demo.js", "assets/browse.js", "assets/dom.js", "assets/data.js", "assets/pwa.js", "assets/style.css",
    "engine/identify.mjs", "schema/cues.json", "examples/scenarios.json", "data/manifest.json",
    ...pwa.icons.map(icon => icon.src),
    "assets/favicon.ico", "assets/favicon-32.png", "assets/favicon.svg", "assets/apple-touch-icon.png",
    "assets/logo.png", "assets/logo-mark.webp",
    ...manifest.materials.map(id => `data/materials/${id}.json`),
    manifest.buyers, "schema/buyer.schema.json", "engine/buyers.mjs", "assets/vision.js", "assets/vision-worker.js",
    "assets/vendor/ort/ort.wasm.min.mjs", "assets/vendor/ort/ort-wasm-simd-threaded.mjs",
    "model/prompts.json", "model/text-embeddings.json", "model/accuracy-trashnet.json", "model/accuracy-exact.json",
  ];
  for (const path of paths) assert.ok(sim.installs.includes(url(path)), path);
});

test("install and browser icons exist at their advertised sizes", async () => {
  const manifest = JSON.parse(await readFile(new URL("manifest.webmanifest", root), "utf8"));
  const installIcons = [
    {src: "./assets/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any"},
    {src: "./assets/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any"},
    {src: "./assets/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable"},
    {src: "./assets/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable"},
  ];
  assert.deepEqual(manifest.icons, installIcons);
  const pngs = [
    ...installIcons.map(({src, sizes}) => [src, ...sizes.split("x").map(Number)]),
    ["assets/favicon-32.png", 32, 32],
    ["assets/apple-touch-icon.png", 180, 180],
    ["assets/social-preview.png", 1200, 630],
    ["assets/logo.png", 960, 260],
  ];
  for (const [path, width, height] of pngs) {
    const image = await readFile(new URL(path, root));
    assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", path);
    assert.equal(image.readUInt32BE(16), width, path);
    assert.equal(image.readUInt32BE(20), height, path);
  }
  const ico = await readFile(new URL("assets/favicon.ico", root));
  assert.equal(ico.readUInt32LE(0), 0x00010000);
  assert.deepEqual([...ico.subarray(6, 8)], [32, 32]);
});

test("cached checks work offline and private URLs bypass the worker", async () => {
  const sim = worker();
  await sim.event("install");
  sim.goOffline();
  assert.match(await (await sim.request(url("./"), "navigate")).text(), /Identify the material/);
  assert.match(await (await sim.request(url("app.html?source=home"), "navigate")).text(), /Identify your material/);
  assert.match(await (await sim.request(url("app"), "navigate")).text(), /Identify your material/, "clean URL /app");
  assert.match(await (await sim.request(url("data"), "navigate")).text(), /Browse material data/, "clean URL /data");
  assert.equal((await (await sim.request(url("data/materials/MAT-PET.json"))).json()).id, "MAT-PET");
  assert.match(await (await sim.request(url("unknown"), "navigate")).text(), /Identify your material|Identify the material/);
  assert.match(await (await sim.request(url("unknown/page"), "navigate")).text(), /Identify your material|Identify the material/);
  assert.equal(await sim.request("blob:https://example.test/photo"), undefined);
  assert.equal(await sim.request("https://elsewhere.test/photo.png"), undefined);
  assert.equal(await sim.request(url("private-image.png")), undefined);
  assert.equal(await sim.request(url("app.html"), "same-origin", "POST"), undefined);
  // Navigations are network-first, so every page request is attempted on the network first.
  assert.ok(sim.network.includes(url("./")));
  assert.ok(sim.network.includes(url("app.html?source=home")));
  assert.ok(sim.network.includes(url("unknown")));
});

test("navigations prefer the network when it is available", async () => {
  const sim = worker();
  await sim.event("install");
  const fresh = await sim.request(url("app"), "navigate");
  assert.match(await fresh.text(), /Network response/);
  assert.ok(sim.network.includes(url("app")));
});


test("the WASM runtime is cached on demand and model requests bypass the service worker", async () => {
  const sim = worker();
  const wasm = url("assets/vendor/ort/ort-wasm-simd-threaded.wasm");
  await sim.event("install");
  assert.ok(!sim.installs.includes(wasm));
  assert.equal(await (await sim.request(wasm)).text(), "Network response");
  sim.goOffline();
  assert.equal(await (await sim.request(wasm)).text(), "Network response");
  assert.deepEqual(sim.network, [wasm]);
  assert.equal(await sim.request("https://huggingface.co/model.onnx"), undefined);
});
