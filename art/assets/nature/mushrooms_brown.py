"""Row 7, Asset 6: Woodland Brown Mushroom Cluster (46x35 native, reusing `paint_mushroom`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_mushroom

DEFAULT_SIZE = (46, 35)


def draw(size: float | int | None = None, seed: int = 706, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_mushroom(rgba, cx=26.5, base_y=24.0, cap_rx=7.4, cap_ry=5.8, stem_h=9.5, s=s, seed=seed + 1, cap_style="brown", shadow=shadow)
    paint_mushroom(rgba, cx=11.0, base_y=25.0, cap_rx=5.6, cap_ry=4.4, stem_h=5.2, s=s, seed=seed + 5, cap_style="brown", shadow=shadow)
    paint_mushroom(rgba, cx=38.0, base_y=24.5, cap_rx=4.2, cap_ry=3.6, stem_h=3.6, s=s, seed=seed + 9, cap_style="olive", shadow=shadow)
    paint_mushroom(rgba, cx=19.0, base_y=29.5, cap_rx=5.0, cap_ry=4.0, stem_h=4.6, s=s, seed=seed + 13, cap_style="brown", shadow=shadow)
    paint_mushroom(rgba, cx=33.0, base_y=30.5, cap_rx=4.0, cap_ry=3.2, stem_h=2.8, s=s, seed=seed + 17, cap_style="olive", shadow=shadow)
    return rgba
