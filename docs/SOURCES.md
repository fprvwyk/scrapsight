# Sources

All legal text in `data/` is quoted from official South African Government Notices published on gov.za. On **2026-12-07** the PDFs below were downloaded, and each record's `verbatim_text` was compared by machine (whitespace-insensitive) with the PDF's text layer. All 10 texts were found. This is a mechanical check, not legal review: pinpoints were not checked by a person.

| Instrument | Gazette | Official PDF | PDF SHA-256 (as downloaded 2026-12-07) |
|---|---|---|---|
| GN R634 of 2013, Waste Classification and Management Regulations | 36784, 23 Aug 2013 | https://www.gov.za/sites/default/files/gcis_document/201409/36784rg10008gon634.pdf | `60c94ad6c6097eea31aecaabd98181fc63bc91a96beca31e2a8eaf7b8ea91907` |
| GN R635 of 2013, National Norms and Standards for the Assessment of Waste for Landfill Disposal | 36784, 23 Aug 2013 | https://www.gov.za/sites/default/files/gcis_document/201409/36784rg10008gon635.pdf | `8c9e574746677839bc262669f827e4cf26aee28aab4d153c6d64e6e81d4ba05a` |
| GN R715 of 2018, Regulations Regarding the Exclusion of a Waste Stream or a Portion of a Waste Stream from the Definition of Waste | 41777, 18 Jul 2018 | https://www.gov.za/sites/default/files/gcis_document/201808/41777gon715.pdf | `31b1955d2c3c29f6afddbd1a55b636509310b90773dad07d083770efb687617f` |

A different PDF hash later does not by itself mean the law changed (re-published files differ), but it should trigger a re-check.

## Not included
* SANS 10234 and any other SABS standard: copyrighted. Referenced only.
* Annexure 1 of GN R634 (the list of wastes that need no classification): not yet transcribed. The facts `waste.listed_in_annexure_1` must therefore be answered by the person.

## Re-checking a record yourself
1. Download the PDF from the URL in the record's `source.url`.
2. Find the pinpoint (e.g. regulation 4(2)).
3. Compare the wording with `verbatim_text`, then `python3 scripts/validate.py` to confirm the stored hash.
4. If it matches, open a pull request that changes `verification` as described in [CONTRIBUTING.md](../CONTRIBUTING.md).
