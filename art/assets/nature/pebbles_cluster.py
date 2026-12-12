"""Row 7, Asset 1: Granite Pebble Cluster (44x32 native, reusing `_wood_parts`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_pebble

DEFAULT_SIZE = (44, 32)


def draw(size: float | int | None = None, seed: int = 701, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_pebble(rgba, cx=26.0, cy=9.0,  rx=6.2, ry=4.4, s=s, seed=seed + 1, shadow=shadow)
    paint_pebble(rgba, cx=11.5, cy=17.0, rx=6.8, ry=4.8, s=s, seed=seed + 5, shadow=shadow)
    paint_pebble(rgba, cx=35.5, cy=20.0, rx=3.2, ry=2.6, s=s, seed=seed + 9, shadow=shadow)
    paint_pebble(rgba, cx=27.5, cy=23.5, rx=5.6, ry=4.0, s=s, seed=seed + 13, shadow=shadow)
    return rgba
