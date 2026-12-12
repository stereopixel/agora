"""A hamlet where three or four roads meet: golden-thatch cottages (`roof_thatch`) and a two-storey
chestnut-roofed inn (`roof_ochre`) built from `art/assets/buildings/` components, dressed with
barrels (`props.draw_barrel`), nature fences/bushes (`art/assets/nature/`), a hand cart, and a
haystack around the packed-earth crossroads square.
"""

from __future__ import annotations

import numpy as np

from assets_bridge import (
    add_soft_outline,
    composite_bottom_center,
    composite_rgba,
    ellipse_mask,
    get_nature_sprite,
    hash01,
    line_mask,
    rect_mask,
    resize_nearest,
)
from houses_lib import get_building_sprite
from town import _OUTLINE

from art.assets.buildings._common import PALETTES as BLD_PAL
from art.assets.buildings.props import draw_barrel

SEATS = {"nw": (29, 36), "ne": (71, 36), "sw": (29, 88), "se": (71, 88)}


def haystack(dst: np.ndarray, T, x: float, y: float, seed: int) -> None:
    """Golden thatched haystack with leaning wooden pitchfork."""
    k = T.k
    th = BLD_PAL["roof_thatch"]
    r = 5.4 * k
    lw = int(round(r * 2.6 + 6))
    lh = int(round(r * 2.4 + 6))
    cx = lw * 0.48
    cy = lh - 3.0
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)

    m = ellipse_mask(lw, lh, cx, cy - 4.2 * k, r, 4.8 * k) | rect_mask(lw, lh, cx - r, cy - 4.2 * k, cx + r, cy)
    yy, xx = np.mgrid[0:lh, 0:lw]
    lit = np.clip(0.55 - (xx - cx) / (r * 2.2) - (yy - (cy - 4.2 * k)) / (r * 2.6), 0.0, 1.0)
    idx = np.clip(np.round(1 + lit * 4.5), 1, 6).astype(np.int32)
    straw = hash01(xx, yy // 2, seed) < 0.28
    idx = np.where(straw, np.maximum(1, idx - 1), idx)
    for t in range(1, 7):
        loc[m & (idx == t), :3] = th[t]
    loc[m, 3] = 255
    # Binding rope across waist
    rope = line_mask(lw, lh, [(cx - r, cy - 4.0 * k), (cx + r, cy - 4.0 * k)], 0.6) & m
    loc[rope, :3] = th[1]
    # Pitchfork handle
    fork = line_mask(lw, lh, [(cx + r * 1.08, cy), (cx + r * 0.62, cy - 8.8 * k)], 0.65)
    loc[fork, :3] = BLD_PAL["timber"][3]
    loc[fork, 3] = 255

    loc = add_soft_outline(loc, _OUTLINE)
    composite_rgba(dst, loc, int(round(x - cx)), int(round(y - cy)), clip_x=(1, T.S - 1))


def cart(dst: np.ndarray, T, x: float, y: float, seed: int) -> None:
    """Rustic wooden hand cart with bright oak planks, flour sacks, golden straw, shorter shafts,
    and a dark iron-rimmed wheel that separates cleanly from the dirt square."""
    k = T.k
    tim = BLD_PAL["timber"]
    lw = int(round(19 * k))
    lh = int(round(15 * k))
    cx = lw * 0.48
    cy = lh - 2.0
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)
    yy, xx = np.mgrid[0:lh, 0:lw]

    # Bright sunlit oak cart bed (separates cleanly from darker brown plaza earth)
    bed = rect_mask(lw, lh, cx - 5.8 * k, cy - 6.4 * k, cx + 4.0 * k, cy - 2.8 * k)
    loc[bed, :3] = tim[4]
    loc[bed & (yy % 2 == 0), :3] = tim[3]
    loc[bed & (yy <= cy - 5.6 * k), :3] = tim[5]
    loc[bed, 3] = 255

    # Cream flour sacks & golden hay bales piled in cart
    sack = ellipse_mask(lw, lh, cx - 2.6 * k, cy - 7.8 * k, 2.8 * k, 2.2 * k)
    loc[sack, :3] = BLD_PAL["plaster"][5]
    loc[sack & (xx > cx - 2.2 * k), :3] = BLD_PAL["plaster"][3]
    loc[sack, 3] = 255

    hay = ellipse_mask(lw, lh, cx + 1.4 * k, cy - 7.6 * k, 2.4 * k, 2.0 * k)
    loc[hay, :3] = BLD_PAL["roof_thatch"][5]
    loc[hay & (xx > cx + 1.8 * k), :3] = BLD_PAL["roof_thatch"][3]
    loc[hay, 3] = 255

    # Shorter, sturdier pulling shafts
    shaft = line_mask(lw, lh, [(cx + 3.8 * k, cy - 4.4 * k), (cx + 7.6 * k, cy - 1.6 * k)], 0.85)
    loc[shaft, :3] = tim[5]
    loc[shaft, 3] = 255

    # High-contrast spoked wheel with iron rim & hub
    wh = ellipse_mask(lw, lh, cx - 2.8 * k, cy - 2.8 * k, 3.0 * k, 3.0 * k)
    wh_in = ellipse_mask(lw, lh, cx - 2.8 * k, cy - 2.8 * k, 1.8 * k, 1.8 * k)
    hub = ellipse_mask(lw, lh, cx - 2.8 * k, cy - 2.8 * k, 0.8 * k, 0.8 * k)
    loc[wh, :3] = tim[1]
    loc[wh, 3] = 255
    loc[wh_in, :3] = tim[3]
    loc[hub, :3] = BLD_PAL["iron"][3]

    loc = add_soft_outline(loc, _OUTLINE)
    composite_rgba(dst, loc, int(round(x - cx)), int(round(y - cy)), clip_x=(1, T.S - 1))


