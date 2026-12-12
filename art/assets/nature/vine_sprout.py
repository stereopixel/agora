"""Row 7, Asset 4: Small Ivy/Vine Sprout (49x38 native, reusing `_flora_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES
from ._wood_parts import paint_ground_shadow

DEFAULT_SIZE = (49, 38)


def draw(size: float | int | None = None, seed: int = 704, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(31.0, 29.0, 14.0, 6.0), (14.0, 29.0, 6.0, 3.5)], s)

    # Charming 3-lobed ivy sprout + small olive bud on lower-left + bottom leaf
    blades = [
        # Main upper-right 3-lobed ivy cluster
        {"pts": [(26, 22), (27, 13), (30, 5)],  "width": 4.2, "separate": True, "tone_bias": 0.12,  "taper_pow": 0.56},
        {"pts": [(26, 22), (35, 14), (44, 17)], "width": 4.2, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.56},
        {"pts": [(25, 23), (23, 27), (27, 34)], "width": 3.6, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.56},
        # Detached small sprout on left
        {"pts": [(14, 24), (9, 20), (4, 18)],   "width": 3.2, "separate": True, "tone_bias": 0.10,  "taper_pow": 0.56},
        {"pts": [(15, 25), (14, 29), (14, 32)], "width": 3.2, "separate": True, "tone_bias": -0.04, "taper_pow": 0.54},
    ]
    paint_blade_rosette(rgba, blades, "leaf_blossom", s, seed=seed + 19, outline_col=OUTLINES["blossom"])
    return rgba
