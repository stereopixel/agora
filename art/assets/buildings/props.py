"""High-detail medieval architectural props: grained stairs, barrel, trestle bench, corbels & nature-reused plants (2x native detail)."""

from __future__ import annotations

import math
import numpy as np
from PIL import Image

from art.assets.nature import bush_leafy, herb_sprout, low_shrub, small_fern

from ._common import PALETTES, composite_over, fill_rect, paint_wood_grain, rgba_canvas, scale_nearest, set_px

DEFAULT_SIZE = (60, 64)


def _crop_and_fit(sprite: np.ndarray, target_w: int, target_h: int) -> np.ndarray:
    """Tightly crop transparent margins of a nature asset and nearest-neighbor fit into (target_w, target_h)."""
    ys, xs = np.where(sprite[..., 3] > 20)
    if len(xs) == 0:
        return rgba_canvas(target_w, target_h)
    cropped = sprite[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    ch, cw = cropped.shape[:2]
    scale = min(target_w / cw, target_h / ch)
    nw = max(6, int(round(cw * scale)))
    nh = max(6, int(round(ch * scale)))
    resized = np.array(Image.fromarray(cropped, "RGBA").resize((nw, nh), Image.NEAREST), dtype=np.uint8)
    out = rgba_canvas(target_w, target_h)
    ox = (target_w - nw) // 2
    oy = target_h - nh
    composite_over(out, resized, ox, oy)
    return out


def draw_wooden_stairs(
    w: int = 60,
    h: int = 64,
    steps: int = 5,
    seed: int = 601,
    size: float | int | None = None,
) -> np.ndarray:
    """Descending wooden stairs at 2x native detail with grained 3D treads, solid beveled risers & sturdy newel posts."""
    tpal = PALETTES["timber"]
    img = rgba_canvas(w, h)

    post_w = max(10, w // 5)
    sx0, sx1 = post_w - 2, w - post_w + 2
    top_y = 10
    avail = h - top_y - 2
    step_h = max(9, avail // steps)

    for i in range(steps):
        y0 = top_y + i * step_h
        y1 = min(h - 1, y0 + step_h)
        if y0 >= h - 2:
            break
        tread_h = min(6, max(4, (y1 - y0) // 2 + 1))
        # Sunlit wood-grained horizontal tread
        paint_wood_grain(
            img, sx0, y0, sx1, y0 + tread_h,
            orientation="horizontal", seed=seed + i * 19,
            outline=False, end_ao=True, tone_shift=1,
        )
        # Bright sunlit front nose lip of tread
        if y0 + tread_h - 1 < y1:
            for x in range(sx0 + 2, sx1 - 2):
                if (x + i) % 5 != 0:
                    set_px(img, x, y0 + tread_h - 1, tpal[5])
        # Solid shaded vertical riser underneath tread lip
        if y0 + tread_h < y1:
            paint_wood_grain(
                img, sx0, y0 + tread_h, sx1, y1,
                orientation="horizontal", seed=seed + i * 31 + 7,
                outline=False, end_ao=True, tone_shift=-1,
            )
            fill_rect(img, sx0, y0 + tread_h, sx1, y0 + tread_h + 1, tpal[1])
        # Cast shadow from left/right newel posts onto step edges
        for y in range(y0, y1):
            set_px(img, sx0, y, tpal[1])
            set_px(img, sx0 + 1, y, tpal[2])
            set_px(img, sx1 - 1, y, tpal[1])

    fill_rect(img, sx0, h - 2, sx1, h, tpal[0])

    # Sturdy wood-grained left & right newel posts with beveled square caps
    for idx_p, px0 in enumerate((0, w - post_w)):
        paint_wood_grain(img, px0, 0, px0 + post_w, 9, orientation="horizontal", seed=seed + 90 + idx_p, tone_shift=1)
        paint_wood_grain(img, px0 + 2, 8, px0 + post_w - 2, h, orientation="vertical", seed=seed + 110 + idx_p, tone_shift=0)
        fill_rect(img, px0 + 2, 9, px0 + post_w - 2, 11, tpal[1])

    return scale_nearest(img, size)


def draw_barrel(w: int = 38, h: int = 28, seed: int = 611, size: float | int | None = None) -> np.ndarray:
    """High-detail bulging wooden barrel with recessed oval top lid, fine-grained curved staves & metallic iron hoops."""
    tpal = PALETTES["timber"]
    ipal = PALETTES["iron"]
    img = rgba_canvas(w, h)
    cx = (w - 1) / 2.0
    rng = np.random.default_rng(seed)

    stave_w = max(5, w // 7)
    for y in range(4, h):
        t_y = (y - 4) / max(1.0, h - 5.0)
        bulge = math.sin(t_y * math.pi)
        half_w = (w * 0.36) + bulge * (w * 0.13)
        x0 = int(round(cx - half_w))
        x1 = int(round(cx + half_w))
        for x in range(max(0, x0), min(w, x1 + 1)):
            if x == x0 or x == x1 or y == h - 1:
                set_px(img, x, y, tpal[0])
                continue
            u = (x - cx) / max(1.0, half_w)
            stave_seam = abs((x - int(round(cx))) % stave_w) == 0
            cyl = 1.0 - ((u + 0.18) ** 2) * 0.92
            base = 2.6 + cyl * 3.1
            if stave_seam:
                base -= 1.25
            if rng.random() < 0.20:
                base -= 0.50
            elif rng.random() > 0.84:
                base += 0.45
            set_px(img, x, y, tpal[max(1, min(6, int(round(base))))])

    # Recessed oval top lid with wooden rim
    rx, ry = w * 0.35, 4.0
    cy_top = 5.5
    for y in range(0, 12):
        for x in range(w):
            d = ((x - cx) / max(1.0, rx)) ** 2 + ((y - cy_top) / max(1.0, ry)) ** 2
            if d <= 1.25:
                if d >= 0.80:
                    set_px(img, x, y, tpal[0] if y < cy_top else tpal[5])
                else:
                    set_px(img, x, y, tpal[1] if y < cy_top else tpal[2])

    # Two crisp 2px iron hoops with metallic specular glint
    for hy in (11, h - 7):
        t_y = (hy - 4) / max(1.0, h - 5.0)
        half_w = (w * 0.36) + math.sin(t_y * math.pi) * (w * 0.13)
        x0 = max(1, int(round(cx - half_w)) + 1)
        x1 = min(w - 2, int(round(cx + half_w)) - 1)
        for x in range(x0, x1 + 1):
            u = (x - cx) / max(1.0, half_w)
            col = ipal[3] if -0.35 < u < 0.08 else (ipal[2] if u < 0.45 else ipal[1])
            set_px(img, x, hy, col)
            if hy + 1 < h - 1:
                set_px(img, x, hy + 1, ipal[1])
            if hy + 2 < h - 1:
                set_px(img, x, hy + 2, ipal[0])

    return scale_nearest(img, size)


def draw_trestle_bench(w: int = 52, h: int = 34, seed: int = 621, size: float | int | None = None) -> np.ndarray:
    """High-detail wood-grained medieval trestle bench with sturdy X-crossed legs."""
    tpal = PALETTES["timber"]
    img = rgba_canvas(w, h)

    # Thick wood-grained tabletop plank
    paint_wood_grain(img, 0, 0, w, 10, orientation="horizontal", seed=seed, tone_shift=1)

    # Sturdy crossed X-legs beneath tabletop
    leg_y0, leg_y1 = 9, h - 1
    x_left, x_right = 8, w - 9
    for y in range(leg_y0, leg_y1):
        t = (y - leg_y0) / max(1.0, leg_y1 - 1 - leg_y0)
        lx1 = int(round(x_left + t * (x_right - x_left)))
        lx2 = int(round(x_right - t * (x_right - x_left)))
        for cx_leg, tone in ((lx2, 0), (lx1, 1)):
            for dx in range(-4, 5):
                px = cx_leg + dx
                if 0 <= px < w:
                    if dx in (-4, 4) or y == leg_y1 - 1:
                        set_px(img, px, y, tpal[0])
                    else:
                        c_base = 5 if dx <= -2 else (4 if dx <= 0 else (3 if dx <= 2 else 2))
                        col_i = max(2, min(6, c_base + tone - (1 if y < leg_y0 + 3 else 0)))
                        set_px(img, px, y, tpal[col_i])

    return scale_nearest(img, size)


def draw_corbel(w: int = 14, h: int = 10, seed: int = 625) -> np.ndarray:
    """Wood-grained carved under-eave timber corbel bracket."""
    tpal = PALETTES["timber"]
    img = rgba_canvas(w, h)
    paint_wood_grain(img, 0, 0, w, h, orientation="horizontal", seed=seed, tone_shift=-1)
    for dy in (h - 2, h - 1):
        inset = 1 if dy == h - 2 else 2
        for x in range(inset):
            set_px(img, x, dy, (0, 0, 0), 0)
            set_px(img, w - 1 - x, dy, (0, 0, 0), 0)
        set_px(img, inset, dy, tpal[0])
        set_px(img, w - 1 - inset, dy, tpal[0])
    return img


def draw_under_eave_box(w: int = 48, h: int = 14, seed: int = 627) -> np.ndarray:
    """Wood-grained recessed timber fascia box tucked beneath House A's overhang."""
    img = rgba_canvas(w, h)
    paint_wood_grain(img, 0, 0, w, h, orientation="horizontal", seed=seed, tone_shift=-1)
    return img


def draw_potted_plant(w: int = 18, h: int = 30, seed: int = 631, size: float | int | None = None) -> np.ndarray:
    """Terracotta clay pot topped with crisp foliage directly reused from `art/assets/nature`."""
    ppal = PALETTES["terracotta_pot"]
    img = rgba_canvas(w, h)

    flora_src = herb_sprout.draw(seed=seed, ground=False, shadow=False) if (seed % 2 == 0) else small_fern.draw(seed=seed, ground=False, shadow=False)
    foliage_h = max(14, h - 10)
    flora = _crop_and_fit(flora_src, w, foliage_h)
    composite_over(img, flora, 0, 0)

    # Sculpted terracotta clay pot at bottom (12px tall)
    pot_h = max(10, h // 3 + 2)
    pot_y0 = h - pot_h
    cx = (w - 1) / 2.0
    for dy in range(pot_h):
        py = pot_y0 + dy
        if dy < 3:
            inset = 0
        elif dy < pot_h - 3:
            inset = 2
        else:
            inset = 3
        x0, x1 = inset, w - 1 - inset
        for x in range(x0, x1 + 1):
            if x == x0 or x == x1 or dy == 0 or dy == pot_h - 1:
                set_px(img, x, py, ppal[0])
            elif dy == 3:
                set_px(img, x, py, ppal[1])  # crisp shadow directly under pot rim
            else:
                u = (x - cx) / max(1.0, (x1 - x0) * 0.5)
                col = ppal[3] if u < -0.15 else (ppal[2] if u < 0.35 else ppal[1])
                set_px(img, x, py, col)

    return scale_nearest(img, size)


def draw_shrub(w: int = 30, h: int = 28, seed: int = 641, size: float | int | None = None) -> np.ndarray:
    """Lush leafy planter shrub directly reusing `art/assets/nature/bush_leafy` & `low_shrub`."""
    src = bush_leafy.draw(seed=seed, ground=False, shadow=False) if (seed % 2 == 0) else low_shrub.draw(seed=seed, ground=False, shadow=False)
    img = _crop_and_fit(src, w, h)
    return scale_nearest(img, size)


def draw(size: float | int | None = None, seed: int = 601) -> np.ndarray:
    return draw_wooden_stairs(*DEFAULT_SIZE, seed=seed, size=size)
