"""Grass with dirt trail and pebbles (r09_c04)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 904, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, dirt=0.68, pebbles=2, seed=seed)
