"""Row 2, Asset 4: Orchard Apple Tree (104x144 native, using shared `_tree_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_palmate_cluster, stamp_apple
from ._craft import stamp_pixel_sprite
from ._tree_parts import (
    OUTLINES,
    RAMPS,
    make_bough_clusters,
    make_canvas_104,
    make_root_flare,
    make_root_tufts,
    paint_bark_assembly,
    paint_canopy_from_clusters,
    paint_grass_mound,
    paint_root_tufts_104,
)

DEFAULT_SIZE = (104, 144)


def draw(
    size: float | int | None = None,
    seed: int = 204,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_104(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=52.0, cy=119.0, rx=39.0, ry=19.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(13.0, -3.5),
    )

    # Sculpted shorter gnarled trunk + asymmetric fork framing small central oval sky-peek
    trunk_segments = [
        ([(52.0, 119.0), (51.2, 106.0), (52.0, 93.0)], [7.8, 5.5, 6.0]),
        ([(50.0, 96.0), (42.0, 88.0), (35.0, 79.0)], [4.4, 3.2, 2.2]),
        ([(54.0, 96.0), (61.0, 89.0), (69.0, 79.0)], [4.2, 3.1, 2.2]),
        ([(49.5, 92.0), (47.5, 81.0), (49.0, 73.0)], [2.8, 2.1, 1.6]),
        *make_root_flare(52.0, 116.0, spread=17.0, width=3.1, seed=seed),
    ]
    paint_bark_assembly(
        rgba, trunk_segments, "bark_warm", s, seed=seed + 19,
        knots=[(51.0, 102.0, 2.1)],
        canopy_shadow_y=92.0, root_embed_y=114.0, root_moss_tint=0.28,
        outline_col=OUTLINES["bark"],
    )

    # Solid, gently peaked warm yellow-green orchard canopy
    boughs = [
        (29.0, 70.0, 16.0, 13.0, seed + 31, -1, 18),
        (74.0, 69.0, 16.0, 13.0, seed + 37, -1, 18),
        (51.0, 65.0, 16.0, 10.5, seed + 41, -1, 16),
        (31.0, 50.0, 17.0, 14.0, seed + 43, 0, 22),
        (71.0, 50.0, 17.0, 14.0, seed + 47, -1, 22),
        (51.0, 45.0, 20.0, 15.0, seed + 53, 1, 24),
        (51.0, 24.0, 19.0, 15.0, seed + 59, 1, 28),
    ]
    crown_clusters = []
    for cx, cy, rx, ry, sd, tb, cnt in boughs:
        crown_clusters.extend(make_bough_clusters(cx, cy, rx, ry, sd, tone_bias=tb, count=cnt))
    crown_clusters.sort(key=lambda c: (c[3], -c[1]))

    paint_canopy_from_clusters(
        rgba, crown_clusters, "leaf_apple", s,
        backing_blobs=[
            (51.0, 26.0, 15.0, 12.0, 1),
            (51.0, 47.0, 24.0, 20.0, 1),
            (31.0, 62.0, 12.0, 10.0, 1),
            (72.0, 62.0, 12.0, 10.0, 1),
        ],
        outline_col=OUTLINES["apple"],
    )

    # 8 Glossy Orchard Apples + foreground leaf sprig overlap
    for ax, ay, kind, flip in [
        (46.0, 22.0, "large", False), (28.0, 35.0, "med", False),
        (66.0, 33.0, "med", True),    (23.0, 50.0, "gold", False),
        (49.0, 48.0, "gold", False),  (74.0, 47.0, "gold_sm", True),
        (27.0, 68.0, "gold", False),  (69.0, 65.0, "large", True),
    ]:
        stamp_apple(rgba, ax, ay, s, kind=kind, flip_x=flip)

    ramp = RAMPS["leaf_apple"]
    stamp_pixel_sprite(rgba, make_palmate_cluster(ramp, variant=3, tone_shift=1), 27.0, 53.0, s)
    stamp_pixel_sprite(rgba, make_palmate_cluster(ramp, variant=3, tone_shift=0), 68.0, 50.0, s, flip_x=True)

    if ground:
        paint_root_tufts_104(rgba, make_root_tufts(52.0, 116.0, spread=17.0, seed=seed), s)
    return rgba
