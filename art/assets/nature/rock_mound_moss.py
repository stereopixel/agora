"""Row 5, Asset 6: Rugged Mossy Boulder Mound (65x57 native, built on `_craft.py`).

Declarative composition using the v2 eroded granite crag, botanical rosette,
jagged moss cluster, and arched fern primitives distilled from `r05_c06.png`.
"""

from __future__ import annotations

import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    CRAFT_PALETTES,
    FERN_PALETTES,
    MOSS_CLUSTERS,
    ROSETTE_PLANTS,
    TUFT_STAMPS,
    hue_outline,
    make_granite_fields,
    paint_crag_shoulder,
    paint_fern_frond,
    paint_stepped_shadow,
    shade_crag_volume,
    stamp_kernel,
    stamp_pixel_sprite,
)

DEFAULT_SIZE = (65, 57)

# Back-to-front eroded granite shoulders forming ONE unified mountain crag:
# (cx, top_y, bot_y, rx_top, rx_bot, top_h, ridge_x, tilt, cool_r, cool_l, lit, round_bot, seam, arris, crack)
_SHOULDERS = [
    (28.0, 2.2, 29.0, 7.1, 10.8, 8.6, 1.8, -0.04, 0.30, 0.00, 0.12, False, False, 0.75, 0.0),  # 1. Crown peak
    (48.0, 15.0, 41.5, 6.0, 8.2, 6.5, -1.2, 0.20, 1.00, 0.90, -0.14, True, True, 0.35, 0.0),   # 2. Far-right flank
    (17.5, 13.8, 34.5, 5.0, 7.2, 6.4, 1.4, 0.38, 0.26, 0.00, 0.04, False, True, 0.58, 0.0),    # 3. Upper-left
    (10.8, 22.2, 38.5, 4.3, 6.0, 5.4, 0.8, 0.34, 0.30, 0.00, -0.04, True, True, 0.45, 0.0),    # 4. Far-left
    (26.8, 17.0, 37.5, 5.0, 6.6, 5.2, 1.0, 0.06, 0.38, 0.00, 0.02, False, True, 0.58, 0.0),    # 5. Center-left
    (36.8, 18.0, 44.0, 6.0, 7.6, 6.6, -0.5, -0.18, 0.96, 0.08, 0.05, False, True, 0.90, 0.54), # 6. Mid-right prism
    (43.8, 34.5, 46.5, 4.6, 6.4, 4.6, -0.6, -0.22, 0.98, 0.65, -0.16, True, True, 0.32, 0.0),  # 7. Lower-right knob
    (18.8, 29.2, 46.5, 5.6, 7.6, 6.4, 1.2, 0.18, 0.58, 0.00, 0.02, True, True, 0.68, 0.0),     # 8. Lower-left boulder
    (27.4, 39.0, 50.8, 5.2, 7.2, 5.4, 0.5, 0.02, 0.78, 0.08, 0.02, True, True, 0.58, 0.0),     # 9. Front boulder
]


