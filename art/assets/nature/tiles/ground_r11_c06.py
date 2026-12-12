"""Grass with scattered grey pebbles (r11_c06)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 1106, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, pebbles=4, seed=seed)
