"""Row 3, Asset 7: Tall Grass Tuft with Cattail Spike (64x62 native, refined after blind audit)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (64, 62)


def draw(
    size: float | int | None = None,
    seed: int = 307,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=32.0, cy=48.0, rx=26.5, ry=12.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.5, -2.0),
    )

    # Rich olive-to-dark-teal inner blades, gracefully outward/downward-curving sunlit outer blades
    blades = [
        # Deep shadowed rear blades
        {"pts": [(31, 48), (18, 28), (6, 31)],  "width": 2.4, "tone_bias": -0.14, "taper_pow": 0.85},
        {"pts": [(33, 48), (46, 28), (58, 32)], "width": 2.4, "tone_bias": -0.20, "taper_pow": 0.85},
        {"pts": [(31, 48), (20, 21), (10, 22)], "width": 2.6, "tone_bias": -0.02, "taper_pow": 0.85},
        {"pts": [(33, 48), (44, 20), (55, 22)], "width": 2.6, "tone_bias": -0.10, "taper_pow": 0.85},
        # Tall inner upright-arching blades framing the cattail spike
        {"pts": [(31, 48), (27, 23), (18, 13)], "width": 2.7, "tone_bias": 0.04,  "taper_pow": 0.82},
        {"pts": [(33, 48), (38, 19), (47, 13)], "width": 2.8, "tone_bias": 0.08,  "taper_pow": 0.82},
        {"pts": [(32, 48), (34, 28), (37, 17)], "width": 2.5, "tone_bias": -0.08, "taper_pow": 0.85},
        # Gracefully drooping outer sunlit front blades
        {"pts": [(30, 48), (18, 37), (9, 44)],  "width": 2.6, "tone_bias": 0.08,  "taper_pow": 0.80},
        {"pts": [(34, 48), (45, 37), (54, 45)], "width": 2.6, "tone_bias": 0.06,  "taper_pow": 0.80},
        {"pts": [(32, 49), (37, 39), (45, 43)], "width": 2.5, "tone_bias": 0.10,  "taper_pow": 0.82},
    ]
    paint_blade_rosette(
        rgba,
        blades,
        "leaf_apple",
        s,
        seed=seed + 13,
        outline_col=OUTLINES["apple"],
        cattail=((29.5, 43.0), (24.5, 9.0)),
    )
    return rgba
