"""Grass with dirt and grey pebbles (r10_c04)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 1004, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, dirt=0.55, pebbles=3, seed=seed)
