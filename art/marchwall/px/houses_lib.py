"""High-craft tile-scale medieval houses for Marchwall, composed directly at 2x native detail from
`art/assets/buildings/` (`medieval_house_a`, `medieval_house_b`, `stone_wall`, `plaster_wall`,
`roof_tiles`, `doors`, `windows`, `chimney`) and cleanly downsampled with crisp silhouettes.

Cached via `functools.lru_cache` so all 96 tiles render quickly while preserving full architectural
craft (scalloped clay/ochre/thatch shingles, wood-grained timbers, warm parchment plaster AO,
arched wood-grained doors, warm sepia mullioned windows, and weathered limestone plinths).
"""

from __future__ import annotations

import functools
import numpy as np
from PIL import Image
from scipy import ndimage

from assets_bridge import add_soft_outline, composite_rgba, ellipse_mask, poly_mask, rect_mask, trim_rgba

from art.assets.buildings import medieval_house_a, medieval_house_b
from art.assets.buildings._common import PALETTES as BLD_PAL, cast_sprite_shadow
from art.assets.buildings.chimney import draw_plaster_chimney
from art.assets.buildings.doors import draw_wooden_door
from art.assets.buildings.plaster_wall import draw_plaster_panel, draw_timber_beam, draw_timber_post
from art.assets.buildings.roof_tiles import draw_gable_roof, draw_shingle_roof
from art.assets.buildings.stone_wall import draw_stone_wall
from art.assets.buildings.windows import draw_mullioned_window

_OUTLINE = (38, 26, 20)


