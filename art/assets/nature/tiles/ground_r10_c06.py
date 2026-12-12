"""Plain lush meadow grass B (r10_c06)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 1006, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, tone_shift=0.02, seed=seed)
