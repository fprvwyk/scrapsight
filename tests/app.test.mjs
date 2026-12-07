import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import vm from "node:vm";
import {setImmediate} from "node:timers/promises";
import * as buyerHelpers from "../engine/buyers.mjs";
import * as engine from "../engine/identify.mjs";
import {loadDataset} from "../engine/node.mjs";

class Node {
  children = [];
  events = new Map();
  dataset = {};
  value = "";
  files = [];
  hidden = false;
  textContent = "";
  append(...children) {
    for (const child of children) if (typeof child !== "string") child.parent = this;
    this.children.push(...children);
  }
  remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this[name] = value; }
  removeAttribute(name) { delete this[name]; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  addEventListener(type, listener) { this.events.set(type, listener); }
  fire(type) { return this.events.get(type)?.() ?? this["on" + type]?.(); }
  click() { return this.fire("click"); }
  get text() { return [this.textContent, ...this.children.map(child => typeof child === "string" ? child : child.text)].join(" "); }
}

const root = new URL("../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

async function appSession({predictions, failFirst = false}) {
  const [html, helpers, app, dataset, accuracy, exactAccuracy] = await Promise.all([
    source("app.html"), source("assets/dom.js"), source("assets/demo.js"), loadDataset(),
    source("model/accuracy-trashnet.json").then(JSON.parse),
    source("model/accuracy-exact.json").then(JSON.parse),
  ]);
  const nodes = new Map(Array.from(html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g), ([tag, id]) => {
    const node = new Node();
    node.hidden = /\bhidden\b/.test(tag);
    return [id, node];
  }));
  const node = id => nodes.get(id);
  const document = {getElementById: node, createElement: () => new Node(), body: new Node()};
  document.activeElement = document.body;
  const window = new Node();
  let printed;
  window.print = () => {
    printed = node("print-view").text;
    window.fire("afterprint");
  };
  const revoked = [];
  const blobs = [];
  const URL = {
    createObjectURL: blob => { blobs.push(blob); return `blob:local-${blobs.length}`; },
    revokeObjectURL: url => revoked.push(url),
  };
  const events = [];
  const storage = new Map();
  let attempts = 0;
  const context = vm.createContext({
    document, window, URL, Blob, setTimeout: task => task(),
    navigator: {clipboard: {writeText: async () => { throw new Error("Clipboard unavailable"); }}},
    localStorage: {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)},
    loadDataset: async () => dataset,
    read: async path => path.includes("accuracy-exact") ? exactAccuracy : path.includes("accuracy") ? accuracy : {},
    modelStatus: async () => ({cached: attempts > 0}),
    identifyPhoto: async (_file, _embeddings, onProgress) => {
      attempts++;
      for (const event of [
        {phase: "download", loaded: 31000000, total: 89117001}, {phase: "verify"}, {phase: "init"},
      ]) {
        onProgress(event);
        events.push([node("photo-status").textContent, node("model-progress").hidden]);
      }
      if (failFirst && attempts === 1) throw new Error("Model download failed");
      return predictions;
    },
    ...engine,
    ...buyerHelpers,
  });
  vm.runInContext(helpers.replaceAll(/^import .+\n/gm, "").replaceAll(/^export /gm, ""), context);
  vm.runInContext(app.replaceAll(/^import .+\n/gm, ""), context);
  await setImmediate();

  async function choosePhoto() {
    node("photo-library").files = [new Blob(["local photo bytes"], {type: "image/png"})];
    await node("photo-library").fire("change");
    await setImmediate();
  }
  return {node, choosePhoto, blobs, revoked, events, storage, printed: () => printed};
}

const guesses = [
  {id: "MAT-PET", confidence: 0.82}, {id: "MAT-HDPE", confidence: 0.10},
  {id: "MAT-PP", confidence: 0.04}, {id: "MAT-PAPER", confidence: 0.02},
  {id: "MAT-GLASS", confidence: 0.01}, {id: "MAT-STEEL", confidence: 0.005},
  {id: "OTHER", confidence: 0.005},
];

