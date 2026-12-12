"""Row 1, Assets 2 & 3: Shared Broadleaf Forest / Autumn Tree (v2 `_craft.py` native 69x97).

In the reference sheet, `r01_c02` (Forest) and `r01_c03` (Autumn) share the exact same
ovoid flower-rosette tree geometry and differ only in foliage/bark palette. `autumn_tree.py`
delegates directly here with `palette="autumn"`.
"""

from __future__ import annotations

import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    CRAFT_PALETTES,
    paint_deciduous_crown,
    paint_gnarled_branch,
    paint_root_tufts,
    paint_tufted_meadow,
    paint_wood_contour,
)

DEFAULT_SIZE = (69, 97)

_SPECIES_CFG = {
    "forest": {
        "pal_key": "leaf_forest",
        "outline": "forest",
        "bark_weights": (0.35, 1.25, 0.60),
        "root_weights": (0.45, 1.05, 0.35),
        "tone_lift": 0,
    },
    "autumn": {
        "pal_key": "leaf_autumn",
        "outline": "autumn",
        "bark_weights": (0.78, 0.25, 0.45),
        "root_weights": (0.85, 0.20, 0.25),
        "tone_lift": 1,
    },
    "blue": {
        "pal_key": "leaf_blue",
        "outline": "blue",
        "bark_weights": (0.32, 0.85, 0.72),
        "root_weights": (0.42, 0.85, 0.45),
        "tone_lift": 0,
    },
}


