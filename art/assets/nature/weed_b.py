"""Row 7, Asset 3: Low Ground Weed B (51x38 native, reusing `_flora_parts` & `_tree_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (51, 38)


def draw(size: float | int | None = None, seed: int = 703, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=26.0, cy=26.0, rx=22.0, ry=10.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(5.0, -1.5),
    )

    blades = [
        {"pts": [(26, 22), (29, 13), (31, 7)],  "width": 3.4, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.62},
        {"pts": [(25, 22), (18, 15), (12, 13)], "width": 3.4, "separate": True, "tone_bias": 0.06,  "taper_pow": 0.62},
        {"pts": [(27, 23), (36, 17), (43, 18)], "width": 3.4, "separate": True, "tone_bias": -0.06, "taper_pow": 0.62},
        {"pts": [(24, 24), (16, 25), (11, 29)], "width": 3.3, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.60},
        {"pts": [(28, 24), (35, 25), (41, 29)], "width": 3.3, "separate": True, "tone_bias": -0.04, "taper_pow": 0.60},
        {"pts": [(26, 24), (26, 29), (26, 34)], "width": 3.2, "separate": True, "tone_bias": 0.12,  "taper_pow": 0.60},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 17, outline_col=OUTLINES["apple"])
    return rgba
