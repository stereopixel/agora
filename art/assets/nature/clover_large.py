"""Row 7, Asset 7: Large Sprawling Clover/Ivy Spray (52x44 native, reusing `_flora_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES
from ._wood_parts import paint_ground_shadow

DEFAULT_SIZE = (52, 44)


def draw(size: float | int | None = None, seed: int = 707, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(27.0, 31.0, 20.0, 9.5)], s)

    # Lush sprawling 3-lobed & 4-lobed clover/ivy leaves
    blades = [
        # Upper-right large trefoil cluster
        {"pts": [(30, 22), (31, 12), (34, 4)],  "width": 4.6, "separate": True, "tone_bias": 0.12,  "taper_pow": 0.56},
        {"pts": [(30, 22), (40, 14), (48, 17)], "width": 4.6, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.56},
        {"pts": [(30, 23), (39, 25), (44, 30)], "width": 4.0, "separate": True, "tone_bias": -0.04, "taper_pow": 0.56},
        # Mid-left trefoil cluster
        {"pts": [(19, 25), (15, 19), (12, 16)], "width": 4.0, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.56},
        {"pts": [(19, 25), (10, 24), (4, 27)],  "width": 4.2, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.56},
        {"pts": [(19, 26), (16, 32), (15, 37)], "width": 4.0, "separate": True, "tone_bias": 0.06,  "taper_pow": 0.56},
        # Front-center drooping leaves
        {"pts": [(28, 25), (29, 33), (28, 40)], "width": 4.4, "separate": True, "tone_bias": 0.14,  "taper_pow": 0.55},
        {"pts": [(30, 26), (36, 32), (41, 36)], "width": 4.0, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.56},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 23, outline_col=OUTLINES["apple"])
    return rgba