test("photo results require confirmation and export the chosen material without the image", async () => {
  const {node, choosePhoto, blobs, revoked, events, storage, printed} = await appSession({predictions: guesses});
  assert.equal(node("tool").hidden, false);
  assert.equal(node("buyer-panel").hidden, true);
  assert.equal(node("province").value, "Western Cape");
  await choosePhoto();
  assert.deepEqual(events, [
    ["Downloading model: 31.0 of 89.1 MB", false],
    ["Checking file…", true], ["Starting model…", true],
  ]);
  assert.equal(node("photo-preview").src, "blob:local-1");
  assert.equal(node("result-title").focused, true);
  assert.equal(node("predictions").children.length, 3);
  assert.match(node("predictions").text, /PET — 82% model confidence/);
  assert.match(node("accuracy-summary").text, /96% of the time \(144 of 150\)/);
  assert.match(node("exact-accuracy").text, /57 of 60 known PET examples ranked first and 59 appeared in the top three/);
  assert.equal(node("buyer-panel").hidden, true);

  node("predictions").children[1].children[0].click();
  assert.match(node("buyers-title").text, /buyers for HDPE/);
  assert.equal(node("buyers-title").focused, true);
  node("province").value = "KwaZulu-Natal";
  node("province").fire("change");
  assert.equal(storage.get("scrapsight-province"), "KwaZulu-Natal");
  assert.match(node("buyers").text, /Other provinces/);

  await node("copy").click();
  assert.ok(node("copy-text").selected);
  node("download").click();
  const record = JSON.parse(await blobs[1].text());
  assert.equal(record.user_confirmed_material, "MAT-HDPE");
  assert.equal(record.model_confidence, 0.10);
  assert.equal(record.photo_included, false);
  assert.equal(record.province, "KwaZulu-Natal");
  assert.ok(Number.isFinite(Date.parse(record.created_at)));
  assert.doesNotMatch(JSON.stringify(record), /blob:|local photo bytes/);

  node("print").click();
  assert.match(printed(), /Identification record/);
  assert.equal(node("print-view").hidden, true);
  node("remove-photo").click();
  assert.ok(revoked.includes("blob:local-1"));
  assert.equal(node("photo-preview").hidden, true);
  assert.equal(node("buyer-panel").hidden, true);
});

test("a failed model attempt can retry or open manual checks, and OTHER offers refinement", async () => {
  const predictions = [{id: "OTHER", confidence: 0.49}, ...guesses.slice(0, 6).map(row => ({
    ...row, confidence: row.confidence / 2,
  }))];
  const {node, choosePhoto} = await appSession({predictions, failFirst: true});
  await choosePhoto();
  assert.equal(node("photo-error").hidden, false);
  assert.match(node("photo-status").text, /Model download failed/);
  node("manual-after-error").click();
  assert.ok(node("checks").open);
  assert.ok(node("question").focused);
  await node("retry-photo").click();
  await setImmediate();
  assert.equal(node("photo-error").hidden, true);
  assert.match(node("photo-advice").text, /does not look like one of the 12 materials/);
  assert.equal(node("confirm-best").hidden, true);
  assert.match(node("accuracy-summary").text, /52 of 101/);
  node("material").value = "MAT-STEEL";
  node("confirm-selected").click();
  assert.match(node("buyers-title").text, /buyers for Steel/);
});

test("hard manual checks remove photo candidates without promoting a label outside the top five", async () => {
  const {node, choosePhoto} = await appSession({predictions: guesses});
  await choosePhoto();
  assert.ok(!node("checks").open);
  node("manual").click();
  while (!node("skip-check").hidden && !node("question").text.includes("magnet")) {
    node("skip-check").click();
  }
  assert.match(node("question").text, /magnet/);
  node("choices").children.find(choice => choice.textContent === "Sticks").click();
  assert.match(node("cue-result").text, /ruled out every candidate/);
  assert.equal(node("confirm-check").hidden, true);
  node("back").click();
  assert.match(node("question").text, /magnet/);
});
