"""Sunlit dappled meadow grass (r09_c01)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 901, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, tone_shift=0.06, seed=seed)
