"""Grass with warm yellow-green tufts (r10_c07)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 1007, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, flowers='flower_yellow', flower_count=5, tone_shift=0.05, seed=seed)
