# KENNETH AI Training Runtime

Phase 02 introduces a small neural training engine written directly in Python using the standard library. It intentionally has no PyTorch, TensorFlow, hosted inference API or paid dependency.

## Included now

- Fully connected multilayer perceptron (MLP).
- Explicit forward propagation and backpropagation.
- Tanh, ReLU and sigmoid activations.
- Stochastic gradient descent with deterministic shuffle seed and gradient clipping.
- Input validation and a conservative 4,096-neuron safety ceiling.
- JSON checkpoint save/load with architecture and shape validation.
- XOR training demo and automated tests.

## Run locally

Requires Python 3.10+.

```bash
cd training
python -m unittest discover -s tests -v
python -m kenneth_ai.cli --epochs 5000
```

The demo writes a checkpoint to `training/artifacts/xor-demo.json`. Do not commit trained weight files to Git.

## Scope and limitations

This is a small educational dense network. It is not a convolutional network, transformer, diffusion model, image generator or general intelligence. It validates the training loop, gradient updates and checkpoint lifecycle. The next step is a tested tensor/matrix layer and then a small convolutional autoencoder trained on a curated, licensed dataset.

The current pure-Python implementation is intentionally CPU-only and suitable for tiny datasets. It is not intended for large-scale training.
