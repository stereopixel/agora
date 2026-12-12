"""Row 1, Asset 4: Gnarled Bonsai Tree (clean declarative asset on `_craft.py`, 69x97 native)."""

from __future__ import annotations

import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    paint_gnarled_branch,
    paint_leaf_pad,
    paint_root_tufts,
    paint_tufted_meadow,
    paint_wood_contour,
    space_bouquets,
)

DEFAULT_SIZE = (69, 97)


def draw(size: float | int | None = None, seed: int = 44, ground: bool = True, shadow: bool = True) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    cx, base_y = w * 0.46, h * 0.82

    # 1. Layered V-tuft isometric grass mound + stepped lavender shadow
    res = paint_tufted_meadow(w, h, cx, base_y + 2.8 * s, 23.5 * s, 12.0 * s, s, rng, ground=ground, shadow=shadow)

    # 2. Recessed dark-teal back pads (behind the curving trunk)
    for bcx, bcy, brx, bry, nb in [
        (cx - 13.5 * s, h * 0.27, 8.2 * s, 4.4 * s, 14),
        (cx + 9.2 * s, h * 0.27, 6.2 * s, 3.6 * s, 10),
        (cx - 14.0 * s, h * 0.54, 7.8 * s, 4.2 * s, 12),
    ]:
        bq = space_bouquets(bcx, bcy, brx, bry, s, rng, nb, sun_shift=-2)
        res = composite_over(res, paint_leaf_pad(w, h, bq, s, rng, back_pad=True))

    # 3. Knobby S-curved trunk, tapering branches & outline-free flared roots
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    wood = np.zeros((h, w, 4), np.uint8)
    for pts, bw, mw, cw, db in [
        ([(cx - 1.5 * s, h * 0.36, 1.7 * s), (cx - 7.5 * s, h * 0.33, 1.4 * s), (cx - 12.2 * s, h * 0.29, 1.0 * s)], 0.3, 0.2, 0.7, 0.08),
        ([(cx + 1.0 * s, h * 0.49, 2.2 * s), (cx - 6.8 * s, h * 0.53, 1.8 * s), (cx - 14.5 * s, h * 0.48, 1.3 * s)], 0.4, 0.3, 0.5, 0.12),
        ([(cx + 2.8 * s, h * 0.48, 2.3 * s), (cx + 10.8 * s, h * 0.46, 1.9 * s), (cx + 17.0 * s, h * 0.39, 1.3 * s)], 0.6, 0.25, 0.35, 0.05),
        ([(cx - 7.6 * s, h * 0.65, 2.1 * s), (cx - 14.5 * s, h * 0.66, 1.6 * s), (cx - 19.0 * s, h * 0.61, 1.1 * s)], 0.75, 0.15, 0.2, 0.10),
        ([(cx + 2.2 * s, h * 0.73, 1.9 * s), (cx + 8.8 * s, h * 0.68, 1.5 * s), (cx + 13.8 * s, h * 0.61, 1.1 * s)], 0.75, 0.2, 0.2, 0.10),
    ]:
        paint_gnarled_branch(wood, xx, yy, pts, s, rng, bw, mw, cw, knobby=0.10, dark_bias=db, fissure_w=0.45)

    for rc in [
        [(cx - 2.2 * s, base_y - 2.2 * s, 3.0 * s), (cx - 7.8 * s, base_y + 0.8 * s, 2.1 * s), (cx - 12.5 * s, base_y + 2.0 * s, 1.1 * s)],
        [(cx - 1.0 * s, base_y - 1.5 * s, 2.9 * s), (cx - 5.0 * s, base_y + 2.8 * s, 2.1 * s), (cx - 8.2 * s, base_y + 5.8 * s, 1.0 * s)],
        [(cx + 0.6 * s, base_y - 1.2 * s, 2.9 * s), (cx - 0.8 * s, base_y + 3.4 * s, 2.0 * s), (cx - 1.2 * s, base_y + 6.6 * s, 1.0 * s)],
        [(cx + 2.5 * s, base_y - 1.6 * s, 2.8 * s), (cx + 6.8 * s, base_y + 2.2 * s, 2.0 * s), (cx + 11.2 * s, base_y + 3.8 * s, 1.0 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, rc, s, rng, 0.95, 0.2, 0.05, knobby=0.12, dark_bias=0.05, fissure_w=0.55)

    trunk = [
        (cx + 0.5 * s, h * 0.21, 2.2 * s),
        (cx + 3.0 * s, h * 0.30, 2.5 * s),
        (cx - 2.5 * s, h * 0.38, 3.2 * s),
        (cx + 3.2 * s, h * 0.48, 4.2 * s),
        (cx - 8.0 * s, h * 0.65, 5.1 * s),
        (cx + 2.2 * s, h * 0.76, 5.4 * s),
        (cx - 0.5 * s, base_y, 5.7 * s),
    ]
    paint_gnarled_branch(wood, xx, yy, trunk, s, rng, 0.90, 1.05, 0.55, knobby=0.15, dark_bias=0.02, fissure_w=1.0)
    res = composite_over(res, paint_wood_contour(wood, max_y=base_y - 1.2 * s))

    # 4. Five bespoke asymmetric foreground cloud pads using separated-blade leaf fans
    pad_specs = [
        (
            cx - 19.8 * s, h * 0.59, 9.2 * s, 4.8 * s, 20, -1,
            [(-0.85, 0.1, 0), (-0.35, -0.7, 1), (0.3, -0.5, 1), (0.85, 0.2, 0), (-0.4, 0.65, -1), (0.35, 0.65, -1)],
        ),
        (
            cx + 16.5 * s, h * 0.58, 12.0 * s, 5.8 * s, 26, 0,
            [(-0.85, 0.15, 0), (-0.3, -0.75, 1), (0.35, -0.7, 1), (0.88, 0.1, 0), (-0.45, 0.68, -1), (0.4, 0.68, -1)],
        ),
        (
            cx - 17.5 * s, h * 0.42, 11.8 * s, 6.2 * s, 28, 0,
            [(-0.90, 0.1, 0), (-0.45, -0.8, 1.5), (0.25, -0.65, 1), (0.85, 0.15, 0), (-0.45, 0.7, -1), (0.35, 0.72, -1)],
        ),
        (
            cx + 17.5 * s, h * 0.36, 12.8 * s, 6.8 * s, 32, 1,
            [(-0.88, 0.18, 0), (-0.3, -0.75, 1), (0.35, -0.88, 1.5), (0.90, -0.05, 0.5), (-0.4, 0.72, -1), (0.45, 0.72, -1)],
        ),
        (
            cx + 0.5 * s, h * 0.14, 14.2 * s, 8.2 * s, 38, 1,
            [
                (-0.22, -0.92, 1.8), (0.22, -0.92, 1.8),
                (-0.62, -0.62, 1.0), (0.62, -0.58, 1.0),
                (-0.95, -0.08, 0.2), (0.95, -0.08, 0.2),
                (-0.88, 0.42, -1.0), (0.88, 0.42, -1.0),
                (-0.35, 0.72, -1.5), (0.35, 0.72, -1.5),
            ],
        ),
    ]
    for pcx, pcy, prx, pry, nb, ss, spts in pad_specs:
        bq = space_bouquets(pcx, pcy, prx, pry, s, rng, nb, sun_shift=ss, shape_pts=spts)
        res = composite_over(res, paint_leaf_pad(w, h, bq, s, rng, back_pad=False))

    # 5. Foreground sunlit moss/grass tufts climbing organically up the root clefts
    if ground:
        paint_root_tufts(
            res, cx, base_y,
            [(-9.2, 2.2, 4), (-6.2, 3.8, 5), (-3.2, 4.8, 5), (-0.4, 5.4, 4), (2.8, 4.6, 5), (5.8, 3.6, 5), (8.5, 2.5, 4)],
            s,
        )
    return res
