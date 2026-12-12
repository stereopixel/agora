"""Row 6, Asset 5: Pair of Small Granite Pebbles (36x39 native, using shared `_wood_parts`)."""

from __future__ import annotations

import numpy as np

from ._tree_parts import paint_root_tufts_104
from ._wood_parts import make_canvas_prop, paint_pebble

DEFAULT_SIZE = (36, 39)


def draw(size: float | int | None = None, seed: int = 605, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_pebble(rgba, cx=12.5, cy=12.0, rx=5.2, ry=4.4, s=s, seed=seed + 1, shadow=shadow)
    paint_pebble(rgba, cx=24.0, cy=28.0, rx=4.6, ry=3.8, s=s, seed=seed + 7, shadow=shadow)
    if ground:
        paint_root_tufts_104(rgba, [(29.5, 31.5, 3)], s)
    return rgba
