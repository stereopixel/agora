"""Row 1, Asset 1: Sunlit Oak Tree (v2 `_craft.py` native 69x97).

Calibrated from 8x `oak_sections.png`: sunlit scalloped puff base (vibrant mid-green on top,
cool teal only on lower underside) shingled with velvety 5-to-6-petal flower leaf rosettes.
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


def draw(size: float | int | None = None, seed: int = 11, ground: bool = True, shadow: bool = True) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    cx, base_y = w * 0.48, h * 0.84

    # 1. Layered V-tuft isometric grass mound + stepped lavender shadow
    res = paint_tufted_meadow(
        w, h, cx, base_y + 2.2 * s, 23.0 * s, 11.6 * s, s, rng, ground=ground, shadow=shadow, shadow_dx=11.5
    )

    # 2. Stocky grooved chestnut trunk flaring smoothly into 4 strong roots under canopy arch
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    wood = np.zeros((h, w, 4), np.uint8)
    for bpts in [
        [(cx - 0.8 * s, h * 0.68, 3.8 * s), (cx - 5.5 * s, h * 0.62, 2.9 * s), (cx - 9.0 * s, h * 0.57, 1.9 * s)],
        [(cx + 1.0 * s, h * 0.68, 3.7 * s), (cx + 5.8 * s, h * 0.63, 2.8 * s), (cx + 9.5 * s, h * 0.57, 1.9 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, bpts, s, rng, 0.55, 0.10, 0.50, knobby=0.10, dark_bias=0.30, fissure_w=0.65)

    for rc in [
        [(cx - 2.8 * s, base_y - 4.0 * s, 3.8 * s), (cx - 8.5 * s, base_y + 0.4 * s, 2.5 * s), (cx - 13.0 * s, base_y + 1.6 * s, 1.1 * s)],
        [(cx - 1.2 * s, base_y - 2.8 * s, 3.7 * s), (cx - 5.2 * s, base_y + 2.4 * s, 2.5 * s), (cx - 8.4 * s, base_y + 5.6 * s, 1.0 * s)],
        [(cx + 1.2 * s, base_y - 2.6 * s, 3.6 * s), (cx + 3.2 * s, base_y + 2.8 * s, 2.4 * s), (cx + 4.8 * s, base_y + 6.4 * s, 1.0 * s)],
        [(cx + 2.8 * s, base_y - 3.0 * s, 3.5 * s), (cx + 7.5 * s, base_y + 1.4 * s, 2.4 * s), (cx + 11.4 * s, base_y + 3.0 * s, 1.0 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, rc, s, rng, 0.95, 0.15, 0.08, knobby=0.11, dark_bias=0.04, fissure_w=0.65)

    trunk = [
        (cx + 0.2 * s, h * 0.58, 4.6 * s),
        (cx + 0.0 * s, h * 0.69, 5.1 * s),
        (cx - 0.2 * s, h * 0.77, 6.0 * s),
        (cx - 0.2 * s, base_y, 6.8 * s),
    ]
    paint_gnarled_branch(wood, xx, yy, trunk, s, rng, 0.95, 0.15, 0.25, knobby=0.12, dark_bias=0.06, fissure_w=0.95)

    canopy_ao = (yy < h * 0.71) & (wood[..., 3] > 128)
    if canopy_ao.any():
        ao_f = np.clip((h * 0.71 - yy[canopy_ao]) / (9.5 * s), 0.0, 1.0)
        wood[canopy_ao, :3] = (wood[canopy_ao, :3].astype(np.float32) * (1.0 - 0.38 * ao_f[:, None])).astype(np.uint8)
    res = composite_over(res, paint_wood_contour(wood, max_y=base_y - 1.2 * s))

    # 3. Scalloped multi-puff oak canopy: sunlit mid-green upper volume + cool teal lower underside
    pal = CRAFT_PALETTES["leaf_oak"]
    hull_blobs = [
        # Lower shaded skirt puffs (painted first so upper sunlit puffs overlap them)
        (cx - 15.5 * s, h * 0.56, 8.8 * s, 6.8 * s, 3),
        (cx + 15.0 * s, h * 0.56, 8.8 * s, 6.8 * s, 3),
        (cx - 21.8 * s, h * 0.48, 8.2 * s, 7.6 * s, 3),
        (cx + 21.5 * s, h * 0.49, 8.2 * s, 7.6 * s, 3),
        (cx - 5.5 * s, h * 0.55, 7.2 * s, 5.5 * s, 2),
        (cx + 6.5 * s, h * 0.56, 7.5 * s, 5.8 * s, 3),
        # Mid-crown lush puffs
        (cx - 21.0 * s, h * 0.38, 8.8 * s, 8.2 * s, 4),
        (cx + 20.5 * s, h * 0.39, 8.8 * s, 8.2 * s, 4),
        (cx - 14.5 * s, h * 0.26, 9.2 * s, 8.2 * s, 5),
        (cx + 14.2 * s, h * 0.27, 9.2 * s, 8.2 * s, 4),
        (cx - 0.5 * s, h * 0.38, 17.0 * s, 12.5 * s, 5),
        # Distinct fluffy upper crown puffs (NO smooth bowl-cut oval!)
        (cx - 9.8 * s, h * 0.16, 7.5 * s, 6.8 * s, 6),
        (cx + 9.2 * s, h * 0.17, 7.5 * s, 6.8 * s, 5),
        (cx - 0.8 * s, h * 0.11, 8.2 * s, 7.2 * s, 7),
    ]

    # 36 velvety overlapping flower-like leaf rosettes (matching oak_sections.png Left)
    rosettes = [
        # Lower skirt & outer shaded edge rosettes
        (cx - 17.5 * s, h * 0.58, 4, 1.00, 3),
        (cx + 16.5 * s, h * 0.58, 4, 1.00, 2),
        (cx - 23.0 * s, h * 0.49, 4, 1.04, 2),
        (cx + 22.8 * s, h * 0.50, 4, 1.04, 3),
        (cx - 6.0 * s, h * 0.55, 4, 1.02, 2),
        (cx + 19.5 * s, h * 0.43, 5, 1.06, 1),
        (cx - 21.2 * s, h * 0.38, 6, 1.08, 1),
        (cx + 20.8 * s, h * 0.38, 5, 1.08, 2),
        # Mid-crown lush emerald & warm-green flower clusters
        (cx - 16.5 * s, h * 0.51, 6, 1.06, 0),
        (cx - 14.0 * s, h * 0.45, 7, 1.10, 0),
        (cx + 16.5 * s, h * 0.48, 6, 1.08, 1),
        (cx - 17.5 * s, h * 0.28, 6, 1.08, 3),
        (cx + 16.5 * s, h * 0.29, 6, 1.08, 2),
        (cx - 11.5 * s, h * 0.33, 7, 1.12, 1),
        (cx + 13.5 * s, h * 0.32, 6, 1.10, 2),
        (cx - 1.0 * s, h * 0.48, 6, 1.10, 0),
        (cx - 9.5 * s, h * 0.47, 7, 1.10, 2),
        (cx + 10.5 * s, h * 0.23, 7, 1.10, 1),
        (cx - 11.2 * s, h * 0.21, 7, 1.12, 0),
        # Prominent sunlit golden-lime foreground flower-rosettes
        (cx - 15.2 * s, h * 0.52, 7, 1.04, 1),
        (cx + 11.2 * s, h * 0.53, 8, 1.12, 0),
        (cx - 16.2 * s, h * 0.40, 8, 1.12, 0),
        (cx + 14.0 * s, h * 0.41, 8, 1.18, 0),
        (cx - 6.8 * s, h * 0.38, 9, 1.22, 0),
        (cx + 1.5 * s, h * 0.36, 8, 1.14, 1),
        (cx - 12.2 * s, h * 0.25, 8, 1.12, 2),
        (cx - 4.8 * s, h * 0.22, 9, 1.22, 0),
        (cx + 4.8 * s, h * 0.23, 8, 1.15, 1),
        (cx - 9.5 * s, h * 0.15, 8, 1.08, 3),
        (cx + 8.5 * s, h * 0.16, 7, 1.08, 2),
        (cx - 0.8 * s, h * 0.11, 9, 1.22, 1),
        (cx + 4.2 * s, h * 0.14, 8, 1.10, 2),
    ]

    crown = paint_deciduous_crown(w, h, s, rng, pal, "green", hull_blobs, rosettes)

    # Signature tiny dark-brown branch peek inside upper-right canopy cavity (oak_sections.png)
    peek_m = ((xx - (cx + 6.8 * s)) ** 2 + (yy - h * 0.38) ** 2) <= (1.8 * s) ** 2
    crown[peek_m, :3] = CRAFT_PALETTES["bark_warm"][1]
    crown[peek_m, 3] = 255

    res = composite_over(res, crown)

    # 4. Foreground grass tufts climbing the root clefts
    if ground:
        paint_root_tufts(
            res, cx, base_y,
            [(-10.5, 1.8, 4), (-6.8, 3.6, 5), (-3.0, 4.8, 5), (0.5, 5.2, 4), (4.2, 4.4, 5), (8.0, 3.0, 4)],
            s,
        )
    return res
