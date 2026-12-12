"""Reusable wood, log, cut-ring, fence, and granite-pebble builders for Rows 6-7.

Built on top of `_tree_parts` (bark ramps, outlines, grass tufts) at true lag-2 native density.
"""

from __future__ import annotations

import math
import numpy as np

from ._common import resolve_scale
from ._tree_parts import (
    OUTLINES,
    RAMPS,
    _alpha_over,
    _apply_pixel_outline,
    _fbm_grid,
    _new_canvas,
    _sample_ramp,
    paint_bark_assembly,
    paint_root_tufts_104,
)

# Warm autumn fallen-leaf ramp (for `leaf_pile`)
AUTUMN_LEAF_RAMP = [
    (74, 42, 26),
    (112, 64, 34),
    (152, 92, 42),
    (188, 124, 52),
    (218, 158, 68),
    (238, 192, 96),
]

# Cut-wood heartwood ring ramp (dark ring -> warm honey -> sunlit cream rim)
WOOD_CUT_RAMP = [
    (82, 54, 36),
    (118, 82, 52),
    (158, 118, 74),
    (194, 154, 98),
    (222, 188, 126),
    (240, 214, 158),
]

# Crisp granite pebble ramp (matches Row 5 rocks)
PEBBLE_RAMP = [
    (66, 74, 82),
    (96, 104, 108),
    (132, 138, 136),
    (168, 170, 160),
    (204, 202, 186),
    (228, 224, 206),
]


def make_canvas_prop(size: float | int | None, default_size: tuple[int, int]):
    w, h, s = resolve_scale(default_size, size)
    return _new_canvas(w, h), w, h, s


