"""Audit an image dataset manifest before training.

Checks paths, metadata, image decoding, dimensions, class/split coverage and exact duplicates.
Uses Pillow only; it never downloads or uploads images.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

try:
    from PIL import Image
except ImportError as exc:  # pragma: no cover
    raise ImportError("Dataset auditing needs Pillow. Install with: pip install -e '.[vision]'") from exc

SPLITS = {"train", "validation", "test"}
REQUIRED = {"file", "label", "split", "width", "height", "license", "source"}


def audit_dataset(root: Path) -> dict:
    root = root.resolve()
    manifest = root / "manifest.csv"
    errors: list[str] = []
    warnings: list[str] = []
    if not manifest.is_file():
        return {"ok": False, "images_checked": 0, "errors": ["manifest.csv not found"], "warnings": []}

    with manifest.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        fields = set(reader.fieldnames or [])
        missing = sorted(REQUIRED - fields)
        if missing:
            return {"ok": False, "images_checked": 0,
                    "errors": [f"Missing manifest columns: {', '.join(missing)}"], "warnings": []}
        rows = list(reader)

    seen_paths: set[str] = set()
    hashes: dict[str, list[tuple[str, str]]] = defaultdict(list)
    counts: dict[str, Counter] = defaultdict(Counter)
    checked = 0

    for line, row in enumerate(rows, start=2):
        rel = row["file"].strip()
        label = row["label"].strip()
        split = row["split"].strip()
        if not rel or not label:
            errors.append(f"Line {line}: empty file path or label")
            continue
        if split not in SPLITS:
            errors.append(f"Line {line}: invalid split '{split}'")
            continue
        if not row["license"].strip() or not row["source"].strip():
            errors.append(f"Line {line}: license and source provenance are required")
        if rel in seen_paths:
            errors.append(f"Line {line}: duplicate manifest path '{rel}'")
            continue
        seen_paths.add(rel)
        path = (root / rel).resolve()
        if root not in path.parents:
            errors.append(f"Line {line}: path escapes dataset root")
            continue
        if not path.is_file():
            errors.append(f"Line {line}: image not found: {rel}")
            continue
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        hashes[digest].append((rel, split))
        try:
            with Image.open(path) as image:
                image.verify()
            with Image.open(path) as image:
                width, height = image.size
                image.load()
            if width != int(row["width"]) or height != int(row["height"]):
                errors.append(f"Line {line}: declared dimensions do not match {rel}")
            counts[label][split] += 1
            checked += 1
        except (OSError, ValueError, TypeError) as exc:
            errors.append(f"Line {line}: unreadable image {rel}: {exc}")

    for label, split_counts in sorted(counts.items()):
        absent = sorted(SPLITS - set(split_counts))
        if absent:
            warnings.append(f"Class '{label}' has no samples in: {', '.join(absent)}")
    for entries in hashes.values():
        if len(entries) > 1:
            locations = ", ".join(f"{name} [{split}]" for name, split in entries)
            split_names = {split for _, split in entries}
            level = errors if len(split_names) > 1 else warnings
            level.append(f"Exact duplicate image content: {locations}")

    return {
        "ok": not errors,
        "images_checked": checked,
        "class_counts": {label: dict(sorted(counts[label].items())) for label in sorted(counts)},
        "errors": errors,
        "warnings": warnings,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate a KENNETH AI image dataset before training.")
    parser.add_argument("--data", type=Path, default=Path("artifacts/vision-shapes"))
    args = parser.parse_args()
    report = audit_dataset(args.data)
    print(json.dumps(report, indent=2))
    if not report["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
