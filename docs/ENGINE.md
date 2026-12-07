# How the engine decides

The engine (`engine/engine.mjs`) is a pure JavaScript module with no dependencies. It runs unchanged in Node and in the browser. It never calls a network, a clock or a language model.

## Inputs
* **Records**: the JSON files in `data/<jurisdiction>/`. Each has an `applies_when` predicate.
* **Facts**: a map of fact names to answers, e.g. `{ "actor.generates_waste": true }`. Fact names and plain-language questions are listed in `schema/facts.json`. A fact that is **absent** is *unknown*.

## Predicates
A predicate is `{ "all": [...] }` or `{ "any": [...] }`. Children are tests `{ "fact", "op", "value" }` (ops: `==  !=  >  <  >=  <=  in`) or nested predicates.

A test on an unknown fact is *unknown*. Predicates use three-valued (Kleene) logic:

| | any child false | else any child unknown | else |
|---|---|---|---|
| `all` | **false** | **unknown** | true |

| | any child true | else any child unknown | else |
|---|---|---|---|
| `any` | **true** | **unknown** | false |

So a settled answer never waits for unrelated unknowns (`all` of false and unknown is false), and an unsettled answer is never guessed.

## Results
Each record gets one of:
* `conditions_met`: the record's conditions are satisfied by the answers given;
* `conditions_not_met`;
* `cannot_decide`: **abstention**. The result lists `missing_facts`, the unanswered facts that stand between the answers and a decision.

"Conditions met" is a statement about the *record's conditions*. It is not a legal determination that the outcome applies to a real operator: the records are unreviewed interpretations of the text.

## Decision trace
`buildTrace()` returns an auditable JSON document: the answers; one step per record with its verbatim citation, the citation's SHA-256, source URL, review status, per-condition results and missing facts; a summary; the list of things the tool does not decide; open items (for example how many records are still unreviewed); and a dataset fingerprint (SHA-256 over every record's `id:text_sha256`). The timestamp is passed in, so the same inputs always give the same trace. `examples/decision-trace.example.json` is generated from a synthetic scenario and a test fails if it drifts from the engine.

## What the engine will not do
* Decide hazardous vs non-hazardous (needs lab evidence and SANS 10234, which this project does not reproduce).
* Predict whether a regulator will grant an exclusion.
* Treat the absence of a rule as the absence of a duty. Only ten sample records are loaded.

## Where a language model could (optionally) help, later
Finding the right records from a plain-language description and explaining a trace. It would never set a fact silently or change a result: the person confirms every answer, and the engine produces the decision.
