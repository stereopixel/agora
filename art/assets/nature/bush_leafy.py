"""Row 3, Asset 3: Layered Leafy Bush (66x62 native, refined after blind critical audit)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_bark_assembly, paint_grass_mound

DEFAULT_SIZE = (66, 62)


def draw(
    size: float | int | None = None,
    seed: int = 303,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=33.0, cy=48.0, rx=27.5, ry=13.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(7.0, -2.0),
    )

    # Dark recessed woody stem tucked deep in the lower shadow crevice (NO bright splayed roots!)
    stem_segs = [
        ([(33.0, 48.0), (33.0, 39.0), (33.0, 31.0)], [3.6, 3.2, 2.4]),
    ]
    paint_bark_assembly(
        rgba, stem_segs, "bark_warm", s, seed=seed + 11,
        canopy_shadow_y=54.0, root_embed_y=45.0, root_moss_tint=0.0,
        outline_col=OUTLINES["bark"],
    )

    # Lower, wider mass of 14 sharper, overlapping pointed leaves layered front-to-back
    blades = [
        # Deep rear shadowed leaves
        {"pts": [(32, 34), (16, 26), (5, 38)],  "width": 3.8, "serrated": True, "pinnae": 4.0, "tone_bias": -0.26, "taper_pow": 0.68},
        {"pts": [(34, 34), (50, 26), (61, 38)], "width": 3.8, "serrated": True, "pinnae": 4.0, "tone_bias": -0.32, "taper_pow": 0.68},
        {"pts": [(31, 37), (15, 36), (6, 45)],  "width": 3.6, "serrated": True, "pinnae": 4.0, "tone_bias": -0.28, "taper_pow": 0.70},
        {"pts": [(35, 37), (51, 36), (60, 45)], "width": 3.6, "serrated": True, "pinnae": 4.0, "tone_bias": -0.34, "taper_pow": 0.70},
        # Mid-layer fanning leaves
        {"pts": [(32, 31), (18, 20), (8, 28)],  "width": 3.7, "serrated": True, "pinnae": 4.0, "tone_bias": -0.06, "taper_pow": 0.65},
        {"pts": [(34, 31), (48, 20), (58, 28)], "width": 3.7, "serrated": True, "pinnae": 4.0, "tone_bias": -0.16, "taper_pow": 0.65},
        {"pts": [(32, 30), (22, 16), (14, 17)], "width": 3.5, "serrated": True, "pinnae": 3.5, "tone_bias": 0.06,  "taper_pow": 0.64},
        {"pts": [(34, 30), (44, 16), (52, 17)], "width": 3.5, "serrated": True, "pinnae": 3.5, "tone_bias": -0.04, "taper_pow": 0.64},
        # Sunlit top-center crown leaves
        {"pts": [(32, 29), (27, 17), (23, 11)], "width": 3.4, "serrated": True, "pinnae": 3.5, "tone_bias": 0.14,  "taper_pow": 0.62},
        {"pts": [(34, 29), (39, 17), (43, 12)], "width": 3.4, "serrated": True, "pinnae": 3.5, "tone_bias": 0.06,  "taper_pow": 0.62},
        {"pts": [(33, 28), (33, 17), (33, 10)], "width": 3.6, "serrated": True, "pinnae": 3.5, "tone_bias": 0.16,  "taper_pow": 0.60},
        # Front-overlapping pointed leaves framing the recessed dark stem
        {"pts": [(31, 32), (21, 33), (14, 44)], "width": 3.6, "serrated": True, "pinnae": 4.0, "tone_bias": 0.04,  "taper_pow": 0.65},
        {"pts": [(35, 32), (45, 33), (52, 44)], "width": 3.6, "serrated": True, "pinnae": 4.0, "tone_bias": -0.08, "taper_pow": 0.65},
        {"pts": [(33, 31), (28, 38), (22, 46)], "width": 3.5, "serrated": True, "pinnae": 3.5, "tone_bias": 0.08,  "taper_pow": 0.64},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 23, outline_col=OUTLINES["apple"])
    return rgba
