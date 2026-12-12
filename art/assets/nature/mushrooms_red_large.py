"""Row 7, Asset 9: Large Red Amanita Mushroom Pair (53x39 native, reusing `paint_mushroom`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_mushroom

DEFAULT_SIZE = (53, 39)


def draw(size: float | int | None = None, seed: int = 709, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_mushroom(
        rgba, cx=20.0, base_y=33.0, cap_rx=14.5, cap_ry=10.5, stem_h=12.5, s=s, seed=seed + 1,
        cap_style="red",
        spots=[(-0.48, -0.25, 2.2), (0.05, -0.58, 2.0), (0.50, -0.22, 1.9), (-0.18, 0.08, 1.8), (0.28, 0.15, 1.6)],
        shadow=shadow,
    )
    paint_mushroom(
        rgba, cx=40.5, base_y=34.5, cap_rx=8.6, cap_ry=6.4, stem_h=8.0, s=s, seed=seed + 7,
        cap_style="red",
        spots=[(-0.38, -0.25, 1.4), (0.35, -0.18, 1.3), (0.0, 0.12, 1.1)],
        shadow=shadow,
    )
    return rgba
