"""Derive an explicitly region-level benchmark from the Tecnalia RGB images."""
from io import BytesIO
import hashlib
import json
from math import ceil
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[2] / "_testimg/exact"
ARCHIVE = ROOT / "tecnalia.zip"
LABELS = {1: ("Copper", "MAT-COPPER"), 2: ("Brass", "MAT-BRASS")}


def boxes(mask, value):
    width, height = mask.size
    remaining = {index for index, pixel in enumerate(mask.tobytes()) if pixel == value}
    for start in sorted(remaining):
        if start not in remaining:
            continue
        remaining.remove(start)
        frontier = [start]
        x0 = x1 = start % width
        y0 = y1 = start // width
        count = 0
        while frontier:
            point = frontier.pop()
            y, x = divmod(point, width)
            count += 1
            x0, x1 = min(x0, x), max(x1, x)
            y0, y1 = min(y0, y), max(y1, y)
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                neighbour = ny * width + nx
                if 0 <= nx < width and 0 <= ny < height and neighbour in remaining:
                    remaining.remove(neighbour)
                    frontier.append(neighbour)
        if count >= 400:
            side = ceil(max(x1 - x0 + 1, y1 - y0 + 1) * 1.2)
            left = (x0 + x1 - side + 1) // 2
            top = (y0 + y1 - side + 1) // 2
            yield (left, top, left + side, top + side)


def stage():
    with ARCHIVE.open("rb") as handle:
        if hashlib.file_digest(handle, "sha256").hexdigest() != "b789a0f5aced7552d1005d7d9af417342dd861ec91087862482a5fe13b3e6ba3":
            raise ValueError("Tecnalia archive checksum mismatch")
    (ROOT / "metals").mkdir(exist_ok=True)
    samples = []
    with ZipFile(ARCHIVE) as archive:
        for name in sorted(archive.namelist()):
            if not name.endswith("_gt.png"):
                continue
            source = name.removesuffix("_gt.png") + ".png"
            mask = Image.open(BytesIO(archive.read(name)))
            photo = Image.open(BytesIO(archive.read(source))).convert("RGB")
            if mask.mode != "L" or mask.size != photo.size:
                raise ValueError(f"Incompatible label mask for {source}")
            for value, (group, label) in LABELS.items():
                for box in boxes(mask, value):
                    target = f"metals/{len(samples):04d}.png"
                    # Pillow pads outside the original RGB frame with black.
                    photo.crop(box).save(ROOT / target)
                    samples.append(dict(label=label, group=group, source=source, box=box, image=target))
    (ROOT / "metals.json").write_text(json.dumps(samples, indent=2) + "\n")


if __name__ == "__main__":
    stage()
