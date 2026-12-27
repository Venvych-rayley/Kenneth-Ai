# Object detection foundations

KENNETH AI now has a dependency-free geometry layer for object-detection research.

## Annotation format

A bounding box is represented by pixel coordinates in `(x_min, y_min, x_max, y_max)` order, with an object label and optional confidence score. Coordinates must lie within the image and have positive area.

## Implemented primitives

- Annotation validation (no silent clipping).
- Intersection over Union (IoU).
- Non-Maximum Suppression (NMS), with class-aware or class-agnostic suppression.
- Horizontal-flip and resize transforms for bounding boxes.

Example:

```python
from kenneth_ai.detection import Box, non_max_suppression

candidates = [
    Box(12, 15, 90, 120, "person", 0.93),
    Box(14, 16, 88, 118, "person", 0.81),
]
print(non_max_suppression(candidates, iou_threshold=0.5))
```

These are mathematical building blocks, not a trained detector. KENNETH AI does not yet locate people, animals, cars or other objects in arbitrary photographs. That requires an annotated dataset, a trainable detection network, evaluation with mean Average Precision (mAP), and validation on images not used for training.

## Dataset and privacy requirements

Use only images whose licence or permission permits the intended use. For identifiable people, obtain appropriate permission and avoid collecting sensitive personal information. Keep source, licence, image dimensions and annotation provenance with every sample.
