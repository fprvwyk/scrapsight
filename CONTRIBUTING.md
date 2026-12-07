# Contributing

## Material profiles and checks

Use the existing vocabulary in `schema/cues.json` and follow `schema/material.schema.json`. Explain which observation distinguishes a material and where it can give an unreliable answer. Use synthetic cue scenarios for tests.

## Buyer listings

Open a GitHub issue or propose an edit to `data/buyers/za-buyers.json`. Give the business name, town and province, the materials explicitly listed and a public source URL that supports the details. Open each source and record the date you checked it. When contacts and materials come from different pages, cite both in the documentation. For a correction or removal, identify the current listing by ID or by name and town. Give a public source URL for any replacement details. Leave fields blank when the source provides no information and omit staff-named personal email addresses. [GitHub issues](https://github.com/fprvwyk/scrapsight/issues)

## Re-run the evaluation

Run `sh scripts/eval/prepare-trashnet.sh`, then serve the repo with `python3 -m http.server 8000`. Open `http://localhost:8000/scripts/eval/browser-eval.html` in Chrome and run `await runEval()` in the developer console. Save the JSON shown on the page as `rows.json` and score it with `python3 scripts/eval/score.py rows.json`. Keep prompt development to train and validation photos. [Evaluation protocol](METHOD.md)

For exact-label evaluation, use the archive versions and staging scripts listed in the evaluation protocol. Report the number of images or regions, split, matching rule and dataset limits. Keep benchmark images outside Git. [Evaluation protocol](METHOD.md)

## Run CI

Run `sh scripts/check.sh` before submitting a change. The GitHub Actions definition is staged in `ci/github-actions-ci.yml`. To enable it, a maintainer with workflow write permission can run `mkdir -p .github/workflows && cp ci/github-actions-ci.yml .github/workflows/ci.yml` from the repo root and commit the new workflow. [CI template](ci/github-actions-ci.yml)
