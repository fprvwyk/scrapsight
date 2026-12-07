// On-device photo identification: CLIP zero-shot with precomputed text embeddings.
// Preprocessing follows the model's preprocessor_config.json: shortest edge 224,
// centre crop 224x224, RGB, scale to [0,1], normalise with CLIP mean/std.
const MEAN = [0.48145466, 0.4578275, 0.40821073];
const STD = [0.26862954, 0.26130258, 0.27577711];
const SIZE = 224;

let worker = null;
let seq = 0;
const pending = new Map();

function getWorker() {
  if (!worker) {
    worker = new Worker(new URL("./vision-worker.js", import.meta.url), {type: "module"});
    worker.onmessage = ({data}) => {
      const p = pending.get(data.id);
      if (!p) return;
      if (data.type === "progress") { p.onProgress?.(data); return; }
      pending.delete(data.id);
      if (data.type === "error") p.reject(new Error(data.message)); else p.resolve(data);
    };
    worker.onerror = e => { for (const p of pending.values()) p.reject(new Error(e.message || "Worker failed")); pending.clear(); worker = null; };
  }
  return worker;
}

function call(msg, onProgress, transfer = []) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, {resolve, reject, onProgress});
    getWorker().postMessage({id, ...msg}, transfer);
  });
}

export const modelStatus = () => call({type: "status"});
export const loadModel = onProgress => call({type: "load"}, onProgress);

export async function preprocess(blob) {
  const bmp = await createImageBitmap(blob, {imageOrientation: "from-image"});
  const scale = SIZE / Math.min(bmp.width, bmp.height);
  const w = Math.max(SIZE, Math.round(bmp.width * scale));
  const h = Math.max(SIZE, Math.round(bmp.height * scale));
  const canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(SIZE, SIZE) : Object.assign(document.createElement("canvas"), {width: SIZE, height: SIZE});
  const ctx = canvas.getContext("2d", {willReadFrequently: true});
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, Math.round((SIZE - w) / 2), Math.round((SIZE - h) / 2), w, h);
  bmp.close?.();
  const {data} = ctx.getImageData(0, 0, SIZE, SIZE);
  const px = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    for (let c = 0; c < 3; c++) px[c * SIZE * SIZE + i] = (data[i * 4 + c] / 255 - MEAN[c]) / STD[c];
  }
  return px;
}

export async function embedImage(blob, onProgress) {
  const pixels = await preprocess(blob);
  const res = await call({type: "embed", pixels}, onProgress, [pixels.buffer]);
  return res.embedding;
}

// text = parsed model/text-embeddings.json
export function classify(embedding, text) {
  const logits = text.labels.map(l => {
    let s = 0; for (let j = 0; j < l.embedding.length; j++) s += l.embedding[j] * embedding[j];
    return text.logit_scale * s;
  });
  const m = Math.max(...logits);
  const ex = logits.map(x => Math.exp(x - m));
  const sum = ex.reduce((a, b) => a + b, 0);
  return text.labels
    .map((l, i) => ({id: l.id, family: l.family, confidence: ex[i] / sum}))
    .sort((a, b) => b.confidence - a.confidence);
}

export async function identifyPhoto(blob, text, onProgress) {
  return classify(await embedImage(blob, onProgress), text);
}
