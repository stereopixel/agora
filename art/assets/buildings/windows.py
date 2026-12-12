"""High-detail medieval mullioned windows, arched stone windows, and 1:1 nature-powered flower boxes (2x native detail)."""

from __future__ import annotations

import math
import numpy as np

from art.assets.nature._botanicals import make_bush_flower
from art.assets.nature._craft import stamp_pixel_sprite
from art.assets.nature._flora_parts import paint_blade_rosette

from ._common import PALETTES, composite_over, fill_rect, paint_wood_grain, rgba_canvas, scale_nearest, set_px
from .stone_wall import draw_stone_arch_frame

DEFAULT_SIZE = (40, 52)

# Coral-rose 5-petal blossom sprites built directly with art/assets/nature/_botanicals (stamped at 1:1 native crispness!)
_ROSE_LG = make_bush_flower(
    petal_hi=(250, 194, 186),
    petal_mid=(235, 126, 132),
    petal_sh=(166, 56, 72),
    center_hi=(252, 226, 150),
    center_lo=(202, 114, 72),
    notch=(52, 24, 28),
    kind="large",
)
_ROSE_MED = make_bush_flower(
    petal_hi=(250, 194, 186),
    petal_mid=(235, 126, 132),
    petal_sh=(166, 56, 72),
    center_hi=(252, 226, 150),
    center_lo=(202, 114, 72),
    notch=(52, 24, 28),
    kind="med",
)
_ROSE_SM = make_bush_flower(
    petal_hi=(250, 194, 186),
    petal_mid=(235, 126, 132),
    petal_sh=(166, 56, 72),
    center_hi=(252, 226, 150),
    center_lo=(202, 114, 72),
    notch=(52, 24, 28),
    kind="small",
)


