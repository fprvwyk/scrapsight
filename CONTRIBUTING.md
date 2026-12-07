# Contributing

Thank you for helping. The most valuable contributions come from people who work with waste rules day to day: small recyclers, scrap dealers, consultants, environmental lawyers, regulators and researchers. You do not need to write code.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Code contributions are licensed Apache-2.0; data, schema and documentation contributions CC BY 4.0 (see the [README](README.md#licensing)).

## Ways to help (no coding needed)
* **Check a record against the Gazette.** Open the PDF in [docs/SOURCES.md](docs/SOURCES.md), find the pinpoint and tell us whether the wording, pinpoint and conditions are right. Open an issue titled `Review: <record id>`.
* **Report confusing wording or wrong conditions** in the demo or the plain-language readings.
* **Tell us what a real operator needs to ask** that the ten sample records cannot answer.

## Adding or changing a rule record
1. Copy an existing file in `data/za/` as a template; the file name must be `<id>.json`.
2. `verbatim_text` must be **copied exactly from an official source** (a Government Gazette or other official publication). Never paraphrase it, never copy from a blog or an AI summary, and never reproduce a copyrighted standard such as SANS 10234.
3. Set `text_sha256` (`python3 -c "import hashlib,sys;print(hashlib.sha256(sys.argv[1].encode()).hexdigest())" "<text>"`), the `pinpoint`, the official `source.url`, `source.retrieved_on` and a `retrieval_note` that says how you checked it.
4. Write `plain_language` in plain words. It is never authoritative (`plain_language_is_authoritative` must stay `false`).
5. Express `applies_when` using facts from `schema/facts.json`. If you need a new fact, add it there with a plain-language question.
6. Add the id to `data/manifest.json`.
7. Run `sh scripts/check.sh`. It must pass.
8. Open a pull request. **A second person must review it** before merge.

## Review status
New and changed records start as `transcribed-unreviewed`. A reviewer may move a record up only when:
* `source-checked`: a person (not the author) compared the text and pinpoint with the official source and recorded their name or handle in `verification.checked_by` and the date in `checked_on`.
* `expert-reviewed`: a suitably qualified person has also confirmed the plain-language reading and the conditions.

Nobody may mark their own work as reviewed. Interpretations that a maintainer's employer or client could benefit from must be reviewed by someone with no such interest (see [docs/INDEPENDENCE.md](docs/INDEPENDENCE.md)).

## Code changes
* Keep the engine small, dependency-free and deterministic: no network, clock, randomness or language model in the decision path.
* Add a test for every behaviour change. `node --test tests/*.test.mjs` must pass.
* If you change the engine's trace format, run `node scripts/make-example-trace.mjs` and commit the regenerated example.
* Keep the demo accessible (labels, keyboard use, contrast) and free of trackers and third-party requests.

## Never include
* Anything belonging to a company or client (waste streams, samples, private filings or documents).
* Personal data.
* Invented citations. If you cannot point to the official text, do not add the record.

## Reporting a problem with a rule
If you believe a record is wrong or out of date, please open an issue. Wrong legal information is the most serious kind of bug in this project.
