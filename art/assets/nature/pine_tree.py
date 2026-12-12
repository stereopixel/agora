"""Row 1, Asset 5: Tiered Evergreen Pine / Spruce Tree (v2 `_craft.py` native 69x97).

Uses pixel-dappled multi-hue spruce boughs (`paint_pine_tier`) with warm sunlit olive-lime
progression climbing up each branch tier over cool blue-teal undersides (`pine_6x.png`).
"""

from __future__ import annotations

import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    CRAFT_PALETTES,
    OUTLINE_PRESETS,
    hue_outline,
    paint_gnarled_branch,
    paint_pine_tier,
    paint_root_tufts,
    paint_tufted_meadow,
    paint_wood_contour,
)

DEFAULT_SIZE = (69, 97)


def draw(size: float | int | None = None, seed: int = 55, ground: bool = True, shadow: bool = True) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    cx, base_y = w * 0.49, h * 0.85

    # 1. Layered V-tuft isometric grass mound + stepped lavender shadow
    res = paint_tufted_meadow(
        w, h, cx, base_y + 2.2 * s, 22.5 * s, 11.4 * s, s, rng, ground=ground, shadow=shadow, shadow_dx=11.0
    )

    # 2. Short sturdy cool-olive trunk + 4 flared roots under the lowest pine skirt
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    wood = np.zeros((h, w, 4), np.uint8)
    for rc in [
        [(cx - 1.8 * s, base_y - 2.2 * s, 2.7 * s), (cx - 7.2 * s, base_y + 0.6 * s, 1.9 * s), (cx - 10.8 * s, base_y + 1.4 * s, 0.9 * s)],
        [(cx - 0.6 * s, base_y - 1.6 * s, 2.7 * s), (cx - 3.6 * s, base_y + 2.4 * s, 1.9 * s), (cx - 5.5 * s, base_y + 5.0 * s, 0.9 * s)],
        [(cx + 0.6 * s, base_y - 1.5 * s, 2.6 * s), (cx + 1.0 * s, base_y + 3.0 * s, 1.8 * s), (cx + 1.2 * s, base_y + 5.8 * s, 0.9 * s)],
        [(cx + 2.0 * s, base_y - 1.8 * s, 2.6 * s), (cx + 6.4 * s, base_y + 1.2 * s, 1.9 * s), (cx + 9.8 * s, base_y + 2.2 * s, 0.9 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, rc, s, rng, 0.45, 0.90, 0.40, knobby=0.09, dark_bias=0.14, fissure_w=0.55)

    trunk = [
        (cx, h * 0.72, 3.6 * s),
        (cx, h * 0.79, 4.2 * s),
        (cx, base_y, 4.8 * s),
    ]
    paint_gnarled_branch(wood, xx, yy, trunk, s, rng, 0.35, 0.90, 0.65, knobby=0.08, dark_bias=0.22, fissure_w=0.80)
    res = composite_over(res, paint_wood_contour(wood, max_y=base_y - 1.2 * s))

    # 3. Eight richly pixel-dappled evergreen bough tiers with subtle warm color shift moving upward
    pal = CRAFT_PALETTES["leaf_pine"]
    canopy = np.zeros((h, w, 4), np.uint8)

    # Dark interior backing cone
    cone_t = np.clip((yy - h * 0.08) / (h * 0.68), 0.0, 1.0)
    cone_w = (2.8 + 18.8 * (cone_t ** 0.88)) * s
    cone_m = (yy >= h * 0.08) & (yy <= h * 0.75) & (np.abs(xx - cx) <= cone_w)
    canopy[cone_m, :3] = pal[0]
    canopy[cone_m, 3] = 255

    tiers = [
        # (top_y_frac, half_w_s, drop_h_s, n_fingers, sun_tier)
        (0.67, 25.2, 12.4, 9, 0.08),
        (0.58, 23.6, 12.0, 9, 0.19),
        (0.49, 21.4, 11.6, 8, 0.31),
        (0.40, 18.8, 11.2, 7, 0.45),
        (0.31, 15.8, 10.8, 7, 0.60),
        (0.22, 12.6, 10.2, 6, 0.76),
        (0.14, 9.2, 9.6, 5, 0.92),
        (0.07, 5.4, 8.6, 4, 1.08),
    ]
    for idx, (ty_f, hw_s, dh_s, nf, sun_t) in enumerate(tiers):
        paint_pine_tier(
            canopy, xx, yy, cx, h * ty_f, hw_s * s, dh_s * s, nf, s, rng, pal, sun_t, cast_shadow=(0 < idx < 6)
        )

    # Dappled sunlit spire leader tip at very top
    spire_t = np.clip((yy - h * 0.025) / (8.5 * s), 0.0, 1.0)
    spire_w = (0.7 + 3.0 * spire_t) * s
    spire_m = (yy >= h * 0.025) & (yy <= h * 0.125) & (np.abs(xx - cx) <= spire_w)
    if spire_m.any():
        vn = np.abs(xx[spire_m] - cx) / np.maximum(0.5, spire_w[spire_m])
        dapple = np.sin(xx[spire_m] * 2.1 + yy[spire_m] * 1.9) * 0.18
        ci = np.clip(np.round((0.92 - 0.25 * vn + dapple) * (len(pal) - 1)).astype(np.int32), 6, len(pal) - 1)
        canopy[spire_m, :3] = pal[ci]
        canopy[spire_m, 3] = 255

    top_c, mid_c, dark_c, bot_c = OUTLINE_PRESETS["pine"]
    res = composite_over(res, hue_outline(canopy, top_col=top_c, mid_col=mid_c, dark_col=dark_c, bot_col=bot_c))

    # 4. Foreground grass tufts climbing the root clefts
    if ground:
        paint_root_tufts(
            res, cx, base_y,
            [(-8.8, 1.6, 4), (-5.2, 3.4, 5), (-1.8, 4.6, 5), (1.4, 5.0, 4), (5.0, 3.8, 5), (8.0, 2.4, 4)],
            s,
        )
    return res
