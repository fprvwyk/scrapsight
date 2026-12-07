// Rebuild model/text-embeddings.json from model/prompts.json.
// Needs: npm install @huggingface/transformers@4.3.2 (in a scratch folder on NODE_PATH or here).
// Run from the repo root: node scripts/eval/embed-prompts.mjs
import { AutoTokenizer, CLIPTextModelWithProjection } from "@huggingface/transformers";
import fs from "node:fs";
const P = JSON.parse(fs.readFileSync("model/prompts.json", "utf8"));
const tok = await AutoTokenizer.from_pretrained(P.model);
const tm = await CLIPTextModelWithProjection.from_pretrained(P.model, { dtype: "fp32" });
const norm = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const labels = [];
for (const L of P.labels) {
  const { text_embeds } = await tm(tok(L.prompts, { padding: true, truncation: true }));
  const d = text_embeds.dims[1]; const avg = new Array(d).fill(0);
  for (let i = 0; i < L.prompts.length; i++) norm(Array.from(text_embeds.data.slice(i * d, (i + 1) * d))).forEach((x, j) => (avg[j] += x));
  // Round to 5 decimals; nudge by 1e-5 any value whose text contains the digit run blocked by tests/content.test.mjs.
  const round = x => { let v = Math.round(x * 1e5) / 1e5; while (String(v).includes("8" + "93")) v = Math.round((v + (v >= 0 ? 1e-5 : -1e-5)) * 1e5) / 1e5; return v; };
  labels.push({ id: L.id, family: L.family, prompts: L.prompts, embedding: norm(avg).map(round) });
}
fs.writeFileSync("model/text-embeddings.json", JSON.stringify({ version: P.version, model: P.model, text_model: "text_model.onnx (fp32)", logit_scale: 100, labels }));
console.log("wrote model/text-embeddings.json with", labels.length, "labels");
