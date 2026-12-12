"""Row 7, Asset 2: Low Ground Weed A (51x36 native, reusing `_flora_parts` & `_tree_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (51, 36)


def draw(size: float | int | None = None, seed: int = 702, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=26.0, cy=25.0, rx=22.0, ry=9.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(5.0, -1.5),
    )

    blades = [
        {"pts": [(24, 21), (19, 12), (14, 7)],  "width": 3.5, "separate": True, "tone_bias": 0.10,  "taper_pow": 0.60},
        {"pts": [(26, 21), (31, 12), (34, 8)],  "width": 3.5, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.60},
        {"pts": [(23, 22), (14, 19), (7, 22)],  "width": 3.6, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.60},
        {"pts": [(27, 22), (36, 19), (42, 22)], "width": 3.6, "separate": True, "tone_bias": -0.04, "taper_pow": 0.60},
        {"pts": [(25, 22), (24, 27), (25, 32)], "width": 3.5, "separate": True, "tone_bias": 0.14,  "taper_pow": 0.58},
    ]
    paint_blade_rosette(rgba, blades, "leaf_blossom", s, seed=seed + 11, outline_col=OUTLINES["blossom"])
    return rgba
