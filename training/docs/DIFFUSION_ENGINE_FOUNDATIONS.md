# Diffusion engine foundations

This phase adds the mathematical scheduler used by denoising diffusion
probabilistic models (DDPM). It is the foundation for a later trainable
denoising network, not a finished image generator.

## Implemented

- Linear and cosine beta schedules.
- Precomputed alpha, cumulative alpha, and posterior coefficients.
- Forward process: add known Gaussian noise to a clean batch at selected steps.
- Epsilon parameterization: estimate the clean image from a noisy image.
- Reverse posterior mean and stochastic reverse step.
- Sinusoidal timestep embeddings.
- Classifier-free guidance combination for conditional and unconditional
  denoiser predictions.

## Quick check

```python
import numpy as np
from kenneth_ai.diffusion import DiffusionSchedule

schedule = DiffusionSchedule.cosine(timesteps=1000)
clean = np.zeros((2, 3, 32, 32), dtype=np.float32)
noise = np.random.default_rng(7).normal(size=clean.shape).astype(np.float32)
noisy = schedule.add_noise(clean, noise, [100, 700])
```

## What is still missing

There is no learned U-Net/denoiser, text encoder, tokenizer, attention stack,
latent autoencoder, or prompt-to-image pipeline in this phase. The scheduler
cannot create an image by itself. The current CNN is a classifier for six
synthetic geometric categories; it is not a source of photorealistic training
knowledge.

The next engineering milestone is a small trainable convolutional denoiser,
then a compact autoencoder and a carefully licensed, diverse image dataset.
Photorealistic people and places require large, high-quality datasets and
substantial accelerator compute; a free mobile browser alone cannot train a
frontier-scale image model.
