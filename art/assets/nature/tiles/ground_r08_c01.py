"""Lush green grass tile (r08_c01)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 801, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, dirt=0.0, tone_shift=0.04, seed=seed)
