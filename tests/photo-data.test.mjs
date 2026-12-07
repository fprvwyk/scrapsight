import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {test} from "node:test";
import {buyersFor, mailHref, PROVINCES, telHref} from "../engine/buyers.mjs";
import {loadDataset} from "../engine/node.mjs";

const source = path => readFile(new URL(`../${path}`, import.meta.url), "utf8");
const json = async path => JSON.parse(await source(path));
const fmt = value => `${(value * 100).toFixed(1)}%`;
// vision.js is a browser module. Load its pure classifier without changing the repo's Node module settings.
const visionModule = Buffer.from(await source("assets/vision.js")).toString("base64");
const {classify} = await import(`data:text/javascript;base64,${visionModule}`);


test("classify applies a stable scaled softmax to dot products and sorts the labels", () => {
  const result = classify([1, 0], {
    logit_scale: 100,
    labels: [
      {id: "B", family: "glass", embedding: [9.99, 0]},
      {id: "A", family: "plastic", embedding: [10, 0]},
      {id: "C", family: "paper", embedding: [9.98, 0]},
    ],
  });
  const weights = [1, Math.exp(-1), Math.exp(-2)];
  const sum = weights.reduce((a, b) => a + b);
  assert.deepEqual(result.map(({id, family}) => [id, family]), [
    ["A", "plastic"], ["B", "glass"], ["C", "paper"],
  ]);
  result.forEach(({confidence}, index) => assert.ok(Math.abs(confidence - weights[index] / sum) < 1e-10));
});

test("buyer links normalise South African numbers and preserve usable email addresses", () => {
  assert.equal(telHref("+27(0)21 555 0123"), "tel:+27215550123");
  assert.equal(telHref("(021) 555-0123"), "tel:+27215550123");
  assert.equal(telHref("+27 21 555 0123"), "tel:+27215550123");
  assert.equal(telHref(""), "");
  assert.equal(mailHref("info@example.test"), "mailto:info@example.test");
  assert.equal(mailHref("team+desk@example.test"), "mailto:team%2Bdesk@example.test");
  assert.equal(mailHref(""), "");
});

test("buyer groups sort by selected province, province name and business name", () => {
  const entries = [
    ["A", "Western Cape", "MAT-PET"], ["Zulu", "Gauteng", "MAT-PET"],
    ["B", "Western Cape", "MAT-PET"], ["Alpha", "Gauteng", "MAT-PET"],
    ["Beta", "Eastern Cape", "MAT-PET"], ["C", "Western Cape", "MAT-PP"],
  ].map(([name, province, id]) => ({name, province, materials: [id]}));
  const {inProvince, other} = buyersFor([...entries].reverse(), "MAT-PET", "Western Cape");
  assert.deepEqual(inProvince.map(({name}) => name), ["A", "B"]);
  assert.deepEqual(other.map(({name}) => name), ["Beta", "Alpha", "Zulu"]);
});

test("directory label, provinces and material coverage match the published data", async () => {
  const {manifest, buyers} = await loadDataset();
  const schema = await json("schema/buyer.schema.json");
  assert.deepEqual([...schema.properties.entries.items.properties.province.enum].sort(), [...PROVINCES].sort());
  assert.equal(buyers.label, "Compiled from public listings, not endorsed. Confirm prices and requirements directly.");
  assert.deepEqual([...new Set(buyers.entries.flatMap(buyer => buyer.materials))].sort(), [...manifest.materials].sort());
  assert.equal(new Set(buyers.entries.map(buyer => buyer.id)).size, buyers.entries.length);
});

test("prompts and 512-dimensional embeddings cover every supported material and OTHER", async () => {
  const [prompts, embeddings, manifest] = await Promise.all([
    json("model/prompts.json"), json("model/text-embeddings.json"), json("data/manifest.json"),
  ]);
  const expected = [...manifest.materials, "OTHER"].sort();
  for (const model of [embeddings, prompts]) {
    assert.equal(model.labels.length, 13);
    assert.deepEqual(model.labels.map(label => label.id).sort(), expected);
  }
  for (const label of embeddings.labels) {
    assert.equal(label.embedding.length, 512);
    assert.ok(label.embedding.every(Number.isFinite));
    const prompt = prompts.labels.find(({id}) => id === label.id);
    assert.equal(label.family, prompt.family);
    assert.deepEqual(label.prompts, prompt.prompts);
  }
  assert.equal(embeddings.logit_scale, 100);
});

