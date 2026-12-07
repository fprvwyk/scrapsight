// On-device photo identification: CLIP zero-shot with precomputed text embeddings.
// Preprocessing follows the model's preprocessor_config.json: shortest edge 224,
// centre crop 224x224, RGB, scale to [0,1], normalise with CLIP mean/std.
const MEAN = [0.48145466, 0.4578275, 0.40821073];
const STD = [0.26862954, 0.26130258, 0.27577711];
const SIZE = 224;

let worker = null;
let seq = 0;
const pending = new Map();

const WORKER_TIMEOUT_MS = 120_000;

function resetWorker(error) {
  worker?.terminate();
  worker = null;
  for (const job of pending.values()) {
    clearTimeout(job.timer);
    job.reject(error);
  }
  pending.clear();
}

function watch(job) {
  clearTimeout(job.timer);
  job.timer = setTimeout(() => {
    resetWorker(new Error("Photo processing stalled. Try again or use manual checks."));
  }, WORKER_TIMEOUT_MS);
}

function getWorker() {
  if (!worker) {
    const current = new Worker(new URL("./vision-worker.js", import.meta.url), {type: "module"});
    worker = current;
    current.onmessage = ({data}) => {
      const job = pending.get(data.id);
      if (!job) return;
      if (data.type === "progress") {
        watch(job);
        job.onProgress?.(data);
        return;
      }
      clearTimeout(job.timer);
      pending.delete(data.id);
      if (data.type === "error") job.reject(new Error(data.message)); else job.resolve(data);
    };
    current.onerror = event => {
      if (worker === current) resetWorker(new Error(event.message || "Photo processing is unavailable."));
    };
    current.onmessageerror = () => {
      if (worker === current) resetWorker(new Error("Could not read the photo result."));
    };
  }
  return worker;
}

function call(msg, onProgress, transfer = []) {
  return new Promise((resolve, reject) => {
    const target = getWorker();
    const id = ++seq;
    const job = {resolve, reject, onProgress};
    pending.set(id, job);
    try {
      target.postMessage({id, ...msg}, transfer);
      watch(job);
    } catch (error) {
      pending.delete(id);
      reject(error);
    }
  });
}

export const modelStatus = () => call({type: "status"});
export const loadModel = onProgress => call({type: "load"}, onProgress);

async function decode(blob) {
  try {
    const bitmap = await createImageBitmap(blob, {imageOrientation: "from-image"});
    return {source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close()};
  } catch {
    // Safari versions differ in which camera and library formats ImageBitmap can decode.
    const url = URL.createObjectURL(blob);
    const image = new Image();
    try {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("Choose a JPEG or PNG, or use manual checks."));
        image.src = url;
      });
      return {source: image, width: image.naturalWidth, height: image.naturalHeight,
        release: () => URL.revokeObjectURL(url)};
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }
}

function canvasContext() {
  if (typeof OffscreenCanvas === "function") {
    try {
      const context = new OffscreenCanvas(SIZE, SIZE).getContext("2d", {willReadFrequently: true});
      if (context) return context;
    } catch { /* fall back to HTML canvas */ }
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d", {willReadFrequently: true});
  if (!context) throw new Error("Image processing is unavailable on this browser.");
  return context;
}

export async function preprocess(blob) {
  const image = await decode(blob);
  let ctx;
  try {
    const scale = SIZE / Math.min(image.width, image.height);
    const w = Math.max(SIZE, Math.round(image.width * scale));
    const h = Math.max(SIZE, Math.round(image.height * scale));
    ctx = canvasContext();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image.source, Math.round((SIZE - w) / 2), Math.round((SIZE - h) / 2), w, h);
  } finally {
    image.release();
  }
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
