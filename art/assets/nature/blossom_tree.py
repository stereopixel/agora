"""Row 2, Asset 5: White Blossom Tree (104x144 native, using shared `_tree_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import stamp_white_flower
from ._tree_parts import (
    OUTLINES,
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
    seed: int = 205,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_104(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=52.0, cy=120.0, rx=38.0, ry=19.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(12.5, -3.5),
    )

    # Rear foliage behind the visible slender branches
    rear_clusters = (
        make_bough_clusters(29.0, 74.0, 14.5, 11.5, seed + 11, tone_bias=-1, count=16)
        + make_bough_clusters(74.0, 73.0, 14.5, 12.0, seed + 13, tone_bias=-1, count=16)
        + make_bough_clusters(51.0, 44.0, 20.0, 16.0, seed + 17, tone_bias=0, count=18)
    )
    rear_clusters.sort(key=lambda c: (c[3], -c[1]))
    paint_canopy_from_clusters(
        rgba, rear_clusters, "leaf_blossom", s,
        backing_blobs=[(29.0, 74.0, 9.0, 7.0, 1), (74.0, 73.0, 9.0, 7.0, 1)],
        outline_col=OUTLINES["blossom"],
    )

    # Slender S-curved warm olive-taupe trunk (`bark_olive`) + visible mid-crown forks + delicate twig
    trunk_segments = [
        ([(52.0, 119.0), (50.0, 106.0), (49.2, 91.0), (51.5, 75.0), (51.0, 56.0)], [6.4, 4.0, 4.0, 3.4, 2.4]),
        ([(50.5, 72.0), (40.0, 65.0), (33.0, 58.0)], [2.8, 2.0, 1.5]),
        ([(52.0, 72.0), (62.0, 64.0), (69.0, 56.0)], [2.8, 2.0, 1.5]),
        ([(51.0, 95.0), (59.0, 90.0), (64.0, 83.0)], [2.8, 2.1, 1.5]),
        ([(47.5, 92.0), (42.0, 94.0), (39.5, 99.0)], [1.4, 1.0, 0.7]),
        *make_root_flare(52.0, 116.0, spread=16.0, width=2.7, seed=seed),
    ]
    paint_bark_assembly(
        rgba, trunk_segments, "bark_olive", s, seed=seed + 29,
        knots=[(49.5, 100.0, 1.8)],
        canopy_shadow_y=84.0, root_embed_y=115.0, root_moss_tint=0.35,
        outline_col=OUTLINES["bark"],
    )

    # Sunny warm-olive upright ovoid canopy
    upper_clusters = []
    for cx, cy, rx, ry, sd, tb, cnt in [
        (51.0, 22.0, 19.0, 14.0, seed + 41, 1, 24),
        (32.0, 42.0, 17.0, 14.0, seed + 43, 1, 22),
        (70.0, 44.0, 17.0, 14.0, seed + 47, 0, 22),
        (50.0, 40.0, 17.0, 12.0, seed + 53, 1, 18),
    ]:
        upper_clusters.extend(make_bough_clusters(cx, cy, rx, ry, sd, tone_bias=tb, count=cnt))
    upper_clusters.sort(key=lambda c: (c[3], -c[1]))
    paint_canopy_from_clusters(
        rgba, upper_clusters, "leaf_blossom", s,
        backing_blobs=[(51.0, 32.0, 19.0, 15.0, 1), (32.0, 44.0, 11.0, 8.5, 1), (70.0, 45.0, 11.0, 8.5, 1)],
        outline_col=OUTLINES["blossom"],
    )

    side_clusters = (
        make_bough_clusters(29.0, 68.0, 15.0, 11.0, seed + 59, tone_bias=0, count=16)
        + make_bough_clusters(72.0, 71.0, 15.0, 12.0, seed + 61, tone_bias=0, count=16)
    )
    side_clusters.sort(key=lambda c: (c[3], -c[1]))
    paint_canopy_from_clusters(
        rgba, side_clusters, "leaf_blossom", s,
        backing_blobs=[(29.0, 68.0, 9.0, 6.5, 1), (72.0, 71.0, 9.0, 6.5, 1)],
        outline_col=OUTLINES["blossom"],
    )

    # 13 Varied White 5-Petal Blossoms
    for fx, fy, kind, flip in [
        (48.0, 14.0, "small", False), (39.0, 19.0, "tilt", False), (28.0, 25.0, "med", True),
        (60.0, 23.0, "tilt", True),   (21.0, 34.0, "small", True), (31.0, 41.0, "large", False),
        (54.0, 37.0, "large", True),  (70.0, 38.0, "tilt", False), (19.0, 53.0, "med", False),
        (66.0, 52.0, "med", True),    (27.0, 66.0, "tilt", False), (63.0, 70.0, "large", False),
        (77.0, 61.0, "small", True),
    ]:
        stamp_white_flower(rgba, fx, fy, s, kind=kind, flip_x=flip)

    if ground:
        paint_root_tufts_104(rgba, make_root_tufts(52.0, 116.0, spread=16.0, seed=seed), s)
    return rgba
