// Node helpers: load the dataset from disk and fingerprint it. Used by tests and scripts.
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { digestInput } from "./engine.mjs";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));

export function loadDataset() {
  const manifest = readJson("data/manifest.json");
  const records = Object.entries(manifest.jurisdictions).flatMap(([j, ids]) =>
    ids.map((id) => readJson(`data/${j.toLowerCase()}/${id}.json`)));
  const digest = createHash("sha256").update(digestInput(records)).digest("hex");
  return { manifest, records, digest, facts: readJson("schema/facts.json"), scenarios: readJson("examples/scenarios.json") };
}
export const sha256 = (s) => createHash("sha256").update(s).digest("hex");