def draw(size: float | int | None = None, seed: int = 56, ground: bool = True, shadow: bool = True) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    ux, uy, mottle, speckle = make_granite_fields(w, h, s, rng)
    res = np.zeros((h, w, 4), np.uint8)

    # 1. Stepped cool-lavender cast shadow
    if shadow:
        paint_stepped_shadow(res, ux, uy, [(42.0, 44.5, 16.5, 10.0), (46.5, 40.5, 13.0, 8.0)])

    cool_f, warm_f, moss_p = FERN_PALETTES["cool"], FERN_PALETTES["warm"], FERN_PALETTES["moss"]

    # 2. Back radiating fern sprays + tight mossy under-bed
    if ground:
        back_ferns = np.zeros((h, w, 4), np.uint8)
        for x0, y0, x1, y1, fw, arch in [
            (47.5, 32.0, 58.5, 25.5, 3.0, 1.2), (49.0, 34.5, 60.5, 29.0, 2.9, 0.9),
            (49.5, 37.5, 62.5, 36.0, 3.1, 0.5), (48.0, 40.0, 59.0, 41.5, 2.8, -0.5),
            (45.5, 42.5, 53.5, 46.5, 2.7, -0.8),
        ]:
            paint_fern_frond(back_ferns, ux, uy, s, x0, y0, x1, y1, fw, cool_f, arch=arch)
        for x0, y0, x1, y1, fw, arch in [(11.5, 36.5, 2.5, 31.5, 2.7, 1.0), (11.5, 39.5, 2.0, 38.5, 2.8, 0.4)]:
            paint_fern_frond(back_ferns, ux, uy, s, x0, y0, x1, y1, fw, warm_f, arch=arch)
        res = composite_over(res, hue_outline(back_ferns, (42, 68, 42), (32, 56, 42), (26, 48, 40), (24, 44, 38)))
        res[(((ux - 28.0) / 18.5) ** 2 + ((uy - 45.5) / 6.2) ** 2 + 0.14 * np.sin(ux * 0.7)) < 1.0] = (54, 82, 42, 255)

    # 3. Unified eroded granite crag + directional volume shade + crevice moss + exterior-only outline
    stones = np.zeros((h, w, 4), np.uint8)
    for spec in _SHOULDERS:
        paint_crag_shoulder(stones, ux, uy, mottle, speckle, s, *spec)
    shade_crag_volume(stones, ux, uy, pocket=(43.0, 32.5, 5.2, 7.5), sky_bounce=(51.5, 24.5, 3.2, 5.5), ground_ao_y=(43.5, 50.5))

    for mx, my, ki in [(27.5, 31.0, 0), (29.2, 34.5, 0), (26.5, 36.2, 1), (29.8, 38.2, 1), (42.2, 42.5, 1), (38.0, 44.5, 1)]:
        stamp_kernel(stones, mx * s, my * s, MOSS_CLUSTERS[ki], moss_p, 0, level_bias=1, s=s, min_px=3)

    res = composite_over(res, hue_outline(stones, (72, 74, 66), (54, 60, 56), (40, 48, 50), (34, 42, 44)))
    stamp_kernel(res, 15.2 * s, 16.0 * s, MOSS_CLUSTERS[1], moss_p, 0, level_bias=1, s=s * 0.85, min_px=2)

    # 4. Upper-right botanical rosette plant + grounded rock cast shadow
    plant = np.zeros((h, w, 4), np.uint8)
    stamp_pixel_sprite(plant, ROSETTE_PLANTS["rock_fern"], 34.0, 4.0, s)
    p_solid = plant[..., 3] > 128
    p_sh = np.zeros((h, w), bool)
    dy_s, dx_s = max(1, int(round(1.6 * s))), max(1, int(round(1.2 * s)))
    p_sh[dy_s:, dx_s:] = p_solid[:-dy_s, :-dx_s]
    sh_hit = p_sh & (~p_solid) & (stones[..., 3] > 128)
    res[sh_hit, :3] = (res[sh_hit, :3].astype(np.float32) * 0.56).astype(np.uint8)
    res = composite_over(res, plant)

    # 5. Foreground radiating side ferns, moss clusters & ragged V-tuft grass fringe
    if ground:
        fg_ferns = np.zeros((h, w, 4), np.uint8)
        for x0, y0, x1, y1, fw, arch in [
            (11.5, 38.0, 4.0, 34.0, 2.3, 0.8), (11.0, 40.5, 2.2, 41.5, 2.5, 0.3),
            (12.5, 42.5, 4.5, 46.5, 2.5, -0.5), (14.5, 44.5, 8.5, 48.5, 2.2, -0.6),
        ]:
            paint_fern_frond(fg_ferns, ux, uy, s, x0, y0, x1, y1, fw, warm_f, arch=arch)
        for x0, y0, x1, y1, fw, arch in [
            (49.0, 35.0, 56.5, 32.0, 2.4, 0.7), (48.0, 38.5, 57.5, 39.5, 2.6, 0.2),
            (46.0, 41.5, 54.5, 45.0, 2.4, -0.5), (43.0, 44.5, 48.5, 49.5, 2.3, -0.7),
        ]:
            paint_fern_frond(fg_ferns, ux, uy, s, x0, y0, x1, y1, fw, cool_f, arch=arch)
        res = composite_over(res, fg_ferns)

        for mx, my, ki in [
            (14.5, 44.0, 0), (45.5, 46.5, 0), (49.5, 44.0, 1), (37.5, 47.0, 1),
            (18.0, 47.5, 1), (54.5, 34.5, 1), (53.0, 38.5, 1), (44.5, 48.2, 0),
        ]:
            stamp_kernel(res, mx * s, my * s, MOSS_CLUSTERS[ki], moss_p, 0, level_bias=1, s=s, min_px=3)

        gpal = CRAFT_PALETTES["grass"]
        for gx, gy, bt in [
            (7.5, 45.5, 3), (11.5, 48.0, 3), (15.5, 50.0, 3), (19.5, 51.5, 3), (23.5, 52.8, 3),
            (27.5, 53.5, 3), (31.5, 53.0, 3), (35.5, 51.5, 3), (39.5, 49.5, 2), (43.5, 49.0, 2), (47.5, 47.5, 2),
        ]:
            stamp_kernel(res, gx * s, gy * s, TUFT_STAMPS[0], gpal, bt, level_bias=0, s=s * 1.15, min_px=2, anchor_y=1.0)
        for gx, gy, bt in [
            (6.0, 44.0, 4), (9.0, 46.8, 4), (12.5, 49.5, 4), (16.0, 50.5, 4), (18.5, 52.0, 5),
            (21.5, 53.2, 5), (24.8, 54.5, 5), (28.2, 55.2, 5), (31.8, 54.6, 4), (35.0, 53.0, 4),
            (37.8, 51.2, 4), (41.2, 49.8, 3), (45.0, 50.2, 3), (48.5, 48.2, 3),
            (16.2, 45.2, 4), (20.8, 49.2, 4), (34.5, 48.5, 3), (39.5, 46.8, 3),
        ]:
            stamp_kernel(res, gx * s, gy * s, TUFT_STAMPS[1], gpal, bt, level_bias=1, s=s, min_px=2, anchor_y=1.0)

    return res
