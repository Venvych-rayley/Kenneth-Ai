from __future__ import annotations

import argparse
from pathlib import Path

from .network import DenseNetwork

XOR = [
    ([0.0, 0.0], [0.0]),
    ([0.0, 1.0], [1.0]),
    ([1.0, 0.0], [1.0]),
    ([1.0, 1.0], [0.0]),
]


def main() -> None:
    parser = argparse.ArgumentParser(description="Run a tiny KENNETH AI from-scratch neural training demo.")
    parser.add_argument("--epochs", type=int, default=5000)
    parser.add_argument("--checkpoint", type=Path, default=Path("artifacts/xor-demo.json"))
    args = parser.parse_args()
    model = DenseNetwork([2, 4, 1], activation="tanh", seed=11)
    initial = model.loss(XOR)
    history = model.train(XOR, epochs=args.epochs, learning_rate=0.5, seed=19)
    final = model.loss(XOR)
    model.save(args.checkpoint)
    print(f"Initial MSE: {initial:.6f}")
    print(f"Final MSE:   {final:.6f}")
    print(f"Epochs:      {model.epochs_trained}")
    for inputs, _ in XOR:
        print(f"{inputs} -> {model.predict(inputs)[0]:.4f}")
    print(f"Checkpoint:  {args.checkpoint}")


if __name__ == "__main__":
    main()
