"""Grass with pale clover blossoms (r08_c08)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 808, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, flowers='blossom_w', flower_count=6, pebbles=1, seed=seed)
