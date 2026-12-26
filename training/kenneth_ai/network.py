"""Small, transparent dense neural network implemented with Python lists.

This educational runtime deliberately avoids a deep-learning framework. It is
intended as a tested foundation for later tensor and convolution operations,
not as an image generator or a production-scale training framework.
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path
from typing import Iterable, Sequence

NumberVector = Sequence[float]


def _finite_vector(values: NumberVector, expected: int, label: str) -> list[float]:
    if len(values) != expected:
        raise ValueError(f"{label}: expected {expected} values, received {len(values)}")
    result = [float(value) for value in values]
    if not all(math.isfinite(value) for value in result):
        raise ValueError(f"{label}: values must all be finite numbers")
    return result


class DenseNetwork:
    """Fully connected MLP with explicit forward/backpropagation and SGD."""

    FORMAT = "kenneth-ai-dense-checkpoint-v1"

    def __init__(self, sizes: Sequence[int], *, activation: str = "tanh", output_activation: str = "sigmoid", seed: int = 7):
        self.sizes = tuple(int(size) for size in sizes)
        if len(self.sizes) < 2 or any(size < 1 for size in self.sizes):
            raise ValueError("Architecture must contain at least input and output layers.")
        if sum(self.sizes) > 4096:
            raise ValueError("Safety limit: at most 4096 neurons in this educational runtime.")
        if activation not in {"tanh", "relu", "sigmoid"} or output_activation not in {"tanh", "relu", "sigmoid", "linear"}:
            raise ValueError("Unsupported hidden or output activation.")
        self.activation = activation
        self.output_activation = output_activation
        self._rng = random.Random(seed)
        self.weights: list[list[list[float]]] = []
        self.biases: list[list[float]] = []
        for fan_in, fan_out in zip(self.sizes[:-1], self.sizes[1:]):
            limit = math.sqrt(6.0 / (fan_in + fan_out))
            self.weights.append([
                [self._rng.uniform(-limit, limit) for _ in range(fan_in)]
                for _ in range(fan_out)
            ])
            self.biases.append([0.0 for _ in range(fan_out)])
        self.epochs_trained = 0

    def _activate(self, value: float, kind: str) -> float:
        if kind == "linear":
            return value
        if kind == "relu":
            return max(0.0, value)
        if kind == "sigmoid":
            value = max(-30.0, min(30.0, value))
            return 1.0 / (1.0 + math.exp(-value))
        return math.tanh(value)

    def _derivative(self, output: float, kind: str) -> float:
        if kind == "linear":
            return 1.0
        if kind == "relu":
            return 1.0 if output > 0.0 else 0.0
        if kind == "sigmoid":
            return output * (1.0 - output)
        return 1.0 - output * output

    def _forward(self, inputs: NumberVector) -> tuple[list[list[float]], list[list[float]]]:
        current = _finite_vector(inputs, self.sizes[0], "input")
        activations = [current]
        pre_activations: list[list[float]] = []
        for layer_index, (layer_weights, layer_biases) in enumerate(zip(self.weights, self.biases)):
            layer_activation = self.output_activation if layer_index == len(self.weights) - 1 else self.activation
            z = [
                sum(weight * value for weight, value in zip(neuron, current)) + bias
                for neuron, bias in zip(layer_weights, layer_biases)
            ]
            current = [self._activate(value, layer_activation) for value in z]
            pre_activations.append(z)
            activations.append(current)
        return activations, pre_activations

    def predict(self, inputs: NumberVector) -> list[float]:
        activations, _ = self._forward(inputs)
        return activations[-1][:]

    def loss(self, samples: Iterable[tuple[NumberVector, NumberVector]]) -> float:
        rows = list(samples)
        if not rows:
            raise ValueError("Dataset is empty.")
        total = 0.0
        for inputs, targets in rows:
            expected = _finite_vector(targets, self.sizes[-1], "target")
            predicted = self.predict(inputs)
            total += sum((p - y) ** 2 for p, y in zip(predicted, expected)) / len(expected)
        return total / len(rows)

    def train(
        self,
        samples: Iterable[tuple[NumberVector, NumberVector]],
        *,
        epochs: int = 1000,
        learning_rate: float = 0.3,
        shuffle: bool = True,
        seed: int = 17,
        max_gradient: float = 5.0,
    ) -> list[float]:
        rows = [
            (_finite_vector(x, self.sizes[0], "input"),
             _finite_vector(y, self.sizes[-1], "target"))
            for x, y in samples
        ]
        if not rows:
            raise ValueError("Dataset is empty.")
        if epochs < 1 or epochs > 100_000:
            raise ValueError("epochs must be between 1 and 100000.")
        if not math.isfinite(learning_rate) or not 0.0 < learning_rate <= 1.0:
            raise ValueError("learning_rate must be in (0, 1].")
        if not math.isfinite(max_gradient) or max_gradient <= 0:
            raise ValueError("max_gradient must be a positive finite number.")

        rng = random.Random(seed)
        history: list[float] = []
        order = list(range(len(rows)))
        for _ in range(epochs):
            if shuffle:
                rng.shuffle(order)
            for index in order:
                inputs, targets = rows[index]
                activations, _ = self._forward(inputs)
                deltas: list[list[float]] = [[] for _ in self.weights]
                output = activations[-1]
                deltas[-1] = [
                    2.0 * (predicted - target) / len(targets) * self._derivative(predicted, self.output_activation)
                    for predicted, target in zip(output, targets)
                ]
                for layer_index in range(len(self.weights) - 2, -1, -1):
                    next_weights = self.weights[layer_index + 1]
                    next_delta = deltas[layer_index + 1]
                    layer_output = activations[layer_index + 1]
                    deltas[layer_index] = [
                        self._derivative(value, self.activation) * sum(
                            next_weights[next_neuron][neuron] * next_delta[next_neuron]
                            for next_neuron in range(len(next_delta))
                        )
                        for neuron, value in enumerate(layer_output)
                    ]

                for layer_index, (layer_weights, layer_biases) in enumerate(zip(self.weights, self.biases)):
                    previous = activations[layer_index]
                    for neuron_index, delta in enumerate(deltas[layer_index]):
                        clipped = max(-max_gradient, min(max_gradient, delta))
                        for weight_index, value in enumerate(previous):
                            layer_weights[neuron_index][weight_index] -= learning_rate * clipped * value
                        layer_biases[neuron_index] -= learning_rate * clipped
            self.epochs_trained += 1
            if self.epochs_trained == 1 or self.epochs_trained % max(1, epochs // 100) == 0 or _ == epochs - 1:
                history.append(self.loss(rows))
        return history

    def to_dict(self) -> dict:
        return {
            "format": self.FORMAT,
            "sizes": list(self.sizes),
            "activation": self.activation,
            "output_activation": self.output_activation,
            "epochs_trained": self.epochs_trained,
            "weights": self.weights,
            "biases": self.biases,
        }

    def save(self, path: str | Path) -> None:
        destination = Path(path)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json.dumps(self.to_dict(), allow_nan=False, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "DenseNetwork":
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        if data.get("format") != cls.FORMAT:
            raise ValueError("Unsupported or invalid checkpoint format.")
        model = cls(data["sizes"], activation=data["activation"], output_activation=data.get("output_activation", "sigmoid"))
        weights, biases = data["weights"], data["biases"]
        if len(weights) != len(model.weights) or len(biases) != len(model.biases):
            raise ValueError("Checkpoint layer count does not match architecture.")
        for layer, (source_w, source_b) in enumerate(zip(weights, biases)):
            if len(source_w) != len(model.weights[layer]) or len(source_b) != len(model.biases[layer]):
                raise ValueError("Checkpoint neuron count does not match architecture.")
            for neuron, row in enumerate(source_w):
                if len(row) != len(model.weights[layer][neuron]):
                    raise ValueError("Checkpoint weight shape is invalid.")
                values = _finite_vector(row, len(row), "checkpoint weights")
                model.weights[layer][neuron] = values
            model.biases[layer] = _finite_vector(source_b, len(source_b), "checkpoint biases")
        model.epochs_trained = int(data.get("epochs_trained", 0))
        return model
