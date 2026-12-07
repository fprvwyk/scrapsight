# Identification method

## Photo pipeline

The browser reads the selected image with its orientation, resizes the shorter edge to 224 pixels and takes a 224 × 224 centre crop. It scales RGB values to [0, 1] and normalises the channels with CLIP's mean and standard deviation. The image encoder is the 8-bit ONNX vision model from Xenova/clip-vit-base-patch32, run in a local worker with onnxruntime-web WASM. The download is pinned to a commit and checked against a SHA-256 digest before caching.

Each label has several descriptive prompts in `model/prompts.json`. The text encoder produces a vector for each prompt. These vectors are normalised and averaged within each label, then the average is normalised and saved in `model/text-embeddings.json`. The 13 labels cover 12 materials and `OTHER` for items outside that set.

The worker normalises the photo embedding. The app takes its dot product with every text embedding, multiplies by the logit scale of 100 and applies softmax across all labels. It displays the top three as model confidence. These scores are not calibrated probabilities.

## Evaluation protocol

TrashNet is an MIT-licensed dataset by Gary Thung and Mindy Yang. The model was used zero-shot, with no training on TrashNet. Prompts were revised using only the train and validation images, frozen, then scored once on the official held-out test list (`one-indexed-files-notrash_test.txt`). Of the 431 test photos, 402 come from the five scored material families. Trash was evaluated separately, with `OTHER` as the correct label.

The site's own browser code ran the evaluation in headless Chrome on 2026-12-07. A result counts as correct when the predicted material belongs to the labelled family. PET, HDPE, LDPE and PP map to plastic. Aluminium cans, steel, copper and brass map to metal. The Node cross-check using Transformers.js preprocessing reached 74.4% (299/402) top-1 and 95.0% top-3. The untuned prompt baseline in Node was 63.7% top-1 on the same list. [Recorded evaluation](model/accuracy-trashnet.json) · [TrashNet](https://github.com/garythung/trashnet)

## Results

A rerun in headless Chrome using the compressed WASM download reproduced the family headline, per-class counts and confidence buckets. The same official split was used. The compressed file decodes to the original runtime byte for byte.

| Measure | Correct / photos | Accuracy |
| --- | ---: | ---: |
| Top-1 family | 297/402 | 73.9% |
| Top-3 family | 379/402 | 94.3% |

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

TrashNet shows single household items photographed in the USA on a white background. The results do not establish accuracy for South African scrap, dirty or mixed items, piles or yard backgrounds. The test labels measure material family. Use the separate evaluations below for the specific labels they cover.

## Exact-label and e-waste evaluation

On 7 December 2026, headless Chrome ran the app's photo pipeline, 8-bit encoder and frozen 0.4.0 text embeddings. Each input was scored against all 13 app labels, with no prompt tuning on these images. A hit means the exact app label was ranked first or appeared in the top three. These counts measure how often known positive examples are found. They cannot tell a user how often a prediction of that label is correct on mixed incoming scrap. [Results by dataset and source class](model/accuracy-exact.json)

| Dataset and label | Top-1 hits | Top-3 hits |
| --- | ---: | ---: |
| Drinking Waste, PET bottles | 57/60 | 59/60 |
| Drinking Waste, HDPE milk bottles | 16/60 | 48/60 |
| Drinking Waste, combined | 73/120 | 107/120 |
| E Waste Image Dataset, all 10 classes pooled | 129/300 | 193/300 |
| Tecnalia, copper regions | 29/57 | 38/57 |
| Tecnalia, brass regions | 10/57 | 16/57 |
| Tecnalia, combined regions | 39/114 | 54/114 |

