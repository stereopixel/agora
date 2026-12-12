"""Row 4, Asset 9: Small Ground-Hugging Sprout/Fern (56x42 native, polished)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (56, 42)


def draw(
    size: float | int | None = None,
    seed: int = 409,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=28.0, cy=30.0, rx=23.0, ry=10.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(5.5, -1.5),
    )

    # 5 distinct, separated ground-hugging sprout leaves
    blades = [
        {"pts": [(28, 24), (29, 15), (31, 8)],  "width": 3.1, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.62},
        {"pts": [(27, 25), (18, 19), (11, 18)], "width": 3.1, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.62},
        {"pts": [(29, 25), (38, 19), (45, 18)], "width": 3.1, "separate": True, "tone_bias": -0.06, "taper_pow": 0.62},
        {"pts": [(27, 26), (20, 29), (14, 34)], "width": 3.0, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.62},
        {"pts": [(29, 26), (36, 29), (42, 34)], "width": 3.0, "separate": True, "tone_bias": -0.04, "taper_pow": 0.62},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 43, outline_col=OUTLINES["apple"])
    return rgba
