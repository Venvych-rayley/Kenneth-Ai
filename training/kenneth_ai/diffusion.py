"""DDPM diffusion mathematics for KENNETH AI.

This module implements the scheduler and sampling equations only. It does not
contain a learned denoiser or claim to generate photorealistic images.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

try:
    import numpy as np
except ImportError:  # keep the base runtime standard-library-only
    np = None  # type: ignore[assignment]


def _require_numpy():
    if np is None:  # pragma: no cover - import guard
        raise RuntimeError("Install the optional vision dependencies: pip install -e '.[vision]'")


def linear_beta_schedule(timesteps: int, beta_start: float = 1e-4,
                         beta_end: float = 2e-2) -> np.ndarray:
    """Return the original DDPM linear variance schedule."""
    _validate_steps(timesteps)
    if not (0.0 < beta_start < beta_end < 1.0):
        raise ValueError("Require 0 < beta_start < beta_end < 1.")
    return np.linspace(beta_start, beta_end, timesteps, dtype=np.float64)


def cosine_beta_schedule(timesteps: int, offset: float = 0.008,
                         max_beta: float = 0.999) -> np.ndarray:
    """Cosine cumulative-alpha schedule, clipped to a stable beta range."""
    _validate_steps(timesteps)
    if offset < 0 or not (0.0 < max_beta < 1.0):
        raise ValueError("offset must be non-negative and max_beta in (0, 1).")
    points = np.linspace(0, timesteps, timesteps + 1, dtype=np.float64)
    angles = ((points / timesteps + offset) / (1.0 + offset)) * np.pi / 2
    cumulative = np.cos(angles) ** 2
    cumulative = cumulative / cumulative[0]
    betas = 1.0 - cumulative[1:] / cumulative[:-1]
    return np.clip(betas, 1e-8, max_beta)


def _validate_steps(timesteps: int) -> None:
    if not isinstance(timesteps, int) or timesteps < 2:
        raise ValueError("timesteps must be an integer >= 2")


@dataclass
class DiffusionSchedule:
    """Precomputed DDPM coefficients for forward noising and reverse sampling."""

    betas: np.ndarray

    def __post_init__(self) -> None:
        _require_numpy()
        self.betas = np.asarray(self.betas, dtype=np.float64)
        if self.betas.ndim != 1 or self.betas.size < 2:
            raise ValueError("betas must be a 1D array with at least two steps")
        if not np.all(np.isfinite(self.betas)) or np.any(self.betas <= 0) or np.any(self.betas >= 1):
            raise ValueError("every beta must be finite and in (0, 1)")
        self.alphas = 1.0 - self.betas
        self.alpha_bars = np.cumprod(self.alphas)
        self.alpha_bars_previous = np.concatenate(([1.0], self.alpha_bars[:-1]))
        self.sqrt_alpha_bars = np.sqrt(self.alpha_bars)
        self.sqrt_one_minus_alpha_bars = np.sqrt(1.0 - self.alpha_bars)
        self.sqrt_reciprocal_alphas = np.sqrt(1.0 / self.alphas)
        denominator = np.maximum(1.0 - self.alpha_bars, 1e-20)
        self.posterior_variance = self.betas * (1.0 - self.alpha_bars_previous) / denominator
        self.posterior_mean_coef1 = (
            self.betas * np.sqrt(self.alpha_bars_previous) / denominator
        )
        self.posterior_mean_coef2 = (
            (1.0 - self.alpha_bars_previous) * np.sqrt(self.alphas) / denominator
        )

    @classmethod
    def linear(cls, timesteps: int = 1000) -> "DiffusionSchedule":
        return cls(linear_beta_schedule(timesteps))

    @classmethod
    def cosine(cls, timesteps: int = 1000) -> "DiffusionSchedule":
        return cls(cosine_beta_schedule(timesteps))

    @property
    def timesteps(self) -> int:
        return int(self.betas.size)

    def _extract(self, values: np.ndarray, t: int | Iterable[int],
                 ndim: int, batch_size: int) -> np.ndarray:
        indices = np.asarray(t, dtype=np.int64)
        if indices.ndim == 0:
            indices = np.full((batch_size,), int(indices), dtype=np.int64)
        if indices.shape != (batch_size,):
            raise ValueError("t must be a scalar or one timestep per batch item")
        if np.any(indices < 0) or np.any(indices >= self.timesteps):
            raise ValueError("timestep is outside the schedule")
        return values[indices].reshape((batch_size,) + (1,) * (ndim - 1))

    def add_noise(self, clean: np.ndarray, noise: np.ndarray,
                  t: int | Iterable[int]) -> np.ndarray:
        """Sample q(x_t | x_0) using caller-provided Gaussian noise."""
        clean = np.asarray(clean, dtype=np.float32)
        noise = np.asarray(noise, dtype=np.float32)
        if clean.shape != noise.shape or clean.ndim < 2:
            raise ValueError("clean and noise must have the same batched shape")
        a = self._extract(self.sqrt_alpha_bars, t, clean.ndim, clean.shape[0])
        b = self._extract(self.sqrt_one_minus_alpha_bars, t, clean.ndim, clean.shape[0])
        return (a * clean + b * noise).astype(np.float32)

    def predict_clean(self, noisy: np.ndarray, predicted_noise: np.ndarray,
                      t: int | Iterable[int]) -> np.ndarray:
        """Recover an x0 estimate from x_t and a predicted epsilon."""
        noisy = np.asarray(noisy, dtype=np.float32)
        predicted_noise = np.asarray(predicted_noise, dtype=np.float32)
        if noisy.shape != predicted_noise.shape or noisy.ndim < 2:
            raise ValueError("noisy and predicted_noise must have the same batched shape")
        a = self._extract(self.sqrt_alpha_bars, t, noisy.ndim, noisy.shape[0])
        b = self._extract(self.sqrt_one_minus_alpha_bars, t, noisy.ndim, noisy.shape[0])
        return ((noisy - b * predicted_noise) / np.maximum(a, 1e-12)).astype(np.float32)

    def reverse_mean(self, noisy: np.ndarray, predicted_noise: np.ndarray,
                     t: int | Iterable[int]) -> np.ndarray:
        """Compute the DDPM posterior mean from an epsilon prediction."""
        noisy = np.asarray(noisy, dtype=np.float32)
        predicted_noise = np.asarray(predicted_noise, dtype=np.float32)
        if noisy.shape != predicted_noise.shape or noisy.ndim < 2:
            raise ValueError("noisy and predicted_noise must have the same batched shape")
        beta = self._extract(self.betas, t, noisy.ndim, noisy.shape[0])
        inv_sqrt_alpha = self._extract(self.sqrt_reciprocal_alphas, t, noisy.ndim, noisy.shape[0])
        sqrt_one_minus = self._extract(self.sqrt_one_minus_alpha_bars, t, noisy.ndim, noisy.shape[0])
        return (inv_sqrt_alpha * (noisy - beta * predicted_noise / np.maximum(sqrt_one_minus, 1e-12))).astype(np.float32)

    def reverse_step(self, noisy: np.ndarray, predicted_noise: np.ndarray,
                     t: int | Iterable[int], noise: np.ndarray | None = None) -> np.ndarray:
        """One stochastic reverse step; the final t=0 step adds no random noise."""
        noisy = np.asarray(noisy, dtype=np.float32)
        mean = self.reverse_mean(noisy, predicted_noise, t)
        indices = np.asarray(t, dtype=np.int64)
        if indices.ndim == 0:
            indices = np.full((noisy.shape[0],), int(indices), dtype=np.int64)
        if indices.shape != (noisy.shape[0],):
            raise ValueError("t must be a scalar or one timestep per batch item")
        variance = self._extract(self.posterior_variance, indices, noisy.ndim, noisy.shape[0])
        if noise is None:
            noise = np.zeros_like(noisy)
        noise = np.asarray(noise, dtype=np.float32)
        if noise.shape != noisy.shape:
            raise ValueError("noise must have the same shape as noisy")
        active = (indices > 0).reshape((noisy.shape[0],) + (1,) * (noisy.ndim - 1))
        return (mean + active * np.sqrt(variance).astype(np.float32) * noise).astype(np.float32)


def sinusoidal_time_embedding(t: int | Iterable[int] | np.ndarray,
                              dimension: int, max_period: float = 10000.0) -> np.ndarray:
    """Create transformer-style sinusoidal embeddings for diffusion timesteps."""
    _require_numpy()
    if dimension < 1 or max_period <= 0:
        raise ValueError("dimension and max_period must be positive")
    steps = np.asarray(t, dtype=np.float32).reshape(-1)
    half = dimension // 2
    if half:
        frequencies = np.exp(-np.log(max_period) * np.arange(half, dtype=np.float32) / max(half, 1))
        angles = steps[:, None] * frequencies[None, :]
        result = np.concatenate((np.cos(angles), np.sin(angles)), axis=1)
    else:
        result = np.zeros((steps.size, 0), dtype=np.float32)
    if dimension % 2:
        result = np.pad(result, ((0, 0), (0, 1)))
    return result.astype(np.float32)


def classifier_free_guidance(unconditional: np.ndarray, conditional: np.ndarray,
                             scale: float = 1.0) -> np.ndarray:
    """Combine unconditional and prompt-conditioned noise predictions."""
    unconditional = np.asarray(unconditional, dtype=np.float32)
    conditional = np.asarray(conditional, dtype=np.float32)
    if unconditional.shape != conditional.shape:
        raise ValueError("unconditional and conditional predictions must match")
    if not np.isfinite(scale):
        raise ValueError("guidance scale must be finite")
    return (unconditional + scale * (conditional - unconditional)).astype(np.float32)
