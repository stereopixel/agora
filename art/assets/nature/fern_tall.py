"""Row 3, Asset 9: Tall Dense Fern Rosette (68x72 native, refined after blind audit)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (68, 72)


def draw(
    size: float | int | None = None,
    seed: int = 309,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=34.0, cy=56.0, rx=28.0, ry=13.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(7.0, -2.0),
    )

    # Dense towering fern rosette: filled central upright crown + tiered arching-downward side fronds
    blades = [
        # Central tall upright-arching crown fronds (fills the top center cleanly — NO hollow V-horns!)
        {"pts": [(34, 51), (33, 24), (30, 8)],  "width": 3.6, "serrated": True, "pinnae": 6.5, "tone_bias": -0.06, "taper_pow": 0.72},
        {"pts": [(33, 51), (26, 18), (18, 8)],  "width": 3.8, "serrated": True, "pinnae": 6.5, "tone_bias": 0.08,  "taper_pow": 0.72},
        {"pts": [(35, 51), (42, 18), (50, 9)],  "width": 3.8, "serrated": True, "pinnae": 6.5, "tone_bias": 0.02,  "taper_pow": 0.72},
        # Upper-mid arching & drooping tier
        {"pts": [(32, 51), (18, 22), (7, 29)],  "width": 3.8, "serrated": True, "pinnae": 6.0, "tone_bias": 0.04,  "taper_pow": 0.70},
        {"pts": [(36, 51), (50, 22), (61, 29)], "width": 3.8, "serrated": True, "pinnae": 6.0, "tone_bias": -0.06, "taper_pow": 0.70},
        # Mid-lower sweeping & drooping tier
        {"pts": [(32, 52), (15, 34), (5, 45)],  "width": 3.9, "serrated": True, "pinnae": 6.0, "tone_bias": -0.02, "taper_pow": 0.68},
        {"pts": [(36, 52), (53, 34), (63, 45)], "width": 3.9, "serrated": True, "pinnae": 6.0, "tone_bias": -0.12, "taper_pow": 0.68},
        # Lower flanking tier
        {"pts": [(31, 53), (18, 45), (9, 56)],  "width": 3.5, "serrated": True, "pinnae": 5.5, "tone_bias": -0.08, "taper_pow": 0.68},
        {"pts": [(37, 53), (50, 45), (59, 56)], "width": 3.5, "serrated": True, "pinnae": 5.5, "tone_bias": -0.16, "taper_pow": 0.68},
        # Sunlit mid-front fanning leaves + prominent center diamond frond
        {"pts": [(32, 48), (22, 40), (15, 48)], "width": 3.4, "serrated": True, "pinnae": 4.5, "tone_bias": 0.08,  "taper_pow": 0.64},
        {"pts": [(36, 48), (46, 40), (53, 48)], "width": 3.4, "serrated": True, "pinnae": 4.5, "tone_bias": -0.02, "taper_pow": 0.64},
        {"pts": [(34, 43), (34, 52), (34, 62)], "width": 4.4, "serrated": False, "tone_bias": 0.16, "taper_pow": 0.56},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 23, outline_col=OUTLINES["apple"])
    return rgba
