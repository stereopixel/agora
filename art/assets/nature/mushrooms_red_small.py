"""Row 7, Asset 5: Small Red Amanita Mushroom Trio (33x29 native, reusing `paint_mushroom`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_mushroom

DEFAULT_SIZE = (33, 29)


def draw(size: float | int | None = None, seed: int = 705, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_mushroom(
        rgba, cx=16.5, base_y=21.5, cap_rx=6.2, cap_ry=4.8, stem_h=7.2, s=s, seed=seed + 1,
        cap_style="red", spots=[(-0.35, -0.35, 1.3), (0.35, -0.15, 1.1)], shadow=shadow,
    )
    paint_mushroom(
        rgba, cx=25.5, base_y=23.0, cap_rx=3.8, cap_ry=3.2, stem_h=4.2, s=s, seed=seed + 5,
        cap_style="brown", shadow=shadow,
    )
    paint_mushroom(
        rgba, cx=9.5, base_y=25.0, cap_rx=5.0, cap_ry=3.8, stem_h=5.0, s=s, seed=seed + 9,
        cap_style="red", spots=[(-0.25, -0.30, 1.1), (0.35, -0.10, 0.9)], shadow=shadow,
    )
    return rgba
