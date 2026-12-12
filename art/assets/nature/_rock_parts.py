"""Shared declarative granite crag rock builder for Row 5, reusing `_craft.py` primitives
distilled from our approved `rock_mound_moss.py` deep dive."""

from __future__ import annotations

import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    CRAFT_PALETTES,
    FERN_PALETTES,
    MOSS_CLUSTERS,
    TUFT_STAMPS,
    hue_outline,
    make_granite_fields,
    paint_crag_shoulder,
    paint_fern_frond,
    paint_stepped_shadow,
    shade_crag_volume,
    stamp_kernel,
)


def build_crag_rock(
    default_size: tuple[int, int],
    size: float | int | None,
    seed: int,
    *,
    shoulders: list[tuple],
    shadows: list[tuple[float, float, float, float]],
    under_bed: tuple[float, float, float, float],
    volume_shade: dict,
    back_ferns: list[tuple[float, float, float, float, float, float, str]] | None = None,
    fg_ferns: list[tuple[float, float, float, float, float, float, str]] | None = None,
    crevice_moss: list[tuple[float, float, int]] | None = None,
    fg_moss: list[tuple[float, float, int]] | None = None,
    tufts_back: list[tuple[float, float, int]] | None = None,
    tufts_front: list[tuple[float, float, int]] | None = None,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    """Assemble a unified eroded granite crag with stepped shadow, ferns, moss, and grass tufts."""
    w, h, s = resolve_scale(default_size, size)
    rng = np.random.default_rng(seed)
    ux, uy, mottle, speckle = make_granite_fields(w, h, s, rng)
    res = np.zeros((h, w, 4), np.uint8)

    if shadow and shadows:
        paint_stepped_shadow(res, ux, uy, shadows)

    cool_f, warm_f, moss_p = FERN_PALETTES["cool"], FERN_PALETTES["warm"], FERN_PALETTES["moss"]

    if ground:
        if back_ferns:
            bf = np.zeros((h, w, 4), np.uint8)
            for x0, y0, x1, y1, fw, arch, pal_k in back_ferns:
                paint_fern_frond(bf, ux, uy, s, x0, y0, x1, y1, fw, warm_f if pal_k == "warm" else cool_f, arch=arch)
            res = composite_over(res, hue_outline(bf, (42, 68, 42), (32, 56, 42), (26, 48, 40), (24, 44, 38)))
        bx, by, brx, bry = under_bed
        bed_m = (((ux - bx) / max(1.0, brx)) ** 2 + ((uy - by) / max(1.0, bry)) ** 2 + 0.14 * np.sin(ux * 0.7)) < 1.0
        res[bed_m] = (54, 82, 42, 255)

    # Unified eroded granite crag + directional volume shade + crevice moss + ONE exterior hue outline
    stones = np.zeros((h, w, 4), np.uint8)
    for spec in shoulders:
        paint_crag_shoulder(stones, ux, uy, mottle, speckle, s, *spec)
    shade_crag_volume(stones, ux, uy, **volume_shade)

    if crevice_moss:
        for mx, my, ki in crevice_moss:
            stamp_kernel(stones, mx * s, my * s, MOSS_CLUSTERS[ki], moss_p, 0, level_bias=1, s=s, min_px=3)

    res = composite_over(res, hue_outline(stones, (72, 74, 66), (54, 60, 56), (40, 48, 50), (34, 42, 44)))

    if ground:
        if fg_ferns:
            ff = np.zeros((h, w, 4), np.uint8)
            for x0, y0, x1, y1, fw, arch, pal_k in fg_ferns:
                paint_fern_frond(ff, ux, uy, s, x0, y0, x1, y1, fw, warm_f if pal_k == "warm" else cool_f, arch=arch)
            res = composite_over(res, hue_outline(ff, (42, 68, 42), (32, 56, 42), (26, 48, 40), (24, 44, 38)))

        if fg_moss:
            for mx, my, ki in fg_moss:
                stamp_kernel(res, mx * s, my * s, MOSS_CLUSTERS[ki], moss_p, 0, level_bias=1, s=s, min_px=3)

        gpal = CRAFT_PALETTES["grass"]
        if tufts_back:
            for gx, gy, bt in tufts_back:
                stamp_kernel(res, gx * s, gy * s, TUFT_STAMPS[0], gpal, bt, level_bias=0, s=s * 1.10, min_px=2, anchor_y=1.0)
        if tufts_front:
            for gx, gy, bt in tufts_front:
                stamp_kernel(res, gx * s, gy * s, TUFT_STAMPS[1], gpal, bt, level_bias=1, s=s, min_px=2, anchor_y=1.0)

    return res
