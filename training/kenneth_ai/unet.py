"""Compact time-conditioned U-Net denoiser for KENNETH AI.

PyTorch is an optional open-source compute backend. The architecture is
implemented here; no pretrained model or hosted inference API is used.
"""
from __future__ import annotations

try:
    import torch
    from torch import nn
    import torch.nn.functional as F
except ImportError:  # optional dependency
    torch = None
    nn = None
    F = None


def _require_torch():
    if torch is None:
        raise RuntimeError("Install diffusion dependencies: pip install -e '.[diffusion]'")


if nn is not None:
    class TimeEmbedding(nn.Module):
        def __init__(self, dimension: int):
            super().__init__()
            self.dimension = dimension
            self.projection = nn.Sequential(
                nn.Linear(dimension, dimension * 4),
                nn.SiLU(),
                nn.Linear(dimension * 4, dimension),
            )

        def forward(self, timesteps):
            half = self.dimension // 2
            frequencies = torch.exp(
                -torch.log(torch.tensor(10000.0, device=timesteps.device))
                * torch.arange(half, device=timesteps.device, dtype=torch.float32)
                / max(half, 1)
            )
            angles = timesteps.float().reshape(-1, 1) * frequencies.reshape(1, -1)
            embedding = torch.cat((torch.cos(angles), torch.sin(angles)), dim=1)
            if self.dimension % 2:
                embedding = F.pad(embedding, (0, 1))
            return self.projection(embedding)


    class ResidualBlock(nn.Module):
        def __init__(self, in_channels: int, out_channels: int, time_dim: int):
            super().__init__()
            groups_in = min(8, in_channels)
            groups_out = min(8, out_channels)
            while in_channels % groups_in:
                groups_in -= 1
            while out_channels % groups_out:
                groups_out -= 1
            self.norm1 = nn.GroupNorm(groups_in, in_channels)
            self.conv1 = nn.Conv2d(in_channels, out_channels, 3, padding=1)
            self.time = nn.Linear(time_dim, out_channels)
            self.norm2 = nn.GroupNorm(groups_out, out_channels)
            self.conv2 = nn.Conv2d(out_channels, out_channels, 3, padding=1)
            self.skip = nn.Conv2d(in_channels, out_channels, 1) if in_channels != out_channels else nn.Identity()

        def forward(self, x, time_embedding):
            h = self.conv1(F.silu(self.norm1(x)))
            h = h + self.time(F.silu(time_embedding)).unsqueeze(-1).unsqueeze(-1)
            h = self.conv2(F.silu(self.norm2(h)))
            return h + self.skip(x)


    class SpatialAttention(nn.Module):
        """Single-head spatial self-attention for compact low-resolution features."""
        def __init__(self, channels: int):
            super().__init__()
            groups = min(8, channels)
            while channels % groups:
                groups -= 1
            self.norm = nn.GroupNorm(groups, channels)
            self.qkv = nn.Conv1d(channels, channels * 3, 1)
            self.output = nn.Conv1d(channels, channels, 1)

        def forward(self, x):
            batch, channels, height, width = x.shape
            sequence = self.norm(x).reshape(batch, channels, height * width)
            q, k, v = self.qkv(sequence).chunk(3, dim=1)
            scale = channels ** -0.5
            weights = torch.softmax(torch.bmm(q.transpose(1, 2), k) * scale, dim=-1)
            attended = torch.bmm(v, weights.transpose(1, 2))
            return x + self.output(attended).reshape(batch, channels, height, width)


    class Downsample(nn.Module):
        def __init__(self, channels: int):
            super().__init__()
            self.conv = nn.Conv2d(channels, channels, 3, stride=2, padding=1)

        def forward(self, x):
            return self.conv(x)


    class Upsample(nn.Module):
        def __init__(self, channels: int):
            super().__init__()
            self.conv = nn.Conv2d(channels, channels, 3, padding=1)

        def forward(self, x):
            return self.conv(F.interpolate(x, scale_factor=2, mode="nearest"))


    class KennethUNet(nn.Module):
        """Predicts the Gaussian noise in RGB images in [-1, 1].

        Input:  x [B, 3, H, W], integer timesteps [B].
        Optional class labels can condition the bottleneck; text conditioning
        will be added after a tokenizer/text encoder is implemented.
        """
        def __init__(self, in_channels: int = 3, base_channels: int = 32,
                     time_dim: int | None = None, num_classes: int = 0):
            super().__init__()
            if base_channels < 8 or base_channels % 8:
                raise ValueError("base_channels must be a multiple of 8 and >= 8")
            time_dim = time_dim or base_channels * 4
            self.time_embedding = TimeEmbedding(time_dim)
            self.class_embedding = nn.Embedding(num_classes, time_dim) if num_classes > 0 else None
            self.input = nn.Conv2d(in_channels, base_channels, 3, padding=1)

            self.down1 = ResidualBlock(base_channels, base_channels, time_dim)
            self.downsample1 = Downsample(base_channels)
            self.down2 = ResidualBlock(base_channels, base_channels * 2, time_dim)
            self.downsample2 = Downsample(base_channels * 2)

            self.middle1 = ResidualBlock(base_channels * 2, base_channels * 4, time_dim)
            self.attention = SpatialAttention(base_channels * 4)
            self.middle2 = ResidualBlock(base_channels * 4, base_channels * 4, time_dim)

            self.upsample2 = Upsample(base_channels * 4)
            self.up2 = ResidualBlock(base_channels * 6, base_channels * 2, time_dim)
            self.upsample1 = Upsample(base_channels * 2)
            self.up1 = ResidualBlock(base_channels * 3, base_channels, time_dim)

            self.output_norm = nn.GroupNorm(8, base_channels)
            self.output = nn.Conv2d(base_channels, in_channels, 3, padding=1)

        def forward(self, x, timesteps, labels=None):
            if x.ndim != 4:
                raise ValueError("x must have shape [batch, channels, height, width]")
            if x.shape[-2] % 4 or x.shape[-1] % 4:
                raise ValueError("image height and width must be divisible by 4")
            if timesteps.ndim != 1 or timesteps.shape[0] != x.shape[0]:
                raise ValueError("timesteps must contain one value per image")
            time = self.time_embedding(timesteps)
            if self.class_embedding is not None:
                if labels is None or labels.shape != timesteps.shape:
                    raise ValueError("one class label per image is required")
                time = time + self.class_embedding(labels.long())
            elif labels is not None:
                raise ValueError("This model was created without class conditioning")

            x0 = self.input(x)
            skip1 = self.down1(x0, time)
            skip2 = self.down2(self.downsample1(skip1), time)
            h = self.middle1(self.downsample2(skip2), time)
            h = self.middle2(self.attention(h), time)
            h = self.upsample2(h)
            h = self.up2(torch.cat((h, skip2), dim=1), time)
            h = self.upsample1(h)
            h = self.up1(torch.cat((h, skip1), dim=1), time)
            return self.output(F.silu(self.output_norm(h)))


else:
    class KennethUNet:  # pragma: no cover - exercised when torch is absent
        def __init__(self, *args, **kwargs):
            _require_torch()


def parameter_count(model) -> int:
    _require_torch()
    return sum(parameter.numel() for parameter in model.parameters() if parameter.requires_grad)
