"""Row 4, Asset 8: Low Flat-Fanned Star Rosette (62x46 native, polished)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (62, 46)


def draw(
    size: float | int | None = None,
    seed: int = 408,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=31.0, cy=33.0, rx=26.0, ry=11.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.0, -2.0),
    )

    # 8 distinct, separated flat-fanned leaves (zero starfish fusion!)
    blades = [
        {"pts": [(31, 25), (31, 15), (31, 8)],  "width": 3.2, "separate": True, "tone_bias": 0.12,  "taper_pow": 0.62},
        {"pts": [(30, 26), (22, 18), (15, 15)], "width": 3.1, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.62},
        {"pts": [(32, 26), (40, 18), (47, 15)], "width": 3.1, "separate": True, "tone_bias": 0.00,  "taper_pow": 0.62},
        {"pts": [(29, 27), (19, 26), (12, 28)], "width": 3.1, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.62},
        {"pts": [(33, 27), (43, 26), (50, 28)], "width": 3.1, "separate": True, "tone_bias": -0.08, "taper_pow": 0.62},
        {"pts": [(30, 27), (22, 32), (17, 36)], "width": 2.9, "separate": True, "tone_bias": 0.06,  "taper_pow": 0.62},
        {"pts": [(32, 27), (40, 32), (45, 36)], "width": 2.9, "separate": True, "tone_bias": -0.04, "taper_pow": 0.62},
        {"pts": [(31, 26), (31, 33), (31, 40)], "width": 3.2, "separate": True, "tone_bias": 0.14,  "taper_pow": 0.60},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 41, outline_col=OUTLINES["apple"])
    return rgba
