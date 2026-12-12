"""50x-calibrated medieval chimneys: warm weathered plaster chimney & tightly-packed warm-limestone cobblestone chimney."""

from __future__ import annotations

import math
import numpy as np

from ._common import PALETTES, fill_rect, rgba_canvas, scale_nearest, set_px
from .stone_wall import _LIME_OLIVE, _LIME_WARM

DEFAULT_SIZE = (24, 34)


def draw_plaster_chimney(
    w: int = 24,
    h: int = 34,
    seed: int = 501,
    size: float | int | None = None,
) -> np.ndarray:
    """House A tapered weathered plaster chimney with rounded bell rim, cylindrical lighting, and beveled collar."""
    pal = PALETTES["chimney_plaster"]
    gpal = PALETTES["window_glass"]
    rng = np.random.default_rng(seed)
    img = rgba_canvas(w, h)

    cx = (w - 1) / 2.0
    s_w = w / 24.0
    s_h = h / 34.0
    top_h = max(6, int(round(9 * s_h)))
    collar_y = h - max(6, int(round(9 * s_h)))

    for y in range(h):
        if y < top_h:
            t_top = y / max(1.0, float(top_h))
            half_w = (6.4 + 1.3 * math.sin(t_top * math.pi * 0.5)) * s_w
        elif y < collar_y:
            t_mid = (y - top_h) / max(1.0, collar_y - top_h)
            half_w = (7.7 + 2.8 * (t_mid ** 0.85)) * s_w
        else:
            half_w = 10.5 * s_w

        x0 = max(0, int(round(cx - half_w)))
        x1 = min(w - 1, int(round(cx + half_w)))

        for x in range(x0, x1 + 1):
            if y == 0 and (x <= x0 + 1 or x >= x1 - 1):
                continue
            if y == 1 and (x == x0 or x == x1):
                continue

            is_edge = (x == x0 or x == x1 or y == 0 or y == h - 1)
            if y == 1 and (x == x0 + 1 or x == x1 - 1):
                is_edge = True
            if is_edge:
                set_px(img, x, y, pal[0])
                continue

            flue_y0 = max(2, int(round(2 * s_h)))
            flue_y1 = max(5, int(round(7 * s_h)))
            flue_pad = max(2, int(round(2 * s_w)))
            if flue_y0 <= y <= flue_y1 and (x0 + flue_pad <= x <= x1 - flue_pad):
                if (y in (flue_y0, flue_y1)) and (x in (x0 + flue_pad, x1 - flue_pad)):
                    set_px(img, x, y, pal[4])
                    continue
                if y == flue_y0 or x == x0 + flue_pad or x == x1 - flue_pad:
                    set_px(img, x, y, pal[0])
                elif y <= flue_y0 + max(1, int(round(s_h))):
                    set_px(img, x, y, gpal[2])
                elif y <= flue_y0 + max(2, int(round(2 * s_h))):
                    set_px(img, x, y, gpal[1])
                else:
                    set_px(img, x, y, gpal[0])
                continue

            if y <= top_h:
                u = (x - x0) / max(1.0, x1 - x0)
                t = 5 if (0.28 < u < 0.88 or y <= max(2, int(round(2 * s_h)))) else 4
                if y >= top_h - 1:
                    t = 3
                set_px(img, x, y, pal[t])
                continue

            collar_band = max(2, int(round(2.5 * s_h)))
            if collar_y <= y < collar_y + collar_band:
                dy_c = y - collar_y
                if dy_c == 0:
                    set_px(img, x, y, pal[5 if x > cx - 3 * s_w else 4])
                elif dy_c < collar_band - 1:
                    set_px(img, x, y, pal[4 if x > cx - 2 * s_w else 3])
                else:
                    set_px(img, x, y, pal[0])
                continue
            if y == collar_y + collar_band:
                set_px(img, x, y, pal[1])
                continue

            if y > collar_y + collar_band:
                u = (x - x0) / max(1.0, x1 - x0)
                t = 2 if u < 0.25 else (4 if u < 0.68 else 5)
                if y == collar_y + collar_band + 1:
                    t = max(1, t - 1)
                set_px(img, x, y, pal[t])
                continue

            u = (x - x0) / max(1.0, x1 - x0)
            cyl = 1.0 - ((u - 0.64) * 1.55) ** 2
            lvl = 2.0 + 2.8 * max(0.0, cyl)
            if y <= top_h + max(2, int(round(1.5 * s_h))):
                lvl -= 0.85
            # Broad organic weathered stucco patches (scaled to chimney size — NO polka dots!)
            blotch = (
                math.sin(x * (0.28 / max(1.0, s_w)) + y * (0.20 / max(1.0, s_h)) + seed) * 0.55
                + math.cos(x * (0.18 / max(1.0, s_w)) - y * (0.32 / max(1.0, s_h)) - seed * 0.5) * 0.45
            )
            if blotch < -0.22:
                lvl -= 1.05
            elif blotch > 0.42:
                lvl += 0.40
            if rng.random() < 0.08:
                lvl += rng.choice([-0.35, 0.30])

            idx = max(1, min(len(pal) - 1, int(round(lvl))))
            set_px(img, x, y, pal[idx])

    return scale_nearest(img, size)


