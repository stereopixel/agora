"""Assembled Medieval House B (396x432 native 2x detail): sculpted chestnut shingles, projecting gable wing, stone chimney, grained stairs, 1:1 nature flower boxes & garden shrubs."""

from __future__ import annotations

import numpy as np

from ._common import (
    PALETTES,
    cast_sprite_shadow,
    composite_over,
    darken_rect,
    fill_rect,
    paint_wood_grain,
    rgba_canvas,
    scale_nearest,
)
from .chimney import draw_stone_chimney
from .doors import draw_wooden_door
from .plaster_wall import draw_plaster_panel, draw_timber_beam, draw_timber_post
from .props import draw_potted_plant, draw_shrub, draw_wooden_stairs
from .roof_tiles import draw_gable_roof, draw_shingle_roof
from .stone_wall import draw_stone_wall
from .windows import draw_mullioned_window

DEFAULT_SIZE = (396, 432)


def _draw_gable_triangle_bracing(w: int, h: int, seed: int) -> np.ndarray:
    """Solid shadowed triangular gable attic wall with grained king post & diagonal struts (zero gap under gable eaves)."""
    tpal = PALETTES["timber"]
    img = rgba_canvas(w, h)
    cx = w // 2
    paint_wood_grain(img, 0, 0, w, h, orientation="vertical", seed=seed, outline=False, tone_shift=-2)
    for y in range(h):
        half = int(round((y + 18) * 1.35))
        x0 = max(0, cx - half)
        x1 = min(w, cx + half + 1)
        if x0 > 0:
            img[y, :x0, :] = 0
        if x1 < w:
            img[y, x1:, :] = 0

    paint_wood_grain(img, cx - 4, 0, cx + 5, h, orientation="vertical", seed=seed + 5, outline=True, tone_shift=0)
    for step in range(h):
        dy = h - 1 - step
        off = int(round(step * 0.68))
        for sign in (-1, 1):
            sx = cx + sign * (6 + off)
            if 4 <= sx < w - 4 and 4 <= dy < h:
                fill_rect(img, sx - 2, dy - 1, sx + 3, dy + 2, tpal[0])
                fill_rect(img, sx - 1, dy, sx + 2, dy + 1, tpal[4 if step % 6 < 3 else 3])
    darken_rect(img, 0, 0, w, 20, 0.65)
    return img


