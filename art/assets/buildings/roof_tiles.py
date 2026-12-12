"""High-detail sculpted clay & wooden roof shingles, ridge cap, gable roof, and dormer (2x native detail)."""

from __future__ import annotations

import math
import numpy as np

from ._common import PALETTES, composite_over, paint_wood_grain, rgba_canvas, scale_nearest, set_px

DEFAULT_SIZE = (176, 120)


def _hash(a: int, b: int, seed: int) -> float:
    n = (a * 374761393 + b * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def draw_ridge_cap(w: int = 176, h: int = 11, palette: str = "roof_terracotta", seed: int = 5) -> np.ndarray:
    """Cylindrical sculpted roof ridge beam with fine horizontal grain and subtle tile joints."""
    img = rgba_canvas(w, h)
    pal = PALETTES[palette]
    for y in range(h):
        v = y / max(1.0, h - 1.0)
        for x in range(w):
            if y == 0 or x == 0 or x == w - 1:
                set_px(img, x, y, pal[0])
            elif y == h - 1:
                set_px(img, x, y, pal[1])
            else:
                if v < 0.28:
                    base = 5.8
                elif v < 0.52:
                    base = 4.9
                elif v < 0.78:
                    base = 3.6
                else:
                    base = 2.2
                hg = _hash(x // 5, y, seed + 17)
                if hg < 0.22:
                    base -= 0.50
                elif hg > 0.80:
                    base += 0.42
                if x > 12 and x < w - 12 and (x % 32 in (0, 1)):
                    base -= 1.3 if y > 2 else 0.7
                set_px(img, x, y, pal[max(1, min(6, int(round(base))))])
    return img


def draw_shingle_roof(
    w: int = 176,
    h: int = 104,
    palette: str = "roof_terracotta",
    tile_w: int = 18,
    tile_h: int = 20,
    seed: int = 7,
    stagger: bool = False,
    with_ridge: bool = True,
    eave_scallop: bool = True,
) -> np.ndarray:
    """Render high-detail, vertically aligned U-shaped clay/wood roof shingles (2x native detail).

    Each 18-20px wide x 20-24px tall shingle features:
    - Smoothly curved rounded-U bottom silhouette with tight 2px scalloped warm shadow underneath
    - Cylindrical 3D dome shading with warm sunlit lower-center belly & curved specular lip
    - Fine 1px vertical brushed clay/wood fiber grain & subtle painterly weathering
    """
    img = rgba_canvas(w, h)
    pal = PALETTES[palette]

    ridge_h = 10 if with_ridge else 0
    body_y0 = ridge_h - 1 if with_ridge else 0
    body_h = h - body_y0

    n_rows = (body_h + tile_h - 1) // tile_h + 2
    n_cols = (w + tile_w - 1) // tile_w + 3
    rng = np.random.default_rng(seed)
    tile_tone = rng.choice([-0.45, -0.22, 0.0, 0.0, 0.22, 0.45], size=(n_rows, n_cols))
    tile_belly_x = rng.uniform(-0.7, 0.7, size=(n_rows, n_cols))

    for py in range(body_y0, h):
        ry_total = py - body_y0
        row = ry_total // tile_h
        ly = ry_total % tile_h
        row_off = (tile_w // 2) if (stagger and row % 2 == 1) else 0

        for px in range(w):
            if px == 0 or px == w - 1:
                set_px(img, px, py, pal[0])
                continue

            shifted_x = px + row_off
            col = shifted_x // tile_w
            lx = shifted_x % tile_w
            tw = tile_w

            # Smoothly rounded U-curve distance from shingle bottom edge
            u_sym = abs((lx - (tw - 1) * 0.5) / max(1.0, (tw - 1) * 0.5))  # 0 at center, 1 at seam
            curve_lift = (u_sym ** 2.6) * 2.8  # bottom corners curve UP by ~2.8px

            # Scalloped bottom eave on lowest row
            if eave_scallop and py >= h - 4:
                dist_eave = (h - 1 - py) - curve_lift
                if dist_eave < -0.2:
                    continue
                if dist_eave < 0.8:
                    set_px(img, px, py, pal[0])
                    continue

            cx = (tw - 1) * 0.5 + tile_belly_x[row % n_rows, col % n_cols]
            u = (lx - cx) / max(1.0, (tw - 1) * 0.5)
            v = ly / max(1.0, tile_h - 1.0)

            # Fine 1px vertical seam between adjacent shingle columns
            if lx == 0:
                set_px(img, px, py, pal[1] if (ly <= 3 or ly >= tile_h - 3) else pal[2])
                continue

            # Check if pixel is below this shingle's curved bottom lip (casts scalloped crease onto next row)
            dist_from_lip = (tile_h - 1 - ly) - curve_lift
            if dist_from_lip < 0.0:
                # Tight dark-rust crevice tucked under rounded corner
                set_px(img, px, py, pal[1])
                continue
            if dist_from_lip < 1.0:
                # Curved lower edge rim of shingle
                set_px(img, px, py, pal[1] if u_sym > 0.72 else pal[2])
                continue

            # Scalloped 2px warm drop shadow cast from the rounded-U shingle directly above
            above_u = u_sym if not stagger else abs((((px + ((tile_w // 2) if (row - 1) % 2 == 1 else 0)) % tile_w) - (tile_w - 1) * 0.5) / max(1.0, (tile_w - 1) * 0.5))
            shadow_h = max(1.2, 2.8 - (above_u ** 2.2) * 1.8) if row > 0 else 2.2

            if ly < shadow_h - 0.8:
                set_px(img, px, py, pal[1])
                continue
            elif ly < shadow_h + 0.6:
                base = 2.1 + (1.0 - u * u) * 0.75
            else:
                # Plump 3D cylindrical shingle body with warm center-vertical ridge & sunlit lower belly
                cyl = 1.0 - (u * u) * 0.75
                vert = 0.22 + v * 0.78
                base = 2.55 + cyl * 2.0 + vert * 1.15

                # Warm sunlit curved U-highlight lip right above the rounded bottom edge
                if 1.0 <= dist_from_lip < 2.8 and u_sym < 0.78:
                    base += 0.85
                elif 2.8 <= dist_from_lip < 4.5 and u_sym < 0.70:
                    base += 0.40

                # Subtle flank roll-off near vertical seams
                if lx <= 2:
                    base -= (3 - lx) * 0.38
                elif lx >= tw - 2:
                    base -= (lx - (tw - 3)) * 0.48

            # Fine 1px vertical brushed clay/wood grain & subtle painterly blotches
            g_fiber = _hash(px, (py + col * 5) // 5, seed + row * 31 + col * 13)
            g_sub = _hash(px // 2, py // 3, seed + 59)
            g_fine = _hash(px, py, seed + 97)
            if g_fiber < 0.22:
                base -= 0.55
            elif g_fiber > 0.80:
                base += 0.45
            if g_sub < 0.18:
                base -= 0.35
            elif g_sub > 0.84:
                base += 0.30
            if g_fine < 0.08:
                base -= 0.28

            base += tile_tone[row % n_rows, col % n_cols]
            base += (ry_total / max(1.0, body_h)) * 0.35

            if with_ridge and ry_total <= 4:
                base -= (4.0 - ry_total) * 0.45

            set_px(img, px, py, pal[max(1, min(6, int(round(base))))])

    if with_ridge:
        ridge = draw_ridge_cap(w, ridge_h, palette=palette, seed=seed + 3)
        composite_over(img, ridge, 0, 0)

    return img


def draw_gable_roof(
    w: int = 144,
    h: int = 248,
    palette: str = "roof_ochre",
    seed: int = 19,
) -> np.ndarray:
    """Render House B's projecting steep gable roof with smooth 16x22px diagonal shingles & beveled ridge."""
    img = rgba_canvas(w, h)
    pal = PALETTES[palette]
    cx = w // 2
    half_w = cx
    ridge_w = 10
    ridge_x0 = cx - ridge_w // 2
    ridge_x1 = ridge_x0 + ridge_w

    tile_u = 16
    tile_v = 22

    for y in range(h):
        for x in range(w):
            dist_c = abs(x - cx)
            top_y = dist_c
            bot_y = h - 1 - (half_w - dist_c)
            if y < top_y or y > bot_y:
                continue

            if y == top_y or y == bot_y or x == 0 or x == w - 1:
                set_px(img, x, y, pal[0])
                continue
            if y == bot_y - 1:
                set_px(img, x, y, pal[1])
                continue

            # Clean cylindrical beveled center ridge beam
            if ridge_x0 <= x < ridge_x1:
                rx = x - ridge_x0
                if rx == 0 or rx == ridge_w - 1:
                    set_px(img, x, y, pal[1])
                else:
                    r_rel = (rx - 1) / max(1.0, ridge_w - 3.0)
                    # Sunlit right-of-center crest
                    base = 5.6 - abs(r_rel - 0.55) * 3.8
                    hg = _hash(x, y // 6, seed + 41)
                    if hg < 0.22:
                        base -= 0.45
                    elif hg > 0.80:
                        base += 0.38
                    if y > 16 and (y % 36 in (0, 1)):
                        base -= 1.2
                    set_px(img, x, y, pal[max(1, min(6, int(round(base))))])
                continue

            is_left = x < cx
            u_coord = abs(x - cx) - (ridge_w // 2)
            v_coord = y - dist_c

            col = u_coord // tile_u
            lu = u_coord % tile_u
            row = v_coord // tile_v
            lv = v_coord % tile_v

            # Soft 1px diagonal seams (pal[1] shaded slope, pal[2] lit slope)
            if lu == 0:
                set_px(img, x, y, pal[1] if is_left else pal[2])
                continue
            if lv == 0:
                set_px(img, x, y, pal[1])
                continue
            if lv == 1:
                set_px(img, x, y, pal[1] if is_left else pal[2])
                continue

            u_norm = (lu - (tile_u - 1) * 0.5) / max(1.0, (tile_u - 1) * 0.5)
            v_norm = lv / max(1.0, tile_v - 1.0)
            cyl = 1.0 - (u_norm * u_norm) * 0.72

            if is_left:
                base = 1.65 + cyl * 1.50 + v_norm * 1.00
                if lv >= tile_v - 3 and abs(u_norm) < 0.75:
                    base += 0.55
            else:
                base = 2.85 + cyl * 1.75 + v_norm * 1.25
                if lv >= tile_v - 3 and abs(u_norm) < 0.75:
                    base += 0.75

            h_tile = _hash(col, row, seed + (11 if is_left else 29))
            base += (h_tile - 0.5) * 0.85
            h_grain = _hash(u_coord, v_coord // 5, seed + 71)
            if h_grain < 0.22:
                base -= 0.48
            elif h_grain > 0.80:
                base += 0.40

            if u_coord <= 4:
                base -= (4.0 - u_coord) * 0.28

            set_px(img, x, y, pal[max(1, min(6, int(round(base))))])

    return img


def draw_lean_to_roof(
    w: int = 28,
    h: int = 34,
    palette: str = "roof_terracotta",
    seed: int = 33,
) -> np.ndarray:
    """Render a compact sloped left-facing lean-to shingle roof (House A's left side overhang)."""
    img = rgba_canvas(w, h)
    pal = PALETTES[palette]
    tile_u = 8
    tile_v = 11

    for y in range(h):
        for x in range(w):
            ty = int(round((w - 1 - x) * 0.50))
            by = h - 1 - int(round((w - 1 - x) * 0.14))
            if y < ty or y > by:
                continue
            if y == ty or y == by or x == 0 or x == w - 1:
                set_px(img, x, y, pal[0])
                continue
            if y == by - 1:
                set_px(img, x, y, pal[1])
                continue

            # Shaded left-facing sloped shingles
            u = w - 1 - x
            v = y - ty
            lu = u % tile_u
            lv = v % tile_v
            if lu == 0 or lv == 0:
                set_px(img, x, y, pal[1])
                continue
            u_n = (lu - (tile_u - 1) * 0.5) / max(1.0, (tile_u - 1) * 0.5)
            v_n = lv / max(1.0, tile_v - 1.0)
            base = 2.0 + (1.0 - u_n * u_n) * 1.45 + v_n * 1.15
            if lv >= tile_v - 2 and abs(u_n) < 0.72:
                base += 0.55
            if _hash(x, y // 4, seed) < 0.22:
                base -= 0.45
            set_px(img, x, y, pal[max(1, min(6, int(round(base))))])
    return img


def draw_dormer(
    w: int = 76,
    h: int = 86,
    palette: str = "roof_terracotta",
    seed: int = 31,
) -> np.ndarray:
    """Render House A's central pitched-roof dormer with steep diagonal shingles, shadowed gable pediment & snugly fitted 2x2 window."""
    from .windows import draw_mullioned_window

    img = rgba_canvas(w, h)
    pal = PALETTES[palette]
    cx = w // 2
    # Dormer housing fits snugly under the steep pitched roof eaves
    ped_x0, ped_x1 = 14, w - 14
    ped_y0, ped_y1 = 22, h - 2

    # 1. Shadowed wood-grained dormer housing & dark recessed triangular gable pediment
    paint_wood_grain(img, ped_x0, ped_y0, ped_x1, ped_y1, orientation="vertical", seed=seed + 17, outline=True, tone_shift=-1)
    for y in range(12, ped_y0 + 18):
        half = max(0, int(round((y - 8) * 0.92)))
        for x in range(max(ped_x0 + 1, cx - half), min(ped_x1 - 1, cx + half + 1)):
            # Deep warm shadow in the upper gable triangle above the window
            set_px(img, x, y, PALETTES["timber"][1 if (x % 5 == 0 or y < 28) else 2])

    # Snugly centered 2x2 mullioned window (34x34) sitting cleanly on the bottom sill beam
    win_w, win_h = 34, 34
    win_x = (w - win_w) // 2
    win_y = h - win_h - 8
    win = draw_mullioned_window(w=win_w, h=win_h, cols=2, rows=2, seed=seed + 5)
    composite_over(img, win, win_x, win_y)
    # Crisp bottom sill beam spanning flush across dormer base
    paint_wood_grain(img, ped_x0 - 2, h - 9, ped_x1 + 2, h, orientation="horizontal", seed=seed + 91, tone_shift=-1)

    # 2. Steep pitched terracotta shingle gable roof cleanly overhanging the dormer walls
    roof_thick = 26
    eave_y = win_y + 12  # eaves descend cleanly past the top of the window frame like OG
    for y in range(eave_y + 1):
        for x in range(w):
            dist_c = abs(x - cx)
            top_y = int(round(dist_c * 0.95))
            bot_y = top_y + roof_thick
            if y < top_y or y > bot_y or dist_c > cx - 1:
                continue
            if y == top_y or y == bot_y or dist_c == cx - 1:
                set_px(img, x, y, pal[0])
                continue
            if y == bot_y - 1:
                set_px(img, x, y, pal[1])
                continue
            if abs(x - cx) <= 1:
                set_px(img, x, y, pal[5] if (x == cx and y % 8 != 0) else pal[3])
                continue

            is_left = x < cx
            u = dist_c
            v = y - top_y
            lu = u % 10
            lv = v % 12
            if lu == 0 or lv == 0:
                set_px(img, x, y, pal[1] if is_left else pal[2])
            else:
                u_n = (lu - 4.5) / 4.5
                base = (2.1 if is_left else 4.0) + (1.0 - u_n * u_n) * 0.95 + (lv / 12.0) * 1.15
                if _hash(x, y // 4, seed) < 0.22:
                    base -= 0.45
                set_px(img, x, y, pal[max(1, min(6, int(round(base))))])

    return img


def draw(size: float | int | None = None, palette: str = "roof_terracotta", seed: int = 7) -> np.ndarray:
    img = draw_shingle_roof(*DEFAULT_SIZE, palette=palette, seed=seed)
    return scale_nearest(img, size)
