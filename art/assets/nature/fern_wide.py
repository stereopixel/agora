"""Row 3, Asset 8: Wide Fountain Fern Rosette (68x64 native, refined after blind audit)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (68, 64)


def draw(
    size: float | int | None = None,
    seed: int = 308,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=34.0, cy=49.0, rx=28.0, ry=13.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(7.0, -2.0),
    )

    # Lush fountain silhouette arching OUTWARD and DOWNWARD with deep dark-teal shadow core
    blades = [
        # Rear tall arching crown fronds curving gently outward at tips
        {"pts": [(33, 46), (27, 17), (17, 11)], "width": 3.6, "serrated": True, "pinnae": 6.0, "tone_bias": -0.02, "taper_pow": 0.72},
        {"pts": [(35, 46), (41, 18), (50, 14)], "width": 3.6, "serrated": True, "pinnae": 6.0, "tone_bias": -0.10, "taper_pow": 0.72},
        {"pts": [(34, 46), (34, 21), (32, 13)], "width": 3.4, "serrated": True, "pinnae": 5.5, "tone_bias": -0.14, "taper_pow": 0.74},
        # Mid-upper fountain fronds arching UP then DROOPING downward at tips!
        {"pts": [(32, 46), (17, 18), (6, 29)],  "width": 3.8, "serrated": True, "pinnae": 6.0, "tone_bias": 0.02,  "taper_pow": 0.70},
        {"pts": [(36, 46), (51, 18), (62, 28)], "width": 3.8, "serrated": True, "pinnae": 6.0, "tone_bias": -0.08, "taper_pow": 0.70},
        # Mid-lower sweeping & drooping wide fronds
        {"pts": [(32, 47), (15, 29), (4, 42)],  "width": 4.0, "serrated": True, "pinnae": 5.5, "tone_bias": -0.04, "taper_pow": 0.68},
        {"pts": [(36, 47), (53, 29), (64, 41)], "width": 4.0, "serrated": True, "pinnae": 5.5, "tone_bias": -0.14, "taper_pow": 0.68},
        # Lower-front drooping flanking fronds
        {"pts": [(31, 47), (19, 39), (10, 51)], "width": 3.6, "serrated": True, "pinnae": 5.0, "tone_bias": -0.08, "taper_pow": 0.68},
        {"pts": [(37, 47), (49, 39), (58, 51)], "width": 3.6, "serrated": True, "pinnae": 5.0, "tone_bias": -0.16, "taper_pow": 0.68},
        # Prominent sunlit front-center arching-downward frond
        {"pts": [(34, 41), (35, 47), (35, 56)], "width": 4.0, "serrated": False, "tone_bias": 0.14, "taper_pow": 0.56},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 17, outline_col=OUTLINES["apple"])
    return rgba
