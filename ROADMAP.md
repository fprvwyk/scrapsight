# Roadmap

> **This is a proposal, not a commitment.** It describes what a 12-month fellowship year (proposed start June 2027) could deliver. Nothing here has been funded, and dates move with the programme calendar. Stage today: **concept with an early prototype**.

## Where we are (December 2026)
* Schema v0.1, fact vocabulary, 10 sample South African records (GN R634, R635, R715).
* Texts machine-compared with the official Gazette PDFs; **no human or legal review yet**.
* Deterministic engine with abstention and trace export; tests; validator; browser demo using synthetic scenarios.
* No users, partners or pilots to report.

## Phase 1: make the rules trustworthy (months 1 to 3)
* Independent legal review of all records and of the fact vocabulary; people check every pinpoint.
* Form a small review group: an environmental-law expert, small recyclers or scrap dealers, and a regulator or academic. Only people who have agreed are named.
* Grow the dataset to cover the core classification, segregation, re-classification and exclusion-application duties, including transcribing Annexure 1 of GN R634.
* Publish a review log so every status change is traceable.

**Done when:** every record in scope is at least `source-checked` by someone other than the author, and the review process is written down.

## Phase 2: test with real operators (months 4 to 6)
* Guided sessions with small recyclers using a realistic (but non-confidential) walkthrough; record what confuses them and what the tool cannot answer.
* Improve the questions, plain-language wording and the abstention messages.
* Public prototype ready for **MozFest 2027** (programme dates to be confirmed).

**Done when:** a first group of operators has used the prototype, and findings are written up.

## Phase 3: work offline and stay auditable (months 7 to 9)
* Installable offline web app with the rules bundled; test on low-end phones and weak connections (targets to be set after testing, not before).
* Trace export that a consultant or regulator can re-run and verify against the dataset fingerprint.
* Optional, clearly separated language-model helper that only finds and explains records and never sets answers or decisions, evaluated against the deterministic engine before anything is released.

## Phase 4: make it forkable and independent (months 10 to 12)
* Guide and template for adding another country's records and fact vocabulary.
* Governance: a review group with terms of reference and a long-term home for the project that does not depend on the founder (location to be decided).
* Publish what was learned, including what did not work. *(Proposed; to be confirmed by the maintainer.)*

## Out of scope
* Giving legal advice, or replacing an environmental practitioner or lawyer.
* Predicting regulators' decisions.
* Reproducing copyrighted standards (SANS 10234 and other SABS standards).
* Storing any operator's or company's private data.

## Risks we are watching
* Law changes: records need effective dates and a re-check process.
* Over-trust: users may treat "conditions met" as legal certainty. The interface keeps stating that it is not.
* Single-maintainer risk: addressed in phases 1 and 4.
