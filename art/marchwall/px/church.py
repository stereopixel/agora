"""High-craft cruciform limestone Priory for Marchwall, composed at 2x native detail directly from
`art/assets/buildings/` (`stone_wall`, `doors`, `roof_tiles`, `windows`) and dressed with real
`art/assets/nature/` herbs and bushes, then cleanly downsampled to tile scale.
"""

from __future__ import annotations

import functools
import numpy as np

from assets_bridge import (
    add_soft_outline,
    composite_bottom_center,
    composite_rgba,
    ellipse_mask,
    get_nature_sprite,
    line_mask,
    poly_mask,
    rect_mask,
    trim_rgba,
)
from houses_lib import downsample_crisp
from town import _OUTLINE, _paint_ashlar_into

from art.assets.buildings._common import PALETTES as BLD_PAL, cast_sprite_shadow
from art.assets.buildings.doors import draw_wooden_door
from art.assets.buildings.roof_tiles import draw_gable_roof, draw_shingle_roof
from art.assets.buildings.stone_wall import _LIME_WARM, draw_stone_arch_frame, draw_stone_wall

_SLATE = BLD_PAL["roof_slate"]
_WARM = _LIME_WARM


def _build_church_2x(seed: int) -> np.ndarray:
    """Render the cruciform limestone church (bell tower + spire, transept, buttressed nave,
    stained-glass rose window, arched oak portal + stone voussoirs, stone steps) at 2x detail."""
    cw, ch = 220, 304
    cv = np.zeros((ch, cw, 4), dtype=np.uint8)
    cx = cw // 2
    base_y = ch - 18

    # 1. Bell tower over the crossing (warm limestone ashlar + shaded east face + belfry + slate spire)
    tw, th = 56, 132
    tx0 = cx - tw // 2
    t_base = base_y - 44
    t_wall = draw_stone_wall(tw, th, seed=seed + 11, top_shadow=10, bottom_outline=False, course_heights=(10,) * 14)
    composite_rgba(cv, t_wall, tx0, t_base - th)

    # Shaded east side of bell tower (3/4 depth)
    side_w = 16
    side_wall = draw_stone_wall(side_w, th, seed=seed + 13, top_shadow=10, bottom_outline=False, course_heights=(10,) * 14)
    side_wall[..., :3] = np.clip(side_wall[..., :3].astype(np.float32) * 0.68, 0, 255).astype(np.uint8)
    # Shear slightly upward for 3/4 depth
    for sx in range(side_w):
        dy = int(round((sx / float(side_w)) * 10))
        col = side_wall[:, sx : sx + 1]
        composite_rgba(cv, col, tx0 + tw + sx, t_base - th - dy)

    # Arched belfry opening + golden bell (positioned cleanly above nave gable peak)
    bf_w, bf_h = 28, 38
    bf_x, bf_y = cx - bf_w // 2, t_base - th + 12
    bf_frame = draw_stone_arch_frame(bf_w + 10, bf_h + 6, inner_w=bf_w, inner_h=bf_h, pointed=True, seed=seed + 15)
    composite_rgba(cv, bf_frame, bf_x - 5, bf_y - 4)
    bf_m = rect_mask(cw, ch, bf_x, bf_y + 12, bf_x + bf_w, bf_y + bf_h) | ellipse_mask(cw, ch, cx, bf_y + 12, bf_w / 2.0, 12.0)
    cv[bf_m, :3] = (24, 18, 22)
    cv[bf_m, 3] = 255
    bell = poly_mask(
        cw,
        ch,
        [(cx - 11, bf_y + 32), (cx + 11, bf_y + 32), (cx + 6, bf_y + 16), (cx, bf_y + 13), (cx - 6, bf_y + 16)],
    )
    cv[bell, :3] = (224, 184, 68)
    cv[bell & (np.mgrid[0:ch, 0:cw][1] < cx), :3] = (248, 218, 108)
    # Bell clapper
    cv[ellipse_mask(cw, ch, cx, bf_y + 33, 3.0, 2.5), :3] = (184, 138, 42)
    # Stone stringcourse below belfry
    sc = rect_mask(cw, ch, tx0 - 2, bf_y + bf_h + 2, tx0 + tw + 2, bf_y + bf_h + 6)
    cv[sc, :3] = _WARM[6]
    cv[sc, 3] = 255

    # Shingled slate spire (compact height so golden cross sits comfortably inside tile frame)
    spire_h = 62
    tip = (cx + 5, t_base - th - spire_h)
    sp_l = poly_mask(cw, ch, [(tx0 - 4, t_base - th + 3), tip, (cx + 5, t_base - th + 3)])
    sp_r = poly_mask(cw, ch, [(cx + 5, t_base - th + 3), tip, (tx0 + tw + side_w + 2, t_base - th - 8)])
    yy, xx = np.mgrid[0:ch, 0:cw]
    cv[sp_l, :3] = _SLATE[4]
    cv[sp_l & (yy % 8 == 0), :3] = _SLATE[2]
    cv[sp_l & (yy % 8 == 1), :3] = _SLATE[5]
    cv[sp_l, 3] = 255
    cv[sp_r, :3] = _SLATE[2]
    cv[sp_r & (yy % 8 == 0), :3] = _SLATE[1]
    cv[sp_r & (yy % 8 == 1), :3] = _SLATE[3]
    cv[sp_r, 3] = 255
    # Gold cross atop spire
    cross_v = rect_mask(cw, ch, tip[0] - 2, tip[1] - 18, tip[0] + 2, tip[1])
    cross_h = rect_mask(cw, ch, tip[0] - 7, tip[1] - 13, tip[0] + 7, tip[1] - 10)
    cv[cross_v | cross_h, :3] = (238, 198, 76)
    cv[cross_v | cross_h, 3] = 255

    # 2. Transept arms behind nave (slightly lower so bell tower rises proudly above)
    tr_w, tr_fh, tr_rh = 156, 50, 40
    tr_x0 = cx - tr_w // 2
    tr_base = base_y - 20
    tr_wall = draw_stone_wall(tr_w, tr_fh, seed=seed + 21, top_shadow=10, bottom_outline=True, course_heights=(10, 10, 10, 10, 10))
    composite_rgba(cv, tr_wall, tr_x0, tr_base - tr_fh)
    tr_roof = draw_shingle_roof(tr_w + 10, tr_rh, palette="roof_slate", tile_w=14, tile_h=14, seed=seed + 23, with_ridge=False, eave_scallop=True)
    cast_sprite_shadow(cv, tr_roof, tr_x0 - 5, tr_base - tr_fh - tr_rh + 10, dx=0, dy=6, strength=0.35)
    composite_rgba(cv, tr_roof, tr_x0 - 5, tr_base - tr_fh - tr_rh + 10)
    # Stained-glass lancets at transept ends
    for lx in (tr_x0 + 10, tr_x0 + tr_w - 24):
        lm = rect_mask(cw, ch, lx, tr_base - tr_fh + 15, lx + 14, tr_base - 10) | ellipse_mask(cw, ch, lx + 7, tr_base - tr_fh + 15, 7, 7)
        cv[lm, :3] = (54, 96, 174)
        cv[lm & (xx == lx + 7), :3] = (32, 26, 28)
        cv[lm & (yy % 8 == 0), :3] = (86, 134, 212)

    # 3. South-facing buttressed limestone nave (lowered slightly so the full bell is clearly visible!)
    nw, nfh, nrh = 94, 64, 52
    nx0 = cx - nw // 2
    peak_y = base_y - nfh - nrh + 14

    # Slate gable roof behind front limestone gable
    n_roof = draw_gable_roof(nw + 24, nrh + 14, palette="roof_slate", seed=seed + 31)
    composite_rgba(cv, n_roof, nx0 - 12, base_y - nfh - nrh - 4)

    # Limestone gable facade
    n_wall = draw_stone_wall(nw, nfh + nrh, seed=seed + 33, top_shadow=4, bottom_outline=True, course_heights=(10,) * 14)
    gable_m = poly_mask(cw, ch, [(nx0, base_y), (nx0, base_y - nfh), (cx, peak_y + 8), (nx0 + nw, base_y - nfh), (nx0 + nw, base_y)])
    n_buf = np.zeros_like(cv)
    composite_rgba(n_buf, n_wall, nx0, base_y - nfh - nrh)
    n_buf[~gable_m] = 0
    composite_rgba(cv, n_buf, 0, 0)

    # Limestone gable coping
    coping = line_mask(cw, ch, [(nx0 - 2, base_y - nfh), (cx, peak_y + 6), (nx0 + nw + 2, base_y - nfh)], 3.2)
    cv[coping, :3] = _WARM[6]
    cv[coping, 3] = 255

    # Corner stone buttresses
    for bx in (nx0 - 11, nx0 + nw - 1):
        bw_b = 12
        bh_b = int(nfh * 0.85)
        bt = draw_stone_wall(bw_b, bh_b, seed=seed + 35 + bx, top_shadow=4, bottom_outline=True, course_heights=(10,) * 8)
        composite_rgba(cv, bt, bx, base_y - bh_b)
        cap_b = rect_mask(cw, ch, bx - 1, base_y - bh_b - 3, bx + bw_b, base_y - bh_b + 1)
        cv[cap_b, :3] = _WARM[6]
        cv[cap_b, 3] = 255

    # Ornate Gothic stained-glass rose window (tucked cleanly into lower nave gable)
    ry = base_y - nfh - 4
    cv[ellipse_mask(cw, ch, cx, ry, 15, 15), :3] = _WARM[6]
    cv[ellipse_mask(cw, ch, cx, ry, 15, 15), 3] = 255
    rose_g = ellipse_mask(cw, ch, cx, ry, 11, 11)
    cv[rose_g, :3] = (46, 86, 168)
    cv[ellipse_mask(cw, ch, cx, ry, 8, 8), :3] = (72, 118, 206)
    for ang in np.linspace(0.0, np.pi, 4, endpoint=False):
        sp = line_mask(cw, ch, [(cx - np.cos(ang) * 11, ry - np.sin(ang) * 11), (cx + np.cos(ang) * 11, ry + np.sin(ang) * 11)], 1.3) & rose_g
        cv[sp, :3] = (232, 194, 82)
    cv[ellipse_mask(cw, ch, cx, ry, 4.0, 4.0), :3] = (248, 218, 108)

    # Grand arched oak portal (`doors.draw_wooden_door`) framed by radial limestone voussoirs
    dw, dh = 34, 42
    arch_f = draw_stone_arch_frame(dw + 14, dh + 9, inner_w=dw, inner_h=dh, pointed=False, seed=seed + 39)
    composite_rgba(cv, arch_f, cx - (dw + 14) // 2, base_y - dh - 7)
    door = draw_wooden_door(dw, dh, arched=True, seed=seed + 41)
    composite_rgba(cv, door, cx - dw // 2, base_y - dh)

    # Beveled limestone entrance steps
    for i in range(2):
        sw_s = dw + 18 + i * 14
        st = rect_mask(cw, ch, cx - sw_s // 2, base_y + i * 6, cx + sw_s // 2, base_y + (i + 1) * 6)
        cv[st, :3] = _WARM[5 - i]
        cv[st, 3] = 255
        st_top = rect_mask(cw, ch, cx - sw_s // 2, base_y + i * 6, cx + sw_s // 2, base_y + i * 6 + 2)
        cv[st_top, :3] = _WARM[7]

    return trim_rgba(cv)


@functools.lru_cache(maxsize=12)
def _get_church_sprite(S: int, variant: int) -> np.ndarray:
    raw = _build_church_2x(variant * 29 + 17)
    target_w = max(44, round(46.0 * (S / 100.0)))
    rh, rw = raw.shape[:2]
    target_h = max(44, round(rh * (target_w / float(rw))))
    return downsample_crisp(raw, target_w, target_h, outline=True)


def _draw_yards(dst: np.ndarray, T, seed: int) -> None:
    """West churchyard & east cloister garth with low warm limestone walls and `art/assets/nature/` flora."""
    k = T.k
    # West churchyard (low weathered limestone wall, mossy grass, headstones, cross, white-flower bush)
    x0, y0 = T.P((13, 48))
    x1, y1 = T.P((33, 66))
    lw, lh = int(x1 - x0) + 6, int(y1 - y0) + int(14 * k)
    ox, oy = int(x0) - 3, int(y0) - int(10 * k)
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)
    lx0, ly0, lx1, ly1 = x0 - ox, y0 - oy, x1 - ox, y1 - oy

    lawn = rect_mask(lw, lh, lx0, ly0, lx1, ly1)
    loc[lawn, :3] = (86, 132, 56)
    loc[lawn, 3] = 255

    # Small mossy headstones
    rng = np.random.default_rng(seed)
    for gx in np.arange(lx0 + 6.5 * k, lx1 - 2.0 * k, 6.2 * k):
        for gy in np.arange(ly0 + 7.0 * k, ly1 - 1.5 * k, 7.0 * k):
            gx2 = gx + rng.uniform(-0.6, 0.6) * k
            st = rect_mask(lw, lh, gx2, gy - 2.5 * k, gx2 + 1.8 * k, gy) | ellipse_mask(lw, lh, gx2 + 0.9 * k, gy - 2.5 * k, 0.9 * k, 0.9 * k)
            loc[st, :3] = _WARM[4]
            loc[st, 3] = 255
    # Wooden cross
    cx, cy = T.P((18, 55))
    lcx, lcy = cx - ox, cy - oy
    loc[rect_mask(lw, lh, lcx - 0.7, lcy - 7.8 * k, lcx + 0.7, lcy) | rect_mask(lw, lh, lcx - 2.6 * k, lcy - 6.2 * k, lcx + 2.6 * k, lcy - 5.2 * k), :3] = BLD_PAL["timber"][2]
    loc[rect_mask(lw, lh, lcx - 0.7, lcy - 7.8 * k, lcx + 0.7, lcy) | rect_mask(lw, lh, lcx - 2.6 * k, lcy - 6.2 * k, lcx + 2.6 * k, lcy - 5.2 * k), 3] = 255
    # Low warm limestone ashlar wall on south & west
    for (ax, ay), (bx, by) in (((lx0, ly1), (lx1, ly1)), ((lx0, ly0), (lx0, ly1))):
        wm = poly_mask(lw, lh, [(ax, ay), (bx, by), (bx, by - 3.0 * k), (ax, ay - 3.0 * k)]) | line_mask(lw, lh, [(ax, ay), (bx, by)], 0.9)
        _paint_ashlar_into(loc, wm, min(ay, by) - 3.0 * k, seed=seed + 1, bh=3, bw=5)
        cap = line_mask(lw, lh, [(ax, ay - 3.0 * k), (bx, by - 3.0 * k)], 0.7)
        loc[cap, :3] = _WARM[6]
        loc[cap, 3] = 255
    loc = add_soft_outline(loc, _OUTLINE)
    composite_rgba(dst, loc, ox, oy, clip_x=(1, T.S - 1))
    bush = get_nature_sprite("bush_white_flowers", height=max(8, round(7.2 * k)), variant=seed % 3)
    composite_bottom_center(dst, bush, x0 + 6.5 * k, y0 + 13.5 * k, clip_x=(1, T.S - 1))

    # East cloister garth (low limestone walls + slate coping + gravel paths + well + nature herbs)
    ex0, ey0 = T.P((67, 42))
    ex1, ey1 = T.P((89, 64))
    elw, elh = int(ex1 - ex0) + 6, int(ey1 - ey0) + int(8 * k)
    eox, eoy = int(ex0) - 3, int(ey0) - int(5 * k)
    eloc = np.zeros((elh, elw, 4), dtype=np.uint8)
    elx0, ely0, elx1, ely1 = ex0 - eox, ey0 - eoy, ex1 - eox, ey1 - eoy
    mx, my = (elx0 + elx1) / 2.0, (ely0 + ely1) / 2.0

    eloc[rect_mask(elw, elh, elx0, ely0, elx1, ely1), :3] = (86, 134, 58)
    eloc[rect_mask(elw, elh, elx0, ely0, elx1, ely1), 3] = 255
    eloc[rect_mask(elw, elh, mx - 1.5 * k, ely0, mx + 1.5 * k, ely1) | rect_mask(elw, elh, elx0, my - 1.5 * k, elx1, my + 1.5 * k), :3] = (164, 136, 98)

    beds = (
        (elx0 + 2.0 * k, ely0 + 2.6 * k, mx - 2.3 * k, my - 2.3 * k),
        (mx + 2.3 * k, ely0 + 2.6 * k, elx1 - 2.0 * k, my - 2.3 * k),
        (elx0 + 2.0 * k, my + 2.3 * k, mx - 2.3 * k, ely1 - 2.0 * k),
        (mx + 2.3 * k, my + 2.3 * k, elx1 - 2.0 * k, ely1 - 2.0 * k),
    )
    for bx0, by0, bx1, by1 in beds:
        eloc[rect_mask(elw, elh, bx0, by0, bx1, by1), :3] = (92, 68, 46)

    eloc[ellipse_mask(elw, elh, mx, my, 2.5 * k, 2.3 * k), :3] = _WARM[5]
    eloc[ellipse_mask(elw, elh, mx, my - 0.5, 1.4 * k, 1.2 * k), :3] = (54, 102, 136)

    for (ax, ay), (bx, by) in (((elx0, ely0), (elx1, ely0)), ((elx1, ely0), (elx1, ely1)), ((elx0, ely1), (elx1, ely1))):
        wm = poly_mask(elw, elh, [(ax, ay), (bx, by), (bx, by - 3.4 * k), (ax, ay - 3.4 * k)]) | line_mask(elw, elh, [(ax, ay), (bx, by)], 0.9)
        _paint_ashlar_into(eloc, wm, min(ay, by) - 3.4 * k, seed=seed + 2, bh=3, bw=5, shade_bias=0.0 if ay == by else -1.2)
        cap = line_mask(elw, elh, [(ax, ay - 3.4 * k), (bx, by - 3.4 * k)], 0.8)
        eloc[cap, :3] = _SLATE[4]
        eloc[cap, 3] = 255
    eloc = add_soft_outline(eloc, _OUTLINE)
    composite_rgba(dst, eloc, eox, eoy, clip_x=(1, T.S - 1))

    herb_names = ("herb_sprout", "lavender_tuft", "wildflowers_mixed", "clover_patch")
    for idx, (bx0, by0, bx1, by1) in enumerate(beds):
        spr = get_nature_sprite(herb_names[idx % len(herb_names)], height=max(7, round(5.8 * k)), variant=(seed + idx) % 3)
        composite_bottom_center(dst, spr, eox + (bx0 + bx1) / 2.0, eoy + by1 - 0.5, clip_x=(1, T.S - 1))


def priory(T, scene, seed: int) -> None:
    """Add the high-craft cruciform limestone priory + cloister & churchyard to `scene`."""
    cx, base = T.P((49, 67))
    spr = _get_church_sprite(T.S, seed % 3)
    scene.add(T.P((0, 62))[1], lambda dst: _draw_yards(dst, T, seed))
    scene.add(base, lambda dst, spr=spr: composite_bottom_center(dst, spr, cx, base, clip_x=(1, T.S - 1)))
