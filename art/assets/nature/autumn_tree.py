"""Row 1, Asset 3: Golden-Amber Autumn Tree (palette variant of `forest_tree.py`)."""

from __future__ import annotations

import numpy as np

from . import forest_tree

DEFAULT_SIZE = forest_tree.DEFAULT_SIZE


def draw(size: float | int | None = None, seed: int = 22, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return forest_tree.draw(size=size, seed=seed, ground=ground, shadow=shadow, palette="autumn")
