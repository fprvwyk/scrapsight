import assert from "node:assert/strict";
import {test} from "node:test";
import {spawnSync} from "node:child_process";
import {loadDataset} from "../engine/node.mjs";
import {identify, buildRecord} from "../engine/identify.mjs";

const {materials, manifest, scenarios} = await loadDataset();

for (const scenario of scenarios) {
  test(`synthetic: ${scenario.label}`, () => {
    const result = identify(materials, scenario.answers);
    const expected = scenario.expect;
    assert.equal(scenario.synthetic, true);
    assert.equal(result.confidence, expected.confidence);
    assert.equal(result.status, expected.confidence === "not_sure" ? "not_sure" : "suggestion");
    if (expected.leading_material) assert.equal(result.candidates[0].id, expected.leading_material);
    if (expected.tied_materials) {
      assert.deepEqual(result.candidates.slice(0, 2).map(candidate => candidate.id), expected.tied_materials);
      assert.equal(result.candidates[0].score, result.candidates[1].score);
    }
    if (expected.next_question) assert.equal(result.next_question.cue_id, expected.next_question);
    if (expected.has_next_question) assert.ok(result.next_question);
    if (expected.ruled_out) assert.ok(result.excluded.some(candidate => candidate.id === expected.ruled_out));
  });
}

test("ordering and explanations are deterministic", () => {
  const answers = scenarios[0].answers;
  const result = identify(materials, answers);
  assert.deepEqual(result, identify([...materials].reverse(), Object.fromEntries(Object.entries(answers).reverse())));
  assert.ok(result.candidates[0].matched.includes("Resin code 1 matches PET (+3)"));
  assert.match(result.excluded.find(item => item.id === "MAT-HDPE").reason, /Resin code 1/);
});

test("skip and neutral answers add no evidence", () => {
  const empty = identify(materials, {});
  assert.equal(empty.status, "not_sure");
  assert.ok(empty.next_question);
  assert.deepEqual(identify(materials, {
    item_form: "skip", magnet: "not_tested", resin_code: "none_or_unreadable", weight_for_size: "not_sure",
  }), empty);
});

test("contradictory hard answers can leave no material", () => {
  const sample = materials.filter(({id}) => ["MAT-PET", "MAT-AL-CAN", "MAT-STEEL", "MAT-EWASTE"].includes(id));
  const noMatch = identify(sample, {item_form: "other", magnet: "no_stick", float_in_water: "floats"});
  assert.equal(noMatch.status, "no_match");
  assert.equal(noMatch.excluded.length, sample.length);
  assert.equal(noMatch.next_question, null);
});

test("record contains only explicit confirmation and leaves photos out", () => {
  const answers = scenarios[0].answers;
  const input = {
    datasetVersion: manifest.dataset_version, createdAt: "2027-06-01T00:00:00Z", synthetic: true,
    answers, result: identify(materials, answers), province: "KwaZulu-Natal",
    predictions: [{id: "MAT-PET", confidence: 0.82}],
  };
  const pending = buildRecord(input);
  assert.equal(pending.user_confirmed_material, null);
  assert.equal(pending.model_confidence, null);
  const confirmed = buildRecord({...input, confirmedMaterial: "MAT-PET", photo: "blob:private"});
  assert.equal(confirmed.user_confirmed_material, "MAT-PET");
  assert.equal(confirmed.synthetic, true);
  assert.equal(confirmed.created_at, input.createdAt);
  assert.equal(confirmed.photo_included, false);
  assert.doesNotMatch(JSON.stringify(confirmed), /blob:private/);
  assert.equal(confirmed.model_confidence, 0.82);
});

test("all data files pass schema, vocabulary and buyer checks", () => {
  const checked = spawnSync("python3", ["scripts/validate.py"], {
    cwd: new URL("../", import.meta.url), encoding: "utf8",
  });
  assert.equal(checked.status, 0, checked.stderr || String(checked.error ?? ""));
});
