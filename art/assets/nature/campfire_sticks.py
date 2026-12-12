"""Row 6, Asset 7: Crossed Campfire Sticks (54x37 native, using shared `_wood_parts`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_ground_shadow, paint_isometric_log

DEFAULT_SIZE = (54, 37)


def draw(size: float | int | None = None, seed: int = 607, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(28.0, 24.0, 20.0, 9.0)], s)

    # 4 crisscrossed rustic firewood sticks stacked back-to-front
    paint_isometric_log(rgba, (10.0, 25.0), (43.0, 21.0), 3.6, s, seed=seed + 1, ramp_name="bark_warm")
    paint_isometric_log(rgba, (13.0, 11.0), (38.0, 29.0), 3.8, s, seed=seed + 5, ramp_name="bark_warm")
    paint_isometric_log(rgba, (44.0, 26.0), (19.0, 14.0), 3.6, s, seed=seed + 9, ramp_name="bark_warm")
    paint_isometric_log(rgba, (16.5, 29.0), (40.5, 11.5), 4.0, s, seed=seed + 13, ramp_name="bark_warm")
    return rgba
