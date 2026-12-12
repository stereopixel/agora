"""Row 2, Asset 2: Ancient Gnarled Tree (104x144 native, using shared `_tree_parts` components)."""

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
    seed: int = 202,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_104(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=52.0, cy=119.0, rx=40.0, ry=20.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(10.5, -2.5),
    )

    # Rear foliage pads
    for cx, cy, rx, ry, sd, tb, den in [
        (72.0, 62.0, 18.0, 15.0, seed + 11, -1, 20),
        (27.0, 50.0, 15.0, 12.0, seed + 17, 0, 16),
    ]:
        paint_canopy_from_clusters(
            rgba,
            make_bough_clusters(cx, cy, rx, ry, sd, tone_bias=tb, count=den, layered_pad=True),
            "leaf_ancient", s,
            backing_blobs=[(cx, cy + 1.0, rx * 0.62, ry * 0.58, 1)],
            outline_col=OUTLINES["ancient"],
        )

    # Sculpted gnarled trunk (muscular root buttress -> waist -> flared crotch) + asymmetric limbs + roots
    trunk_segments = [
        ([(52.5, 118.0), (52.0, 104.0), (51.0, 88.0), (50.0, 66.0), (50.0, 44.0)], [9.4, 7.6, 8.0, 5.8, 4.4]),
        ([(50.0, 50.0), (43.0, 43.0), (38.0, 38.0)], [3.8, 2.8, 2.2]),
        ([(51.0, 50.0), (58.0, 43.0), (63.0, 38.0)], [3.6, 2.8, 2.2]),
        ([(53.0, 85.0), (63.0, 79.0), (70.0, 71.0)], [4.5, 3.5, 2.6]),
        ([(47.0, 94.0), (36.0, 93.0), (28.0, 87.0), (24.0, 81.0)], [3.6, 2.9, 2.3, 1.8]),
        ([(57.0, 95.0), (66.0, 94.0), (71.0, 89.0)], [3.4, 2.7, 1.9]),
        *make_root_flare(52.0, 115.0, spread=18.5, width=3.4, seed=seed),
    ]
    paint_bark_assembly(
        rgba, trunk_segments, "bark_ancient", s, seed=seed + 31,
        moss_zones=[(52.0, 102.0, 6.2, 9.5), (46.0, 113.0, 5.5, 4.0), (58.0, 112.0, 5.0, 4.0)],
        knots=[(51.5, 96.0, 2.4), (47.5, 107.0, 1.9)],
        canopy_shadow_y=84.0, root_embed_y=114.0, root_moss_tint=0.45,
        outline_col=OUTLINES["bark"],
    )

    # Foreground layered pads
    for cx, cy, rx, ry, sd, tb, den in [
        (23.0, 74.0, 14.0, 10.5, seed + 43, 0, 14),
        (45.0, 66.0, 19.0, 12.5, seed + 53, 0, 20),
        (50.0, 23.0, 23.0, 17.5, seed + 67, 1, 28),
    ]:
        paint_canopy_from_clusters(
            rgba,
            make_bough_clusters(cx, cy, rx, ry, sd, tone_bias=tb, count=den, layered_pad=True),
            "leaf_ancient", s,
            backing_blobs=[(cx, cy + 1.0, rx * 0.62, ry * 0.60, 1)],
            outline_col=OUTLINES["ancient"],
        )

    if ground:
        paint_root_tufts_104(rgba, make_root_tufts(52.0, 115.0, spread=18.5, seed=seed), s)
    return rgba
