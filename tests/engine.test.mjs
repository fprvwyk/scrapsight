import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadDataset, sha256, ROOT } from "../engine/node.mjs";
import { evalTest, evalPredicate, evaluate, buildTrace, STATUS } from "../engine/engine.mjs";
import { exampleTrace } from "../scripts/make-example-trace.mjs";

const ds = loadDataset();

test("every record's text hash matches its verbatim text", () => {
  for (const r of ds.records) assert.equal(sha256(r.verbatim_text), r.text_sha256, r.id);
});

test("an unanswered fact is unknown, not false", () => {
  assert.equal(evalTest({ fact: "a", op: "==", value: true }, {}).result, null);
  assert.equal(evalTest({ fact: "a", op: "==", value: true }, { a: false }).result, false);
  assert.equal(evalTest({ fact: "a", op: "==", value: true }, { a: true }).result, true);
});

test("three-valued 'all'", () => {
  const T = { fact: "t", op: "==", value: true }, U = { fact: "u", op: "==", value: true }, F = { fact: "f", op: "==", value: true };
  const facts = { t: true, f: false };
  assert.equal(evalPredicate({ all: [T, F] }, facts).result, false);
  assert.equal(evalPredicate({ all: [T, U] }, facts).result, null);
  assert.deepEqual(evalPredicate({ all: [T, U] }, facts).missing, ["u"]);
  assert.equal(evalPredicate({ all: [F, U] }, facts).result, false, "a settled false must not wait for unknowns");
  assert.deepEqual(evalPredicate({ all: [F, U] }, facts).missing, []);
});

test("three-valued 'any' and nesting", () => {
  const T = { fact: "t", op: "==", value: true }, U = { fact: "u", op: "==", value: true }, F = { fact: "f", op: "==", value: true };
  const facts = { t: true, f: false };
  assert.equal(evalPredicate({ any: [F, U] }, facts).result, null);
  assert.equal(evalPredicate({ any: [T, U] }, facts).result, true);
  assert.equal(evalPredicate({ any: [F, F] }, facts).result, false);
  assert.equal(evalPredicate({ all: [T, { any: [F, U] }] }, facts).result, null);
});

test("numeric and 'in' operators; wrong types abstain", () => {
  assert.equal(evalTest({ fact: "n", op: ">=", value: 5 }, { n: 5 }).result, true);
  assert.equal(evalTest({ fact: "n", op: "<", value: 5 }, { n: 5 }).result, false);
  assert.equal(evalTest({ fact: "n", op: ">", value: 5 }, { n: "x" }).result, null);
  assert.equal(evalTest({ fact: "s", op: "in", value: ["a", "b"] }, { s: "b" }).result, true);
});

test("with no answers every record abstains and names its missing facts", () => {
  const ev = evaluate(ds.records, {});
  assert.equal(ev.summary.cannot_decide, ds.records.length);
  for (const r of ev.results) assert.ok(r.missing_facts.length > 0, r.id);
});

for (const sc of ds.scenarios.scenarios) {
  test(`synthetic scenario '${sc.id}' gives the expected statuses`, () => {
    const got = Object.fromEntries(evaluate(ds.records, sc.facts).results.map((r) => [r.id, r.status]));
    assert.deepEqual(got, sc.expect);
  });
}

test("evaluation is deterministic", () => {
  const sc = ds.scenarios.scenarios[0];
  assert.deepEqual(evaluate(ds.records, sc.facts), evaluate(ds.records, sc.facts));
  assert.equal(JSON.stringify(buildTrace(ds.records, sc.facts, { createdAt: "x" })), JSON.stringify(buildTrace(ds.records, sc.facts, { createdAt: "x" })));
});

test("trace cites verbatim text with its hash and flags unreviewed records", () => {
  const t = buildTrace(ds.records, ds.scenarios.scenarios[0].facts, {});
  for (const s of t.steps) assert.equal(sha256(s.verbatim_citation), s.citation_sha256);
  assert.ok(t.open_items.some((x) => x.includes("transcribed-unreviewed")));
  assert.match(t.disclaimer, /Not legal advice/);
});

test("every fact used by a record is in the fact vocabulary, and scenarios use only known facts", () => {
  const known = new Set(Object.keys(ds.facts.facts));
  const used = new Set();
  const walk = (p) => Object.values(p)[0].forEach((c) => ("fact" in c ? used.add(c.fact) : walk(c)));
  ds.records.forEach((r) => walk(r.applies_when));
  for (const f of used) assert.ok(known.has(f), `fact ${f} missing from schema/facts.json`);
  for (const sc of ds.scenarios.scenarios) for (const f of Object.keys(sc.facts)) assert.ok(known.has(f), `${sc.id}: ${f}`);
});

test("committed example trace is up to date with the engine", () => {
  const onDisk = JSON.parse(readFileSync(join(ROOT, "examples", "decision-trace.example.json"), "utf8"));
  assert.deepEqual(onDisk, exampleTrace(), "run: node scripts/make-example-trace.mjs");
});

test("status constants", () => {
  assert.deepEqual(Object.values(STATUS).sort(), ["cannot_decide", "conditions_met", "conditions_not_met"]);
});