- **Drinking Waste Classification v2**, by Arkadiy Serezhkin. Kaggle labels the archive CC0 1.0. From the raw PET and HDPE milk-bottle folders, select the first 60 byte-distinct photos per class by SHA-256 of the archive path. No supplied split is used. This convenience sample covers specific bottle forms. Appearance and resin are correlated, and repeated views of the same object can survive exact deduplication. The archive may include reused photographs, and CLIP pretraining overlap was not checked. [Dataset](https://www.kaggle.com/datasets/arkadiyhacks/drinking-waste-classification)
- **E Waste Image Dataset v1**, by Akshat Tamrakar. The Kaggle dataset API lists Apache-2.0. Use all 300 photos in the supplied test split, 30 per category. Map every source category to ScrapSight's single e-waste label. This is a recall check on positive photos. False positives, split overlap beyond the publisher's split and performance on local yard photos were not assessed. [Dataset](https://www.kaggle.com/datasets/akshat103/e-waste-image-dataset)
- **Tecnalia WEEE Hyperspectral Dataset v1**, by Artzai Picon and Arantza Bereciartua, CC BY 4.0. Use the supplied RGB images and per-pixel masks from the complete public archive. From the 13 source frames, take every four-connected group of at least 400 pixels labelled copper (1) or brass (2). Extract a square centred on the region's bounding box, with side length 1.2 times the longer dimension, rounded up. Out-of-frame pixels are black. Seven frames contribute 114 regions, with copper from five frames and brass from seven. These regions can share a frame or originate from one physical piece. Ground-truth masks locate the regions and the inputs come from a calibrated imaging setup. The app therefore keeps these figures in the benchmark report. The CC BY 4.0 ConMetal-6 phone-image test archive returned HTTP 403 here. [Tecnalia](https://zenodo.org/records/12565131) · [ConMetal-6](https://data.mendeley.com/datasets/ch34f38kz5/1)

### Reproduce the exact-label results

1. Download [Drinking Waste v2](https://www.kaggle.com/api/v1/datasets/download/arkadiyhacks/drinking-waste-classification?datasetVersionNumber=2) to `_testimg/exact/plastic.zip` and [E Waste Image Dataset v1](https://www.kaggle.com/api/v1/datasets/download/akshat103/e-waste-image-dataset?datasetVersionNumber=1) to `_testimg/exact/ewastek.zip`.
2. Run `python3 scripts/eval/prepare-exact.py` using Python 3.11 or newer. It checks both archive hashes and stages the selected images.
3. Serve the repo with `python3 -m http.server 8000` and open `http://localhost:8000/scripts/eval/browser-eval.html` in Chrome. Run `await runExactEval("plastics")` and `await runExactEval("ewaste")` in the console. Save the JSON shown on the page after each run as `_testimg/exact/plastics-result.json` and `_testimg/exact/ewaste-result.json`, respectively.
4. Download the [Tecnalia archive](https://zenodo.org/api/records/12565131/files/dataset_tecnalia_weee_1_0_4.zip/content) to `_testimg/exact/tecnalia.zip`. In an environment with Pillow, run `python3 scripts/eval/prepare-metal.py`. Run `await runExactEval("metals")` in the same harness and save the JSON as `_testimg/exact/metals-result.json`.
5. Run `python3 scripts/eval/summarize-exact.py` to regenerate the checked-in benchmark report.

## Reproduce the TrashNet browser evaluation

1. From the repo root, run `sh scripts/eval/prepare-trashnet.sh` to download TrashNet and stage the official test list.
2. Serve the repo with `python3 -m http.server 8000` and open `http://localhost:8000/scripts/eval/browser-eval.html` in Chrome.
3. Run `await runEval()` in the developer console. Save the JSON from the page as `rows.json`.
4. Run `python3 scripts/eval/score.py rows.json` to calculate the metrics. Use the checked-in prompts and text embeddings to reproduce the published run.

## Optional manual checks

After a photo, checks consider its five highest-scoring material labels apart from `OTHER`. Without a photo, they consider all 12 profiles. Matches add the cue's weight, soft conflicts subtract it and hard conflicts rule out a candidate. Skipped, unreadable or untested answers add no evidence. The app shows the best fit after checks alongside its original photo confidence, using that confidence to break tied check scores. The checks are rules of thumb. A person confirms the material before viewing buyer matches.
