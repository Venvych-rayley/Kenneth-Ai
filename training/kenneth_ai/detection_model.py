"""A compact grid-based neural object detector (educational prototype).

Each grid cell predicts at most one object: objectness, center offsets,
normalized width/height and class probabilities. This is a small trainable
baseline, not a production YOLO implementation.
"""
from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

try:
    import numpy as np
except ImportError as exc:  # pragma: no cover
    raise ImportError("Grid detector needs NumPy. Install with: pip install -e '.[vision]'") from exc

from .detection import Box, non_max_suppression
from .detection_dataset import iter_detection_dataset

IMAGE_SIZE = 32
GRID_SIZE = 4
CELL_SIZE = IMAGE_SIZE // GRID_SIZE
CHANNELS = 3
PATCH_FEATURES = CELL_SIZE * CELL_SIZE * CHANNELS


def encode_targets(boxes, width, height, class_to_id):
    """Encode one object per cell; raise if two centers collide in a cell."""
    target = np.zeros((GRID_SIZE, GRID_SIZE, 5 + len(class_to_id)), dtype=np.float32)
    for box in boxes:
        cx = ((box.x_min + box.x_max) / 2) * IMAGE_SIZE / width
        cy = ((box.y_min + box.y_max) / 2) * IMAGE_SIZE / height
        bw = (box.x_max - box.x_min) * IMAGE_SIZE / width
        bh = (box.y_max - box.y_min) * IMAGE_SIZE / height
        gx, gy = min(int(cx // CELL_SIZE), GRID_SIZE - 1), min(int(cy // CELL_SIZE), GRID_SIZE - 1)
        if target[gy, gx, 0] > 0:
            raise ValueError(f"Multiple object centers fall in grid cell ({gx}, {gy}); increase grid size.")
        if box.label not in class_to_id:
            raise ValueError(f"Unknown object class: {box.label}")
        target[gy, gx, 0] = 1.0
        target[gy, gx, 1] = cx / CELL_SIZE - gx
        target[gy, gx, 2] = cy / CELL_SIZE - gy
        target[gy, gx, 3] = bw / IMAGE_SIZE
        target[gy, gx, 4] = bh / IMAGE_SIZE
        target[gy, gx, 5 + class_to_id[box.label]] = 1.0
    return target


def _sigmoid(x):
    x = np.clip(x, -30, 30)
    return 1.0 / (1.0 + np.exp(-x))


def _softmax(x):
    z = x - np.max(x)
    e = np.exp(z)
    return e / max(float(e.sum()), 1e-12)


class TinyGridDetector:
    """Independent linear prediction head for each spatial grid cell."""

    def __init__(self, classes, seed=29):
        self.classes = list(classes)
        rng = np.random.default_rng(seed)
        self.weights = rng.normal(0, 0.025, (GRID_SIZE, GRID_SIZE, PATCH_FEATURES, 5 + len(classes))).astype(np.float32)
        self.bias = np.zeros((GRID_SIZE, GRID_SIZE, 5 + len(classes)), dtype=np.float32)

    @staticmethod
    def _patches(image):
        arr = np.asarray(image, dtype=np.float32)
        if arr.shape != (IMAGE_SIZE, IMAGE_SIZE, CHANNELS):
            raise ValueError(f"Expected image shape {(IMAGE_SIZE, IMAGE_SIZE, CHANNELS)}, got {arr.shape}")
        patches = np.empty((GRID_SIZE, GRID_SIZE, PATCH_FEATURES), dtype=np.float32)
        for gy in range(GRID_SIZE):
            for gx in range(GRID_SIZE):
                patch = arr[gy*CELL_SIZE:(gy+1)*CELL_SIZE, gx*CELL_SIZE:(gx+1)*CELL_SIZE, :]
                patches[gy, gx] = patch.reshape(-1)
        return patches

    def forward(self, image):
        patches = self._patches(image)
        logits = np.einsum("ijf,ijfo->ijo", patches, self.weights) + self.bias
        return logits, patches

    def train_one(self, image, boxes, learning_rate=0.01, objectness_weight=1.0,
                  box_weight=5.0, class_weight=1.0):
        targets = encode_targets(boxes, IMAGE_SIZE, IMAGE_SIZE,
                                 {name: i for i, name in enumerate(self.classes)})
        logits, patches = self.forward(image)
        grad = np.zeros_like(logits)
        eps = 1e-7
        total_loss = 0.0
        for gy in range(GRID_SIZE):
            for gx in range(GRID_SIZE):
                raw = logits[gy, gx]
                obj_target = targets[gy, gx, 0]
                obj_prob = float(_sigmoid(raw[0]))
                total_loss += objectness_weight * (-(obj_target * np.log(obj_prob + eps)
                    + (1 - obj_target) * np.log(1 - obj_prob + eps)))
                grad[gy, gx, 0] = objectness_weight * (obj_prob - obj_target)

                if obj_target:
                    coords = _sigmoid(raw[1:5])
                    delta = coords - targets[gy, gx, 1:5]
                    total_loss += box_weight * float(np.mean(delta ** 2))
                    grad[gy, gx, 1:5] = box_weight * (2.0 / 4.0) * delta * coords * (1 - coords)
                    probs = _softmax(raw[5:])
                    class_target = targets[gy, gx, 5:]
                    total_loss += class_weight * float(-np.sum(class_target * np.log(probs + eps)))
                    grad[gy, gx, 5:] = class_weight * (probs - class_target)

        grad_w = np.einsum("ijf,ijo->ijfo", patches, grad)
        grad_b = grad
        self.weights -= learning_rate * grad_w
        self.bias -= learning_rate * grad_b
        return float(total_loss / (GRID_SIZE * GRID_SIZE))

    def predict(self, image, confidence_threshold=0.25, iou_threshold=0.45):
        logits, _ = self.forward(image)
        found = []
        for gy in range(GRID_SIZE):
            for gx in range(GRID_SIZE):
                raw = logits[gy, gx]
                confidence = float(_sigmoid(raw[0]))
                if confidence < confidence_threshold:
                    continue
                class_probs = _softmax(raw[5:])
                class_id = int(np.argmax(class_probs))
                score = confidence * float(class_probs[class_id])
                if score < confidence_threshold:
                    continue
                tx, ty, tw, th = _sigmoid(raw[1:5])
                cx = (gx + float(tx)) * CELL_SIZE
                cy = (gy + float(ty)) * CELL_SIZE
                bw = max(1.0, float(tw) * IMAGE_SIZE)
                bh = max(1.0, float(th) * IMAGE_SIZE)
                x1, y1 = max(0.0, cx - bw / 2), max(0.0, cy - bh / 2)
                x2, y2 = min(IMAGE_SIZE, cx + bw / 2), min(IMAGE_SIZE, cy + bh / 2)
                if x2 > x1 and y2 > y1:
                    found.append(Box(x1, y1, x2, y2, self.classes[class_id], score))
        return non_max_suppression(found, iou_threshold=iou_threshold, score_threshold=confidence_threshold)

    def save(self, output: Path):
        output.mkdir(parents=True, exist_ok=True)
        np.savez(output / "grid-detector.npz", weights=self.weights, bias=self.bias)
        (output / "classes.json").write_text(json.dumps(self.classes, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, model_dir: Path):
        classes = json.loads((model_dir / "classes.json").read_text(encoding="utf-8"))
        model = cls(classes)
        with np.load(model_dir / "grid-detector.npz") as data:
            if data["weights"].shape != model.weights.shape or data["bias"].shape != model.bias.shape:
                raise ValueError("Saved detector parameter shapes do not match its class list.")
            model.weights = data["weights"].astype(np.float32)
            model.bias = data["bias"].astype(np.float32)
        return model


def load_samples(data_root: Path, annotation_file: Path):
    samples = list(iter_detection_dataset(data_root, annotation_file,
                                          image_size=(IMAGE_SIZE, IMAGE_SIZE),
                                          include_pixels=True))
    classes = sorted({box.label for sample in samples for box in sample.boxes})
    if not classes:
        raise ValueError("The annotation file contains no labelled objects.")
    return samples, classes


def train(data_root: Path, annotation_file: Path, *, epochs=20, learning_rate=0.01, seed=29):
    samples, classes = load_samples(data_root, annotation_file)
    model = TinyGridDetector(classes, seed)
    rng = random.Random(seed)
    history = []
    for epoch in range(epochs):
        order = list(samples)
        rng.shuffle(order)
        losses = []
        for sample in order:
            image = np.asarray(sample.pixels, dtype=np.float32).reshape(IMAGE_SIZE, IMAGE_SIZE, 3)
            losses.append(model.train_one(image, sample.boxes, learning_rate))
        history.append({"epoch": epoch + 1, "loss": sum(losses) / len(losses)})
    return model, {"classes": classes, "images": len(samples), "epochs": epochs, "history": history}


def main():
    parser = argparse.ArgumentParser(description="Train KENNETH AI's small grid object detector.")
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--annotations", type=Path, default=Path("annotations.jsonl"))
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--learning-rate", type=float, default=0.01)
    parser.add_argument("--output", type=Path, default=Path("artifacts/grid-detector"))
    args = parser.parse_args()
    if args.epochs < 1 or args.learning_rate <= 0:
        parser.error("epochs and learning rate must be positive")
    model, metrics = train(args.data, args.annotations, epochs=args.epochs,
                           learning_rate=args.learning_rate)
    model.save(args.output)
    (args.output / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in metrics.items() if k != "history"}, indent=2))


if __name__ == "__main__":
    main()
