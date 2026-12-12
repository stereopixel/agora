"""Row 2, Asset 6: Blue-Teal Woodland Tree (104x144 native, using shared `_tree_parts` components)."""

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
_STAR_VARIANTS = [0, 0, 1, 3, 0, 1]


def draw(
    size: float | int | None = None,
    seed: int = 206,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_104(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=52.0, cy=121.0, rx=37.0, ry=18.5, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(12.5, -3.5),
    )

    # Cool weathered grey-brown fissured trunk (flared root base -> waist -> flared crotch)
    trunk_segments = [
        ([(52.0, 120.0), (52.0, 108.0), (52.0, 93.0)], [7.6, 5.4, 6.0]),
        ([(50.0, 96.0), (42.0, 89.0)], [4.0, 2.8]),
        ([(54.0, 96.0), (62.0, 89.0)], [4.0, 2.8]),
        *make_root_flare(52.0, 117.0, spread=16.0, width=2.9, seed=seed),
    ]
    paint_bark_assembly(
        rgba, trunk_segments, "bark_cool", s, seed=seed + 19,
        knots=[(51.5, 103.0, 2.0)],
        canopy_shadow_y=104.0, root_embed_y=115.0, root_moss_tint=0.25,
        outline_col=OUTLINES["bark_cool"],
    )

    # Upright ovoid crown shingled with dusty slate-blue -> pastel sage-mint star rosettes
    boughs = [
        (33.0, 77.0, 14.5, 12.0, seed + 31, -1, 18),
        (70.0, 76.0, 14.5, 12.0, seed + 37, -2, 18),
        (51.0, 78.0, 17.0, 11.0, seed + 41, -1, 18),
        (31.0, 56.0, 15.5, 15.0, seed + 43, 0, 22),
        (71.0, 56.0, 15.5, 15.0, seed + 47, -1, 24),
        (38.0, 35.0, 15.0, 14.0, seed + 53, 1, 20),
        (64.0, 36.0, 15.0, 14.0, seed + 59, 0, 22),
        (51.0, 52.0, 18.0, 16.0, seed + 61, 1, 26),
        (51.0, 19.0, 16.0, 13.5, seed + 67, 1, 22),
    ]
    crown_clusters = []
    for cx, cy, rx, ry, sd, tb, cnt in boughs:
        crown_clusters.extend(make_bough_clusters(cx, cy, rx, ry, sd, tone_bias=tb, count=cnt, variants=_STAR_VARIANTS))
    crown_clusters.sort(key=lambda c: (c[3], -c[1]))

    paint_canopy_from_clusters(
        rgba, crown_clusters, "leaf_blue", s,
        backing_blobs=[(51.0, 48.0, 22.0, 29.0, 1), (34.0, 66.0, 11.0, 12.0, 1), (68.0, 66.0, 11.0, 12.0, 1)],
        outline_col=OUTLINES["blue"],
    )

    if ground:
        paint_root_tufts_104(rgba, make_root_tufts(52.0, 117.0, spread=16.0, seed=seed), s)
    return rgba
