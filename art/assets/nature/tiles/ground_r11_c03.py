"""Grass with dirt and pebbles (r11_c03)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 1103, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, dirt=0.52, pebbles=3, seed=seed)