def paint_ground_shadow(
    rgba: np.ndarray,
    ellipses: list[tuple[float, float, float, float]],
    s: float,
) -> None:
    """Paint soft cool-lavender translucent cast shadow beneath props."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    mask = np.zeros((H, W), dtype=bool)
    for cx, cy, rx, ry in ellipses:
        d = ((xx - cx * s) / max(1.0, rx * s)) ** 2 + ((yy - cy * s) / max(1.0, ry * s)) ** 2
        mask |= d <= 1.0
    sh = np.zeros_like(rgba)
    sh[mask] = (146, 148, 168, 108)
    _alpha_over(rgba, sh)


def paint_cut_wood_face(
    layer: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    s: float,
    seed: int,
    *,
    hollow_ratio: float = 0.0,
    tilt_deg: float = 0.0,
) -> None:
    """Paint a crisp cut-wood cross-section with concentric growth rings (or deep dark hollow interior)."""
    H, W = layer.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ang = math.radians(tilt_deg)
    ca, sa = math.cos(ang), math.sin(ang)
    dx = xx - cx * s
    dy = yy - cy * s
    lx = (dx * ca + dy * sa) / max(1.0, rx * s)
    ly = (-dx * sa + dy * ca) / max(1.0, ry * s)
    n = _fbm_grid(H, W, scale=max(1.2, 2.5 * s), seed=seed + 17, octaves=2)
    r = np.sqrt(lx * lx + ly * ly) + (n - 0.5) * 0.08
    mask = r <= 1.0

    if hollow_ratio > 0.0:
        # Hollow log end: warm cut-wood rim + deep dark-plum hollow cavity
        rim_m = mask & (r >= hollow_ratio)
        hole_m = mask & (r < hollow_ratio)
        rim_tone = np.clip(0.62 - 0.28 * lx - 0.22 * ly + (n - 0.5) * 0.20, 0.15, 0.95)
        rgb = _sample_ramp(WOOD_CUT_RAMP, rim_tone)
        layer[rim_m, :3] = rgb[rim_m]
        layer[rim_m, 3] = 255
        # Deep cavernous hollow interior with subtle shadowed inner floor
        in_t = np.clip(0.04 + 0.16 * np.clip(ly + 0.35, 0.0, 1.0) + (n - 0.5) * 0.08, 0.0, 0.24)
        in_rgb = _sample_ramp(RAMPS["bark_warm"], in_t)
        layer[hole_m, :3] = in_rgb[hole_m]
        layer[hole_m, 3] = 255
    else:
        # Solid cut-wood face with crisp concentric growth rings + subtle sunlit rim
        rings = np.sin(r * 13.5 + (n - 0.5) * 1.4) * 0.5 + 0.5
        tone = 0.56 - 0.16 * lx - 0.14 * ly + (rings - 0.5) * 0.34 + (n - 0.5) * 0.14
        # Brighter sapwood rim near outer edge
        tone = np.where((r > 0.78) & (r < 0.94), tone + 0.18, tone)
        # Subtle radial drying crack
        crack = mask & (r > 0.18) & (np.abs(ly - 0.15 * lx) < 0.09) & (lx > 0.0)
        tone = np.where(crack, tone - 0.42, tone)
        rgb = _sample_ramp(WOOD_CUT_RAMP, np.clip(tone, 0.0, 1.0))
        layer[mask, :3] = rgb[mask]
        layer[mask, 3] = 255


def paint_isometric_log(
    rgba: np.ndarray,
    p_front: tuple[float, float],
    p_back: tuple[float, float],
    radius: float,
    s: float,
    seed: int,
    *,
    hollow_ratio: float = 0.0,
    stubs: list[tuple[list[tuple[float, float]], list[float]]] | None = None,
    ramp_name: str = "bark_warm",
    outline_col: tuple[int, int, int] = (44, 30, 32),
) -> None:
    """Paint a crisp isometric cylindrical log with textured bark, optional branch stubs, and cut/hollow front."""
    H, W = rgba.shape[:2]
    layer = _new_canvas(W, H)

    # 1. Bark body + optional protruding broken branch stubs
    segs: list[tuple[list[tuple[float, float]], list[float]]] = [([p_front, p_back], [radius, radius * 0.92])]
    if stubs:
        segs.extend(stubs)
    paint_bark_assembly(
        layer,
        segs,
        ramp_name,
        s,
        seed=seed,
        canopy_shadow_y=-10.0,
        root_embed_y=999.0,
        root_moss_tint=0.0,
        outline_col=outline_col,
    )

    # 2. Front cut-wood or hollow face (angled ellipse at p_front)
    fx, fy = p_front
    bx, by = p_back
    ang = math.degrees(math.atan2(by - fy, bx - fx))
    paint_cut_wood_face(
        layer,
        cx=fx,
        cy=fy,
        rx=radius * 0.76,
        ry=radius * 0.96,
        s=s,
        seed=seed + 31,
        hollow_ratio=hollow_ratio,
        tilt_deg=ang + 90.0,
    )
    _apply_pixel_outline(layer, outline_col, thickness=max(1, int(round(s))))
    _alpha_over(rgba, layer)


def paint_wooden_fence(
    rgba: np.ndarray,
    posts: list[tuple[float, float, float, float]],
    rails: list[tuple[tuple[float, float], tuple[float, float], float]],
    sprouts: list[tuple[float, float, float, float]],
    s: float,
    seed: int,
    *,
    ground: bool = True,
    shadow: bool = True,
) -> None:
    """Reusable isometric rustic wooden fence builder (`fence_post_double` & `fence_gate_bar`).

    `posts`: list of `(cx, base_y, top_y, radius)` ordered back-to-front.
    `rails`: list of `((x0, y0), (x1, y1), radius)` connecting posts.
    `sprouts`: list of `(x0, y0, x1, y1)` tiny sprouting green leaf twigs on posts.
    """
    H, W = rgba.shape[:2]

    if shadow:
        sh = [(cx + 4.0, base_y + 1.0, r * 2.2, r * 1.1) for cx, base_y, _, r in posts]
        paint_ground_shadow(rgba, sh, s)

    if ground:
        # Compact mossy grass patches hugging each post base
        tufts = []
        for idx, (cx, base_y, _, r) in enumerate(posts):
            for dx, dy, h_t in [(-r * 1.6, 1.5, 4), (-r * 0.7, 3.0, 5), (r * 0.8, 2.5, 4), (r * 1.6, 0.5, 3)]:
                tufts.append((cx + dx, base_y + dy, h_t))
        paint_root_tufts_104(rgba, tufts, s)

    # 1. Rear posts, then rails, then front posts (proper 3D isometric overlap!)
    # Draw rails behind frontmost post, in front of backmost post
    def _draw_post(cx: float, base_y: float, top_y: float, rad: float, sd: int):
        pl = _new_canvas(W, H)
        paint_bark_assembly(
            pl,
            [([(cx, base_y), (cx, top_y)], [rad, rad * 0.96])],
            "bark_olive",
            s,
            seed=sd,
            canopy_shadow_y=-10.0,
            root_embed_y=base_y - 1.0,
            root_moss_tint=0.0,
            outline_col=OUTLINES["bark"],
        )
        # Clip rounded polyline cap above top_y so the cut-wood face sits crisp & flat!
        yy_p = np.mgrid[0:H, 0:W][0]
        pl[yy_p < top_y * s] = 0
        paint_cut_wood_face(pl, cx, top_y, rad * 0.94, rad * 0.54, s, seed=sd + 7)
        _apply_pixel_outline(pl, OUTLINES["bark"], thickness=max(1, int(round(s))), skip_mask=(yy_p > (base_y - 1.0) * s))
        _alpha_over(rgba, pl)

    # Back post(s)
    for i, (cx, by, ty, rad) in enumerate(posts[:-1]):
        _draw_post(cx, by, ty, rad, seed + 11 + i * 7)

    # Horizontal crossbar rail(s)
    for i, (p0, p1, rad) in enumerate(rails):
        paint_bark_assembly(
            rgba,
            [([p0, p1], [rad, rad])],
            "bark_warm",
            s,
            seed=seed + 41 + i * 5,
            canopy_shadow_y=-10.0,
            root_embed_y=999.0,
            root_moss_tint=0.0,
            outline_col=OUTLINES["bark"],
        )

    # Front post
    cx, by, ty, rad = posts[-1]
    _draw_post(cx, by, ty, rad, seed + 29)

    # Tiny sprouting green twigs on fence posts (signature OG detail!)
    if sprouts:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        sp_layer = _new_canvas(W, H)
        gramp = RAMPS["grass"]
        for x0, y0, x1, y1 in sprouts:
            sx0, sy0, sx1, sy1 = x0 * s, y0 * s, x1 * s, y1 * s
            dx, dy = sx1 - sx0, sy1 - sy0
            l2 = dx * dx + dy * dy + 1e-6
            u = np.clip(((xx - sx0) * dx + (yy - sy0) * dy) / l2, 0.0, 1.0)
            px, py = sx0 + u * dx, sy0 + u * dy
            d = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
            # Small leaf bulge on outer half of twig
            lw = (0.7 + 1.4 * np.sin(np.clip(u, 0.0, 1.0) * math.pi)) * s
            m = d <= lw
            sp_layer[m, :3] = np.where((u[m, None] > 0.45), gramp[5], gramp[2])
            sp_layer[m, 3] = 255
        _apply_pixel_outline(sp_layer, OUTLINES["apple"], thickness=max(1, int(round(s))))
        _alpha_over(rgba, sp_layer)

    # Foreground grass tufts overlapping post bases
    if ground:
        fg_tufts = []
        for cx, base_y, _, r in posts:
            fg_tufts.extend([(cx - r * 1.1, base_y + 2.5, 5), (cx + r * 0.2, base_y + 3.2, 4), (cx + r * 1.2, base_y + 1.8, 4)])
        paint_root_tufts_104(rgba, fg_tufts, s)


def paint_pebble(
    rgba: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    s: float,
    seed: int,
    *,
    shadow: bool = True,
) -> None:
    """Paint a crisp granite pebble with sunlit ivory bevel, slate shadow & outline."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    if shadow:
        paint_ground_shadow(rgba, [(cx + rx * 0.35, cy + ry * 0.35, rx * 1.05, ry * 0.80)], s)

    n = _fbm_grid(H, W, scale=max(1.2, 2.2 * s), seed=seed + 13, octaves=2)
    lx = (xx - cx * s) / max(1.0, rx * s)
    ly = (yy - cy * s) / max(1.0, ry * s)
    # Slightly faceted stone silhouette
    d = np.sqrt(lx * lx + ly * ly) + (n - 0.5) * 0.22
    mask = d <= 1.0

    tone = 0.62 - 0.38 * lx - 0.34 * ly + (n - 0.5) * 0.22
    tone = np.where(d > 0.80, tone - 0.16, tone)
    rgb = _sample_ramp(PEBBLE_RAMP, np.clip(tone, 0.0, 1.0))

    pl = _new_canvas(W, H)
    pl[mask, :3] = rgb[mask]
    pl[mask, 3] = 255
    _apply_pixel_outline(pl, (48, 54, 62), thickness=max(1, int(round(s))))
    _alpha_over(rgba, pl)