def draw_mullioned_window(
    w: int = 40,
    h: int = 52,
    cols: int = 2,
    rows: int = 3,
    flower_box: bool = False,
    seed: int = 37,
) -> np.ndarray:
    """Render a recessed medieval timber window at 2x native detail with grained frame, warm amber glass, and beveled 2px muntins."""
    img = rgba_canvas(w, h)
    tpal = PALETTES["timber"]
    gpal = PALETTES["window_glass"]

    frame_t = max(4, min(6, w // 7))
    sill_h = max(6, min(8, h // 7))
    paint_wood_grain(img, 2, 0, w - 2, frame_t, orientation="horizontal", seed=seed + 1, tone_shift=0)
    paint_wood_grain(img, 0, h - sill_h, w, h, orientation="horizontal", seed=seed + 2, tone_shift=1)
    paint_wood_grain(img, 2, frame_t - 1, 2 + frame_t, h - sill_h + 1, orientation="vertical", seed=seed + 3, tone_shift=0)
    paint_wood_grain(img, w - 2 - frame_t, frame_t - 1, w - 2, h - sill_h + 1, orientation="vertical", seed=seed + 4, tone_shift=-1)

    gx0, gx1 = 2 + frame_t, w - 2 - frame_t
    gy0, gy1 = frame_t, h - sill_h
    gw = max(4, gx1 - gx0)
    gh = max(4, gy1 - gy0)

    # Warm dark amber-sepia glass with smooth diagonal reflection sheen & upper lintel shadow
    for y in range(gy0, gy1):
        for x in range(gx0, gx1):
            lx = x - gx0
            ly = y - gy0
            if ly <= 1 or lx <= 0 or lx >= gw - 1:
                col = gpal[0]
            elif ly == 2:
                col = gpal[0]
            elif abs((lx - ly) - 2) <= 2 or abs((lx - ly) + 10) <= 1:
                col = gpal[2] if ly < gh - 4 else gpal[3]
            elif ly >= gh - 3:
                col = gpal[3] if lx % 3 != 0 else gpal[2]
            else:
                col = gpal[1]
            set_px(img, x, y, col)

    # Crisp 2px beveled warm-chestnut muntins ON TOP of glass
    v_xs = [gx0 + round(gw * c / cols) for c in range(1, cols)]
    h_ys = [gy0 + round(gh * r / rows) for r in range(1, rows)]

    for vx in v_xs:
        for y in range(gy0, gy1):
            c_l = tpal[2] if y <= gy0 + 2 else (tpal[4] if y % 6 != 0 else tpal[3])
            c_r = tpal[1] if y <= gy0 + 2 else tpal[2]
            set_px(img, vx - 1, y, c_l)
            set_px(img, vx, y, c_r)

    for hy in h_ys:
        for x in range(gx0, gx1):
            set_px(img, x, hy - 1, tpal[4] if x % 4 != 0 else tpal[3])
            set_px(img, x, hy, tpal[2])
            if hy + 1 < gy1:
                set_px(img, x, hy + 1, gpal[0])

    # Sunlit bevel highlights at muntin intersections
    for vx in v_xs:
        for hy in h_ys:
            set_px(img, vx - 1, hy - 1, tpal[5])

    fill_rect(img, gx0, gy1 - 1, gx1, gy1, tpal[0])

    if flower_box:
        fb_h = min(26, max(20, h // 2))
        fb = draw_flower_box(w=w, h=fb_h, seed=seed + 13)
        composite_over(img, fb, 0, h - fb_h)
    return img


def draw_flower_box(w: int = 44, h: int = 26, seed: int = 41) -> np.ndarray:
    """Render an overflowing medieval window flower box at 1:1 native detail using `art/assets/nature` primitives."""
    img = rgba_canvas(w, h)
    box_h = max(9, h // 3 + 1)
    box_y0 = h - box_h

    # Richly wood-grained planter box with beveled sunlit top rim
    paint_wood_grain(img, 2, box_y0, w - 2, h, orientation="horizontal", seed=seed, tone_shift=0)
    tpal = PALETTES["timber"]
    for x in range(2, w - 2):
        set_px(img, x, box_y0, tpal[1])
        if 3 <= x <= w - 4:
            set_px(img, x, box_y0 + 1, tpal[5] if x % 4 != 0 else tpal[4])

    # Render foliage & 5-petal coral-rose blossoms DIRECTLY at 1:1 native scale (zero mushy downsampling!)
    cx = w * 0.5
    base_y = float(box_y0 + 2)

    # Dark earthy forest-olive pointed leaves peeking out at sides & beneath blossoms
    blades = []
    for i, t in enumerate((-0.95, -0.72, -0.45, -0.18, 0.18, 0.45, 0.72, 0.95)):
        lx0 = cx + t * (w * 0.34)
        ly0 = base_y - 1.0
        tip_x = lx0 + t * 8.5
        tip_y = base_y - 9.5 + abs(t) * 4.0 + (1.5 if i % 2 == 0 else -1.0)
        mid_x = (lx0 + tip_x) * 0.5
        mid_y = (ly0 + tip_y) * 0.5 - 2.0
        blades.append({
            "pts": [(lx0, ly0), (mid_x, mid_y), (tip_x, tip_y)],
            "width": 2.7,
            "serrated": False,
            "tone_bias": -0.32 - abs(t) * 0.14,
            "taper_pow": 0.65,
        })
    paint_blade_rosette(img, blades, "leaf_apple", 1.0, seed=seed + 19, outline_col=(26, 40, 20))

    # Dense, lush overlapping coral-rose 5-petal blossom clusters overflowing the wooden rim
    flower_specs = [
        (cx - w * 0.31, base_y - 5.5, _ROSE_MED, False),
        (cx + w * 0.31, base_y - 5.0, _ROSE_MED, True),
        (cx - w * 0.16, base_y - 9.5, _ROSE_LG, False),
        (cx + w * 0.15, base_y - 9.0, _ROSE_LG, True),
        (cx, base_y - 11.0, _ROSE_LG, False),
        (cx - w * 0.22, base_y - 2.5, _ROSE_MED, True),
        (cx + w * 0.02, base_y - 3.5, _ROSE_LG, True),
        (cx + w * 0.22, base_y - 2.5, _ROSE_MED, False),
    ]
    for fx, fy, sp, flip in flower_specs:
        stamp_pixel_sprite(img, sp, fx, fy, 1.0, flip_x=flip)

    return img


def draw_arched_stone_window(w: int = 36, h: int = 48, seed: int = 47) -> np.ndarray:
    """Render House A's gothic pointed limestone window at 2x native detail with warm dark recessed glass."""
    img = rgba_canvas(w, h)
    gpal = PALETTES["window_glass"]
    jamb_w = max(6, w // 5)
    inner_w = w - 2 * jamb_w
    inner_h = h - jamb_w
    ix0 = jamb_w
    ix1 = ix0 + inner_w
    cx = w / 2.0
    spring_y = h - inner_h + inner_w // 2 + 4
    off = inner_w * 0.24
    in_r = inner_w / 2.0 + off

    for y in range(h):
        for x in range(ix0, ix1):
            dx = x + 0.5 - cx
            if y < spring_y:
                dy = spring_y - (y + 0.5)
                if max(math.hypot(dx + off, dy), math.hypot(dx - off, dy)) > in_r:
                    continue
            if y >= h - 5:
                continue
            ly = y - (h - inner_h)
            lx = x - ix0
            if ly < 5 or lx <= 1 or lx >= inner_w - 2:
                col = gpal[0]
            elif abs((lx - ly) - 2) <= 2:
                col = gpal[2]
            elif y >= h - 10:
                col = gpal[3] if lx % 3 != 0 else gpal[2]
            else:
                col = gpal[1]
            set_px(img, x, y, col)

    arch = draw_stone_arch_frame(w, h, inner_w=inner_w, inner_h=inner_h, pointed=True, seed=seed)
    composite_over(img, arch, 0, 0)
    spal = PALETTES["stone"]
    fill_rect(img, 2, h - 5, w - 2, h, spal[1])
    fill_rect(img, 3, h - 4, w - 3, h - 2, spal[5])
    fill_rect(img, 3, h - 2, w - 3, h - 1, spal[3])
    return img


def draw(size: float | int | None = None, seed: int = 37) -> np.ndarray:
    img = draw_mullioned_window(*DEFAULT_SIZE, seed=seed)
    return scale_nearest(img, size)
