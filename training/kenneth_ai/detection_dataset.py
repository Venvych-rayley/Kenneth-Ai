"""Load locally annotated object-detection images from a JSONL file.

Each JSONL row:
{"image":"images/photo.jpg","boxes":[{"label":"person","bbox":[12,8,90,140]}]}

Bounding boxes are pixel xyxy coordinates in the original image. Paths must stay
inside the dataset root. This loader validates annotations and optionally
returns resized RGB pixels; it never downloads or uploads data.
"""
from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

try:
    from PIL import Image
except ImportError as exc:  # pragma: no cover
    raise ImportError("Detection dataset loading needs Pillow. Install with: pip install -e '.[vision]'") from exc

from .detection import Box, resize_box, validate_annotations


@dataclass(frozen=True)
class DetectionSample:
    image_path: Path
    width: int
    height: int
    boxes: tuple[Box, ...]
    pixels: tuple[float, ...] | None = None


def _safe_image_path(root: Path, relative: str) -> Path:
    if not relative.strip():
        raise ValueError("Image path cannot be empty.")
    path = (root / relative).resolve()
    if root.resolve() not in path.parents:
        raise ValueError(f"Image path escapes dataset root: {relative}")
    if not path.is_file():
        raise FileNotFoundError(path)
    return path


def _parse_boxes(raw_boxes: object, width: int, height: int) -> tuple[Box, ...]:
    if not isinstance(raw_boxes, list):
        raise ValueError("Each annotation row must contain a boxes array.")
    boxes = []
    for index, raw in enumerate(raw_boxes):
        if not isinstance(raw, dict):
            raise ValueError(f"Box {index} must be an object.")
        label = raw.get("label")
        bbox = raw.get("bbox")
        if not isinstance(label, str) or not label.strip():
            raise ValueError(f"Box {index} needs a non-empty label.")
        if not isinstance(bbox, list) or len(bbox) != 4:
            raise ValueError(f"Box {index} bbox must contain four coordinates.")
        boxes.append(Box(*bbox, label=label.strip()))
    return tuple(validate_annotations(boxes, width=width, height=height))


def iter_detection_dataset(root: Path, annotation_file: Path, *,
                           image_size: tuple[int, int] | None = None,
                           include_pixels: bool = False) -> Iterator[DetectionSample]:
    """Yield validated images and boxes; optionally resize and decode RGB pixels."""
    root = root.resolve()
    annotation_path = annotation_file if annotation_file.is_absolute() else root / annotation_file
    annotation_path = annotation_path.resolve()
    if root not in annotation_path.parents or not annotation_path.is_file():
        raise FileNotFoundError(annotation_path)
    if image_size is not None and (len(image_size) != 2 or min(image_size) < 1):
        raise ValueError("image_size must be a positive (width, height) pair.")

    seen: set[str] = set()
    with annotation_path.open(encoding="utf-8") as handle:
        for line_number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_number}: {exc}") from exc
            if not isinstance(record, dict):
                raise ValueError(f"Line {line_number} must contain a JSON object.")
            relative = record.get("image")
            if not isinstance(relative, str):
                raise ValueError(f"Line {line_number} needs an image path.")
            image_path = _safe_image_path(root, relative)
            key = image_path.as_posix()
            if key in seen:
                raise ValueError(f"Duplicate image annotation: {relative}")
            seen.add(key)

            with Image.open(image_path) as source:
                source.load()
                original_width, original_height = source.size
                boxes = _parse_boxes(record.get("boxes"), original_width, original_height)
                target_width, target_height = image_size or source.size
                transformed = tuple(
                    resize_box(box, original_width, original_height, target_width, target_height)
                    for box in boxes
                )
                pixels = None
                if include_pixels or image_size is not None:
                    resized = source.convert("RGB").resize((target_width, target_height), Image.Resampling.BILINEAR)
                    pixels = tuple(channel / 255.0 for pixel in resized.getdata() for channel in pixel)

            yield DetectionSample(image_path, target_width, target_height, transformed, pixels)


def audit_detection_annotations(root: Path, annotation_file: Path) -> dict:
    count, objects, classes = 0, 0, set()
    for sample in iter_detection_dataset(root, annotation_file):
        count += 1
        objects += len(sample.boxes)
        classes.update(box.label for box in sample.boxes)
    return {"ok": count > 0, "images": count, "objects": objects, "classes": sorted(classes)}


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate KENNETH AI object-detection JSONL annotations.")
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--annotations", type=Path, default=Path("annotations.jsonl"))
    args = parser.parse_args()
    print(json.dumps(audit_detection_annotations(args.data, args.annotations), indent=2))


if __name__ == "__main__":
    main()
