"""Row 4, Asset 5: Cool Sage-Teal Clover/Leaf Patch (66x50 native, polished)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (66, 50)


def draw(
    size: float | int | None = None,
    seed: int = 405,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=33.0, cy=36.0, rx=27.5, ry=12.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.5, -2.0),
    )

    # Separated, narrower lanceolate sage-teal leaves (never a smooth starfish!)
    blades = [
        {"pts": [(32, 31), (26, 19), (22, 11)], "width": 3.0, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.65},
        {"pts": [(34, 31), (40, 18), (44, 10)], "width": 3.0, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.02,  "taper_pow": 0.65},
        {"pts": [(31, 32), (20, 21), (13, 19)], "width": 3.1, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.65},
        {"pts": [(35, 32), (46, 21), (53, 19)], "width": 3.1, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": -0.06, "taper_pow": 0.65},
        {"pts": [(31, 33), (20, 31), (13, 36)], "width": 3.2, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.06,  "taper_pow": 0.62},
        {"pts": [(35, 33), (46, 31), (53, 36)], "width": 3.2, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": -0.08, "taper_pow": 0.62},
        {"pts": [(33, 30), (33, 37), (33, 44)], "width": 3.2, "serrated": False, "separate": True, "tone_bias": 0.14, "taper_pow": 0.60},
    ]
    paint_blade_rosette(rgba, blades, "leaf_blue", s, seed=seed + 29, outline_col=OUTLINES["apple"])
    return rgba
