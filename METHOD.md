# Identification method

## Photo pipeline

The browser reads the selected image with its orientation, resizes the shorter edge to 224 pixels and takes a 224 × 224 centre crop. It scales RGB values to [0, 1] and normalises the channels with CLIP's mean and standard deviation. The image encoder is the 8-bit ONNX vision model from Xenova/clip-vit-base-patch32, run in a local worker with onnxruntime-web WASM. The download is pinned to a commit and checked against a SHA-256 digest before caching.

Each label has several descriptive prompts in `model/prompts.json`. The text encoder produces a vector for each prompt. These vectors are normalised and averaged within each label, then the average is normalised and saved in `model/text-embeddings.json`. The 13 labels cover 12 materials and `OTHER` for items outside that set.

The worker normalises the photo embedding. The app takes its dot product with every text embedding, multiplies by the logit scale of 100 and applies softmax across all labels. It displays the top three as model confidence. These scores are not calibrated probabilities.

## Evaluation protocol

TrashNet is an MIT-licensed dataset by Gary Thung and Mindy Yang. The model was used zero-shot, with no training on TrashNet. Prompts were revised using only the train and validation images, frozen, then scored once on the official held-out test list (`one-indexed-files-notrash_test.txt`). Of the 431 test photos, 402 come from the five scored material families. Trash was evaluated separately, with `OTHER` as the correct label.

The site's own browser code ran the evaluation in headless Chrome on 2026-12-07. A result counts as correct when the predicted material belongs to the labelled family. PET, HDPE, LDPE and PP map to plastic. Aluminium cans, steel, copper and brass map to metal. The Node cross-check using Transformers.js preprocessing reached 74.4% (299/402) top-1 and 95.0% top-3. The untuned prompt baseline in Node was 63.7% top-1 on the same list. [Recorded evaluation](model/accuracy-trashnet.json) · [TrashNet](https://github.com/garythung/trashnet)

## Results

| Measure | Correct / photos | Accuracy |
| --- | ---: | ---: |
| Top-1 family | 297/402 | 73.9% |
| Top-3 family | | 94.3% |

| TrashNet class | Correct / photos | Top-1 accuracy |
| --- | ---: | ---: |
| Cardboard | 53/70 | 75.7% |
| Glass | 55/82 | 67.1% |
| Metal | 51/68 | 75.0% |
| Paper | 68/108 | 63.0% |
| Plastic | 70/74 | 94.6% |
| Trash | 4/29 | 13.8% |

| Top model confidence | Correct / photos | Top-1 family accuracy |
| --- | ---: | ---: |
| Below 50% | 52/101 | 51.5% |
| 50% to below 80% | 101/151 | 66.9% |
| 80% or higher | 144/150 | 96.0% |

### Most frequent confusions

| Actual class | Predicted family | Photos |
| --- | --- | ---: |
| paper | plastic | 32 |
| glass | plastic | 24 |
| trash | plastic | 17 |
| metal | plastic | 13 |
| cardboard | paper | 11 |
| trash | paper | 6 |
| paper | cardboard | 6 |
| cardboard | plastic | 5 |

## Limits

TrashNet shows single household items photographed in the USA on a white background. The results do not establish accuracy for South African scrap, dirty or mixed items, piles or yard backgrounds. The test labels measure material family. Accuracy for exact types such as PET versus HDPE or copper versus brass, and for e-waste, has yet to be measured.

## Reproduce the browser evaluation

1. From the repo root, run `sh scripts/eval/prepare-trashnet.sh` to download TrashNet and stage the official test list.
2. Serve the repo with `python3 -m http.server 8000` and open `http://localhost:8000/scripts/eval/browser-eval.html` in Chrome.
3. Run `await runEval()` in the developer console. Save the JSON from the page as `rows.json`.
4. Run `python3 scripts/eval/score.py rows.json` to calculate the metrics. Use the checked-in prompts and text embeddings to reproduce the published run.

## Optional manual checks

After a photo, checks consider its five highest-scoring material labels apart from `OTHER`. Without a photo, they consider all 12 profiles. Matches add the cue's weight, soft conflicts subtract it and hard conflicts rule out a candidate. Skipped, unreadable or untested answers add no evidence. The app shows the best fit after checks alongside its original photo confidence, using that confidence to break tied check scores. The checks are rules of thumb. A person confirms the material before viewing buyer matches.
