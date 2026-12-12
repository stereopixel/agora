"""Grass with dark center tuft (r11_c05)."""

from __future__ import annotations

import numpy as np

from ._tile import DEFAULT_SIZE, draw_ground_tile


def draw(size: float | int | None = None, seed: int = 1105, ground: bool = True, shadow: bool = False) -> np.ndarray:
    return draw_ground_tile(size=size, tone_shift=-0.04, seed=seed)
