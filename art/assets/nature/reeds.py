"""Row 4, Asset 1: Upright Reeds Clump (68x62 native, using shared `_flora_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (68, 62)


def draw(
    size: float | int | None = None,
    seed: int = 401,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=34.0, cy=48.0, rx=28.0, ry=13.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.5, -2.0),
    )

    # 13 slender tall upright-fanned emerald/olive reed blades
    blades = [
        # Outer sweeping reeds
        {"pts": [(29, 47), (19, 32), (10, 22)], "width": 2.1, "tone_bias": 0.02,  "taper_pow": 0.85},
        {"pts": [(39, 47), (49, 32), (58, 23)], "width": 2.1, "tone_bias": -0.08, "taper_pow": 0.85},
        {"pts": [(28, 48), (17, 39), (9, 33)],  "width": 2.0, "tone_bias": 0.04,  "taper_pow": 0.85},
        {"pts": [(40, 48), (51, 39), (59, 34)], "width": 2.0, "tone_bias": -0.10, "taper_pow": 0.85},
        # Mid-tall upright reeds
        {"pts": [(30, 47), (24, 27), (18, 13)], "width": 2.2, "tone_bias": 0.08,  "taper_pow": 0.85},
        {"pts": [(38, 47), (44, 27), (51, 14)], "width": 2.2, "tone_bias": -0.02, "taper_pow": 0.85},
        {"pts": [(32, 48), (28, 24), (24, 9)],  "width": 2.3, "tone_bias": 0.12,  "taper_pow": 0.84},
        {"pts": [(36, 48), (40, 24), (44, 10)], "width": 2.3, "tone_bias": 0.02,  "taper_pow": 0.84},
        # Tallest central upright reeds
        {"pts": [(33, 48), (32, 24), (29, 6)],  "width": 2.4, "tone_bias": 0.14,  "taper_pow": 0.84},
        {"pts": [(35, 48), (37, 25), (39, 9)],  "width": 2.3, "tone_bias": 0.06,  "taper_pow": 0.84},
        # Front shorter blades for depth
        {"pts": [(30, 49), (23, 40), (17, 36)], "width": 2.0, "tone_bias": 0.08,  "taper_pow": 0.82},
        {"pts": [(38, 49), (44, 38), (47, 29)], "width": 2.1, "tone_bias": 0.12,  "taper_pow": 0.82},
        {"pts": [(34, 49), (34, 36), (34, 24)], "width": 2.1, "tone_bias": 0.04,  "taper_pow": 0.84},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 11, outline_col=OUTLINES["apple"])
    return rgba