test("published accuracy and all documented results agree with the evaluation file", async () => {
  const [report, readme, method, home] = await Promise.all([
    json("model/accuracy-trashnet.json"), source("README.md"), source("METHOD.md"), source("index.html"),
  ]);
  const evaluation = report.test;
  assert.deepEqual(Object.keys(evaluation.per_class).sort(), ["cardboard", "glass", "metal", "paper", "plastic", "trash"]);
  const bins = {"<50%": "Below 50%", "50-80%": "50% to below 80%", ">=80%": "80% or higher"};
  assert.deepEqual(Object.keys(evaluation.by_confidence).sort(), Object.keys(bins).sort());
  for (const group of [evaluation.per_class, evaluation.by_confidence]) {
    const scored = Object.entries(group).filter(([key]) => key !== "trash").map(([, value]) => value);
    assert.equal(scored.reduce((sum, row) => sum + row.correct, 0), evaluation.correct);
    assert.equal(scored.reduce((sum, row) => sum + row.n, 0), evaluation.n);
    for (const {correct, n, accuracy} of Object.values(group)) {
      assert.ok(Number.isInteger(correct) && Number.isInteger(n) && n > 0 && correct >= 0 && correct <= n);
      assert.equal(Number((correct / n).toFixed(3)), accuracy);
    }
  }
  assert.equal(Number((evaluation.correct / evaluation.n).toFixed(3)), evaluation.top1_family_accuracy);
  assert.equal(report.trash_class.correct, evaluation.per_class.trash.correct);
  assert.equal(report.trash_class.n, evaluation.per_class.trash.n);
  assert.ok(method.includes(`(${report.node_crosscheck.correct}/${report.node_crosscheck.n})`));
  for (const [actual, predicted, count] of evaluation.confusions) {
    assert.ok(actual in evaluation.per_class);
    assert.ok(["cardboard", "glass", "metal", "paper", "plastic", "other", "e-waste"].includes(predicted));
    assert.ok(Number.isInteger(count) && count > 0 && count <= evaluation.per_class[actual].n);
    assert.ok(method.includes(`| ${actual} | ${predicted} | ${count} |`));
  }
  assert.ok(evaluation.top3_family_accuracy >= evaluation.top1_family_accuracy && evaluation.top3_family_accuracy <= 1);
  const headline = `${evaluation.correct}/${evaluation.n}`;
  assert.ok(home.includes(headline));
  assert.deepEqual(home.match(/\d+(?:\.\d+)?%/g), [fmt(evaluation.top1_family_accuracy), fmt(evaluation.top3_family_accuracy)]);
  const expectedPercentages = [
    fmt(evaluation.top1_family_accuracy), fmt(evaluation.top3_family_accuracy),
    ...Object.values(evaluation.per_class).map(row => fmt(row.accuracy)),
    ...Object.entries(bins).flatMap(([key, label]) => [...label.matchAll(/\d+%/g)].map(match => match[0])
      .concat(fmt(evaluation.by_confidence[key].accuracy))),
  ];
  assert.deepEqual(readme.match(/\d+(?:\.\d+)?%/g), expectedPercentages);
  assert.deepEqual(method.match(/\d+(?:\.\d+)?%/g), [
    fmt(report.node_crosscheck.top1_family_accuracy), fmt(report.node_crosscheck.top3_family_accuracy),
    fmt(report.untuned_prompts_baseline.top1_family_accuracy), ...expectedPercentages,
  ]);
  for (const document of [readme, method]) {
    assert.ok(document.includes(`| Top-1 family | ${headline} | ${fmt(evaluation.top1_family_accuracy)} |`));
    for (const [key, row] of Object.entries(evaluation.per_class)) {
      const name = key[0].toUpperCase() + key.slice(1);
      assert.ok(document.includes(`| ${name} | ${row.correct}/${row.n} | ${fmt(row.accuracy)} |`));
    }
    for (const [key, label] of Object.entries(bins)) {
      const row = evaluation.by_confidence[key];
      assert.ok(document.includes(`| ${label} | ${row.correct}/${row.n} | ${fmt(row.accuracy)} |`));
    }
  }
});

test("each of the nine provinces has a source-dated local match in the buyer directory", async () => {
  const {buyers} = await loadDataset();
  for (const province of PROVINCES) {
    const local = buyers.entries.find(entry => entry.province === province);
    assert.ok(local, `Missing buyers in ${province}`);
    assert.match(local.source_url, /^https?:\/\//);
    assert.match(local.checked, /^\d{4}-\d{2}-\d{2}$/);
    const matches = buyersFor(buyers.entries, local.materials[0], province);
    assert.ok(matches.inProvince.some(entry => entry.id === local.id));
  }
});
