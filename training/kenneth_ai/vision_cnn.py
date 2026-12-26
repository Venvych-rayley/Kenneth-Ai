"""A small trainable CNN for KENNETH AI's starter shape dataset.

Optional dependencies: NumPy and Pillow (pip install -e '.[vision]').
Architecture: RGB image -> 3x3 convolution (8 filters, stride 2) -> ReLU
-> spatial feature flattening -> softmax classifier. Keeping spatial positions
helps distinguish shapes. Convolution and classifier are trained with SGD.
"""
from __future__ import annotations

import argparse
import csv
import json
import random
from pathlib import Path

try:
    import numpy as np
    from PIL import Image
except ImportError as exc:  # pragma: no cover - exercised in environments without extras
    raise ImportError("Vision training needs optional dependencies. Run: pip install -e '.[vision]'") from exc

IMAGE_SIZE = 32
FILTERS = 8
KERNEL = 3
STRIDE = 2


def load_dataset(root: Path):
    with (root / "manifest.csv").open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    labels = sorted({row["label"] for row in rows})
    label_to_id = {label: i for i, label in enumerate(labels)}
    data = {"train": [], "validation": [], "test": []}
    for row in rows:
        with Image.open(root / row["file"]) as image:
            rgb = image.convert("RGB").resize((IMAGE_SIZE, IMAGE_SIZE))
            x = np.asarray(rgb, dtype=np.float32) / 255.0 - 0.5
        data[row["split"]].append((x, label_to_id[row["label"]]))
    return data, labels


class TinyCNN:
    """Minimal one-layer CNN; deliberately small enough for CPU experiments."""

    def __init__(self, classes: int, seed: int = 17):
        rng = np.random.default_rng(seed)
        self.conv = rng.normal(0, np.sqrt(2 / (KERNEL * KERNEL * 3)),
                               (FILTERS, KERNEL, KERNEL, 3)).astype(np.float32)
        self.bias = np.zeros(FILTERS, dtype=np.float32)
        feature_count = ((IMAGE_SIZE - KERNEL) // STRIDE + 1) ** 2 * FILTERS
        self.head = rng.normal(0, np.sqrt(2 / feature_count),
                               (feature_count, classes)).astype(np.float32)
        self.head_bias = np.zeros(classes, dtype=np.float32)

    def forward(self, image):
        h = (IMAGE_SIZE - KERNEL) // STRIDE + 1
        conv = np.zeros((h, h, FILTERS), dtype=np.float32)
        for y in range(h):
            for x in range(h):
                patch = image[y*STRIDE:y*STRIDE+KERNEL, x*STRIDE:x*STRIDE+KERNEL, :]
                conv[y, x] = np.einsum("fijc,ijc->f", self.conv, patch) + self.bias
        activated = np.maximum(conv, 0)
        features = activated.reshape(-1)
        logits = features @ self.head + self.head_bias
        shifted = logits - logits.max()
        probs = np.exp(shifted)
        probs /= probs.sum()
        return probs, (image, conv, activated, features, probs)

    def train_one(self, image, target, learning_rate):
        probs, cache = self.forward(image)
        image, conv, activated, features, probs = cache
        loss = -float(np.log(max(float(probs[target]), 1e-9)))
        dlogits = probs.copy()
        dlogits[target] -= 1.0
        grad_head = np.outer(features, dlogits)
        grad_head_bias = dlogits
        dfeatures = self.head @ dlogits
        dactivated = dfeatures.reshape(activated.shape)
        dconv = dactivated * (conv > 0)
        grad_conv = np.zeros_like(self.conv)
        grad_bias = dconv.sum(axis=(0, 1))
        h = conv.shape[0]
        for y in range(h):
            for x in range(h):
                patch = image[y*STRIDE:y*STRIDE+KERNEL, x*STRIDE:x*STRIDE+KERNEL, :]
                grad_conv += dconv[y, x, :, None, None, None] * patch[None, :, :, :]
        self.head -= learning_rate * grad_head
        self.head_bias -= learning_rate * grad_head_bias
        self.conv -= learning_rate * grad_conv
        self.bias -= learning_rate * grad_bias
        return loss

    def predict(self, image):
        probs, _ = self.forward(image)
        return int(probs.argmax()), probs


def evaluate(model, samples, class_names=None):
    if not samples:
        return {"accuracy": 0.0, "count": 0, "confusion_matrix": []}
    class_count = len(class_names) if class_names else model.head.shape[1]
    matrix = [[0 for _ in range(class_count)] for _ in range(class_count)]
    correct = 0
    for image, target in samples:
        predicted, _ = model.predict(image)
        matrix[target][predicted] += 1
        correct += int(predicted == target)
    per_class = {}
    if class_names:
        for index, name in enumerate(class_names):
            total = sum(matrix[index])
            per_class[name] = (matrix[index][index] / total) if total else 0.0
    return {"accuracy": correct / len(samples), "count": len(samples),
            "per_class_recall": per_class, "confusion_matrix": matrix}


def train(root: Path, epochs: int = 12, learning_rate: float = 0.01, seed: int = 17):
    data, labels = load_dataset(root)
    model = TinyCNN(len(labels), seed)
    rng = random.Random(seed)
    history = []
    for epoch in range(epochs):
        order = list(data["train"])
        rng.shuffle(order)
        losses = []
        for x, y in order:
            # Shape labels remain valid under horizontal reflection and quarter-turn rotations.
            augmented = x
            if rng.random() < 0.5:
                augmented = np.flip(augmented, axis=1)
            if rng.random() < 0.75:
                augmented = np.rot90(augmented, k=rng.randrange(4))
            losses.append(model.train_one(np.ascontiguousarray(augmented), y, learning_rate))
        validation = evaluate(model, data["validation"], labels)
        history.append({"epoch": epoch + 1, "loss": sum(losses) / max(1, len(losses)),
                        "validation_accuracy": validation["accuracy"]})
    result = {"classes": labels, "epochs": epochs, "train_count": len(data["train"]),
              "final_training_loss": history[-1]["loss"] if history else None,
              "initial_training_loss": history[0]["loss"] if history else None,
              "validation": evaluate(model, data["validation"], labels),
              "test": evaluate(model, data["test"], labels), "history": history}
    return model, result


def main():
    parser = argparse.ArgumentParser(description="Train KENNETH AI's starter CNN.")
    parser.add_argument("--data", type=Path, default=Path("artifacts/vision-shapes"))
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--learning-rate", type=float, default=0.01)
    parser.add_argument("--output", type=Path, default=Path("artifacts/vision-cnn"))
    args = parser.parse_args()
    if args.epochs < 1:
        parser.error("--epochs must be positive")
    model, result = train(args.data, args.epochs, args.learning_rate)
    args.output.mkdir(parents=True, exist_ok=True)
    np.savez(args.output / "tiny-cnn.npz", conv=model.conv, bias=model.bias,
             head=model.head, head_bias=model.head_bias)
    (args.output / "metrics.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in result.items() if k != "history"}, indent=2))


if __name__ == "__main__":
    main()
