// Runs the CLIP image encoder on-device. The photo never leaves this worker.
import * as ort from "./vendor/ort/ort.wasm.min.mjs";

const MODEL = {
  url: "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/6b7c523703ae26e39be4b03774966f8571c7f523/onnx/vision_model_quantized.onnx",
  bytes: 89117001,
  sha256: "583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299",
  cache: "scrapsight-model-v1",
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
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (got + value.length > out.length) throw new Error("Model download larger than expected");
    out.set(value, got);
    got += value.length;
    progress({phase: "download", loaded: got, total: MODEL.bytes});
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

function session(progress) {
  if (!sessionPromise) {
    sessionPromise = (async () => {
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
      try { cached = !!(await (await caches.open(MODEL.cache)).match(MODEL.url)); } catch { cached = false; }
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
