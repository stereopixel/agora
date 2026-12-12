"""Row 6, Asset 3: Fallen Log with Branch Stubs (71x58 native, using shared `_wood_parts`)."""

from __future__ import annotations

import numpy as np

from ._tree_parts import paint_root_tufts_104
from ._wood_parts import make_canvas_prop, paint_ground_shadow, paint_isometric_log

DEFAULT_SIZE = (71, 58)


def draw(size: float | int | None = None, seed: int = 603, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(39.0, 38.0, 24.0, 11.5)], s)
    if ground:
        paint_root_tufts_104(rgba, [(18, 49, 4), (28, 52, 5), (40, 46, 4), (52, 39, 4), (60, 35, 4)], s)

    # Protruding broken branch stubs along the fallen trunk
    stubs = [
        ([(42.0, 22.0), (43.5, 11.0)], [3.6, 2.2]),   # upright top-right stub
        ([(19.0, 32.0), (11.5, 29.0)], [3.2, 2.0]),   # short left-front stub
        ([(51.0, 29.0), (60.5, 33.0)], [3.2, 2.0]),   # lower-right stub
    ]
    paint_isometric_log(
        rgba,
        p_front=(17.5, 41.5),
        p_back=(56.0, 18.0),
        radius=9.8,
        s=s,
        seed=seed,
        hollow_ratio=0.52,
        stubs=stubs,
        ramp_name="bark_warm",
    )

    if ground:
        paint_root_tufts_104(rgba, [(14, 47, 5), (21, 50, 5), (33, 50, 4), (45, 44, 4), (57, 37, 4)], s)
    return rgba
