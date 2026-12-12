"""Row 6, Asset 1: Cut Tree Stump with Growth Rings & Mossy Grass Base (76x63 native)."""

from __future__ import annotations

import numpy as np

from ._tree_parts import (
    OUTLINES,
    _alpha_over,
    _apply_pixel_outline,
    _new_canvas,
    make_root_flare,
    make_root_tufts,
    paint_bark_assembly,
    paint_grass_mound,
    paint_root_tufts_104,
)
from ._wood_parts import make_canvas_prop, paint_cut_wood_face

DEFAULT_SIZE = (76, 63)


def draw(size: float | int | None = None, seed: int = 601, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)

    paint_grass_mound(
        rgba, cx=38.0, cy=48.0, rx=32.0, ry=14.0, s=s, seed=seed,
        ground=ground, shadow=shadow, shadow_shift=(7.5, -2.0),
    )

    # Wide, stout fluted stump body (clipped flat at top_y so growth-ring cut face sits flush!)
    stump = _new_canvas(w, h)
    segs = [
        ([(38.0, 46.0), (38.0, 32.0), (38.0, 20.0)], [22.5, 20.5, 21.5]),
        *make_root_flare(38.0, 44.0, spread=25.0, width=4.6, seed=seed),
    ]
    paint_bark_assembly(
        stump, segs, "bark_olive", s, seed=seed + 11,
        canopy_shadow_y=-10.0, root_embed_y=44.0, root_moss_tint=0.0,
        outline_col=OUTLINES["bark"],
    )
    H, W = stump.shape[:2]
    yy = np.mgrid[0:H, 0:W][0]
    stump[yy < 20.0 * s] = 0
    paint_cut_wood_face(stump, cx=38.0, cy=19.5, rx=21.8, ry=13.0, s=s, seed=seed + 23)
    _apply_pixel_outline(stump, OUTLINES["bark"], thickness=max(1, int(round(s))), skip_mask=(yy > 44.0 * s))
    _alpha_over(rgba, stump)

    if ground:
        paint_root_tufts_104(rgba, make_root_tufts(38.0, 45.0, spread=22.0, seed=seed), s)
    return rgba
