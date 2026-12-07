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
    method="Full photos, app centre crop and frozen text embeddings; rank all 13 app labels, count matching top-1 and top-3.",
    datasets={},
)
for key, metadata in DATASETS.items():
    report = json.loads((WORK / f"{key}-result.json").read_text())
    layout["datasets"][key] = {**metadata, "overall": report["overall"], "groups": report["groups"]}
(ROOT / "model/accuracy-exact.json").write_text(json.dumps(layout, indent=2) + "\n")
