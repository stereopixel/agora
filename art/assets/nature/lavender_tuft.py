"""Row 4, Asset 4: Lavender Tuft (70x62 native, using shared `_flora_parts`)."""

from __future__ import annotations

import numpy as np

from ._flora_parts import make_canvas_flora, paint_blade_rosette, paint_lavender_spikes
from ._tree_parts import OUTLINES, paint_grass_mound

DEFAULT_SIZE = (70, 62)


def draw(
    size: float | int | None = None,
    seed: int = 404,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=35.0, cy=48.0, rx=28.5, ry=13.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(7.0, -2.0),
    )

    # Lush blue-emerald upright foliage base supporting the lavender stalks
    blades = [
        {"pts": [(33, 47), (20, 36), (11, 31)], "width": 2.4, "tone_bias": -0.04, "taper_pow": 0.84},
        {"pts": [(37, 47), (50, 36), (59, 31)], "width": 2.4, "tone_bias": -0.10, "taper_pow": 0.84},
        {"pts": [(33, 47), (24, 33), (18, 22)], "width": 2.3, "tone_bias": 0.02,  "taper_pow": 0.84},
        {"pts": [(37, 47), (46, 33), (52, 22)], "width": 2.3, "tone_bias": -0.06, "taper_pow": 0.84},
        {"pts": [(34, 47), (31, 30), (28, 17)], "width": 2.3, "tone_bias": 0.06,  "taper_pow": 0.84},
        {"pts": [(36, 47), (39, 30), (42, 18)], "width": 2.3, "tone_bias": 0.00,  "taper_pow": 0.84},
        {"pts": [(31, 48), (21, 43), (14, 45)], "width": 2.4, "tone_bias": 0.06,  "taper_pow": 0.80},
        {"pts": [(39, 48), (49, 43), (56, 45)], "width": 2.4, "tone_bias": -0.04, "taper_pow": 0.80},
        {"pts": [(35, 48), (35, 38), (35, 28)], "width": 2.4, "tone_bias": 0.08,  "taper_pow": 0.82},
    ]
    paint_blade_rosette(rgba, blades, "leaf_apple", s, seed=seed + 19, outline_col=OUTLINES["apple"])

    # 6 iconic tiered violet-lilac lavender flower spikes fanning across the crown
    spikes = [
        ((15.0, 33.0), (10.0, 26.0), 3),
        ((22.0, 29.0), (18.0, 15.0), 4),
        ((31.0, 27.0), (29.0, 9.0),  5),
        ((41.0, 28.0), (43.0, 12.0), 4),
        ((49.0, 29.0), (53.0, 15.0), 4),
        ((53.0, 33.0), (59.0, 24.0), 3),
    ]
    paint_lavender_spikes(rgba, spikes, s, seed=seed + 23)
    return rgba
