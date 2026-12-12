"""Row 6, Asset 4: Gnarled Dead Root Stump (62x66 native, reusing `_tree_parts`)."""

from __future__ import annotations

import numpy as np

from ._tree_parts import OUTLINES, paint_bark_assembly, paint_root_tufts_104
from ._wood_parts import make_canvas_prop, paint_ground_shadow

DEFAULT_SIZE = (62, 66)


def draw(size: float | int | None = None, seed: int = 604, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)

    if shadow:
        paint_ground_shadow(rgba, [(36.0, 52.0, 18.0, 8.5)], s)
    if ground:
        from ._tree_parts import paint_grass_mound
        paint_grass_mound(rgba, cx=32.0, cy=52.0, rx=24.0, ry=11.0, s=s, seed=seed, ground=True, shadow=False)

    # Twisting skeletal dead driftwood trunk with curving bare upper branches & mossy splayed roots
    segs = [
        # Sinuous twisting main dead trunk
        ([(28.0, 46.0), (35.0, 36.0), (32.0, 24.0), (26.0, 14.0), (22.0, 7.0)], [6.8, 5.4, 4.4, 3.0, 1.5]),
        # Skeletal left curving dead branch
        ([(30.0, 26.0), (20.0, 23.0), (13.0, 18.0)], [3.0, 2.0, 1.2]),
        # Right upturned dead branch stub
        ([(34.0, 31.0), (42.0, 27.0), (44.0, 20.0)], [2.8, 2.0, 1.3]),
        # Small top-right fork
        ([(28.0, 18.0), (33.0, 12.0), (36.0, 9.0)], [2.2, 1.5, 1.0]),
        # 4 gnarled splayed driftwood roots
        ([(28.0, 44.0), (17.0, 48.0), (8.0, 51.0)], [4.2, 3.0, 1.8]),
        ([(30.0, 46.0), (23.0, 54.0), (18.0, 59.0)], [3.8, 2.8, 1.6]),
        ([(33.0, 45.0), (36.0, 54.0), (37.0, 59.0)], [3.4, 2.4, 1.4]),
        ([(36.0, 43.0), (45.0, 47.0), (52.0, 49.0)], [3.6, 2.5, 1.5]),
    ]
    paint_bark_assembly(
        rgba, segs, "bark_ancient", s, seed=seed + 19,
        moss_zones=[(16.0, 51.0, 6.0, 5.0), (44.0, 47.0, 5.5, 4.5), (27.0, 55.0, 5.0, 4.0)],
        canopy_shadow_y=-10.0, root_embed_y=57.0, root_moss_tint=0.45,
        outline_col=OUTLINES["bark"],
    )

    if ground:
        paint_root_tufts_104(rgba, [(12, 54, 4), (24, 59, 5), (34, 61, 5), (45, 53, 4)], s)
    return rgba
