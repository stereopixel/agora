"""Assembled Medieval House A (344x292 native 2x detail): sculpted terracotta shingles, dormer, plaster chimney, grained half-timbered 2nd floor, fine limestone ashlar & barrel porch."""

from __future__ import annotations

import numpy as np

from ._common import PALETTES, cast_sprite_shadow, composite_over, darken_rect, fill_rect, paint_wood_grain, rgba_canvas, scale_nearest
from .chimney import draw_plaster_chimney
from .doors import draw_wooden_door
from .plaster_wall import draw_plaster_panel, draw_timber_beam, draw_timber_post
from .props import draw_barrel, draw_corbel, draw_trestle_bench, draw_under_eave_box
from .roof_tiles import draw_dormer, draw_lean_to_roof, draw_shingle_roof
from .stone_wall import draw_stone_wall
from .windows import draw_arched_stone_window, draw_mullioned_window

DEFAULT_SIZE = (344, 292)


def draw(
    size: float | int | None = None,
    seed: int = 1001,
    roof_palette: str = "roof_terracotta",
) -> np.ndarray:
    W, H = DEFAULT_SIZE
    tpal = PALETTES["timber"]
    img = rgba_canvas(W, H)

    # ── 1. Left Side Lean-To Overhang (clean sloped mini shingles tucked flush against left wall) ──
    shed_x, shed_y = 10, 124
    # Compact wood-grained plank wall tucked flush into main house left corner post (x=34)
    paint_wood_grain(img, shed_x + 4, shed_y + 28, 38, shed_y + 60, orientation="vertical", seed=seed + 21, tone_shift=-1)
    darken_rect(img, shed_x + 4, shed_y + 28, 38, shed_y + 38, 0.72)
    composite_over(img, draw_timber_beam(26, 8, seed=seed + 3), shed_x + 2, shed_y + 56)
    # Clean sloped terracotta lean-to roof overhanging the mini wall
    mini_roof = draw_lean_to_roof(28, 34, palette=roof_palette, seed=seed + 2)
    composite_over(img, mini_roof, shed_x, shed_y)

    # ── 2. Ground Floor: High-Detail Limestone Ashlar + Open Right Porch (overlaps behind girder!) ──
    gf_y = 204
    gf_h = 82
    stone = draw_stone_wall(218, gf_h, top_shadow=18, seed=seed + 10)
    composite_over(img, stone, 42, gf_y)

    # Arched limestone doorway with fine wood-grained vertical planks (60x72 flush with bottom)
    door = draw_wooden_door(60, 72, arched=True, seed=seed + 12)
    composite_over(img, door, 78, gf_y + gf_h - door.shape[0])

    # Pointed gothic arched stone window (36x48)
    swin = draw_arched_stone_window(36, 48, seed=seed + 14)
    composite_over(img, swin, 174, gf_y + 12)

    # Grained carved corbels & hanging wooden fascia box under 2nd-floor overhang
    for idx_c, cx_c in enumerate((54, 102, 148)):
        darken_rect(img, cx_c + 2, gf_y + 10, cx_c + 16, gf_y + 14, 0.72)
        composite_over(img, draw_corbel(14, 10, seed=seed + 300 + idx_c), cx_c, gf_y + 2)
    darken_rect(img, 206, gf_y + 14, 254, gf_y + 18, 0.72)
    composite_over(img, draw_under_eave_box(48, 14, seed=seed + 310), 204, gf_y + 2)

    # Bottom-right porch alcove: clean dark-shaded recess behind bright wooden barrel on X-stand
    porch_x0, porch_x1 = 256, 316
    fill_rect(img, porch_x0 + 6, gf_y + 2, porch_x1 - 6, gf_y + gf_h - 6, tpal[1])
    for py in range(gf_y + 12, gf_y + gf_h - 6, 12):
        fill_rect(img, porch_x0 + 6, py, porch_x1 - 6, py + 2, tpal[0])
    darken_rect(img, porch_x0 + 6, gf_y + 2, porch_x1 - 6, gf_y + 18, 0.78)

    bench = draw_trestle_bench(52, 34, seed=seed + 16)
    tub = draw_barrel(40, 28, seed=seed + 17)
    composite_over(img, bench, porch_x0 + 4, gf_y + gf_h - 38)
    composite_over(img, tub, porch_x0 + 10, gf_y + gf_h - 60)

    # Corner & porch support grained timber posts
    composite_over(img, draw_timber_post(12, gf_h + 2, seed=seed + 18), 34, gf_y)
    composite_over(img, draw_timber_post(12, gf_h + 2, seed=seed + 19), porch_x0 - 2, gf_y)
    composite_over(img, draw_timber_post(12, gf_h - 4, seed=seed + 20), porch_x1 - 8, gf_y)

    # ── 3. Second Floor: Airy Cream Plaster Panels & 3 Grained Mullioned Windows (seamless top & bottom!) ──
    sf_y = 132
    sf_h = 74
    bay_specs = [
        ("post", 10),
        ("plaster", 24),
        ("post", 8),
        ("window", 34),
        ("post", 8),
        ("plaster", 28),
        ("post", 8),
        ("window", 34),
        ("post", 8),
        ("plaster", 40),
        ("post", 8),
        ("window", 34),
        ("post", 8),
        ("plaster", 22),
        ("post", 10),
    ]
    cur_x = 34
    for idx, (kind, bw) in enumerate(bay_specs):
        if kind == "plaster":
            p_top = draw_plaster_panel(bw, 46, seed=seed + 30 + idx)
            composite_over(img, p_top, cur_x, sf_y + 6)
            p_bot = draw_plaster_panel(bw, 16, seed=seed + 50 + idx)
            composite_over(img, p_bot, cur_x, sf_y + 54)
            composite_over(img, draw_timber_beam(bw + 4, 8, seed=seed + 60 + idx), cur_x - 2, sf_y + 48)
        elif kind == "window":
            paint_wood_grain(img, cur_x, sf_y + 6, cur_x + bw, sf_y + 70, orientation="vertical", seed=seed + 65 + idx, outline=False, tone_shift=-1)
            win = draw_mullioned_window(w=bw, h=50, cols=2, rows=3, flower_box=False, seed=seed + 70 + idx)
            composite_over(img, win, cur_x, sf_y + 8)
            composite_over(img, draw_timber_beam(bw + 4, 8, seed=seed + 80 + idx), cur_x - 2, sf_y + 56)
        cur_x += bw

    composite_over(img, draw_timber_beam(288, 8, seed=seed + 90), 32, sf_y)
    cur_x = 34
    for idx, (kind, bw) in enumerate(bay_specs):
        if kind == "post":
            post = draw_timber_post(bw, sf_h, seed=seed + 100 + idx)
            composite_over(img, post, cur_x, sf_y)
        cur_x += bw

    # Soft feathered scalloped under-eave shadow directly below roof eaves
    for x in range(34, 318):
        scallop = 6 + (2 if ((x - 34) % 18) in range(4, 14) else 0)
        darken_rect(img, x, sf_y + 4, x + 1, sf_y + 4 + scallop, 0.78)
        darken_rect(img, x, sf_y + 4, x + 1, sf_y + 4 + scallop // 2, 0.84)

    # Protruding overhanging 2nd-floor timber girder beam (bridges 2nd floor & stone ground floor solidly!)
    composite_over(img, draw_timber_beam(300, 12, seed=seed + 115), 28, gf_y - 6)

    # ── 4. Main Sculpted Terracotta Shingle Roof + Steep Dormer + Plaster Chimney ──
    roof = draw_shingle_roof(
        w=296,
        h=108,
        palette=roof_palette,
        tile_w=18,
        tile_h=20,
        stagger=False,
        with_ridge=True,
        seed=seed + 200,
    )
    composite_over(img, roof, 30, 32)

    # Contoured, softly feathered shadow matching the dormer's actual silhouette
    dormer = draw_dormer(w=76, h=86, palette=roof_palette, seed=seed + 220)
    dx_dormer, dy_dormer = 138, 30
    cast_sprite_shadow(img, dormer, dx_dormer, dy_dormer, dx=-5, dy=4, strength=0.66, feather=2)
    composite_over(img, dormer, dx_dormer, dy_dormer)

    # Contoured, softly feathered shadow matching the tapered plaster chimney's exact silhouette
    chim = draw_plaster_chimney(w=40, h=64, seed=seed + 240)
    cx_chim, cy_chim = 270, 8
    cast_sprite_shadow(img, chim, cx_chim, cy_chim, dx=-4, dy=4, strength=0.68, feather=2)
    composite_over(img, chim, cx_chim, cy_chim)

    return scale_nearest(img, size)
