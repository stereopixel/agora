"""Grass with dense yellow-white flowers (r09_c07)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 907, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, flowers='flower_yellow', flowers2='blossom_w', flower_count=10, seed=seed)