def draw(
    size: float | int | None = None,
    seed: int = 22,
    ground: bool = True,
    shadow: bool = True,
    palette: str = "forest",
) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    cx, base_y = w * 0.48, h * 0.85
    cfg = _SPECIES_CFG[palette]
    lift = cfg["tone_lift"]

    # 1. Layered V-tuft isometric grass mound + stepped lavender shadow
    res = paint_tufted_meadow(
        w, h, cx, base_y + 2.2 * s, 22.5 * s, 11.4 * s, s, rng, ground=ground, shadow=shadow, shadow_dx=11.0
    )

    # 2. Stocky flared trunk with dark Y-fork tucked under the lower canopy arch
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    wood = np.zeros((h, w, 4), np.uint8)
    bw, mw, cw = cfg["bark_weights"]
    rw, rmw, rcw = cfg["root_weights"]

    for bpts in [
        [(cx - 0.5 * s, h * 0.70, 3.4 * s), (cx - 4.8 * s, h * 0.63, 2.4 * s), (cx - 8.2 * s, h * 0.59, 1.6 * s)],
        [(cx + 0.8 * s, h * 0.70, 3.3 * s), (cx + 5.0 * s, h * 0.64, 2.4 * s), (cx + 8.5 * s, h * 0.59, 1.6 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, bpts, s, rng, bw * 0.7, mw * 0.4, cw, knobby=0.09, dark_bias=0.36, fissure_w=0.60)

    for rc in [
        [(cx - 2.4 * s, base_y - 3.2 * s, 3.3 * s), (cx - 8.0 * s, base_y + 0.5 * s, 2.2 * s), (cx - 12.2 * s, base_y + 1.5 * s, 1.0 * s)],
        [(cx - 0.8 * s, base_y - 2.4 * s, 3.3 * s), (cx - 4.4 * s, base_y + 2.4 * s, 2.2 * s), (cx - 7.0 * s, base_y + 5.4 * s, 0.9 * s)],
        [(cx + 0.5 * s, base_y - 2.0 * s, 3.2 * s), (cx + 0.4 * s, base_y + 3.0 * s, 2.1 * s), (cx + 0.6 * s, base_y + 6.2 * s, 0.9 * s)],
        [(cx + 2.4 * s, base_y - 2.6 * s, 3.2 * s), (cx + 6.8 * s, base_y + 1.3 * s, 2.2 * s), (cx + 10.8 * s, base_y + 2.4 * s, 0.9 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, rc, s, rng, rw, rmw, rcw, knobby=0.10, dark_bias=0.08, fissure_w=0.55)

    trunk = [
        (cx + 0.0 * s, h * 0.61, 4.0 * s),
        (cx - 0.2 * s, h * 0.71, 4.6 * s),
        (cx - 0.2 * s, h * 0.79, 5.4 * s),
        (cx - 0.2 * s, base_y, 6.2 * s),
    ]
    paint_gnarled_branch(wood, xx, yy, trunk, s, rng, bw, mw, cw, knobby=0.10, dark_bias=0.12, fissure_w=0.90)

    canopy_ao = (yy < h * 0.74) & (wood[..., 3] > 128)
    if canopy_ao.any():
        ao_f = np.clip((h * 0.74 - yy[canopy_ao]) / (9.5 * s), 0.0, 1.0)
        wood[canopy_ao, :3] = (wood[canopy_ao, :3].astype(np.float32) * (1.0 - 0.44 * ao_f[:, None])).astype(np.uint8)
    res = composite_over(res, paint_wood_contour(wood, max_y=base_y - 1.2 * s))

    # 3. Scalloped ovoid canopy: sunlit upper puffs -> emerald/amber mid -> cool teal/plum underside
    pal = CRAFT_PALETTES[cfg["pal_key"]]

    def _t(v: int) -> int:
        return int(np.clip(v + lift, 1, len(pal) - 1))

    hull_blobs = [
        # Lower shaded skirt puffs
        (cx - 14.0 * s, h * 0.63, 7.8 * s, 5.8 * s, _t(2)),
        (cx + 14.0 * s, h * 0.63, 7.8 * s, 5.8 * s, _t(2)),
        (cx - 20.5 * s, h * 0.54, 8.2 * s, 7.6 * s, _t(2)),
        (cx + 20.5 * s, h * 0.55, 8.2 * s, 7.6 * s, _t(2)),
        # Mid-crown puffs
        (cx - 18.8 * s, h * 0.42, 8.5 * s, 8.2 * s, _t(3)),
        (cx + 18.8 * s, h * 0.43, 8.5 * s, 8.2 * s, _t(3)),
        (cx - 14.8 * s, h * 0.30, 8.6 * s, 8.0 * s, _t(4)),
        (cx + 14.8 * s, h * 0.31, 8.6 * s, 8.0 * s, _t(4)),
        (cx - 0.5 * s, h * 0.42, 16.0 * s, 12.2 * s, _t(4)),
        # Fluffy upper shoulders & pointed crown puffs
        (cx - 10.5 * s, h * 0.20, 7.6 * s, 7.0 * s, _t(5)),
        (cx + 10.2 * s, h * 0.21, 7.6 * s, 7.0 * s, _t(5)),
        (cx - 0.5 * s, h * 0.11, 7.8 * s, 7.0 * s, _t(6)),
    ]

    rosettes = [
        # Lower & outer scalloped rim flower-rosettes
        (cx - 15.2 * s, h * 0.64, _t(3), 1.00, 3),
        (cx + 15.0 * s, h * 0.64, _t(3), 1.00, 2),
        (cx - 21.8 * s, h * 0.55, _t(3), 1.04, 2),
        (cx + 21.8 * s, h * 0.56, _t(3), 1.04, 3),
        (cx - 20.2 * s, h * 0.43, _t(4), 1.06, 1),
        (cx + 20.2 * s, h * 0.44, _t(4), 1.06, 2),
        (cx - 16.8 * s, h * 0.32, _t(5), 1.06, 3),
        (cx + 16.8 * s, h * 0.33, _t(5), 1.06, 1),
        (cx - 12.2 * s, h * 0.21, _t(6), 1.06, 2),
        (cx + 12.0 * s, h * 0.22, _t(5), 1.06, 3),
        (cx - 7.8 * s, h * 0.13, _t(6), 1.04, 3),
        (cx + 7.5 * s, h * 0.14, _t(6), 1.04, 2),
        (cx - 9.0 * s, h * 0.63, _t(4), 1.00, 3),
        (cx + 9.2 * s, h * 0.63, _t(4), 1.00, 1),
        # Mid-body overlapping flower clusters
        (cx - 15.5 * s, h * 0.54, _t(5), 1.10, 0),
        (cx + 15.5 * s, h * 0.54, _t(5), 1.10, 1),
        (cx - 14.2 * s, h * 0.42, _t(6), 1.12, 0),
        (cx + 14.2 * s, h * 0.42, _t(6), 1.12, 2),
        (cx - 11.2 * s, h * 0.30, _t(6), 1.12, 1),
        (cx + 11.2 * s, h * 0.31, _t(6), 1.12, 0),
        (cx - 1.5 * s, h * 0.56, _t(5), 1.06, 2),
        (cx + 10.2 * s, h * 0.48, _t(6), 1.10, 3),
        (cx - 10.5 * s, h * 0.48, _t(6), 1.10, 1),
        # Prominent sunlit front flower-rosettes
        (cx - 8.2 * s, h * 0.54, _t(7), 1.14, 0),
        (cx + 7.2 * s, h * 0.53, _t(7), 1.16, 1),
        (cx - 13.8 * s, h * 0.47, _t(7), 1.12, 0),
        (cx + 13.5 * s, h * 0.47, _t(7), 1.12, 2),
        (cx - 3.0 * s, h * 0.42, _t(8), 1.22, 0),
        (cx + 8.5 * s, h * 0.37, _t(7), 1.15, 1),
        (cx - 10.8 * s, h * 0.35, _t(7), 1.14, 0),
        (cx - 5.0 * s, h * 0.27, _t(8), 1.20, 0),
        (cx + 5.2 * s, h * 0.26, _t(8), 1.16, 1),
        (cx - 8.5 * s, h * 0.19, _t(8), 1.12, 2),
        (cx + 7.5 * s, h * 0.19, _t(7), 1.10, 1),
        (cx - 0.5 * s, h * 0.19, _t(8), 1.18, 0),
        (cx - 0.5 * s, h * 0.10, _t(8), 1.22, 1),
    ]

    crown = paint_deciduous_crown(w, h, s, rng, pal, cfg["outline"], hull_blobs, rosettes)
    res = composite_over(res, crown)

    # 4. Foreground grass tufts climbing the root clefts
    if ground:
        paint_root_tufts(
            res, cx, base_y,
            [(-9.8, 1.8, 4), (-6.2, 3.6, 5), (-2.6, 4.6, 5), (0.8, 5.2, 4), (4.5, 4.2, 5), (8.0, 2.8, 4)],
            s,
        )
    return res
