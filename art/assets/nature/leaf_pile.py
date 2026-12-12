"""Row 6, Asset 6: Fallen Autumn Leaf Pile (60x39 native, reusing `_flora_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import paint_blade_rosette
from ._tree_parts import OUTLINES
from ._wood_parts import make_canvas_prop, paint_ground_shadow

DEFAULT_SIZE = (60, 39)


def draw(size: float | int | None = None, seed: int = 606, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(32.0, 25.0, 24.0, 10.5)], s)

    # Layered overlapping pointed autumn leaves fanned into a warm ochre-russet pile
    blades = [
        # Outer flat base leaves
        {"pts": [(30, 21), (16, 19), (5, 20)],  "width": 3.8, "separate": True, "tone_bias": -0.06, "taper_pow": 0.62},
        {"pts": [(30, 21), (44, 19), (55, 20)], "width": 3.8, "separate": True, "tone_bias": -0.14, "taper_pow": 0.62},
        {"pts": [(29, 20), (18, 14), (11, 12)], "width": 3.8, "separate": True, "tone_bias": -0.04, "taper_pow": 0.60},
        {"pts": [(31, 20), (42, 14), (49, 12)], "width": 3.8, "separate": True, "tone_bias": -0.12, "taper_pow": 0.60},
        {"pts": [(29, 22), (17, 25), (9, 27)],  "width": 3.8, "separate": True, "tone_bias": -0.02, "taper_pow": 0.60},
        {"pts": [(31, 22), (43, 25), (51, 27)], "width": 3.8, "separate": True, "tone_bias": -0.12, "taper_pow": 0.60},
        # Upper-center & lower-center leaves
        {"pts": [(29, 19), (25, 11), (22, 6)],  "width": 4.2, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.58},
        {"pts": [(31, 19), (35, 11), (38, 6)],  "width": 4.2, "separate": True, "tone_bias": 0.02,  "taper_pow": 0.58},
        {"pts": [(29, 22), (24, 29), (20, 34)], "width": 4.2, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.58},
        {"pts": [(31, 22), (36, 29), (40, 34)], "width": 4.2, "separate": True, "tone_bias": 0.00,  "taper_pow": 0.58},
        # Sunlit top center overlapping leaves
        {"pts": [(30, 20), (22, 19), (15, 22)], "width": 4.2, "separate": True, "tone_bias": 0.14,  "taper_pow": 0.58},
        {"pts": [(30, 20), (38, 19), (44, 22)], "width": 4.2, "separate": True, "tone_bias": 0.06,  "taper_pow": 0.58},
        {"pts": [(30, 19), (30, 13), (30, 8)],  "width": 3.8, "separate": True, "tone_bias": 0.14,  "taper_pow": 0.58},
    ]
    paint_blade_rosette(rgba, blades, "leaf_autumn", s, seed=seed + 13, outline_col=OUTLINES["bark"])
    return rgba
