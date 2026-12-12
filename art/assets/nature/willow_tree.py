"""Row 1, Asset 6: Weeping Willow Tree (dedicated micro-study v3, native 69x97).

Built from hand-crafted feathered willow-plume & delicate 1px-tip tassel micro-sprites
(ZERO geometric vertical bars / smooth tubes!), calibrated directly against 8x `willow_sections.png`.
"""

from __future__ import annotations

import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    CRAFT_PALETTES,
    LEAF_FANS,
    OUTLINE_PRESETS,
    hue_outline,
    paint_gnarled_branch,
    paint_root_tufts,
    paint_tufted_meadow,
    paint_wood_contour,
    stamp_kernel,
)

DEFAULT_SIZE = (69, 97)

# Hand-crafted feathered weeping-willow tassel/plume sprites (NO straight vertical bars!)
# Levels 1..5 map smoothly across `leaf_willow` palette around a per-plume base tone.
# Notice: ruffled scalloped tops, jagged 1px-feathered edges, soft internal leaf breaks,
# and split uneven 1-2px dangling leaf tips!
_WILLOW_PLUMES: list[np.ndarray] = [
    # Plume A: Broad feathered cascading bough-tassel (9x16)
    np.array([
        [0, 0, 0, 5, 5, 4, 0, 0, 0],
        [0, 0, 5, 5, 5, 4, 4, 0, 0],
        [0, 4, 5, 5, 4, 5, 4, 3, 0],
        [0, 4, 5, 4, 4, 4, 4, 3, 0],
        [4, 4, 4, 3, 4, 4, 3, 3, 0],
        [3, 4, 4, 3, 4, 3, 3, 2, 0],
        [3, 4, 3, 2, 3, 4, 3, 2, 2],
        [2, 3, 3, 2, 3, 3, 2, 2, 0],
        [2, 3, 2, 2, 3, 3, 2, 2, 0],
        [0, 2, 3, 1, 2, 3, 2, 1, 0],
        [0, 2, 2, 0, 2, 2, 2, 1, 0],
        [0, 1, 2, 0, 2, 2, 1, 0, 0],
        [0, 0, 1, 0, 1, 2, 1, 0, 0],
        [0, 0, 1, 0, 0, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 1, 0, 0, 0],
    ], dtype=np.int8),
    # Plume B: Asymmetric curving feathered plume (8x15)
    np.array([
        [0, 0, 5, 5, 4, 0, 0, 0],
        [0, 4, 5, 5, 5, 4, 0, 0],
        [0, 4, 5, 4, 4, 4, 3, 0],
        [4, 4, 4, 4, 3, 4, 3, 0],
        [3, 4, 3, 4, 3, 3, 2, 0],
        [3, 3, 3, 3, 2, 3, 2, 2],
        [2, 3, 2, 3, 2, 3, 2, 0],
        [0, 2, 2, 3, 1, 2, 2, 0],
        [0, 2, 2, 2, 0, 2, 1, 0],
        [0, 1, 2, 2, 0, 2, 1, 0],
        [0, 0, 1, 1, 0, 1, 1, 0],
        [0, 0, 1, 0, 0, 1, 0, 0],
        [0, 0, 0, 0, 0, 1, 0, 0],
    ], dtype=np.int8),
    # Plume C: Slender airy hanging tendril with feathered 1px tips (5x15)
    np.array([
        [0, 4, 5, 4, 0],
        [0, 4, 5, 3, 0],
        [3, 4, 4, 3, 0],
        [0, 3, 4, 3, 0],
        [0, 3, 3, 2, 2],
        [0, 2, 3, 2, 0],
        [0, 2, 3, 2, 0],
        [0, 2, 2, 1, 0],
        [0, 1, 2, 0, 0],
        [0, 0, 2, 1, 0],
        [0, 0, 1, 0, 0],
        [0, 0, 1, 0, 0],
        [0, 0, 1, 0, 0],
    ], dtype=np.int8),
    # Plume D: Delicate wispy 1px-thin dangling willow vine (4x12, airy & broken!)
    np.array([
        [0, 4, 3, 0],
        [0, 3, 3, 0],
        [0, 3, 2, 0],
        [2, 3, 0, 0],
        [0, 2, 2, 0],
        [0, 2, 0, 0],
        [0, 2, 1, 0],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
        [0, 1, 0, 0],
        [0, 1, 0, 0],
    ], dtype=np.int8),
]

