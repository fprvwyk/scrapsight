import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import vm from "node:vm";
import {setImmediate} from "node:timers/promises";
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
    for (const child of children) child.parent = this;
    this.children.push(...children);
  }
  remove() { this.parent.children = this.parent.children.filter(child => child !== this); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this[name] = value; }
  removeAttribute(name) { delete this[name]; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  addEventListener(type, listener) { this.events.set(type, listener); }
  fire(type) { return this.events.get(type)?.(); }
  click() { return this.fire("click"); }
  get text() { return [this.textContent, ...this.children.map(child => child.text)].join(" "); }
}

const root = new URL("../", import.meta.url);
const source = path => readFile(new URL(path, root), "utf8");

test("simulated identifier flow requires confirmation, handles area gaps and keeps photos out of exports", async () => {
  const [html, helpers, app, dataset] = await Promise.all([
    source("app.html"), source("assets/dom.js"), source("assets/demo.js"), loadDataset(),
  ]);
  const nodes = new Map(Array.from(html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g), ([tag, id]) => {
    const node = new Node();
    node.hidden = /\bhidden\b/.test(tag);
    return [id, node];
  }));
  const node = id => nodes.get(id);
  node("area").value = "Any";
  const document = {getElementById: node, createElement: () => new Node(), body: new Node()};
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
  const context = vm.createContext({
    document, window, URL, Blob, setTimeout: task => task(),
    navigator: {clipboard: {writeText: async () => { throw new Error("Clipboard unavailable"); }}},
    loadDataset: async () => dataset,
    loadScenarios: async () => dataset.scenarios,
    ...engine,
  });
  vm.runInContext(helpers.replaceAll(/^export /gm, ""), context);
  vm.runInContext(app.replaceAll(/^import .+\n/gm, ""), context);
  await setImmediate();
  assert.equal(node("tool").hidden, false);
  assert.match(node("result-status").text, /Not sure/);

  node("example").value = "example-2";
  node("load-example").click();
  assert.match(node("evidence").text, /HDPE, PP/);
  node("jump").click();
  assert.match(node("question").text, /triangle/);
  assert.ok(node("question").focused);
  node("back").click();
  assert.match(node("question").text, /shape/);
  node("skip-check").click();
  assert.match(node("question").text, /triangle/);

  node("example").value = "example-1";
  node("load-example").click();
  assert.match(node("result-status").text, /High confidence · PET/);
  assert.match(node("buyers").text, /Confirm a material first/);
  await node("copy").click();
  assert.equal(JSON.parse(node("copy-text").value).user_confirmed_material, null);
  assert.ok(node("copy-text").selected);

  node("confirm-best").click();
  node("area").value = "Bloemfontein";
  node("area").fire("change");
  assert.match(node("buyers").text, /No sample buyer in your area/);
  assert.match(node("buyers").text, /Sample buyers in other areas/);

  const privatePhoto = new Blob(["reference only"], {type: "image/png"});
  node("photo").files = [privatePhoto];
  node("photo").fire("change");
  assert.equal(node("photo-preview").src, "blob:local-1");
  node("download").click();
  const record = JSON.parse(await blobs[1].text());
  assert.equal(record.user_confirmed_material, "MAT-PET");
  assert.equal(record.photo_included, false);
  assert.equal(record.synthetic, true);
  assert.deepEqual(record.matched_sample_offtaker_ids, ["SAMPLE-OT-A", "SAMPLE-OT-C", "SAMPLE-OT-F"]);
  assert.doesNotMatch(JSON.stringify(record), /blob:|reference only/);

  node("print").click();
  assert.match(printed, /Identification record/);
  assert.equal(node("print-view").hidden, true);
  node("unsure").click();
  assert.match(node("confirmation").text, /Not sure/);
  node("reset").click();
  assert.ok(revoked.includes("blob:local-1"));
  assert.equal(node("photo-preview").hidden, true);
  assert.equal(node("example-active").hidden, true);
  assert.match(node("check-progress").text, /0 answered/);
});
