"""Build a labelled manifest from a user-provided class-folder image collection.

Expected layout: input_root/class_name/image.(png|jpg|jpeg|webp)
Images are never downloaded or uploaded by this script. The caller must have
permission to use the files and must state their licence/provenance.
"""
from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path

SUPPORTED = {".png", ".jpg", ".jpeg", ".webp"}


def build_manifest(input_root: Path, output_csv: Path, *, license_name: str,
                   source_name: str, seed: int = 2026,
                   train_ratio: float = 0.70, validation_ratio: float = 0.15) -> int:
    if not license_name.strip() or not source_name.strip():
        raise ValueError("A non-empty licence and source/provenance are required.")
    if not 0 < train_ratio < 1 or not 0 < validation_ratio < 1 or train_ratio + validation_ratio >= 1:
        raise ValueError("Split ratios must be positive and leave a test split.")
    if not input_root.is_dir():
        raise FileNotFoundError(input_root)
    rng = random.Random(seed)
    rows = []
    classes = sorted(path for path in input_root.iterdir() if path.is_dir())
    if len(classes) < 2:
        raise ValueError("Provide at least two class subfolders.")
    for class_dir in classes:
        files = sorted(p for p in class_dir.rglob("*") if p.is_file() and p.suffix.lower() in SUPPORTED)
        if len(files) < 3:
            raise ValueError(f"Class '{class_dir.name}' needs at least three images.")
        rng.shuffle(files)
        train_end = max(1, int(len(files) * train_ratio))
        val_end = max(train_end + 1, int(len(files) * (train_ratio + validation_ratio)))
        val_end = min(val_end, len(files) - 1)
        for index, path in enumerate(files):
            split = "train" if index < train_end else "validation" if index < val_end else "test"
            rows.append((path.relative_to(input_root).as_posix(), class_dir.name, split,
                         license_name.strip(), source_name.strip()))
    output_csv.parent.mkdir(parents=True, exist_ok=True)
    with output_csv.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(("file", "label", "split", "license", "source"))
        writer.writerows(rows)
    return len(rows)


def main():
    parser = argparse.ArgumentParser(description="Index locally supplied labelled images.")
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--license", required=True, help="Licence or permission basis for this image collection.")
    parser.add_argument("--source", required=True, help="Dataset name or provenance description.")
    parser.add_argument("--seed", type=int, default=2026)
    args = parser.parse_args()
    count = build_manifest(args.input, args.output, license_name=args.license,
                           source_name=args.source, seed=args.seed)
    print(f"Indexed {count} images across class folders into {args.output}")


if __name__ == "__main__":
    main()
