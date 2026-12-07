> **Draft: records transcribed, not yet legally reviewed**

# Open Waste Rules (working title)

**Status: very early draft. Not legal advice. Not endorsed by any government body.**

Open Waste Rules is an open, machine-readable record of waste regulation, plus (planned) an open-source assistant that walks a small operator through waste classification and by-product / exclusion steps. Every step cites the exact legal text, and every result can be audited.

It starts with South Africa and is built so that other countries can fork the same schema.

## Why
Small recyclers, scrap dealers and the people who work with them must classify their waste, keep streams separate, re-classify after treatment, and sometimes apply for an exclusion from the definition of waste. The rules are spread across several notices and are hard to follow without a consultant. This project makes the rules open, checkable and usable offline, so that small operators and regulators work from the same text.

## What is in this repository (starter)
| Path | What it is |
|---|---|
| `schema/rule.schema.json` | The draft rule-record schema (v0.1). The core is jurisdiction-neutral. |
| `data/za/*.json` | 10 sample South African rule records from GN R634/2013 (classification duties), GN R635/2013 (landfill assessment method) and GN R715/2018 (general exclusion process). |
| `examples/decision-trace.example.json` | A **synthetic** example of the auditable output the assistant will produce. |
| `scripts/validate.py` | Offline validator (Python standard library only). Run `python3 scripts/validate.py`. |
| `docs/INDEPENDENCE.md` | Conflict-of-interest and independence rules. |
| `site/` | Plain HTML/JS static demo (no build step). |
| `LICENSE` | Apache-2.0 licence for code. |
| `LICENSE-DATA` | CC BY 4.0 licence for data, schema and documentation. |

## Design principles
- **Law as data, with the original text kept.** Each record keeps the verbatim legal text and a SHA-256 hash of it. The plain-language reading is clearly labelled non-authoritative.
- **Deterministic first.** Rule matching is a plain rules engine over named facts. Any language model is optional, only helps people find and explain records, and never makes the decision.
- **Honest abstention.** If the rules don't settle a question, or the answer needs lab evidence, the tool says so and does not guess.
- **Auditable.** Every session can export a decision trace: answers, rule IDs, verbatim citations and dataset version.
- **Works offline and on weak connections.** The planned app is a static, installable web app with the rule data bundled. [CONFIRM size and device targets after testing.]
- **Forkable.** Other countries add `data/<ISO code>/` records and a fact vocabulary and reuse the same engine.

## Verification status
All 10 records are `transcribed-unreviewed`. They were transcribed from Gazette copies and have not yet been re-checked against the official source or reviewed by an environmental-law expert. Don't rely on them. Source URLs, retrieval dates and exact pinpoints still need verifying.

## Licensing
- Code (`scripts/` and other software): [Apache License 2.0](LICENSE). Copyright 2026 Francois Pieter Retief van Wyk.
- Data, schema and documentation (`data/`, `schema/`, `docs/`, `examples/`): [Creative Commons Attribution 4.0 International (CC BY 4.0)](LICENSE-DATA), except official legislative texts (quoted for reference; copyright status should be confirmed by a lawyer) and any third-party standards.
- **SANS 10234 and other SABS standards are copyrighted. This project only references them and must never reproduce them.**

## Demo
A plain HTML/JavaScript demo with no build step is in `site/`. It renders this README, lets you browse the 10 rule records and shows the example decision trace. The draft banner stays visible on every view. Serve from the repository root:

```
python3 -m http.server 8000
```

Then open http://127.0.0.1:8000/site/

## Contributing
Open an issue or pull request. Every new record needs the verbatim text, a pinpoint, a source URL and a second reviewer. Corrections to existing records are welcome. See `docs/INDEPENDENCE.md` for how conflicts of interest are handled.

## Who is behind it
Started by Francois Pieter Retief van Wyk, Business Development at Circular Edge, who also runs Harvest Wings (agricultural drone spraying). See the disclosure in `docs/INDEPENDENCE.md`.