def draw(
    size: float | int | None = None,
    seed: int = 2001,
    roof_palette: str = "roof_ochre",
) -> np.ndarray:
    W, H = DEFAULT_SIZE
    img = rgba_canvas(W, H)

    # ── 1. Right Wing — Upper Floor (x=140..376, y=166..268; tucks 10px cleanly BEHIND main roof eave!) ──
    ru_x, ru_y, ru_w, ru_h = 140, 166, 236, 102
    composite_over(img, draw_plaster_panel(68, ru_h - 10, seed=seed + 20), ru_x + 8, ru_y + 6)
    composite_over(img, draw_plaster_panel(62, ru_h - 10, seed=seed + 21), ru_x + 166, ru_y + 6)
    wide_win_r = draw_mullioned_window(w=80, h=66, cols=4, rows=3, flower_box=False, seed=seed + 22)
    paint_wood_grain(img, ru_x + 78, ru_y + 6, ru_x + 166, ru_y + ru_h - 6, orientation="vertical", seed=seed + 23, outline=False, tone_shift=-1)
    composite_over(img, wide_win_r, ru_x + 82, ru_y + 20)

    composite_over(img, draw_timber_beam(ru_w, 8, seed=seed + 24), ru_x, ru_y + 6)
    composite_over(img, draw_timber_post(10, ru_h, seed=seed + 25), ru_x, ru_y)
    composite_over(img, draw_timber_post(10, ru_h, seed=seed + 26), ru_x + 72, ru_y)
    composite_over(img, draw_timber_post(10, ru_h, seed=seed + 27), ru_x + 160, ru_y)
    composite_over(img, draw_timber_post(10, ru_h, seed=seed + 28), ru_x + ru_w - 10, ru_y)

    # Soft feathered scalloped under-eave shadow below main roof overhang (y=176..184)
    for x in range(ru_x + 8, ru_x + ru_w - 8):
        sc = 6 + (2 if ((x - ru_x) % 20) in range(4, 16) else 0)
        darken_rect(img, x, 175, x + 1, 175 + sc, 0.78)
        darken_rect(img, x, 175, x + 1, 175 + sc // 2, 0.84)

    # ── 2. Right Wing — Ground Floor (overlaps seamlessly behind mid girder beam; ZERO door/wall gaps!) ──
    rg_y = ru_y + ru_h - 4  # y=264
    rg_h = 98

    # Clean limestone foundation tucked directly under the left ground-floor sill beam (x=140..192, y=352..382)
    composite_over(img, draw_stone_wall(52, 30, top_shadow=6, side_outline=True, course_heights=(14, 15), seed=seed + 51), ru_x, rg_y + rg_h - 10)

    # Solid wall panels across full right ground floor
    composite_over(img, draw_plaster_panel(44, rg_h - 10, seed=seed + 40), ru_x + 8, rg_y + 5)
    composite_over(img, draw_plaster_panel(30, rg_h - 10, seed=seed + 41), ru_x + 102, rg_y + 5)
    composite_over(img, draw_plaster_panel(42, rg_h - 10, seed=seed + 42), ru_x + 186, rg_y + 5)

    # Solid timber backing behind door bay so ZERO gap can ever appear around or above the door!
    paint_wood_grain(img, ru_x + 48, rg_y + 4, ru_x + 104, rg_y + rg_h - 6, orientation="vertical", seed=seed + 435, outline=False, tone_shift=-1)
    door_b = draw_wooden_door(w=48, h=76, arched=False, seed=seed + 43)
    composite_over(img, door_b, ru_x + 52, rg_y + 6)

    fwin_r = draw_mullioned_window(w=44, h=66, cols=2, rows=2, flower_box=True, seed=seed + 44)
    paint_wood_grain(img, ru_x + 134, rg_y + 4, ru_x + 184, rg_y + rg_h - 6, orientation="vertical", seed=seed + 440, outline=False, tone_shift=-1)
    composite_over(img, fwin_r, ru_x + 138, rg_y + 12)

    # Complete vertical framing posts on right ground floor
    composite_over(img, draw_timber_post(10, rg_h, seed=seed + 445), ru_x, rg_y)
    composite_over(img, draw_timber_post(10, rg_h, seed=seed + 45), ru_x + 46, rg_y)
    composite_over(img, draw_timber_post(10, rg_h, seed=seed + 46), ru_x + 98, rg_y)
    composite_over(img, draw_timber_post(10, rg_h, seed=seed + 47), ru_x + 130, rg_y)
    composite_over(img, draw_timber_post(10, rg_h, seed=seed + 48), ru_x + 180, rg_y)
    composite_over(img, draw_timber_post(10, rg_h, seed=seed + 49), ru_x + ru_w - 10, rg_y)
    # Bottom sill beam & mid-floor girder beam spanning cleanly across full right wing
    composite_over(img, draw_timber_beam(ru_w, 10, seed=seed + 50), ru_x, rg_y + rg_h - 10)
    composite_over(img, draw_timber_beam(ru_w + 2, 12, seed=seed + 29), ru_x - 2, ru_y + ru_h - 8)

    # Raised 3D limestone planter box with enclosed right stone return & rich dark soil/dirt bed!
    ledge_x, ledge_y = 246, 354
    dirt_y0, dirt_y1 = ledge_y - 8, ledge_y + 8
    # Textured dark earthy soil bed enclosed inside the planter trough
    rng_soil = np.random.default_rng(seed + 555)
    soil_cols = [(44, 27, 18), (64, 41, 27), (82, 54, 36), (32, 19, 12)]
    fill_rect(img, ledge_x, dirt_y0, 366, dirt_y1, soil_cols[0])
    for sy in range(dirt_y0 + 1, dirt_y1):
        for sx in range(ledge_x + 2, 366):
            r_s = rng_soil.random()
            if sy <= dirt_y0 + 2:
                c_s = soil_cols[3]  # deep wall-contact shadow at back of soil bed
            elif r_s < 0.30:
                c_s = soil_cols[1]
            elif r_s < 0.46:
                c_s = soil_cols[2]
            else:
                c_s = soil_cols[0]
            img[sy, sx, :3] = c_s
            img[sy, sx, 3] = 255

    # Enclosed limestone right side-return wall connecting planter trough up into the right corner post!
    side_ret = draw_stone_wall(12, 18, top_shadow=2, side_outline=True, course_heights=(9, 9), seed=seed + 525)
    composite_over(img, side_ret, 364, dirt_y0)

    # Front chunky 2-course limestone retaining wall of the planter box (x=246..376, y=360..398)
    ledge = draw_stone_wall(130, 38, top_shadow=0, side_outline=True, course_heights=(14, 13, 10), seed=seed + 52)
    darken_rect(ledge, 6, 1, 124, 3, 0.88)
    composite_over(img, ledge, ledge_x, ledge_y + 6)
    # Plants & terracotta pots planted directly into the visible soil bed
    composite_over(img, draw_potted_plant(18, 30, seed=seed + 53), ledge_x + 6, ledge_y - 23)
    composite_over(img, draw_shrub(30, 28, seed=seed + 54), ledge_x + 26, ledge_y - 21)
    composite_over(img, draw_shrub(30, 28, seed=seed + 55), ledge_x + 58, ledge_y - 21)
    composite_over(img, draw_potted_plant(18, 30, seed=seed + 56), ledge_x + 89, ledge_y - 23)
    composite_over(img, draw_potted_plant(18, 30, seed=seed + 57), ledge_x + 107, ledge_y - 23)

    # Symmetric wooden front stairs (x=184..248, y=330..398) flush with both planter & foundation
    stairs = draw_wooden_stairs(w=64, h=68, steps=5, seed=seed + 58)
    composite_over(img, stairs, 184, 330)

    # Soft feathered vertical cast shadow from projecting left gable wing onto recessed right wing
    darken_rect(img, 148, 174, 156, 386, 0.82)
    darken_rect(img, 148, 174, 152, 386, 0.84)

    # ── 3. Main Right Sculpted Chestnut-Brown Shingle Roof (composited OVER wall top -> ZERO gap!) ──
    main_roof = draw_shingle_roof(
        w=300,
        h=164,
        palette=roof_palette,
        tile_w=20,
        tile_h=24,
        stagger=False,
        with_ridge=True,
        seed=seed + 10,
    )
    composite_over(img, main_roof, 84, 12)

    # ── 4. Projecting Left Gable Wing — Facade (x=24..148, w=124) ──
    gw_x, gw_w = 24, 124

    composite_over(img, draw_stone_wall(gw_w, 30, top_shadow=6, side_outline=True, course_heights=(10, 10, 10), seed=seed + 60), gw_x, 396)

    lg_y, lg_h = 314, 86
    composite_over(img, draw_plaster_panel(32, lg_h - 12, seed=seed + 61), gw_x + 8, lg_y + 6)
    composite_over(img, draw_plaster_panel(32, lg_h - 12, seed=seed + 62), gw_x + gw_w - 40, lg_y + 6)
    fwin_l = draw_mullioned_window(w=44, h=68, cols=2, rows=3, flower_box=True, seed=seed + 63)
    paint_wood_grain(img, gw_x + 38, lg_y + 4, gw_x + gw_w - 38, lg_y + lg_h - 8, orientation="vertical", seed=seed + 630, outline=False, tone_shift=-1)
    composite_over(img, fwin_l, gw_x + (gw_w - 44) // 2, lg_y + 8)
    composite_over(img, draw_timber_post(10, lg_h, seed=seed + 64), gw_x, lg_y)
    composite_over(img, draw_timber_post(8, lg_h, seed=seed + 65), gw_x + 34, lg_y)
    composite_over(img, draw_timber_post(8, lg_h, seed=seed + 66), gw_x + gw_w - 42, lg_y)
    composite_over(img, draw_timber_post(10, lg_h, seed=seed + 67), gw_x + gw_w - 10, lg_y)
    composite_over(img, draw_timber_beam(gw_w + 4, 12, seed=seed + 68), gw_x - 2, lg_y + lg_h - 10)

    ug_y, ug_h = 236, 82
    composite_over(img, draw_plaster_panel(20, ug_h - 12, seed=seed + 70), gw_x + 8, ug_y + 6)
    composite_over(img, draw_plaster_panel(20, ug_h - 12, seed=seed + 71), gw_x + gw_w - 28, ug_y + 6)
    wide_win_l = draw_mullioned_window(w=68, h=58, cols=4, rows=3, flower_box=False, seed=seed + 72)
    paint_wood_grain(img, gw_x + 26, ug_y + 6, gw_x + gw_w - 26, ug_y + ug_h - 8, orientation="vertical", seed=seed + 720, outline=False, tone_shift=-1)
    composite_over(img, wide_win_l, gw_x + (gw_w - 68) // 2, ug_y + 12)
    composite_over(img, draw_timber_post(10, ug_h, seed=seed + 73), gw_x, ug_y)
    composite_over(img, draw_timber_post(8, ug_h, seed=seed + 74), gw_x + 22, ug_y)
    composite_over(img, draw_timber_post(8, ug_h, seed=seed + 75), gw_x + gw_w - 30, ug_y)
    composite_over(img, draw_timber_post(10, ug_h, seed=seed + 76), gw_x + gw_w - 10, ug_y)
    composite_over(img, draw_timber_beam(gw_w + 8, 12, seed=seed + 77), gw_x - 4, ug_y + ug_h - 8)

    # Full-width gable attic triangle bracing extending cleanly behind gable roof eaves (ZERO gap!)
    tri = _draw_gable_triangle_bracing(gw_w, 64, seed=seed + 78)
    composite_over(img, tri, gw_x, ug_y - 54)
    composite_over(img, draw_timber_beam(gw_w - 12, 8, seed=seed + 79), gw_x + 6, ug_y + 2)

    # ── 5. Projecting Left Gable Roof + Exposed Cobblestone Valley Chimney (contoured shadows!) ──
    gable_roof = draw_gable_roof(w=144, h=248, palette=roof_palette, seed=seed + 95)
    cast_sprite_shadow(img, gable_roof, 12, 12, dx=6, dy=5, strength=0.72, feather=2)
    composite_over(img, gable_roof, 12, 12)

    chim_b = draw_stone_chimney(w=52, h=96, slope_cut=True, seed=seed + 90)
    cast_sprite_shadow(img, chim_b, 108, 28, dx=5, dy=4, strength=0.68, feather=2)
    composite_over(img, chim_b, 108, 28)

    return scale_nearest(img, size)
