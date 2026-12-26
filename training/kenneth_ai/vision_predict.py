"""Run the trained KENNETH AI vision model on one local image."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

try:
    import numpy as np
    from PIL import Image
except ImportError as exc:  # pragma: no cover
    raise ImportError("Vision prediction needs optional dependencies. Run: pip install -e '.[vision]'") from exc

from kenneth_ai.vision_cnn import IMAGE_SIZE, TinyCNN


def load_model(model_dir: Path):
    metadata = json.loads((model_dir / "metrics.json").read_text(encoding="utf-8"))
    labels = metadata["classes"]
    weights = np.load(model_dir / "tiny-cnn.npz")
    model = TinyCNN(len(labels))
    model.conv = weights["conv"].astype(np.float32)
    model.bias = weights["bias"].astype(np.float32)
    model.head = weights["head"].astype(np.float32)
    model.head_bias = weights["head_bias"].astype(np.float32)
    return model, labels


def predict_file(model, labels, image_path: Path):
    with Image.open(image_path) as image:
        image = image.convert("RGB").resize((IMAGE_SIZE, IMAGE_SIZE))
        pixels = np.asarray(image, dtype=np.float32) / 255.0 - 0.5
    _, probabilities = model.predict(pixels)
    ranking = np.argsort(probabilities)[::-1]
    return [{"label": labels[int(index)], "confidence": float(probabilities[index])}
            for index in ranking[:min(3, len(labels))]]


def main():
    parser = argparse.ArgumentParser(description="Classify a local image with a saved KENNETH AI CNN.")
    parser.add_argument("--model", type=Path, default=Path("artifacts/vision-cnn"))
    parser.add_argument("--image", type=Path, required=True)
    args = parser.parse_args()
    model, labels = load_model(args.model)
    result = predict_file(model, labels, args.image)
    print(json.dumps({"image": str(args.image), "predictions": result}, indent=2))


if __name__ == "__main__":
    main()