# Reusable mushroom cap & stem palettes (Row 7 cols 5, 6, 9)
MUSHROOM_CAPS: dict[str, list[tuple[int, int, int]]] = {
    "red": [
        (114, 34, 38),
        (166, 48, 42),
        (212, 74, 48),
        (236, 114, 66),
        (248, 162, 108),
    ],
    "brown": [
        (78, 54, 40),
        (114, 82, 56),
        (152, 116, 78),
        (188, 154, 108),
        (220, 192, 144),
    ],
    "olive": [
        (68, 72, 48),
        (102, 106, 68),
        (140, 144, 92),
        (178, 182, 124),
        (208, 212, 156),
    ],
}

MUSHROOM_STEM_RAMP = [
    (94, 86, 82),
    (132, 124, 114),
    (174, 166, 150),
    (212, 204, 184),
    (238, 232, 214),
]


def paint_mushroom(
    rgba: np.ndarray,
    cx: float,
    base_y: float,
    cap_rx: float,
    cap_ry: float,
    stem_h: float,
    s: float,
    seed: int,
    *,
    cap_style: str = "red",
    spots: list[tuple[float, float, float]] | None = None,
    shadow: bool = True,
) -> None:
    """Paint a crisp pixel-art mushroom (stem + domed cap + optional white spots + cast shadow)."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    if shadow:
        paint_ground_shadow(rgba, [(cx + cap_rx * 0.25, base_y + 0.8, cap_rx * 0.85, cap_ry * 0.45)], s)

    ml = _new_canvas(W, H)
    cap_cy = base_y - stem_h - cap_ry * 0.15

    # 1. Plump slightly-tapered cream stem with cap-cast shadow at top
    stem_rx_bot = max(1.6, cap_rx * 0.36)
    stem_rx_top = max(1.3, cap_rx * 0.28)
    y_top = cap_cy + cap_ry * 0.10
    y_bot = base_y
    t_y = np.clip((yy - y_top * s) / max(1.0, (y_bot - y_top) * s), 0.0, 1.0)
    cur_rx = (stem_rx_top + (stem_rx_bot - stem_rx_top) * t_y) * s
    sx = (xx - cx * s) / np.maximum(0.8, cur_rx)
    in_stem = (yy >= y_top * s) & (yy <= y_bot * s) & (np.abs(sx) <= 1.0)
    # Round bottom of stem slightly
    bot_d = np.sqrt(sx * sx + ((yy - (y_bot - 1.2) * s) / max(1.0, 1.8 * s)) ** 2)
    in_stem &= (yy <= (y_bot - 1.2) * s) | (bot_d <= 1.0)
    st_tone = 0.64 - 0.34 * sx - 0.38 * np.clip(1.0 - t_y * 2.2, 0.0, 1.0)
    st_rgb = _sample_ramp(MUSHROOM_STEM_RAMP, np.clip(st_tone, 0.0, 1.0))
    ml[in_stem, :3] = st_rgb[in_stem]
    ml[in_stem, 3] = 255

    # 2. Domed umbrella cap (wider bell bottom, rounded sunlit crown)
    lx = (xx - cx * s) / max(1.0, cap_rx * s)
    ly = (yy - cap_cy * s) / max(1.0, cap_ry * s)
    # Slightly flattened underside for classic mushroom umbrella silhouette
    ly_eff = np.where(ly > 0.0, ly * 1.45, ly)
    cap_d = np.sqrt(lx * lx + ly_eff * ly_eff)
    in_cap = cap_d <= 1.0
    n = _fbm_grid(H, W, scale=max(1.2, 2.2 * s), seed=seed + 19, octaves=2)
    c_tone = 0.56 - 0.36 * lx - 0.38 * ly + (n - 0.5) * 0.14
    # Darken underside rim slightly
    c_tone = np.where(ly > 0.20, c_tone - 0.24, c_tone)
    c_rgb = _sample_ramp(MUSHROOM_CAPS[cap_style], np.clip(c_tone, 0.0, 1.0))
    ml[in_cap, :3] = c_rgb[in_cap]
    ml[in_cap, 3] = 255

    # 3. Crisp cream-white Amanita spots on red caps
    if spots:
        for ox, oy, sr in spots:
            sd = np.sqrt(((xx - (cx + ox * cap_rx) * s) / max(0.7, sr * s)) ** 2 + ((yy - (cap_cy + oy * cap_ry) * s) / max(0.7, sr * 0.85 * s)) ** 2)
            sm = in_cap & (sd <= 1.0)
            ml[sm, :3] = (248, 242, 224)

    _apply_pixel_outline(ml, (54, 34, 34), thickness=max(1, int(round(s))))
    _alpha_over(rgba, ml)