def downsample_crisp(img: np.ndarray, target_w: int, target_h: int, outline: bool = True) -> np.ndarray:
    """Downsample a high-detail RGBA sprite to `(target_h, target_w, 4)` using Lanczos on
    premultiplied RGB + crisp alpha thresholding so pixel art stays rich, detailed, and sharp
    with zero fuzzy haloes."""
    target_w = max(8, int(target_w))
    target_h = max(8, int(target_h))
    # Premultiply RGB by alpha before Lanczos so transparent background never bleeds black into edges
    arr = img.astype(np.float32)
    a = arr[..., 3:4] / 255.0
    premul = np.zeros_like(arr)
    premul[..., :3] = arr[..., :3] * a
    premul[..., 3:4] = arr[..., 3:4]
    pil = Image.fromarray(np.clip(np.round(premul), 0, 255).astype(np.uint8), mode="RGBA")
    res = np.asarray(pil.resize((target_w, target_h), Image.Resampling.LANCZOS), dtype=np.float32)

    alpha = res[..., 3]
    keep = alpha >= 110.0
    out = np.zeros((target_h, target_w, 4), dtype=np.uint8)
    if keep.any():
        safe_a = np.maximum(alpha[keep, None] / 255.0, 0.25)
        rgb = res[keep, :3] / safe_a
        out[keep, :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
        out[keep, 3] = 255
    if outline:
        out = add_soft_outline(out, _OUTLINE)
    return out


def _build_cottage_2x(roof_palette: str, seed: int) -> np.ndarray:
    """High-detail 1-storey medieval cottage at 2x native scale (~196x176) using `art/assets/buildings/`."""
    cw, ch = 212, 184
    cv = np.zeros((ch, cw, 4), dtype=np.uint8)
    x0, bw = 18, 176
    base_y = ch - 6
    wall_h = 68
    wall_y = base_y - wall_h
    stone_h = 20

    # 1. Warm parchment plaster + limestone plinth
    plaster = draw_plaster_panel(bw, wall_h, seed=seed + 1)
    composite_rgba(cv, plaster, x0, wall_y)
    plinth = draw_stone_wall(bw, stone_h, seed=seed + 3, top_shadow=5, bottom_outline=True, course_heights=(9, 11))
    composite_rgba(cv, plinth, x0, base_y - stone_h)

    # 2. Structural walnut timbers (corner + mid posts, eave beam)
    for px in (x0, x0 + bw // 2 - 4, x0 + bw - 8):
        composite_rgba(cv, draw_timber_post(8, wall_h, seed=seed + 5 + px), px, wall_y)
    composite_rgba(cv, draw_timber_beam(bw + 4, 8, seed=seed + 9), x0 - 2, wall_y)

    # 3. Arched wood-grained plank door + mullioned window with flower box
    door = draw_wooden_door(38, 52, arched=True, seed=seed + 11)
    composite_rgba(cv, door, x0 + 24, base_y - 52)
    win = draw_mullioned_window(42, 42, cols=2, rows=2, flower_box=(roof_palette != "roof_thatch"), seed=seed + 13)
    composite_rgba(cv, win, x0 + bw - 62, wall_y + 12)

    # 4. Scalloped shingled roof (`roof_terracotta`, `roof_ochre`, or `roof_thatch`)
    roof_w, roof_h = bw + 20, 86
    roof = draw_shingle_roof(
        roof_w,
        roof_h,
        palette=roof_palette,
        tile_w=18,
        tile_h=18,
        seed=seed + 17,
        stagger=False,
        with_ridge=True,
        eave_scallop=True,
    )
    composite_rgba(cv, roof, x0 - 10, wall_y - roof_h + 12)

    # 5. Weathered plaster chimney
    chim = draw_plaster_chimney(22, 34, seed=seed + 19)
    cx_ch = x0 + (126 if seed % 2 == 0 else 28)
    cy_ch = wall_y - roof_h - 4
    cast_sprite_shadow(cv, chim, cx_ch, cy_ch, dx=5, dy=6, strength=0.35)
    composite_rgba(cv, chim, cx_ch, cy_ch)

    return trim_rgba(cv)


def _build_gable_townhouse_2x(roof_palette: str, seed: int) -> np.ndarray:
    """High-detail tall 2-storey gable-fronted medieval townhouse at 2x native scale (~172x236)."""
    cw, ch = 184, 248
    cv = np.zeros((ch, cw, 4), dtype=np.uint8)
    x0, bw = 20, 144
    base_y = ch - 6
    gf_h = 64
    sf_h = 56
    gf_y = base_y - gf_h
    sf_y = gf_y - sf_h

    # 1. Ground floor: warm limestone ashlar wall + arched wooden door + window
    gf_wall = draw_stone_wall(bw, gf_h, seed=seed + 3, top_shadow=10, bottom_outline=True, course_heights=(10, 10, 11, 11, 11, 11))
    composite_rgba(cv, gf_wall, x0, gf_y)
    door = draw_wooden_door(40, 54, arched=True, seed=seed + 5)
    composite_rgba(cv, door, x0 + 18, base_y - 54)
    gwin = draw_mullioned_window(38, 40, cols=2, rows=2, flower_box=False, seed=seed + 7)
    composite_rgba(cv, gwin, x0 + bw - 54, gf_y + 12)

    # 2. Second floor: half-timbered parchment plaster + overhanging jetty beam + 2 mullioned windows
    sf_plaster = draw_plaster_panel(bw, sf_h, seed=seed + 11)
    composite_rgba(cv, sf_plaster, x0, sf_y)
    for px in (x0, x0 + bw // 2 - 4, x0 + bw - 8):
        composite_rgba(cv, draw_timber_post(8, sf_h, seed=seed + 13 + px), px, sf_y)
    composite_rgba(cv, draw_timber_beam(bw + 8, 10, seed=seed + 17), x0 - 4, gf_y - 4)
    composite_rgba(cv, draw_timber_beam(bw + 4, 8, seed=seed + 19), x0 - 2, sf_y)
    for wx in (x0 + 18, x0 + bw - 54):
        composite_rgba(cv, draw_mullioned_window(36, 38, cols=2, rows=2, flower_box=False, seed=seed + 23 + wx), wx, sf_y + 10)

    # 3. Steep gable attic + pitched shingled gable roof (`draw_gable_roof`)
    roof_h = 112
    peak_y = sf_y - roof_h + 24
    tri_m = poly_mask(cw, ch, [(x0, sf_y + 2), (x0 + bw / 2.0, peak_y + 18), (x0 + bw, sf_y + 2)])
    attic = draw_plaster_panel(bw, roof_h, seed=seed + 29)
    attic_buf = np.zeros_like(cv)
    composite_rgba(attic_buf, attic, x0, sf_y - roof_h + 12)
    attic_buf[~tri_m] = 0
    composite_rgba(cv, attic_buf, 0, 0)
    # King post + attic window
    composite_rgba(cv, draw_timber_post(8, sf_y - peak_y - 20, seed=seed + 31), x0 + bw // 2 - 4, peak_y + 20)
    awin = draw_mullioned_window(32, 32, cols=2, rows=2, flower_box=False, seed=seed + 33)
    composite_rgba(cv, awin, x0 + bw // 2 - 16, sf_y - 36)

    roof = draw_gable_roof(bw + 24, roof_h, palette=roof_palette, seed=seed + 37)
    composite_rgba(cv, roof, x0 - 12, sf_y - roof_h + 16)

    return trim_rgba(cv)


def _illuminate_windows(img: np.ndarray, seed: int, prob: float = 0.48) -> np.ndarray:
    """Turn on warm candlelight/lamplight glow inside a subset of window panes (grouped by whole
    window so adjacent panes of the same casement light up together) for lively medieval variety."""
    out = img.copy()
    gl_colors = np.array(BLD_PAL["window_glass"], dtype=np.int16)
    rgb = out[..., :3].astype(np.int16)
    # Match pixels belonging to `PALETTES["window_glass"]` (exact or within +/-2)
    is_glass = np.zeros(out.shape[:2], dtype=bool)
    for col in gl_colors:
        is_glass |= np.all(np.abs(rgb - col) <= 2, axis=-1)
    is_glass &= out[..., 3] > 200
    if not is_glass.any():
        return out

    # Dilate slightly so muntin-divided panes of the same window share one group ID
    grouped = ndimage.binary_dilation(is_glass, iterations=4)
    labels, n_win = ndimage.label(grouped)
    if n_win == 0:
        return out

    rng = np.random.default_rng(seed + 701)
    yy, xx = np.mgrid[0 : out.shape[0], 0 : out.shape[1]]
    for wid in range(1, n_win + 1):
        if rng.random() > prob:
            continue
        win_px = is_glass & (labels == wid)
        if int(win_px.sum()) < 12:
            continue
        ys, xs = np.nonzero(win_px)
        cy = ys.min() + (ys.max() - ys.min()) * 0.62
        cx = (xs.min() + xs.max()) * 0.5
        rx = max(2.0, (xs.max() - xs.min()) * 0.65)
        ry = max(2.0, (ys.max() - ys.min()) * 0.68)
        d = np.hypot((xx[win_px] - cx) / rx, (yy[win_px] - cy) / ry)
        glow = np.clip(1.0 - d * 0.72, 0.0, 1.0)
        # Warm golden-amber hearth light gradient: deep amber edge -> bright warm cream-gold core
        r = np.clip(182 + glow * 73, 0, 255)
        g = np.clip(112 + glow * 118, 0, 255)
        b = np.clip(38 + glow * 92, 0, 255)
        out[win_px, 0] = r.astype(np.uint8)
        out[win_px, 1] = g.astype(np.uint8)
        out[win_px, 2] = b.astype(np.uint8)
    return out


@functools.lru_cache(maxsize=160)
def get_building_sprite(
    archetype: str,
    target_w: int,
    roof_palette: str = "roof_terracotta",
    variant: int = 0,
    flip: bool = False,
    smoke: bool = False,
) -> np.ndarray:
    """Render & cache a high-craft medieval house sprite at `target_w` pixels wide."""
    seed = (variant % 4) * 31 + 17
    if archetype == "house_a":
        raw = trim_rgba(medieval_house_a.draw(size=None, seed=seed, roof_palette=roof_palette))
    elif archetype == "house_b":
        raw = trim_rgba(medieval_house_b.draw(size=None, seed=seed, roof_palette=roof_palette))
    elif archetype == "gable":
        raw = _build_gable_townhouse_2x(roof_palette, seed)
    else:
        raw = _build_cottage_2x(roof_palette, seed)

    # Light up a natural subset of windows with warm candlelight glow for variety
    raw = _illuminate_windows(raw, seed=seed + (13 if flip else 0), prob=0.52)

    rh, rw = raw.shape[:2]
    target_h = max(12, round(rh * (target_w / float(rw))))
    spr = downsample_crisp(raw, target_w, target_h, outline=True)
    if flip:
        spr = np.ascontiguousarray(spr[:, ::-1])

    if smoke:
        # Add soft translucent outline-free smoke rising above the top third
        pad_top = 10
        out = np.zeros((spr.shape[0] + pad_top, spr.shape[1], 4), dtype=np.uint8)
        out[pad_top:] = spr
        sx0 = int(spr.shape[1] * (0.76 if archetype == "house_a" else 0.34))
        if flip:
            sx0 = spr.shape[1] - 1 - sx0
        for idx, (dx, dy, sr) in enumerate(((0, 7, 1.6), (2, 4, 2.0), (1, 1, 2.2))):
            sm = ellipse_mask(out.shape[1], out.shape[0], sx0 + dx, dy, sr, sr * 0.8) & (out[..., 3] == 0)
            out[sm, :3] = (232 - idx * 10, 228 - idx * 10, 222 - idx * 8)
            out[sm, 3] = max(85, 155 - idx * 30)
        spr = out

    return spr
