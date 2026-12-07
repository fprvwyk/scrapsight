"""Stage pinned public benchmark images without extracting whole archives."""
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[2] / "_testimg/exact"
PLASTIC = ("plastics", "plastic.zip",
           "2231be78c398a8606b29399ccc8797be0586d5c4894d610d4ff5e84494dd1449")
EWASTE = ("ewaste", "ewastek.zip",
          "1b0ab4530da8f2317ad6b435dadd1eeedf97f3d9ecc8e93942d270ea59c6db30")


def sample_key(path):
    return hashlib.sha256(path.encode()).hexdigest()


def rows(dataset, names):
    for name in sorted(names):
        path = Path(name)
        if path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
            continue
        if dataset == "plastics" and path.parts[:2] == ("Images_of_Waste", "rawimgs"):
            label = {"PET": "MAT-PET", "HDPEM": "MAT-HDPE"}.get(path.parent.name)
            if label:
                yield name, label, path.parent.name
        if dataset == "ewaste" and path.parts[:2] == ("modified-dataset", "test"):
            yield name, "MAT-EWASTE", path.parent.name


def stage(dataset, filename, expected):
    with (ROOT / filename).open("rb") as handle:
        if hashlib.file_digest(handle, "sha256").hexdigest() != expected:
            raise ValueError(f"Archive checksum mismatch: {filename}")
    manifest = []
    seen = set()
    with zipfile.ZipFile(ROOT / filename) as archive:
        # Select at most 60 unique images per resin, deterministically and without model outputs.
        for name, label, group in sorted(rows(dataset, archive.namelist()),
                                          key=lambda row: sample_key(row[0])):
            if dataset == "plastics" and sum(row["label"] == label for row in manifest) >= 60:
                continue
            image = archive.read(name)
            digest = hashlib.sha256(image).hexdigest()
            if dataset == "plastics" and digest in seen:
                continue
            seen.add(digest)
            target = f"{dataset}/{len(manifest):04d}{Path(name).suffix.lower()}"
            path = ROOT / target
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(image)
            manifest.append(dict(label=label, group=group, source=name, image=target))
    (ROOT / f"{dataset}.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    stage(*PLASTIC)
    stage(*EWASTE)