def road_sides(sh: dict) -> set[str]:
    sides = set()
    for road in sh["roads"]:
        for x, y in road:
            if y <= 0.5:
                sides.add("n")
            if y >= 99.5:
                sides.add("s")
            if x <= 0.5:
                sides.add("w")
            if x >= 99.5:
                sides.add("e")
    return sides


def hamlet(T, scene, sh: dict, seed: int) -> None:
    """Populate a crossroads hamlet with thatched cottages, an inn (on any roadless side without a
    town), barrels (`props.draw_barrel`), nature fences/bushes, a hand cart, and a haystack."""
    k = T.k
    S = T.S
    rng = np.random.default_rng(seed)
    sides = road_sides(sh)
    missing = ({"n", "e", "s", "w"} - sides) or set()

    # 1. Thatched cottages tucked into corners between roads (high-craft 2x `cottage` with `roof_thatch`)
    for c, (cx, cy) in SEATS.items():
        if c[0] in missing or c[1] in missing:
            continue
        x, y = T.P((cx, cy))
        s = int(rng.integers(0, 1 << 20))
        cot = get_building_sprite("cottage", target_w=round(23.0 * k), roof_palette="roof_thatch", variant=s % 3, flip=(c[1] == "e"), smoke=(s % 2 == 0))
        scene.add(y, lambda dst, cot=cot, x=x, y=y: composite_bottom_center(dst, cot, x, y + 2, clip_x=(1, S - 1)))
        # Nature fence or berry bush beside cottage
        ox = -1 if c[1] == "w" else 1
        if hash01(int(x), int(y), seed) > 0.35:
            fx = x + ox * 14.5 * k
            fn_name = "fence_post_double" if hash01(int(x), int(y), seed + 2) > 0.5 else "bush_berry"
            spr = get_nature_sprite(fn_name, height=max(9, round(8.5 * k)), variant=s % 3)
            scene.add(y + 1.0, lambda dst, spr=spr, fx=fx, y=y: composite_bottom_center(dst, spr, fx, y + 1, clip_x=(1, S - 1)))

    # 2. Two-storey village inn closing any roadless side (high-craft `house_a`/`house_b` with `roof_ochre`)
    for side in () if sh["towns"] else missing:
        if side == "n":
            x, y = T.P((50, 35))
            inn = get_building_sprite("house_a", target_w=round(34 * k), roof_palette="roof_ochre", variant=seed % 3, smoke=True)
            scene.add(y, lambda dst, inn=inn, x=x, y=y: composite_bottom_center(dst, inn, x, y + 2, clip_x=(1, S - 1)))
        elif side == "s":
            x, y = T.P((50, 93))
            inn = get_building_sprite("house_a", target_w=round(34 * k), roof_palette="roof_ochre", variant=seed % 3, smoke=True)
            scene.add(y, lambda dst, inn=inn, x=x, y=y: composite_bottom_center(dst, inn, x, y + 2, clip_x=(1, S - 1)))
        else:
            ex = 79 if side == "e" else 21
            x, y = T.P((ex, 67))
            inn = get_building_sprite("house_b", target_w=round(30 * k), roof_palette="roof_ochre", variant=seed % 3, flip=(side == "e"), smoke=True)
            scene.add(y, lambda dst, inn=inn, x=x, y=y: composite_bottom_center(dst, inn, x, y + 2, clip_x=(1, S - 1)))

    # 3. Hand cart, clustered oak barrels (`props.draw_barrel`), and golden haystack
    x, y = T.P((44, 60))
    scene.add(y, lambda dst, x=x, y=y: cart(dst, T, x, y, seed))

    bx, by = T.P((40, 41))
    bar_spr = resize_nearest(draw_barrel(38, 28, seed=seed + 9), max(5, round(3.8 * k)), max(6, round(4.4 * k)))
    bar_spr = add_soft_outline(bar_spr, _OUTLINE)
    for dx, dy in ((0.0, 0.0), (3.0, 0.7), (1.4, 2.3)):
        scene.add(
            by + dy * k,
            lambda dst, X=bx + dx * k, Y=by + dy * k, bar_spr=bar_spr: composite_bottom_center(dst, bar_spr, X, Y, clip_x=(1, S - 1)),
        )

    hx, hy = T.P((87, 94) if "e" not in missing else (13, 94))
    scene.add(hy, lambda dst, hx=hx, hy=hy: haystack(dst, T, hx, hy, seed))
