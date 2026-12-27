"""Dependency-free object-detection geometry for KENNETH AI.

Boxes use pixel coordinates in xyxy order: (x_min, y_min, x_max, y_max).
This module provides annotation validation, IoU and class-aware NMS; it is
not itself a learned object detector.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, Sequence


@dataclass(frozen=True)
class Box:
    x_min: float
    y_min: float
    x_max: float
    y_max: float
    label: str
    score: float = 1.0

    def validate(self, width: int, height: int) -> None:
        if width < 1 or height < 1:
            raise ValueError("Image dimensions must be positive.")
        values = (self.x_min, self.y_min, self.x_max, self.y_max, self.score)
        if any(not isinstance(v, (int, float)) for v in values):
            raise ValueError("Box coordinates and score must be numeric.")
        if not all(float("-inf") < float(v) < float("inf") for v in values):
            raise ValueError("Box coordinates and score must be finite.")
        if not self.label.strip():
            raise ValueError("Box label cannot be empty.")
        if not (0 <= self.x_min < self.x_max <= width):
            raise ValueError("Horizontal box coordinates must satisfy 0 <= x_min < x_max <= width.")
        if not (0 <= self.y_min < self.y_max <= height):
            raise ValueError("Vertical box coordinates must satisfy 0 <= y_min < y_max <= height.")
        if not 0.0 <= self.score <= 1.0:
            raise ValueError("Box score must be in [0, 1].")


def intersection_over_union(a: Box, b: Box) -> float:
    """Return intersection area divided by union area."""
    iw = max(0.0, min(a.x_max, b.x_max) - max(a.x_min, b.x_min))
    ih = max(0.0, min(a.y_max, b.y_max) - max(a.y_min, b.y_min))
    intersection = iw * ih
    area_a = (a.x_max - a.x_min) * (a.y_max - a.y_min)
    area_b = (b.x_max - b.x_min) * (b.y_max - b.y_min)
    union = area_a + area_b - intersection
    return intersection / union if union > 0 else 0.0


def non_max_suppression(
    boxes: Sequence[Box], *, iou_threshold: float = 0.5,
    score_threshold: float = 0.0, class_aware: bool = True,
) -> list[Box]:
    """Keep high-scoring boxes while suppressing overlapping duplicates."""
    if not 0.0 <= iou_threshold <= 1.0:
        raise ValueError("IoU threshold must be in [0, 1].")
    if not 0.0 <= score_threshold <= 1.0:
        raise ValueError("Score threshold must be in [0, 1].")
    candidates = sorted(
        (box for box in boxes if box.score >= score_threshold),
        key=lambda box: box.score,
        reverse=True,
    )
    kept: list[Box] = []
    for candidate in candidates:
        if any(
            (not class_aware or candidate.label == accepted.label)
            and intersection_over_union(candidate, accepted) > iou_threshold
            for accepted in kept
        ):
            continue
        kept.append(candidate)
    return kept


def validate_annotations(
    annotations: Iterable[Box], *, width: int, height: int
) -> list[Box]:
    """Validate and return annotations without silently clipping bad boxes."""
    result = list(annotations)
    for box in result:
        box.validate(width, height)
    return result


def horizontal_flip_box(box: Box, image_width: int) -> Box:
    """Mirror a box horizontally while preserving label and confidence."""
    if image_width < 1:
        raise ValueError("Image width must be positive.")
    return Box(
        image_width - box.x_max, box.y_min,
        image_width - box.x_min, box.y_max,
        box.label, box.score,
    )


def resize_box(box: Box, old_width: int, old_height: int,
               new_width: int, new_height: int) -> Box:
    """Scale a box to resized image coordinates."""
    if min(old_width, old_height, new_width, new_height) < 1:
        raise ValueError("Image dimensions must be positive.")
    sx, sy = new_width / old_width, new_height / old_height
    return Box(box.x_min * sx, box.y_min * sy,
               box.x_max * sx, box.y_max * sy, box.label, box.score)
