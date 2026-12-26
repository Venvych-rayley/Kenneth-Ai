"""Dependency-free image preprocessing primitives for KENNETH AI.

Pixels use row-major RGB tuples with integer channels in [0, 255].
These routines are intentionally small reference implementations for learning.
"""
from __future__ import annotations

from typing import Sequence

RGB = tuple[int, int, int]


def validate_image(pixels: Sequence[RGB], width: int, height: int) -> None:
    if width < 1 or height < 1 or len(pixels) != width * height:
        raise ValueError("Pixel count must equal width * height with positive dimensions.")
    for pixel in pixels:
        if len(pixel) != 3 or any(not isinstance(c, int) or c < 0 or c > 255 for c in pixel):
            raise ValueError("Each pixel must be an RGB tuple of three integers in [0, 255].")


def to_grayscale(pixels: Sequence[RGB], width: int, height: int) -> list[int]:
    validate_image(pixels, width, height)
    return [round(0.299*r + 0.587*g + 0.114*b) for r, g, b in pixels]


def normalize_rgb(pixels: Sequence[RGB], width: int, height: int) -> list[tuple[float, float, float]]:
    validate_image(pixels, width, height)
    return [tuple(channel / 127.5 - 1.0 for channel in pixel) for pixel in pixels]


def resize_nearest(pixels: Sequence[RGB], width: int, height: int,
                   new_width: int, new_height: int) -> list[RGB]:
    validate_image(pixels, width, height)
    if new_width < 1 or new_height < 1:
        raise ValueError("New dimensions must be positive.")
    output = []
    for y in range(new_height):
        source_y = min(height - 1, int(y * height / new_height))
        for x in range(new_width):
            source_x = min(width - 1, int(x * width / new_width))
            output.append(pixels[source_y * width + source_x])
    return output


def horizontal_flip(pixels: Sequence[RGB], width: int, height: int) -> list[RGB]:
    validate_image(pixels, width, height)
    return [pixels[y*width + (width-1-x)] for y in range(height) for x in range(width)]


def rotate_90_clockwise(pixels: Sequence[RGB], width: int, height: int) -> tuple[list[RGB], int, int]:
    validate_image(pixels, width, height)
    output = [pixels[0]] * (width * height)
    new_width, new_height = height, width
    for y in range(height):
        for x in range(width):
            new_x, new_y = height - 1 - y, x
            output[new_y * new_width + new_x] = pixels[y * width + x]
    return output, new_width, new_height
