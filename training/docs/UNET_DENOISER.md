# KENNETH AI compact U-Net

A first trainable denoiser architecture for the DDPM scheduler.

## Architecture

- Sinusoidal timestep embeddings passed through an MLP.
- Two encoder stages with residual convolution blocks and downsampling.
- Bottleneck residual blocks with spatial self-attention.
- Two decoder stages with skip connections and upsampling.
- RGB noise prediction head.
- Optional class-label embedding for class-conditional training.

The model accepts image tensors in NCHW format and spatial dimensions divisible
by four. It predicts noise; it does not directly output a finished image.
Text prompts are not yet supported: a tokenizer, text encoder, cross-attention,
and training pairs are still required.

## Install

```bash
cd training
pip install -e ".[diffusion]"
```

## Minimal forward pass

```python
import torch
from kenneth_ai.unet import KennethUNet

model = KennethUNet(base_channels=32)
images = torch.randn(2, 3, 32, 32)
timesteps = torch.tensor([100, 500])
predicted_noise = model(images, timesteps)
print(predicted_noise.shape)
```

For first experiments use 32x32 or 64x64 images and a small base width. This
architecture is a learning prototype, not a pretrained photorealistic model.
