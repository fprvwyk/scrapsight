// Shared helpers for the demo pages: load the dataset, fingerprint it, build DOM safely.
import { digestInput } from "../engine/engine.mjs";

export const REPO = "https://github.com/fprvwyk/open-waste-rules";
const url = (p) => new URL("../" + p, import.meta.url);

async function getJson(path) {
  const res = await fetch(url(path));
  if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status})`);
  return res.json();
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function loadAll() {
  const manifest = await getJson("data/manifest.json");
  const jobs = Object.entries(manifest.jurisdictions).flatMap(([j, ids]) => ids.map((id) => getJson(`data/${j.toLowerCase()}/${id}.json`)));
  const [records, facts, scenarios] = await Promise.all([Promise.all(jobs), getJson("schema/facts.json"), getJson("examples/scenarios.json")]);
  const digest = await sha256Hex(digestInput(records));
  return { manifest, records, facts, scenarios: scenarios.scenarios, scenariosNotice: scenarios._notice, digest };
}

/** Tiny DOM builder. Children that are strings become text nodes, so dataset text can never inject markup. */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "class") el.className = v; else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

export function showError(target, err) {
  target.replaceChildren(h("p", { class: "load-error", role: "alert" },
    `Could not load the rule data (${err.message}). The demo reads the repository's JSON files, so it must be served over http: from the repository root, run "python3 -m http.server 8000" and open http://localhost:8000/ .`));
}

export const sourceLabel = (r) => `${r.instrument.short_name} ${r.pinpoint}`;
export const rawUrl = (r) => `${REPO}/blob/main/data/${r.jurisdiction.toLowerCase()}/${r.id}.json`;
