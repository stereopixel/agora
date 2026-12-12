"""Row 4, Asset 2: Mixed Wildflowers (64x60 native, reusing `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._craft import stamp_pixel_sprite
from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (64, 60)

_YELLOW_FL = make_bush_flower(
    petal_hi=(254, 232, 114),
    petal_mid=(242, 192, 68),
    petal_sh=(198, 138, 44),
    center_hi=(252, 244, 186),
    center_lo=(186, 102, 38),
    kind="med",
)
_YELLOW_SM = make_bush_flower(
    petal_hi=(254, 232, 114),
    petal_mid=(242, 192, 68),
    petal_sh=(198, 138, 44),
    center_hi=(252, 244, 186),
    center_lo=(186, 102, 38),
    kind="small",
)
_BLUE_FL = make_bush_flower(
    petal_hi=(162, 206, 250),
    petal_mid=(106, 152, 224),
    petal_sh=(64, 98, 174),
    center_hi=(250, 218, 86),
    center_lo=(206, 146, 44),
    kind="med",
)


def draw(
    size: float | int | None = None,
    seed: int = 402,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=32.0, cy=46.0, rx=26.5, ry=12.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.5, -2.0),
    )

    # Slender upright wildflower stems & basal grass leaves
    blades = [
        {"pts": [(30, 46), (20, 35), (12, 29)], "width": 2.2, "tone_bias": -0.04, "taper_pow": 0.85},
        {"pts": [(34, 46), (44, 34), (52, 28)], "width": 2.2, "tone_bias": -0.10, "taper_pow": 0.85},
        {"pts": [(30, 46), (24, 29), (20, 17)], "width": 2.0, "tone_bias": 0.02,  "taper_pow": 0.85},
        {"pts": [(32, 46), (32, 26), (32, 11)], "width": 2.1, "tone_bias": 0.04,  "taper_pow": 0.85},
        {"pts": [(34, 46), (40, 28), (44, 18)], "width": 2.0, "tone_bias": -0.02, "taper_pow": 0.85},
        {"pts": [(29, 47), (22, 40), (15, 42)], "width": 2.2, "tone_bias": 0.06,  "taper_pow": 0.80},
        {"pts": [(35, 47), (42, 40), (48, 42)], "width": 2.2, "tone_bias": -0.02, "taper_pow": 0.80},
        {"pts": [(32, 47), (34, 38), (38, 30)], "width": 2.0, "tone_bias": 0.08,  "taper_pow": 0.82},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 13, outline_col=OUTLINES["apple"])

    # Mixed yellow buttercups + vivid cornflower-blue wildflowers
    for fx, fy, sp, flip in [
        (32.0, 11.0, _YELLOW_FL, False),
        (19.0, 17.0, _YELLOW_FL, True),
        (44.0, 18.0, _YELLOW_FL, False),
        (51.0, 27.0, _YELLOW_SM, True),
        (24.0, 29.0, _BLUE_FL, False),
        (39.0, 31.0, _BLUE_FL, True),
        (13.0, 29.0, _YELLOW_SM, False),
    ]:
        sh, sw = sp.shape[:2]
        stamp_pixel_sprite(rgba, sp, fx - sw * 0.5, fy - sh * 0.5, s, flip_x=flip)
    return rgba
