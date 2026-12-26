"""Generate a deterministic, CC0 synthetic image dataset for early vision experiments.

The first dataset teaches basic visual primitives, not real-world object recognition.
It uses only Python's standard library and writes 64x64 RGB PNG files plus a CSV manifest.
"""
from __future__ import annotations

import argparse
import csv
import math
import random
import struct
import zlib
from pathlib import Path

CLASSES = ("circle", "square", "triangle", "star", "cross", "diamond")
SPLITS = (("train", 0.70), ("validation", 0.15), ("test", 0.15))
SIZE = 64


def _png_chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xffffffff)


def write_png(path: Path, pixels: list[tuple[int, int, int]], width: int = SIZE, height: int = SIZE) -> None:
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # PNG filter: None
        for r, g, b in pixels[y * width:(y + 1) * width]:
            raw.extend((r, g, b))
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", header)
                     + _png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
                     + _png_chunk(b"IEND", b""))


def _inside_polygon(x: float, y: float, points: list[tuple[float, float]]) -> bool:
    inside = False
    j = len(points) - 1
    for i, (xi, yi) in enumerate(points):
        xj, yj = points[j]
        if (yi > y) != (yj > y):
            cross = (xj - xi) * (y - yi) / ((yj - yi) or 1e-12) + xi
            if x < cross:
                inside = not inside
        j = i
    return inside


def _shape_points(label: str, cx: float, cy: float, radius: float, rotation: float):
    if label == "circle":
        return None
    if label == "square":
        angles = [math.pi / 4 + i * math.pi / 2 for i in range(4)]
    elif label == "triangle":
        angles = [-math.pi / 2 + i * 2 * math.pi / 3 for i in range(3)]
    elif label == "diamond":
        angles = [-math.pi / 2 + i * math.pi / 2 for i in range(4)]
    elif label == "star":
        angles = [-math.pi / 2 + i * math.pi / 5 for i in range(10)]
    elif label == "cross":
        # Twelve-point plus sign, with a little random rotation.
        base = [( -0.28,-1), (0.28,-1), (0.28,-0.28), (1,-0.28),
                (1,0.28), (0.28,0.28), (0.28,1), (-0.28,1),
                (-0.28,0.28), (-1,0.28), (-1,-0.28), (-0.28,-0.28)]
        c, s = math.cos(rotation), math.sin(rotation)
        return [(cx + radius*(x*c-y*s), cy + radius*(x*s+y*c)) for x,y in base]
    else:
        raise ValueError(f"Unknown class: {label}")
    pts = []
    for i, angle in enumerate(angles):
        r = radius * (0.48 if label == "star" and i % 2 else 1.0)
        a = angle + rotation
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def render_sample(label: str, rng: random.Random) -> list[tuple[int, int, int]]:
    bg = tuple(rng.randint(225, 250) for _ in range(3))
    color = tuple(rng.randint(25, 220) for _ in range(3))
    pixels = [bg] * (SIZE * SIZE)
    cx, cy = rng.uniform(25, 39), rng.uniform(25, 39)
    radius = rng.uniform(12, 21)
    rotation = rng.uniform(-math.pi, math.pi)
    points = _shape_points(label, cx, cy, radius, rotation)
    for y in range(SIZE):
        for x in range(SIZE):
            if label == "circle":
                hit = (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
            else:
                hit = _inside_polygon(x + 0.5, y + 0.5, points)
            if hit:
                pixels[y * SIZE + x] = color
    # Light pixel noise makes the training examples less perfectly uniform.
    for _ in range(rng.randint(0, 35)):
        x, y = rng.randrange(SIZE), rng.randrange(SIZE)
        pixels[y * SIZE + x] = tuple(max(0, min(255, c + rng.randint(-12, 12))) for c in bg)
    return pixels


def generate_dataset(output: Path, samples_per_class: int = 60, seed: int = 20261226) -> int:
    if samples_per_class < 10:
        raise ValueError("Use at least 10 samples per class to populate all splits.")
    rng = random.Random(seed)
    output.mkdir(parents=True, exist_ok=True)
    manifest = output / "manifest.csv"
    rows = []
    for label in CLASSES:
        indices = list(range(samples_per_class))
        rng.shuffle(indices)
        train_end = int(samples_per_class * 0.70)
        val_end = int(samples_per_class * 0.85)
        split_for = {idx: "train" for idx in indices[:train_end]}
        split_for.update({idx: "validation" for idx in indices[train_end:val_end]})
        split_for.update({idx: "test" for idx in indices[val_end:]})
        for idx in range(samples_per_class):
            split = split_for[idx]
            file_name = f"{label}_{idx:04d}.png"
            relative = Path(split) / label / file_name
            write_png(output / relative, render_sample(label, rng))
            rows.append((relative.as_posix(), label, split, SIZE, SIZE, "RGB", "CC0-1.0", "synthetic-generated"))
    with manifest.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(("file", "label", "split", "width", "height", "channels", "license", "source"))
        writer.writerows(rows)
    return len(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate KENNETH AI's synthetic vision starter dataset.")
    parser.add_argument("--output", type=Path, default=Path("artifacts/vision-shapes"))
    parser.add_argument("--samples-per-class", type=int, default=60)
    parser.add_argument("--seed", type=int, default=20261226)
    args = parser.parse_args()
    count = generate_dataset(args.output, args.samples_per_class, args.seed)
    print(f"Generated {count} labelled RGB PNGs across {len(CLASSES)} classes.")
    print(f"Manifest: {args.output / 'manifest.csv'}")


if __name__ == "__main__":
    main()
