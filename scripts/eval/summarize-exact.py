"""Combine the browser's per-dataset output into the published report."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / "_testimg/exact"
DATASETS = {
    "plastics": {
        "name": "Drinking Waste Classification v2",
        "source": "https://www.kaggle.com/datasets/arkadiyhacks/drinking-waste-classification",
        "licence": "CC0 1.0 (archive listing; the archive may contain reused images)",
        "split": "Deterministic sample of 60 unique raw JPEGs per supported resin, no official split used.",
        "class_labels": {"HDPEM": "MAT-HDPE", "PET": "MAT-PET"},
    },
    "metals": {
        "name": "Tecnalia WEEE Hyperspectral Dataset v1, RGB representations",
        "source": "https://zenodo.org/records/12565131",
        "licence": "CC BY 4.0",
        "split": "All copper and brass regions of at least 400 pixels in the public archive.",
        "class_labels": {"Copper": "MAT-COPPER", "Brass": "MAT-BRASS"},
    },
    "ewaste": {
        "name": "E Waste Image Dataset v1",
        "source": "https://www.kaggle.com/datasets/akshat103/e-waste-image-dataset",
        "licence": "Apache-2.0 (Kaggle dataset API listing)",
        "split": "Complete supplied test split, 30 images per source class. All are positive examples.",
    },
}

layout = dict(
    date="2026-12-07",
    measured_with="Headless Chrome 156.0.8078.47, Chromium WASM, assets/vision.js and assets/vision-worker.js",
    encoder_revision="6b7c523703ae26e39be4b03774966f8571c7f523",
    prompts_version="0.4.0",
    method="Full photos for plastics and e-waste; annotation-guided RGB crops for metals. Use the app centre crop and frozen text embeddings; rank all 13 app labels and count matching top-1 and top-3.",
    datasets={},
)
for key, metadata in DATASETS.items():
    report = json.loads((WORK / f"{key}-result.json").read_text())
    result = {**metadata, "overall": report["overall"], "groups": report["groups"]}
    if key == "metals":
        result["source_frames"] = len({row["source"] for row in report["rows"]})
        for group, scores in result["groups"].items():
            scores["source_frames"] = len({row["source"] for row in report["rows"] if row["group"] == group})
    layout["datasets"][key] = result
(ROOT / "model/accuracy-exact.json").write_text(json.dumps(layout, indent=2) + "\n")
