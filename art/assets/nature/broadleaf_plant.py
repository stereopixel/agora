"""Row 4, Asset 7: Broadleaf Plantain/Hosta Rosette (66x54 native, polished)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (66, 54)


def draw(
    size: float | int | None = None,
    seed: int = 407,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=33.0, cy=39.0, rx=27.5, ry=13.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.5, -2.0),
    )

    # 6 distinct, separated broad-oval plantain leaves with crisp dark-teal leaf boundaries & sunlit midribs
    blades = [
        {"pts": [(32, 31), (28, 17), (24, 9)],  "width": 4.0, "separate": True, "tone_bias": 0.12,  "taper_pow": 0.60},
        {"pts": [(34, 31), (39, 18), (44, 10)], "width": 4.0, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.60},
        {"pts": [(31, 31), (19, 24), (9, 23)],  "width": 4.1, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.60},
        {"pts": [(35, 31), (47, 24), (57, 24)], "width": 4.1, "separate": True, "tone_bias": -0.06, "taper_pow": 0.60},
        {"pts": [(31, 30), (24, 37), (19, 45)], "width": 3.9, "separate": True, "tone_bias": 0.14,  "taper_pow": 0.58},
        {"pts": [(35, 30), (42, 37), (47, 45)], "width": 3.9, "separate": True, "tone_bias": 0.06,  "taper_pow": 0.58},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 37, outline_col=OUTLINES["apple"])
    return rgba
