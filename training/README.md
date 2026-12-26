# KENNETH AI Training Runtime

A pure-Python, standard-library-only research foundation. No paid inference endpoint or external numerical package is required.

## Included

- Dense MLP with forward propagation, backpropagation, SGD and JSON checkpoints.
- CPU tensor engine with rectangular shapes, scalar broadcasting, elementwise arithmetic, 2D matrix multiplication, transpose, reshape, sum and mean.
- Reverse-mode automatic differentiation for the supported operations.
- ReLU, sigmoid and tanh activations.
- Deterministic tests and a GitHub Actions CI workflow.

## Run locally

Requires Python 3.10+.

```bash
cd training
python -m unittest discover -s tests -v
python -m kenneth_ai.cli --epochs 5000
```

The demo writes a checkpoint to `training/artifacts/xor-demo.json`. Do not commit trained weight files to Git.

## Tensor engine limits

The tensor engine is deliberately small and CPU-only. Elementwise operations support identical shapes or scalar broadcasting; general NumPy-style broadcasting, GPU kernels, convolution, batching and optimizers are not implemented yet. Autodiff covers the operations listed above and is not a mature deep-learning framework.

Next: numerical gradient checks, batched tensor operations, convolution primitives, then a tiny convolutional autoencoder trained on a curated, licensed dataset.
