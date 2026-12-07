// Open Waste Rules: deterministic rules engine (prototype, v0.1 draft).
// Pure functions, no dependencies, no network, no AI. Runs unchanged in Node and in the browser.
//
// Every fact is true, false, a number or a string, or UNKNOWN (absent from the answers).
// A test on an unknown fact is "unknown". Predicates combine tests with three-valued logic:
//   all: false if any child is false; otherwise unknown if any child is unknown; otherwise true.
//   any: true if any child is true;  otherwise unknown if any child is unknown; otherwise false.
// A rule whose predicate is unknown is NOT guessed: the engine abstains and names the missing facts.

export const ENGINE_VERSION = "0.1.0-draft";
export const TRACE_VERSION = "0.2.0-draft";

export const STATUS = Object.freeze({
  MET: "conditions_met",
  NOT_MET: "conditions_not_met",
  ABSTAIN: "cannot_decide",
});

const isKnown = (facts, name) => Object.prototype.hasOwnProperty.call(facts, name) && facts[name] !== null && facts[name] !== undefined;

const OPS = {
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  in: (a, b) => Array.isArray(b) && b.includes(a),
};

/** Evaluate one test {fact, op, value}. Returns {fact, op, expected, actual, result: true|false|null, note?}. */
export function evalTest(test, facts) {
  const base = { fact: test.fact, op: test.op, expected: test.value };
  if (!isKnown(facts, test.fact)) return { ...base, actual: null, result: null, note: "fact not answered" };
  const actual = facts[test.fact];
  const fn = OPS[test.op];
  if (!fn) return { ...base, actual, result: null, note: `unsupported operator '${test.op}'` };
  if ([">", "<", ">=", "<="].includes(test.op) && (typeof actual !== "number" || typeof test.value !== "number")) {
    return { ...base, actual, result: null, note: "numeric comparison needs numbers" };
  }
  return { ...base, actual, result: fn(actual, test.value) };
}

/** Evaluate a predicate {all:[...]} or {any:[...]}. Returns {result, tests, missing}. */
export function evalPredicate(pred, facts) {
  const key = Object.keys(pred)[0];
  const children = pred[key];
  const tests = [];
  const missing = new Set();
  const values = children.map((c) => {
    if ("fact" in c) {
      const t = evalTest(c, facts);
      tests.push(t);
      if (t.result === null && t.note === "fact not answered") missing.add(t.fact);
      return t.result;
    }
    const sub = evalPredicate(c, facts);
    tests.push(...sub.tests);
    sub.missing.forEach((m) => missing.add(m));
    return sub.result;
  });
  let result;
  if (key === "all") result = values.includes(false) ? false : values.includes(null) ? null : true;
  else if (key === "any") result = values.includes(true) ? true : values.includes(null) ? null : false;
  else throw new Error(`predicate must be 'all' or 'any', got '${key}'`);
  // If the answer is already settled, unanswered facts no longer matter.
  return { result, tests, missing: result === null ? [...missing].sort() : [] };
}

/** Evaluate one rule record against the facts. */
export function evaluateRecord(record, facts) {
  const p = evalPredicate(record.applies_when, facts);
  const status = p.result === true ? STATUS.MET : p.result === false ? STATUS.NOT_MET : STATUS.ABSTAIN;
  return {
    id: record.id,
    status,
    missing_facts: p.missing,
    tests: p.tests,
    pinpoint: record.pinpoint,
    instrument: record.instrument.short_name,
    kind: record.kind,
    outcome: record.outcome,
    plain_language: record.plain_language,
    verbatim_text: record.verbatim_text,
    text_sha256: record.text_sha256,
    source_url: record.source.url,
    verification_status: record.verification.status,
  };
}

/** Evaluate every record. Output order follows the input order, so results are reproducible. */
export function evaluate(records, facts) {
  const results = records.map((r) => evaluateRecord(r, facts));
  const count = (s) => results.filter((r) => r.status === s).length;
  return {
    results,
    summary: { met: count(STATUS.MET), not_met: count(STATUS.NOT_MET), cannot_decide: count(STATUS.ABSTAIN), total: results.length },
  };
}

const RESULT_TEXT = {
  [STATUS.MET]: "the rule's conditions are met on these answers",
  [STATUS.NOT_MET]: "the rule's conditions are not met on these answers",
  [STATUS.ABSTAIN]: "NOT DECIDED: answers are missing",
};

/**
 * Build an auditable decision trace.
 * opts: { datasetVersion, datasetDigest, createdAt, notice, notDecided }
 * createdAt is passed in (not read from a clock) so that the same inputs give the same trace.
 */
export function buildTrace(records, facts, opts = {}) {
  const ev = evaluate(records, facts);
  const unreviewed = ev.results.filter((r) => r.verification_status === "transcribed-unreviewed").length;
  const trace = {
    ...(opts.notice ? { _notice: opts.notice } : {}),
    trace_version: TRACE_VERSION,
    engine_version: ENGINE_VERSION,
    created_at: opts.createdAt ?? null,
    dataset_version: opts.datasetVersion ?? null,
    dataset_digest_sha256: opts.datasetDigest ?? null,
    operator_answers: { ...facts },
    steps: ev.results.map((r, i) => ({
      step: i + 1,
      rule_ids: [r.id],
      pinpoint: `${r.instrument} ${r.pinpoint}`,
      verbatim_citation: r.verbatim_text,
      citation_sha256: r.text_sha256,
      source_url: r.source_url,
      verification_status: r.verification_status,
      result: r.status,
      result_text: RESULT_TEXT[r.status],
      missing_facts: r.missing_facts,
      tests: r.tests,
      tool_decision_basis: "deterministic evaluation of the record's conditions on the operator's answers (no AI involved)",
    })),
    summary: ev.summary,
    not_decided_by_this_tool: opts.notDecided ?? [],
    open_items: [
      ...(unreviewed ? [`${unreviewed} of ${ev.results.length} records used here are 'transcribed-unreviewed': no legal expert has reviewed them. Confirm against the Gazette before relying on this output.`] : []),
      ...(ev.summary.cannot_decide ? [`${ev.summary.cannot_decide} rule(s) could not be decided because answers are missing: ${[...new Set(ev.results.flatMap((r) => r.missing_facts))].join(", ")}.`] : []),
    ],
    disclaimer: "Decision support only. Not legal advice. Not endorsed by any government body.",
  };
  return trace;
}

/** The text that is hashed to fingerprint a dataset: one "id:text_sha256" line per record, sorted by id. */
export function digestInput(records) {
  return [...records].sort((a, b) => (a.id < b.id ? -1 : 1)).map((r) => `${r.id}:${r.text_sha256}`).join("\n") + "\n";
}