# Soft sunlit crown tuft (rounded fluffy top with gentle drooping bottom, 9x7)
_CROWN_TUFT = np.array([
    [0, 0, 5, 5, 5, 4, 0, 0, 0],
    [0, 4, 5, 5, 5, 5, 4, 0, 0],
    [4, 5, 5, 4, 5, 4, 4, 3, 0],
    [3, 4, 4, 4, 4, 4, 3, 3, 2],
    [0, 3, 4, 3, 4, 3, 3, 2, 0],
    [0, 2, 3, 2, 3, 2, 2, 0, 0],
    [0, 0, 2, 0, 2, 0, 0, 0, 0],
], dtype=np.int8)


def draw(size: float | int | None = None, seed: int = 66, ground: bool = True, shadow: bool = True) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    cx, base_y = w * 0.48, h * 0.84

    # 1. Wide lush V-tuft isometric grass mound + stepped lavender shadow
    res = paint_tufted_meadow(
        w, h, cx, base_y + 2.4 * s, 23.5 * s, 11.8 * s, s, rng, ground=ground, shadow=shadow, shadow_dx=11.0
    )

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    pal = CRAFT_PALETTES["leaf_willow"]
    top_c, mid_c, dark_c, bot_c = OUTLINE_PRESETS["willow"]

    # 2. Delicate dark recessed back tendrils tucked behind the trunk forks (airy, leaving open sky!)
    back = np.zeros((h, w, 4), np.uint8)
    for bx, by, kind, tone, smul, fx in [
        (cx - 19.5 * s, h * 0.45, 2, 3, 1.05, False),
        (cx - 14.5 * s, h * 0.46, 3, 3, 1.10, True),
        (cx - 10.5 * s, h * 0.44, 3, 2, 1.00, False),
        (cx + 11.5 * s, h * 0.47, 3, 2, 1.05, True),
        (cx + 16.5 * s, h * 0.47, 2, 3, 1.05, False),
    ]:
        stamp_kernel(back, bx, by, _WILLOW_PLUMES[kind], pal, tone, level_bias=4, s=s * smul, min_px=3, anchor_y=0.1, flip_x=fx)
    res = composite_over(res, hue_outline(back, top_col=dark_c, mid_col=dark_c, dark_col=bot_c, bot_col=bot_c))

    # 3. Stocky warm gnarled chestnut trunk with prominent Y-fork & wide spreading roots
    wood = np.zeros((h, w, 4), np.uint8)
    for bpts in [
        [(cx - 1.5 * s, h * 0.67, 4.0 * s), (cx - 7.8 * s, h * 0.57, 3.0 * s), (cx - 12.5 * s, h * 0.45, 2.0 * s)],
        [(cx + 1.5 * s, h * 0.67, 3.8 * s), (cx + 7.5 * s, h * 0.59, 2.9 * s), (cx + 12.5 * s, h * 0.50, 1.9 * s)],
        [(cx - 0.5 * s, h * 0.63, 3.3 * s), (cx - 2.0 * s, h * 0.52, 2.4 * s), (cx - 3.5 * s, h * 0.43, 1.7 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, bpts, s, rng, 0.78, 0.08, 0.30, knobby=0.12, dark_bias=0.20, fissure_w=0.65)

    for rc in [
        [(cx - 3.2 * s, base_y - 3.4 * s, 3.8 * s), (cx - 9.4 * s, base_y + 0.5 * s, 2.5 * s), (cx - 14.8 * s, base_y + 1.8 * s, 1.1 * s)],
        [(cx - 1.2 * s, base_y - 2.4 * s, 3.7 * s), (cx - 5.4 * s, base_y + 2.6 * s, 2.5 * s), (cx - 8.8 * s, base_y + 6.4 * s, 1.1 * s)],
        [(cx + 1.2 * s, base_y - 2.0 * s, 3.6 * s), (cx + 4.0 * s, base_y + 2.8 * s, 2.4 * s), (cx + 6.5 * s, base_y + 6.6 * s, 1.0 * s)],
        [(cx + 3.2 * s, base_y - 2.8 * s, 3.5 * s), (cx + 8.2 * s, base_y + 1.3 * s, 2.3 * s), (cx + 12.8 * s, base_y + 2.8 * s, 1.0 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, rc, s, rng, 0.95, 0.08, 0.08, knobby=0.12, dark_bias=0.04, fissure_w=0.65)

    trunk = [
        (cx - 1.2 * s, h * 0.56, 4.6 * s),
        (cx - 0.5 * s, h * 0.67, 5.4 * s),
        (cx - 0.2 * s, h * 0.77, 6.2 * s),
        (cx - 0.5 * s, base_y, 7.0 * s),
    ]
    paint_gnarled_branch(wood, xx, yy, trunk, s, rng, 0.95, 0.08, 0.18, knobby=0.14, dark_bias=0.06, fissure_w=1.0)
    res = composite_over(res, paint_wood_contour(wood, max_y=base_y - 1.2 * s, col=(32, 24, 24)))

    # 4. Foreground willow canopy split into 4 distinct overlapping bough layers:
    #    Main crown dome, Left overhanging branch, Far-right shoulder branch, and Mid-right foreground branch.
    #    Each overlapping branch gets a delicate, thin muted-olive 1px contour (no heavy black wires).
    def _thin_outline(layer: np.ndarray, outer: bool = False) -> np.ndarray:
        """Delicate 1px selective contour: softer muted olive-teal for internal branch overlap,
        slightly crisper on the outer silhouette."""
        if outer:
            return hue_outline(layer, top_col=top_c, mid_col=mid_c, dark_col=dark_c, bot_col=bot_c)
        # Lighter, softer muted olive-teal so overlapping branch lines read whisper-thin
        return hue_outline(
            layer,
            top_col=(62, 82, 46),
            mid_col=(44, 68, 46),
            dark_col=(34, 54, 44),
            bot_col=(28, 46, 42),
        )

    # --- Layer 4A: Main sunlit crown dome + center-left cascade arching over the trunk ---
    main_bough = np.zeros((h, w, 4), np.uint8)
    for lcx, lcy, lrx, lry, ti in [
        (cx - 3.0 * s, h * 0.18, 16.2 * s, 11.2 * s, 6),
        (cx - 13.5 * s, h * 0.25, 9.8 * s, 9.8 * s, 5),
        (cx + 8.5 * s, h * 0.23, 9.5 * s, 8.8 * s, 5),
    ]:
        m = ((xx - lcx) / lrx) ** 2 + ((yy - lcy) / lry) ** 2 <= 1.0
        main_bough[m, :3] = pal[ti]
        main_bough[m, 3] = 255

    for px, py, pk, pt, ps, pf in [
        (cx - 17.0 * s, h * 0.49, 3, 4, 1.42, False),
        (cx - 13.2 * s, h * 0.48, 2, 4, 1.40, False),
    ]:
        stamp_kernel(main_bough, px, py, _WILLOW_PLUMES[pk], pal, pt, level_bias=4, s=s * ps, min_px=3, anchor_y=0.05, flip_x=pf)

    for tx, ty, tt, ts, tf in [
        (cx - 17.5 * s, h * 0.21, 6, 1.12, False),
        (cx - 13.0 * s, h * 0.14, 7, 1.20, True),
        (cx - 5.5 * s, h * 0.08, 8, 1.25, False),
        (cx + 3.5 * s, h * 0.10, 7, 1.20, True),
        (cx + 10.5 * s, h * 0.16, 7, 1.15, False),
        (cx + 14.5 * s, h * 0.22, 6, 1.05, True),
        (cx - 13.5 * s, h * 0.22, 7, 1.20, False),
        (cx - 4.0 * s, h * 0.17, 8, 1.28, True),
        (cx + 5.5 * s, h * 0.19, 7, 1.22, False),
        (cx - 10.0 * s, h * 0.27, 7, 1.22, True),
        (cx + 1.0 * s, h * 0.27, 7, 1.18, False),
    ]:
        stamp_kernel(main_bough, tx, ty, _CROWN_TUFT, pal, tt, level_bias=4, s=s * ts, min_px=4, anchor_y=0.35, flip_x=tf)

    for px, py, pk, pt, ps, pf in [
        (cx - 15.2 * s, h * 0.30, 1, 6, 1.36, True),
        (cx - 9.2 * s, h * 0.22, 0, 7, 1.40, False),
        (cx - 3.2 * s, h * 0.24, 0, 7, 1.38, True),
        (cx - 5.5 * s, h * 0.36, 2, 6, 1.25, False),
        (cx - 13.8 * s, h * 0.55, 3, 4, 1.32, True),
    ]:
        stamp_kernel(main_bough, px, py, _WILLOW_PLUMES[pk], pal, pt, level_bias=4, s=s * ps, min_px=3, anchor_y=0.05, flip_x=pf)

    for lx, ly, lt, ls in [
        (cx - 6.0 * s, h * 0.11, 8, 1.05),
        (cx + 2.0 * s, h * 0.13, 8, 1.00),
        (cx - 11.0 * s, h * 0.21, 8, 1.00),
    ]:
        stamp_kernel(main_bough, lx, ly, LEAF_FANS[0], pal, lt, level_bias=4, s=s * ls, min_px=4)

    res = composite_over(res, _thin_outline(main_bough, outer=True))

    # --- Layer 4B: Left overhanging weeping branch (separate branch with delicate thin outline!) ---
    left_bough = np.zeros((h, w, 4), np.uint8)
    for px, py, pk, pt, ps, pf in [
        (cx - 25.0 * s, h * 0.40, 1, 4, 1.32, False),
        (cx - 21.6 * s, h * 0.48, 2, 4, 1.44, True),
        (cx - 21.8 * s, h * 0.29, 0, 6, 1.35, False),
        (cx - 25.2 * s, h * 0.40, 2, 5, 1.40, True),
        (cx - 22.8 * s, h * 0.55, 3, 4, 1.35, False),
    ]:
        stamp_kernel(left_bough, px, py, _WILLOW_PLUMES[pk], pal, pt, level_bias=4, s=s * ps, min_px=3, anchor_y=0.05, flip_x=pf)
    stamp_kernel(left_bough, cx - 21.8 * s, h * 0.31, LEAF_FANS[0], pal, 7, level_bias=4, s=s * 0.92, min_px=4)
    res = composite_over(res, _thin_outline(left_bough, outer=False))

    # --- Layer 4C: Asymmetric far-right cascading shoulder branch (delicate thin separation outline) ---
    right_bough = np.zeros((h, w, 4), np.uint8)
    rm = ((xx - (cx + 16.5 * s)) / (9.0 * s)) ** 2 + ((yy - h * 0.37) / (7.4 * s)) ** 2 <= 1.0
    right_bough[rm, :3] = pal[5]
    right_bough[rm, 3] = 255
    for px, py, pk, pt, ps, pf in [
        (cx + 12.8 * s, h * 0.50, 2, 4, 1.42, True),
        (cx + 18.2 * s, h * 0.49, 1, 4, 1.48, True),
        (cx + 23.0 * s, h * 0.47, 2, 4, 1.45, False),
        (cx + 26.0 * s, h * 0.48, 3, 3, 1.40, True),
        (cx + 16.2 * s, h * 0.29, 0, 7, 1.38, True),
        (cx + 21.8 * s, h * 0.33, 1, 6, 1.38, False),
        (cx + 14.8 * s, h * 0.45, 2, 5, 1.38, False),
        (cx + 19.6 * s, h * 0.48, 1, 5, 1.42, True),
        (cx + 24.5 * s, h * 0.48, 2, 4, 1.38, False),
        (cx + 19.8 * s, h * 0.58, 3, 4, 1.35, True),
    ]:
        stamp_kernel(right_bough, px, py, _WILLOW_PLUMES[pk], pal, pt, level_bias=4, s=s * ps, min_px=3, anchor_y=0.05, flip_x=pf)
    stamp_kernel(right_bough, cx + 16.0 * s, h * 0.31, LEAF_FANS[0], pal, 7, level_bias=4, s=s * 0.95, min_px=4)
    res = composite_over(res, _thin_outline(right_bough, outer=False))

    # --- Layer 4D: Mid-right foreground weeping branch (delicate thin outline over main & right branches) ---
    mid_bough = np.zeros((h, w, 4), np.uint8)
    for px, py, pk, pt, ps, pf in [
        (cx + 4.8 * s, h * 0.33, 0, 7, 1.38, False),
        (cx + 8.8 * s, h * 0.38, 2, 6, 1.38, True),
        (cx + 4.5 * s, h * 0.49, 2, 5, 1.32, False),
        (cx + 4.6 * s, h * 0.56, 3, 4, 1.25, False),
    ]:
        stamp_kernel(mid_bough, px, py, _WILLOW_PLUMES[pk], pal, pt, level_bias=4, s=s * ps, min_px=3, anchor_y=0.05, flip_x=pf)
    stamp_kernel(mid_bough, cx + 5.0 * s, h * 0.35, LEAF_FANS[0], pal, 7, level_bias=4, s=s * 0.95, min_px=4)
    res = composite_over(res, _thin_outline(mid_bough, outer=False))

    # 5. Foreground grass tufts climbing the root clefts
    if ground:
        paint_root_tufts(
            res, cx, base_y,
            [(-10.8, 1.8, 4), (-7.0, 3.8, 5), (-3.0, 5.0, 5), (0.8, 5.4, 4), (4.8, 4.4, 5), (8.8, 2.8, 4)],
            s,
        )
    return res
