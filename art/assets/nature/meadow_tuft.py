"""Row 4, Asset 6: Meadow Grass Tuft with Daisy (74x56 native, using shared `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._craft import stamp_pixel_sprite
from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (74, 56)

_MINI_DAISY = make_bush_flower(
    petal_hi=(254, 250, 240),
    petal_mid=(238, 234, 214),
    petal_sh=(196, 194, 174),
    center_hi=(246, 198, 72),
    center_lo=(194, 128, 42),
    kind="small",
)


def draw(
    size: float | int | None = None,
    seed: int = 406,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=37.0, cy=42.0, rx=31.0, ry=13.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(7.5, -2.0),
    )

    # Wide, dense scruffy meadow grass blades fanning outward
    blades = [
        {"pts": [(32, 42), (18, 30), (9, 25)],  "width": 2.0, "tone_bias": 0.04,  "taper_pow": 0.85},
        {"pts": [(42, 42), (56, 30), (65, 26)], "width": 2.0, "tone_bias": -0.06, "taper_pow": 0.85},
        {"pts": [(31, 43), (18, 36), (11, 35)], "width": 1.9, "tone_bias": 0.02,  "taper_pow": 0.84},
        {"pts": [(43, 43), (56, 36), (63, 35)], "width": 1.9, "tone_bias": -0.08, "taper_pow": 0.84},
        {"pts": [(33, 42), (25, 25), (20, 14)], "width": 2.1, "tone_bias": 0.12,  "taper_pow": 0.84},
        {"pts": [(41, 42), (49, 25), (55, 16)], "width": 2.1, "tone_bias": 0.02,  "taper_pow": 0.84},
        {"pts": [(35, 42), (31, 22), (28, 12)], "width": 2.2, "tone_bias": 0.14,  "taper_pow": 0.84},
        {"pts": [(39, 42), (43, 23), (46, 14)], "width": 2.1, "tone_bias": 0.06,  "taper_pow": 0.84},
        {"pts": [(37, 42), (37, 22), (37, 10)], "width": 2.2, "tone_bias": 0.10,  "taper_pow": 0.84},
        {"pts": [(34, 43), (27, 34), (22, 29)], "width": 2.0, "tone_bias": 0.08,  "taper_pow": 0.82},
        {"pts": [(40, 43), (47, 34), (52, 29)], "width": 2.0, "tone_bias": 0.02,  "taper_pow": 0.82},
        {"pts": [(36, 44), (35, 34), (34, 24)], "width": 2.0, "tone_bias": 0.04,  "taper_pow": 0.82},
    ]
    paint_blade_rosette(rgba, blades, "leaf_blossom", s, seed=seed + 31, outline_col=OUTLINES["blossom"])

    # Signature tiny white meadow daisy tucked on the lower-right
    sh, sw = _MINI_DAISY.shape[:2]
    stamp_pixel_sprite(rgba, _MINI_DAISY, 47.0 - sw * 0.5, 32.0 - sh * 0.5, s)
    return rgba
