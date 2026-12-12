"""High-detail medieval vertical-plank wooden doors (2x native detail, fine wood grain & bright hollow silver ring)."""

from __future__ import annotations

import math
import numpy as np

from ._common import PALETTES, composite_over, paint_wood_grain, rgba_canvas, scale_nearest, set_px
from .stone_wall import draw_stone_arch_frame

DEFAULT_SIZE = (68, 80)


def _hash(a: int, b: int, seed: int) -> float:
    n = (a * 374761393 + b * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def _draw_iron_ring(img: np.ndarray, cx: int, cy: int) -> None:
    """Crisp bright silver hollow metallic ring knocker (2x native detail, dark wood visible in center)."""
    iron = PALETTES["iron"]
    # Soft drop shadow below ring
    for dx in (-3, -2, -1, 0, 1, 2, 3):
        set_px(img, cx + dx, cy + 5, iron[0])
    # Smooth 9x9 hollow circular silver ring (radius ~3.2..4.4)
    for dy in range(-5, 6):
        for dx in range(-5, 6):
            r = math.hypot(dx, dy)
            if 2.1 <= r <= 4.1:
                if r >= 3.5 or r <= 2.4:
                    col = iron[1] if (dx + dy > 0) else iron[2]
                else:
                    col = iron[3] if (dx <= 0 and dy <= 1) else (iron[2] if dx + dy <= 2 else iron[1])
                set_px(img, cx + dx, cy + dy, col)
    # Mounting stud at top of ring
    for dy in (-6, -5):
        for dx in (-1, 0, 1):
            set_px(img, cx + dx, cy + dy, iron[3] if (dx <= 0 and dy == -6) else iron[2])


def draw_wooden_door(
    w: int = 68,
    h: int = 80,
    arched: bool = True,
    seed: int = 29,
) -> np.ndarray:
    """Render a richly wood-grained medieval vertical-plank door at 2x native detail."""
    img = rgba_canvas(w, h)
    dpal = PALETTES["door_wood"]

    if arched:
        jamb_w = max(7, w // 8)
        inner_w = w - 2 * jamb_w
        inner_h = h - jamb_w
        ix0 = jamb_w
        ix1 = ix0 + inner_w
        cx = w / 2.0
        inner_r = inner_w / 2.0
        spring_y = h - inner_h + inner_w // 2
        plank_w = max(6, inner_w // 6)

        for y in range(h):
            for x in range(ix0, ix1):
                dx = x + 0.5 - cx
                if y < spring_y:
                    dy = spring_y - (y + 0.5)
                    d = math.hypot(dx, dy)
                    if d > inner_r:
                        continue
                    dist_arch = inner_r - d
                else:
                    dist_arch = min(x - ix0, ix1 - 1 - x) + 8.0

                lx = x - ix0
                p_idx = lx // plank_w
                plx = lx % plank_w

                # Soft 1px vertical plank groove
                if plx == 0:
                    set_px(img, x, y, dpal[0] if dist_arch < 6.0 else dpal[1])
                    continue

                # Smooth plank cross-section bevel + fine 1px wavy vertical wood grain
                p_rel = plx / max(1.0, plank_w - 1.0)
                if plx == 1:
                    base = 4.35
                elif plx == plank_w - 1:
                    base = 2.35
                else:
                    base = 3.9 - p_rel * 1.1

                base += (_hash(p_idx, 3, seed) - 0.5) * 0.85

                # Fine 1px wavy wood fiber grain running down each plank
                wave = math.sin(y * 0.10 + p_idx * 1.7) * 0.6
                gx = int(round(x + wave))
                g_long = _hash(gx, (y + p_idx * 7) // 7, seed + 19)
                g_mid = _hash(gx, y // 3, seed + 67)
                if g_long < 0.26:
                    base -= 0.90
                elif g_long > 0.78:
                    base += 0.80
                if g_mid < 0.18:
                    base -= 0.40
                elif g_mid > 0.84:
                    base += 0.35

                # Smooth curved 3D shadow cast by overhanging limestone arch
                if y < spring_y + 4 and dist_arch < 9.5:
                    base -= (9.5 - dist_arch) * 0.34
                if lx <= 2 or lx >= inner_w - 3:
                    base -= 0.75
                if y >= h - 5:
                    base -= 0.55

                set_px(img, x, y, dpal[max(0, min(len(dpal) - 1, int(round(base))))])

        arch = draw_stone_arch_frame(w, h, inner_w=inner_w, inner_h=inner_h, pointed=False, seed=seed + 7)
        composite_over(img, arch, 0, 0)
        _draw_iron_ring(img, ix1 - 11, h - 25)
    else:
        # Rectangular wood-grained timber-framed door (House B)
        frame_w = max(6, w // 7)
        paint_wood_grain(img, 0, 0, frame_w, h, orientation="vertical", seed=seed + 1, tone_shift=0)
        paint_wood_grain(img, w - frame_w, 0, w, h, orientation="vertical", seed=seed + 2, tone_shift=0)
        paint_wood_grain(img, 0, 0, w, frame_w + 2, orientation="horizontal", seed=seed + 3, tone_shift=0)

        ix0, ix1 = frame_w, w - frame_w
        iy0, iy1 = frame_w + 2, h
        plank_w = max(6, (ix1 - ix0) // 5)
        for y in range(iy0, iy1):
            for x in range(ix0, ix1):
                lx = x - ix0
                p_idx = lx // plank_w
                plx = lx % plank_w
                if plx == 0:
                    set_px(img, x, y, dpal[0] if y < iy0 + 6 else dpal[1])
                    continue
                p_rel = plx / max(1.0, plank_w - 1.0)
                base = 4.3 if plx == 1 else (2.35 if plx == plank_w - 1 else 3.85 - p_rel * 1.05)
                base += (_hash(p_idx, 7, seed) - 0.5) * 0.80
                wave = math.sin(y * 0.11 + p_idx * 1.5) * 0.6
                gx = int(round(x + wave))
                g_long = _hash(gx, (y + p_idx * 5) // 7, seed + 23)
                if g_long < 0.26:
                    base -= 0.90
                elif g_long > 0.78:
                    base += 0.80
                if y - iy0 < 8:
                    base -= (8 - (y - iy0)) * 0.34
                if lx <= 2 or lx >= (ix1 - ix0) - 3:
                    base -= 0.70
                set_px(img, x, y, dpal[max(0, min(len(dpal) - 1, int(round(base))))])

        _draw_iron_ring(img, ix1 - 10, iy0 + (iy1 - iy0) // 2 + 4)

    return img


def draw(size: float | int | None = None, arched: bool = True, seed: int = 29) -> np.ndarray:
    img = draw_wooden_door(*DEFAULT_SIZE, arched=arched, seed=seed)
    return scale_nearest(img, size)
