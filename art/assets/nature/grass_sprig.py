"""Row 7, Asset 8: Standalone Arching Grass Sprig (38x38 native, reusing `_flora_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES

DEFAULT_SIZE = (38, 38)


def draw(size: float | int | None = None, seed: int = 708, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    # Clean standalone 6-blade arching grass sprig (no turf base — drops cleanly onto any tile!)
    blades = [
        {"pts": [(18, 33), (12, 23), (5, 21)],  "width": 2.2, "tone_bias": 0.02,  "taper_pow": 0.84},
        {"pts": [(20, 33), (26, 23), (33, 25)], "width": 2.1, "tone_bias": -0.06, "taper_pow": 0.84},
        {"pts": [(18, 33), (15, 19), (11, 13)], "width": 2.3, "tone_bias": 0.12,  "taper_pow": 0.84},
        {"pts": [(19, 34), (23, 18), (29, 6)],  "width": 2.4, "tone_bias": 0.14,  "taper_pow": 0.82},
        {"pts": [(20, 34), (25, 22), (32, 16)], "width": 2.2, "tone_bias": 0.04,  "taper_pow": 0.84},
        {"pts": [(17, 34), (12, 30), (6, 32)],  "width": 2.1, "tone_bias": 0.06,  "taper_pow": 0.82},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 29, outline_col=OUTLINES["apple"])
    return rgba
