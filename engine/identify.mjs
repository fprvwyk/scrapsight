export const ENGINE_VERSION = "0.3.0";
export const DISCLAIMER = "Early prototype. Suggestions only: always confirm with your buyer. Not endorsed by any company or authority.";
export const AREAS = ["Cape Town", "Johannesburg", "Durban", "Gqeberha", "Bloemfontein"];

const cueLabels = {
  item_form: "Item shape",
  resin_code: "Resin code",
  look: "Appearance",
  flex: "Flex",
  float_in_water: "Float check",
  magnet: "Magnet check",
  weight_for_size: "Weight for size",
};
const unanswered = new Set([undefined, null, "", "skip", "not_tested", "not_sure", "none_or_unreadable"]);
const alphabetical = (a, b) => (a < b ? -1 : Number(a > b));

export function nextQuestion(materials, answers) {
  if (materials.length === 1) {
    // One live candidate: ask the unanswered check that would add the most evidence for it.
    let single = null;
    let bestWeight = 0;
    for (const cue_id of Object.keys(cueLabels)) {
      const rule = materials[0].cues[cue_id];
      if (!rule || !unanswered.has(answers[cue_id]) || rule.weight <= bestWeight) continue;
      bestWeight = rule.weight;
      single = {cue_id, why: "This check can add the most evidence for the current best guess."};
    }
    return single;
  }
  let best = null;
  let bestPartitions = 0;
  for (const cue_id of Object.keys(cueLabels)) {
    const value = answers[cue_id];
    if (!unanswered.has(value) && !materials.every(material => material.cues[cue_id]?.neutral_values?.includes(value))) continue;
    const expected = materials.map(material => material.cues[cue_id]?.values);
    if (!expected.some(Boolean)) continue;
    const partitions = new Set(expected.map(values => values ? [...values].sort().join(",") : "*")).size;
    if (partitions <= bestPartitions) continue;
    bestPartitions = partitions;
    best = {
      cue_id,
      why: partitions > 1
        ? "The remaining possibilities expect different answers here."
        : "This check can add evidence for the remaining possibilities.",
    };
  }
  return best;
}

export function identify(materials, answers) {
  const answered_count = Object.keys(cueLabels).filter(id =>
    !unanswered.has(answers[id]) &&
    !materials.every(material => material.cues[id]?.neutral_values?.includes(answers[id]))
  ).length;
  const candidates = [];
  const excluded = [];
  for (const material of materials) {
    const candidate = {id: material.id, name: material.name, score: 0, matched: [], contradictions: []};
    let reason;
    for (const id of Object.keys(cueLabels)) {
      const rule = material.cues[id];
      const value = answers[id];
      if (!rule || unanswered.has(value) || rule.neutral_values?.includes(value)) continue;
      const observation = `${cueLabels[id]} ${value.replaceAll("_", " ")}`;
      if (rule.values.includes(value)) {
        candidate.score += rule.weight;
        candidate.matched.push(`${observation} matches ${material.short_name} (+${rule.weight})`);
      } else if (rule.hard) {
        reason = `${observation} conflicts with ${material.short_name}.`;
        break;
      } else {
        candidate.score -= rule.weight;
        candidate.contradictions.push(`${observation} conflicts with ${material.short_name} (−${rule.weight})`);
      }
    }
    if (reason) excluded.push({id: material.id, reason});
    else candidates.push(candidate);
  }
  candidates.sort((a, b) => b.score - a.score || alphabetical(a.id, b.id));
  excluded.sort((a, b) => alphabetical(a.id, b.id));
  const top = candidates[0];
  const margin = top ? top.score - (candidates[1]?.score ?? 0) : 0;
  let confidence = "not_sure";
  if (answered_count >= 3 && top?.score >= 6 && margin >= 3 && !top.contradictions.length) confidence = "high";
  else if (answered_count >= 2 && top?.score >= 4 && margin >= 2) confidence = "medium";
  else if (top?.score >= 3 && margin >= 1 &&
    (answered_count >= 2 || (top.id === "MAT-EWASTE" && answers.item_form === "electronic_item"))) confidence = "low";

  const byId = new Map(materials.map(material => [material.id, material]));
  return {
    status: !top ? "no_match" : confidence === "not_sure" ? "not_sure" : "suggestion",
    confidence, candidates, excluded,
    next_question: nextQuestion(
      candidates.filter((candidate, index) => index === 0 || candidate.score > 0).slice(0, 4).map(candidate => byId.get(candidate.id)),
      answers,
    ),
    answered_count,
  };
}

export function matchOfftakers(offtakers, materialId, area) {
  return offtakers.filter(buyer => buyer.is_sample === true && buyer.materials_accepted.includes(materialId))
    .sort((a, b) => Number(b.area === area) - Number(a.area === area) || alphabetical(a.name, b.name));
}

export function buildRecord({datasetVersion, createdAt, synthetic = false, answers, result, confirmedMaterial = null, area = "Any", offtakers = []}) {
  return {
    record_version: "1.0.0",
    engine_version: ENGINE_VERSION,
    dataset_version: datasetVersion,
    created_at: createdAt,
    synthetic,
    synthetic_notice: synthetic ? "Contains answers from a synthetic example." : "Answers entered by the user.",
    answers: {...answers},
    result: {
      status: result.status, confidence: result.confidence, answered_count: result.answered_count,
      candidates: result.candidates.map(({id, score}) => ({id, score})),
      next_question: result.next_question,
    },
    user_confirmed_material: confirmedMaterial,
    area,
    matched_sample_offtaker_ids: matchOfftakers(offtakers, confirmedMaterial, area).map(buyer => buyer.id),
    photo_included: false,
    photo_note: "photos never leave the device and are not part of this record",
    disclaimer: DISCLAIMER,
  };
}
