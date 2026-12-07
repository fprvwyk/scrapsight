// Runs the CLIP image encoder on-device. The photo never leaves this worker.
import * as ort from "./vendor/ort/ort.wasm.min.mjs";

const MODEL = {
  url: "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/onnx/vision_model_quantized.onnx",
  bytes: 89117001,
  sha256: "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299",
  cache: "scrapsight-model-v1",
};

// Prefer the smaller gzip file. Keep the original runtime for browsers without
// DecompressionStream and jsDelivr as a last resort. Verify the same decoded bytes.
const RUNTIME = {
  compressed: new URL("./vendor/ort/ort-wasm-simd-threaded.wasm.gz", import.meta.url).href,
  local: new URL("./vendor/ort/ort-wasm-simd-threaded.wasm", import.meta.url).href,
  cdn: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort-wasm-simd-threaded.wasm",
  sha256: "06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3",
};

ort.env.wasm.wasmPaths = new URL("./vendor/ort/", import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

let sessionPromise = null;

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");

async function download(progress) {
  const res = await fetch(MODEL.url, {mode: "cors", credentials: "omit", referrerPolicy: "no-referrer"});
  if (!res.ok || !res.body) throw new Error(`Model download failed (HTTP ${res.status})`);
  const reader = res.body.getReader();
  const out = new Uint8Array(MODEL.bytes);
  let got = 0;
  try {
    while (got < MODEL.bytes) {
      const {done, value} = await reader.read();
      if (done) break;
      if (got + value.length > out.length) throw new Error("Model download larger than expected");
      out.set(value, got);
      got += value.length;
      progress({phase: "download", loaded: got, total: MODEL.bytes});
    }
  } finally {
    // The pinned digest authenticates the complete file. A late stream close
    // must not delay verification after we have received every expected byte.
    reader.cancel().catch(() => {});
  }
  if (got !== MODEL.bytes) throw new Error("Model download incomplete");
  progress({phase: "verify"});
  const digest = hex(await crypto.subtle.digest("SHA-256", out));
  if (digest !== MODEL.sha256) throw new Error("Model checksum mismatch");
  return out;
}

async function modelBytes(progress) {
  let cache = null;
  try { cache = await caches.open(MODEL.cache); } catch { cache = null; }
  if (cache) {
    const hit = await cache.match(MODEL.url);
    if (hit) {
      progress({phase: "cached"});
      return new Uint8Array(await hit.arrayBuffer());
    }
  }
  const bytes = await download(progress);
  if (cache) {
    try {
      await cache.put(MODEL.url, new Response(bytes, {headers: {"content-type": "application/octet-stream"}}));
    } catch { /* storage full or private mode: still usable this session */ }
  }
  return bytes;
}

async function runtimeBytes(progress) {
  let cache = null;
  try { cache = await caches.open(MODEL.cache); } catch { cache = null; }
  const hit = cache && await cache.match(RUNTIME.cdn);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  progress({phase: "runtime"});
  const sources = [RUNTIME.local, RUNTIME.cdn];
  if (typeof DecompressionStream === "function") sources.unshift(RUNTIME.compressed);
  for (const url of sources) {
    try {
      const res = await fetch(url, {credentials: "omit", referrerPolicy: "no-referrer"});
      if (!res.ok) continue;
      const body = url === RUNTIME.compressed
        ? new Response(res.body.pipeThrough(new DecompressionStream("gzip")))
        : res;
      const bytes = new Uint8Array(await body.arrayBuffer());
      if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== RUNTIME.sha256) continue;
      if (cache) {
        try { await cache.put(RUNTIME.cdn, new Response(bytes, {headers: {"content-type": "application/wasm"}})); } catch { /* still usable */ }
      }
      return bytes;
    } catch { /* try the next source */ }
  }
  throw new Error("Could not load the model runtime");
}

function session(progress) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      ort.env.wasm.wasmBinary = await runtimeBytes(progress);
      const bytes = await modelBytes(progress);
      progress({phase: "init"});
      return ort.InferenceSession.create(bytes, {executionProviders: ["wasm"], graphOptimizationLevel: "all"});
    })();
    sessionPromise.catch(() => { sessionPromise = null; });
  }
  return sessionPromise;
}

self.onmessage = async ({data}) => {
  const {id, type} = data;
  const progress = p => self.postMessage({id, type: "progress", ...p});
  try {
    if (type === "status") {
      let cached = false;
      try {
        const cache = await caches.open(MODEL.cache);
        const entries = await Promise.all([cache.match(MODEL.url), cache.match(RUNTIME.cdn)]);
        cached = entries.every(Boolean);
      } catch { cached = false; }
      self.postMessage({id, type: "status", cached, bytes: MODEL.bytes});
      return;
    }
    const s = await session(progress);
    if (type === "load") { self.postMessage({id, type: "ready"}); return; }
    if (type === "embed") {
      const input = new ort.Tensor("float32", data.pixels, [1, 3, 224, 224]);
      const out = await s.run({pixel_values: input});
      const emb = out.image_embeds.data;
      let n = 0; for (const x of emb) n += x * x; n = Math.sqrt(n);
      const v = Float32Array.from(emb, x => x / n);
      self.postMessage({id, type: "embedding", embedding: v}, [v.buffer]);
    }
  } catch (err) {
    self.postMessage({id, type: "error", message: String(err && err.message || err)});
  }
};
