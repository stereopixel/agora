"""Row 6, Asset 2: Hollow Fallen Log (64x54 native, using shared `_wood_parts`)."""

from __future__ import annotations

import numpy as np

from ._tree_parts import paint_root_tufts_104
from ._wood_parts import make_canvas_prop, paint_ground_shadow, paint_isometric_log

DEFAULT_SIZE = (64, 54)


def draw(size: float | int | None = None, seed: int = 602, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(36.0, 34.0, 21.0, 10.5)], s)
    if ground:
        paint_root_tufts_104(rgba, [(22, 43, 4), (31, 46, 5), (42, 41, 4), (51, 35, 4)], s)

    paint_isometric_log(
        rgba,
        p_front=(18.5, 34.5),
        p_back=(48.0, 17.5),
        radius=11.5,
        s=s,
        seed=seed,
        hollow_ratio=0.66,
        ramp_name="bark_warm",
    )

    if ground:
        paint_root_tufts_104(rgba, [(14, 42, 4), (27, 47, 5), (36, 44, 4), (47, 37, 4)], s)
    return rgba
