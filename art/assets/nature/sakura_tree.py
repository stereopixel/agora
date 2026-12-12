"""Row 2, Asset 3: Sakura Cherry Blossom Tree (104x144 native, using shared `_tree_parts` components)."""

from __future__ import annotations

import numpy as np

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
    seed: int = 203,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_104(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=52.0, cy=121.0, rx=38.0, ry=19.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(12.0, -3.5),
    )

    # Rear shadowed lower sakura boughs
    rear_clusters = (
        make_bough_clusters(29.0, 70.0, 14.0, 12.0, seed + 11, tone_bias=-1, count=14, variants=[0, 1, 2, 3])
        + make_bough_clusters(74.0, 71.0, 14.0, 12.0, seed + 13, tone_bias=-1, count=14, variants=[0, 1, 2, 3])
    )
    paint_canopy_from_clusters(
        rgba, rear_clusters, "leaf_sakura", s, kind="sakura",
        backing_blobs=[(29.0, 70.0, 9.0, 7.0, 1), (74.0, 71.0, 9.0, 7.0, 1)],
        outline_col=OUTLINES["sakura"],
    )

    # Sculpted curved trunk (flared root base -> graceful waist -> flared fork) + asymmetric branches
    trunk_segments = [
        ([(52.0, 120.0), (50.2, 106.0), (49.6, 92.0), (51.5, 76.0), (51.0, 60.0)], [7.4, 5.0, 5.2, 4.6, 3.2]),
        ([(49.0, 86.0), (39.0, 81.0), (31.0, 73.0)], [3.2, 2.3, 1.7]),
        ([(52.5, 88.0), (64.0, 84.0), (70.5, 75.0), (73.0, 67.0)], [3.3, 2.4, 1.9, 1.5]),
        ([(50.5, 74.0), (42.0, 64.0), (36.0, 56.0)], [2.9, 2.2, 1.7]),
        ([(52.0, 74.0), (60.0, 64.0), (66.0, 56.0)], [2.8, 2.1, 1.6]),
        *make_root_flare(52.0, 117.0, spread=16.5, width=2.9, seed=seed),
    ]
    paint_bark_assembly(
        rgba, trunk_segments, "bark_warm", s, seed=seed + 29,
        knots=[(50.5, 99.0, 2.0), (51.8, 86.0, 1.8)],
        canopy_shadow_y=76.0, root_embed_y=115.0, root_moss_tint=0.22,
        outline_col=OUTLINES["bark"],
    )

    # Graceful taller ovoid sakura crown
    boughs = [
        (29.0, 56.0, 16.0, 14.0, seed + 51, 0, 22),
        (74.0, 56.0, 16.0, 14.0, seed + 53, -1, 22),
        (36.0, 35.0, 16.0, 15.0, seed + 59, 1, 22),
        (67.0, 35.0, 16.0, 15.0, seed + 61, 0, 22),
        (51.0, 46.0, 20.0, 16.0, seed + 67, 1, 28),
        (51.0, 19.0, 17.0, 13.5, seed + 71, 1, 24),
    ]
    crown_clusters = []
    for cx, cy, rx, ry, sd, tb, cnt in boughs:
        crown_clusters.extend(make_bough_clusters(cx, cy, rx, ry, sd, tone_bias=tb, count=cnt, variants=[0, 1, 2, 3]))
    crown_clusters.sort(key=lambda c: (c[3], -c[1]))

    paint_canopy_from_clusters(
        rgba, crown_clusters, "leaf_sakura", s, kind="sakura",
        backing_blobs=[(51.0, 36.0, 22.0, 20.0, 1), (34.0, 52.0, 13.0, 11.0, 1), (68.0, 52.0, 13.0, 11.0, 1)],
        outline_col=OUTLINES["sakura"],
    )

    if ground:
        paint_root_tufts_104(rgba, make_root_tufts(52.0, 117.0, spread=16.5, seed=seed), s)
    return rgba
