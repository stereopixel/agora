"""Row 4, Asset 3: Flowering White-Tipped Herb Sprout (64x56 native, polished)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (64, 56)


def draw(
    size: float | int | None = None,
    seed: int = 403,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=32.0, cy=42.0, rx=26.5, ry=12.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(6.5, -2.0),
    )

    # Compact radiating rosette of separated sage/olive herb leaves
    blades = [
        {"pts": [(31, 41), (18, 25), (10, 19)], "width": 3.1, "serrated": True, "pinnae": 4.0, "separate": True, "tone_bias": 0.04,  "taper_pow": 0.65},
        {"pts": [(33, 41), (46, 25), (54, 19)], "width": 3.1, "serrated": True, "pinnae": 4.0, "separate": True, "tone_bias": -0.02, "taper_pow": 0.65},
        {"pts": [(31, 41), (17, 32), (8, 32)],  "width": 3.0, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.02,  "taper_pow": 0.65},
        {"pts": [(33, 41), (47, 32), (56, 32)], "width": 3.0, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": -0.06, "taper_pow": 0.65},
        {"pts": [(32, 40), (31, 22), (31, 10)], "width": 3.2, "serrated": True, "pinnae": 4.0, "separate": True, "tone_bias": 0.12,  "taper_pow": 0.62},
        {"pts": [(32, 41), (24, 24), (20, 15)], "width": 2.9, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.08,  "taper_pow": 0.64},
        {"pts": [(32, 41), (40, 24), (44, 15)], "width": 2.9, "serrated": True, "pinnae": 3.5, "separate": True, "tone_bias": 0.02,  "taper_pow": 0.64},
        {"pts": [(32, 38), (32, 43), (32, 49)], "width": 3.2, "serrated": False, "separate": True, "tone_bias": 0.14, "taper_pow": 0.58},
    ]
    paint_blade_rosette(rgba, blades, "leaf_blossom", s, seed=seed + 17, outline_col=OUTLINES["blossom"])

    # Soft mottled cream-white herb blossom frosting woven directly into the upper leaf tips
    H, W = rgba.shape[:2]
    rng = np.random.default_rng(seed + 99)
    tip_zones = [(31, 14, 4.0), (15, 21, 4.2), (49, 21, 4.2), (16, 31, 3.6), (47, 31, 3.6)]
    for cx, cy, rad in tip_zones:
        for _ in range(12):
            px = int(round((cx + rng.uniform(-rad, rad)) * s))
            py = int(round((cy + rng.uniform(-rad * 0.7, rad * 0.7)) * s))
            if 0 <= px < W and 0 <= py < H and rgba[py, px, 3] > 128:
                # Only frost bright/mid leaf pixels (don't overwrite dark outline!)
                if int(rgba[py, px, 1]) > 95:
                    rgba[py, px, :3] = (250, 246, 232) if rng.random() > 0.35 else (232, 228, 198)
    return rgba