def draw_stone_chimney(
    w: int = 26,
    h: int = 48,
    slope_cut: bool = True,
    seed: int = 521,
    size: float | int | None = None,
) -> np.ndarray:
    """50x-detailed warm-limestone square-capped chimney sitting on tightly packed rounded cobbles with 1px warm crevices."""
    gpal = PALETTES["window_glass"]
    rng = np.random.default_rng(seed)
    img = rgba_canvas(w, h)
    mortar = (62, 52, 42)
    outline = (46, 37, 30)

    # 1. Warm cream/buff limestone beveled square chimney cap scaled proportionally to (w, h)
    s = w / 26.0
    cap_h = max(18, int(round(20 * (h / 48.0))))
    bevel = max(1, int(round(1.5 * s)))
    fill_rect(img, 0, 0, w, cap_h, outline)
    fill_rect(img, 1, 1, w - 1, cap_h - 1, _LIME_WARM[6])
    fill_rect(img, 1, 1, w - 1, 1 + bevel, _LIME_WARM[7])
    fill_rect(img, 1, 1, 1 + bevel, cap_h - 1, _LIME_WARM[7])
    fill_rect(img, 1, cap_h - 1 - bevel, w - 1, cap_h - 1, _LIME_WARM[3])
    fill_rect(img, w - 1 - bevel, 1, w - 1, cap_h - 1, _LIME_WARM[3])
    for y in range(1, cap_h - 1):
        for x in range(1, w - 1):
            if (x <= 3 * s or x >= w - 4 * s or y <= 3 * s or y >= cap_h - 4 * s) and rng.random() < 0.14:
                set_px(img, x, y, _LIME_WARM[5])

    # Recessed square dark flue with subtle soot gradient
    pad_x = max(4, int(round(4 * s)))
    pad_y = max(4, int(round(4 * s)))
    fx0, fy0, fx1, fy1 = pad_x, pad_y, w - pad_x, cap_h - pad_y - 1
    fill_rect(img, fx0 - 1, fy0 - 1, fx1 + 1, fy1 + 1, _LIME_WARM[3])
    fill_rect(img, fx0, fy0, fx1, fy1, outline)
    for y in range(fy0 + 1, fy1 - 1):
        for x in range(fx0 + 1, fx1 - 1):
            gt = 0 if y <= fy0 + max(2, int(round(2 * s))) else (2 if y >= fy1 - max(3, int(round(3 * s))) else 1)
            if rng.random() < 0.12 and gt == 1:
                gt = 2
            set_px(img, x, y, gpal[gt])
    fill_rect(img, fx0, fy1, fx1, fy1 + max(1, int(round(s))), _LIME_WARM[7])

    # Chunky stone collar lip directly under cap
    collar_h = max(3, int(round(3 * s)))
    fill_rect(img, 1, cap_h, w - 1, cap_h + collar_h, outline)
    fill_rect(img, 2, cap_h + 1, w - 2, cap_h + collar_h - 1, _LIME_WARM[5])

    # 2. Tightly-packed rounded warm-limestone & olive-buff fieldstones/cobbles scaled to s
    sx0, sx1 = max(3, int(round(3 * s))), w - max(3, int(round(3 * s)))
    sy0 = cap_h + collar_h
    centers = []
    cy_cur = sy0 + int(round(3 * s))
    row_i = 0
    while cy_cur < h + int(round(3 * s)):
        cx_cur = sx0 + int(round((2 if row_i % 2 == 0 else 4.5) * s))
        while cx_cur < sx1 + int(round(3 * s)):
            jx = cx_cur + float(rng.uniform(-1.3 * s, 1.3 * s))
            jy = cy_cur + float(rng.uniform(-1.0 * s, 1.0 * s))
            is_olive = rng.random() < 0.42
            t_shift = int(rng.choice([-1, 0, 0, 1]))
            centers.append((jx, jy, is_olive, t_shift))
            cx_cur += max(4, int(round(rng.integers(5, 8) * s)))
        cy_cur += max(4, int(round(rng.integers(4, 7) * s)))
        row_i += 1

    for y in range(sy0, h):
        for x in range(sx0, sx1):
            if slope_cut:
                diag_y = sy0 + int(round(4 * s)) + (x - sx0)
                if y > diag_y + 1:
                    continue
                if y >= diag_y:
                    set_px(img, x, y, (56, 36, 26))
                    continue

            if x == sx0 or x == sx1 - 1 or y == h - 1:
                set_px(img, x, y, outline)
                continue

            d1, d2 = 1e9, 1e9
            best = centers[0]
            for c_info in centers:
                dx = (x - c_info[0]) * 0.90
                dy = (y - c_info[1]) * 1.12
                d = math.hypot(dx, dy)
                if d < d1:
                    d2 = d1
                    d1 = d
                    best = c_info
                elif d < d2:
                    d2 = d

            # Tight 1px soft warm-brown stone crevices
            if (d2 - d1) < max(0.58, 0.48 * s):
                set_px(img, x, y, mortar)
                continue

            cx_b, cy_b, is_olive, t_shift = best
            pal = _LIME_OLIVE if is_olive else _LIME_WARM
            dy_c = (y - cy_b) / max(1.0, s)
            dx_c = (x - cx_b) / max(1.0, s)
            lvl = 5.0 + t_shift - 0.65 * dy_c - 0.35 * dx_c
            if y < sy0 + max(2, int(round(2.5 * s))):
                lvl -= 1.8
            elif y < sy0 + max(4, int(round(4.5 * s))):
                lvl -= 0.9

            set_px(img, x, y, pal[max(1, min(7, int(round(lvl))))])

    return scale_nearest(img, size)


def draw(size: float | int | None = None, seed: int = 501) -> np.ndarray:
    return draw_plaster_chimney(DEFAULT_SIZE[0], DEFAULT_SIZE[1], seed=seed, size=size)
