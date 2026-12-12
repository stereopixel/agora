"""Reusable, vectorized v2 pixel-craft primitives distilled from our Bonsai & Rock micro-studies.

Key lessons encoded here:
  1. Separated-blade leaf-fan kernels (`LEAF_FANS`) + Poisson spacing (`space_bouquets`)
     keep individual pointed leaf patterns readable at every scale instead of mushing into blobs.
  2. Hue- and luminance-shifted 1px outlines (`hue_outline`) replace harsh uniform black wires.
  3. Organic knobby silhouettes + short discontinuous weathered bark grooves (`paint_gnarled_branch`)
     with spatial bark tinting (warm belly, mossy mid-bend, cool upper) avoid plastic cylinders.
  4. Layered V-shaped grass-tuft stamps (`TUFT_STAMPS`, `paint_tufted_meadow`) replace flat diamonds.
  5. Unified fractured granite crags (`paint_crag_shoulder`, `shade_crag_volume`): never outline
     individual rock blocks; taper shoulders into chipped/eroded crests with weathered mineral pits,
     broken ivory bevels, directional down-right cast shadows, and ONE exterior-only hue contour.
  6. Botanical micro-sprites (`compile_pixel_sprite`, `stamp_pixel_sprite`), jagged moss clusters
     (`MOSS_CLUSTERS`), and arched serrated fern fronds (`paint_fern_frond`) give crisp organic
     detail without smooth geometric teardrops or heavy black wires.
"""

from __future__ import annotations

import math
import numpy as np


def _pal(hexes: list[str]) -> np.ndarray:
    return np.array(
        [[int(h.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4)] for h in hexes],
        dtype=np.uint8,
    )


CRAFT_PALETTES: dict[str, np.ndarray] = {
    "leaf_oak": _pal([
        "#162c38",  # 0 deepest navy-teal crevice
        "#1a3c48",  # 1 deep blue-teal shadow
        "#224c53",  # 2 cool teal underside
        "#2b5e54",  # 3 teal-emerald transition
        "#3a704f",  # 4 forest emerald
        "#4d854e",  # 5 mid leaf green
        "#679a4e",  # 6 warm sunlit green
        "#84ae50",  # 7 bright leaf green
        "#9ec055",  # 8 sunlit chartreuse
        "#b7d05e",  # 9 peak warm yellow-green
    ]),
    "leaf_forest": _pal([
        "#122937",  # 0 deepest navy-teal crevice
        "#173744",  # 1 deep cool teal shadow
        "#1d4750",  # 2 dark emerald-teal
        "#245855",  # 3 shaded forest teal
        "#2e6b54",  # 4 cool emerald
        "#3b7e53",  # 5 mid forest green
        "#4d9152",  # 6 sunlit emerald
        "#62a452",  # 7 bright leaf green
        "#78b554",  # 8 fresh sunlit lime
        "#90c55b",  # 9 peak cool sunlit tip
    ]),
    "leaf_autumn": _pal([
        "#3d1e24",  # 0 deepest plum-umber crevice
        "#552829",  # 1 dark wine-burgundy shadow
        "#6f352e",  # 2 rich russet-plum
        "#8c4732",  # 3 burnt sienna
        "#aa5e35",  # 4 warm cinnamon-orange
        "#c27939",  # 5 autumn tangerine
        "#d49641",  # 6 golden amber
        "#e1b24c",  # 7 sunlit marigold
        "#ecc758",  # 8 bright butter-gold
        "#f4da6b",  # 9 peak sunlit gold
    ]),
    "leaf_pine": _pal([
        "#142b34",  # 0 deepest spruce-navy cast shadow
        "#1c3d41",  # 1 dark pine-teal underside
        "#264f47",  # 2 shaded spruce green
        "#346448",  # 3 mid spruce
        "#467948",  # 4 sunlit pine green
        "#5d8f49",  # 5 olive-pine
        "#7ba44c",  # 6 bright olive-lime
        "#99b952",  # 7 sunlit chartreuse-olive
        "#b5cb5d",  # 8 peak warm spire tip
    ]),
    "leaf_willow": _pal([
        "#19383c",  # 0 deepest cool willow-teal
        "#234b44",  # 1 dark olive-teal tip shadow
        "#316047",  # 2 shaded willow green
        "#447748",  # 3 mid drooping green
        "#5c8e4a",  # 4 fresh spring willow
        "#78a54d",  # 5 sunlit yellow-green
        "#95ba51",  # 6 bright chartreuse
        "#b1cc59",  # 7 sunlit golden-chartreuse
        "#c8dc66",  # 8 peak sunlit crown
    ]),
    "leaf_blue": _pal([
        "#14283c",  # 0 deepest slate-navy crevice
        "#1a374e",  # 1 dark ocean-teal shadow
        "#224860",  # 2 shaded blue-teal
        "#2b5b70",  # 3 cool slate-blue
        "#376f7d",  # 4 mid blue-sage
        "#478388",  # 5 cool eucalyptus
        "#5a9893",  # 6 sunlit sage-teal
        "#70ac9d",  # 7 bright seafoam-sage
        "#88bfa9",  # 8 pale sunlit mist-green
        "#a4d2b8",  # 9 peak cool highlight
    ]),
    "leaf_sakura": _pal([
        "#4c2036",  # 0 deepest plum-wine crevice
        "#682d4a",  # 1 dark berry-plum shadow
        "#884060",  # 2 dusty rose-mauve
        "#a85678",  # 3 shaded rose
        "#c66f90",  # 4 mid cherry rose
        "#dc88a2",  # 5 warm sakura pink
        "#ec9fb2",  # 6 bright peach-sakura
        "#f5b9c4",  # 7 sunlit blush-peach
        "#fbd2d6",  # 8 warm cream-blush highlight
        "#fff0f0",  # 9 peak sunlit blossom tip
    ]),
    "bark_warm": _pal(["#281d1d", "#3c2b24", "#563d2b", "#765634", "#98743c", "#be9b4e", "#dec672"]),
    "bark_moss": _pal(["#262221", "#3b362f", "#524d3a", "#6c6b42", "#8a8f49", "#abb25a", "#cbd274"]),
    "bark_cool": _pal(["#251f23", "#382f31", "#4e423e", "#67574c", "#85715c", "#a69072", "#c8b896"]),
    "grass": _pal(["#1b3d37", "#28523e", "#396a42", "#4f8346", "#6b9b4a", "#89b150", "#a5c558", "#bdd566"]),
    # Calibrated from rock_grid.png (warm cream-beige sunlit top -> warm olive-grey left -> cool blue-slate right)
    "stone_warm": _pal(["#2b3230", "#424640", "#5b5e54", "#747667", "#8d8d7b", "#aba892", "#c2c0aa", "#dcdbc6"]),
    "stone_cool": _pal(["#232a2d", "#333c42", "#455159", "#59666e", "#6f7d84", "#8a969b"]),
    "moss_frond": _pal(["#25382e", "#3a563b", "#547244", "#738f4d", "#94ab5a", "#b4c668"]),
}

# 4 hand-crafted separated-blade leaf-fan kernels (1=shadow, 2=valley, 3=mid, 4=lit blade, 5=tip)
LEAF_FANS: list[np.ndarray] = [
    np.array([
        [0, 0, 5, 0, 5, 0, 0],
        [0, 4, 5, 3, 5, 4, 0],
        [4, 5, 4, 3, 4, 5, 4],
        [2, 4, 3, 2, 3, 4, 2],
        [0, 2, 3, 1, 3, 2, 0],
        [0, 1, 1, 0, 1, 1, 0],
    ], dtype=np.int8),
    np.array([
        [0, 4, 5, 0, 4, 0, 0],
        [4, 5, 4, 3, 5, 4, 0],
        [3, 4, 3, 2, 4, 4, 3],
        [1, 3, 2, 1, 2, 3, 1],
        [0, 1, 2, 1, 1, 2, 0],
        [0, 0, 1, 0, 0, 1, 0],
    ], dtype=np.int8),
    np.array([
        [0, 0, 5, 4, 0, 0],
        [0, 4, 5, 4, 4, 0],
        [4, 4, 3, 3, 5, 3],
        [2, 3, 2, 2, 3, 2],
        [1, 2, 1, 1, 2, 1],
        [0, 1, 0, 0, 1, 0],
    ], dtype=np.int8),
    np.array([
        [0, 5, 4, 0, 0, 0],
        [4, 5, 4, 4, 3, 0],
        [3, 4, 3, 5, 4, 3],
        [1, 2, 2, 3, 3, 2],
        [0, 1, 1, 2, 1, 1],
        [0, 0, 0, 1, 0, 0],
    ], dtype=np.int8),
]

# 3 V-shaped grass-tuft micro-stamps
TUFT_STAMPS: list[np.ndarray] = [
    np.array([[3, 0, 0, 3], [2, 3, 2, 2], [0, 1, 1, 0]], dtype=np.int8),
    np.array([[0, 3, 0], [3, 2, 3], [1, 1, 1]], dtype=np.int8),
    np.array([[0, 3, 3, 0], [2, 2, 3, 2], [1, 1, 2, 1]], dtype=np.int8),
]


def stamp_kernel(
    rgba: np.ndarray,
    cx: float,
    cy: float,
    kernel: np.ndarray,
    palette: np.ndarray,
    base_idx: int,
    level_bias: int,
    s: float,
    min_px: int = 4,
    anchor_y: float = 0.5,
    flip_x: bool = False,
) -> None:
    """Vectorized nearest-neighbor stamp of a discrete integer kernel onto `rgba`."""
    h, w = rgba.shape[:2]
    k = kernel[:, ::-1] if flip_x else kernel
    kh, kw = k.shape
    sw = max(min_px, int(round(kw * s)))
    sh = max(min_px, int(round(kh * s)))
    x0 = int(round(cx - sw * 0.5))
    y0 = int(round(cy - sh * anchor_y))

    px0, px1 = max(0, x0), min(w, x0 + sw)
    py0, py1 = max(0, y0), min(h, y0 + sh)
    if px0 >= px1 or py0 >= py1:
        return

    ky = np.minimum(kh - 1, ((np.arange(py0 - y0, py1 - y0) * kh) // sh))
    kx = np.minimum(kw - 1, ((np.arange(px0 - x0, px1 - x0) * kw) // sw))
    vals = k[np.ix_(ky, kx)]
    hit = vals > 0
    if not hit.any():
        return

    ci = np.clip(base_idx + (vals[hit].astype(np.int32) - level_bias), 0, len(palette) - 1)
    patch = rgba[py0:py1, px0:px1]
    patch[hit, :3] = palette[ci]
    patch[hit, 3] = 255


def hue_outline(
    rgba: np.ndarray,
    top_col: tuple[int, int, int] = (56, 68, 38),
    mid_col: tuple[int, int, int] = (34, 54, 44),
    dark_col: tuple[int, int, int] = (24, 42, 46),
    bot_col: tuple[int, int, int] = (20, 34, 42),
) -> np.ndarray:
    """Vectorized luminance- and direction-aware 1px selective contour."""
    out = rgba.copy()
    solid = rgba[..., 3] > 128
    if not solid.any():
        return out

    pad_s = np.pad(solid, 1)
    up_s, dn_s, lt_s, rt_s = pad_s[:-2, 1:-1], pad_s[2:, 1:-1], pad_s[1:-1, :-2], pad_s[1:-1, 2:]
    border = (~solid) & (up_s | dn_s | lt_s | rt_s)
    if not border.any():
        return out

    lum = (0.299 * rgba[..., 0] + 0.587 * rgba[..., 1] + 0.114 * rgba[..., 2]) / 255.0
    lum = np.where(solid, lum, 0.0)
    pad_l = np.pad(lum, 1)
    max_lum = np.maximum.reduce([pad_l[:-2, 1:-1], pad_l[2:, 1:-1], pad_l[1:-1, :-2], pad_l[1:-1, 2:]])

    # Default dark_col -> mid_col -> bot_col -> top_col
    col = np.empty(rgba.shape[:2] + (3,), dtype=np.uint8)
    col[:] = dark_col
    col[max_lum > 0.44] = mid_col
    col[up_s & (~dn_s)] = bot_col
    col[(~up_s) & dn_s & (max_lum > 0.50)] = top_col

    out[border, :3] = col[border]
    out[border, 3] = 255
    return out


def space_bouquets(
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    s: float,
    rng: np.random.Generator,
    n_bouquets: int,
    sun_shift: int = 0,
    shape_pts: list[tuple[float, float, float]] | None = None,
) -> list[tuple[float, float, int, float]]:
    """Place Poisson-spaced leaf-fan clusters inside an elliptical pad + explicit anchor points."""
    out: list[tuple[float, float, int, float]] = []
    min_dist = max(2.6, 3.8 * s)

    if shape_pts:
        for ox, oy, lift in shape_pts:
            bx, by = cx + ox * rx, cy + oy * ry
            gy = np.clip(0.55 - oy * 0.58, 0.0, 1.0)
            tone = int(np.clip(round(1.6 + gy * 5.6 + lift + sun_shift + rng.uniform(-0.4, 0.4)), 1, 8))
            out.append((bx, by, tone, rng.uniform(0.95, 1.18)))

    target = n_bouquets + (len(shape_pts) if shape_pts else 0)
    for _ in range(n_bouquets * 5):
        if len(out) >= target:
            break
        ang = rng.uniform(0, 2 * math.pi)
        rad = math.sqrt(rng.uniform(0.0, 0.90))
        ox, oy = math.cos(ang) * rad, math.sin(ang) * rad
        bx, by = cx + ox * rx, cy + oy * ry
        if any(math.hypot(bx - ex, by - ey) < min_dist for ex, ey, _, _ in out):
            continue
        gy = np.clip(0.55 - oy * 0.62, 0.0, 1.0)
        apex = max(0.0, 1.0 - math.hypot(ox * 0.9, (oy + 0.35) * 0.95))
        tone = int(np.clip(round(1.4 + gy * 4.4 + apex * 2.8 + sun_shift + rng.uniform(-0.5, 0.5)), 1, 8))
        out.append((bx, by, tone, rng.uniform(0.92, 1.15)))
    return out


def paint_leaf_pad(
    w: int,
    h: int,
    bouquets: list[tuple[float, float, int, float]],
    s: float,
    rng: np.random.Generator,
    palette: np.ndarray | None = None,
    back_pad: bool = False,
) -> np.ndarray:
    """Render a foliage pad from separated-blade leaf-fan clusters with hue-shifted 1px contour."""
    pal = CRAFT_PALETTES["leaf_oak"] if palette is None else palette
    rgba = np.zeros((h, w, 4), np.uint8)
    if bouquets:
        xs, ys = [b[0] for b in bouquets], [b[1] for b in bouquets]
        cx0, cy0 = (min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5
        rx0, ry0 = max(1.0, (max(xs) - min(xs)) * 0.40), max(1.0, (max(ys) - min(ys)) * 0.38)
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        cm = ((xx - cx0) / rx0) ** 2 + ((yy - cy0) / ry0) ** 2 <= 1.0
        rgba[cm, :3] = pal[1]
        rgba[cm, 3] = 255

    for i, (bx, by, tone, smul) in enumerate(sorted(bouquets, key=lambda b: (-b[1], b[2]))):
        k = LEAF_FANS[i % len(LEAF_FANS)]
        t = min(4, tone + 1) if back_pad else min(len(pal) - 1, tone + 2)
        stamp_kernel(rgba, bx, by, k, pal, t, level_bias=4, s=s * smul, min_px=4, flip_x=bool(rng.integers(0, 2)))
    return hue_outline(rgba)


def catmull_spline(pts: list[tuple[float, float, float]], n: int = 110) -> list[tuple[float, float, float]]:
    if len(pts) == 2:
        (x0, y0, r0), (x1, y1, r1) = pts
        return [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, r0 + (r1 - r0) * i / n) for i in range(n + 1)]
    out = []
    segs = len(pts) - 1
    per = max(14, n // segs)
    for i in range(segs):
        p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(segs, i + 2)]
        for j in range(per + (1 if i == segs - 1 else 0)):
            t = j / per
            t2, t3 = t * t, t * t * t
            vals = [
                0.5
                * (
                    2 * p1[k]
                    + (-p0[k] + p2[k]) * t
                    + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                    + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
                )
                for k in range(3)
            ]
            out.append((vals[0], vals[1], max(0.55, vals[2])))
    return out


def paint_gnarled_branch(
    rgba: np.ndarray,
    xx: np.ndarray,
    yy: np.ndarray,
    ctrl: list[tuple[float, float, float]],
    s: float,
    rng: np.random.Generator,
    belly_w: float = 0.9,
    moss_w: float = 0.0,
    cool_w: float = 0.3,
    knobby: float = 0.14,
    dark_bias: float = 0.0,
    fissure_w: float = 1.0,
) -> None:
    """Vectorized knobby bark tube with short discontinuous weathered grooves and spatial tinting."""
    h, w = rgba.shape[:2]
    samples = catmull_spline(ctrl, n=max(64, int(120 * s)))
    best_d2 = np.full((h, w), 1e9, np.float32)
    best_u = np.zeros((h, w), np.float32)
    best_nx = np.zeros((h, w), np.float32)
    best_ny = np.zeros((h, w), np.float32)
    best_s = np.zeros((h, w), np.float32)

    arc = 0.0
    for i, (px, py, r0) in enumerate(samples):
        if i > 0:
            arc += math.hypot(px - samples[i - 1][0], py - samples[i - 1][1])
        r = max(0.6, r0 * (1.0 + knobby * math.sin(arc * 0.42 / max(0.4, s) + 0.7) * math.cos(arc * 0.19 / max(0.4, s))))
        p0, p1 = samples[max(0, i - 1)], samples[min(len(samples) - 1, i + 1)]
        tx, ty = p1[0] - p0[0], p1[1] - p0[1]
        tl = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / tl, tx / tl
        rr = r + 1.0
        x0, x1 = max(0, int(px - rr)), min(w, int(px + rr) + 2)
        y0, y1 = max(0, int(py - rr)), min(h, int(py + rr) + 2)
        if x0 >= x1 or y0 >= y1:
            continue
        sx, sy = xx[y0:y1, x0:x1] - px, yy[y0:y1, x0:x1] - py
        d2 = (sx * sx + sy * sy) / max(0.25, r * r)
        hit = (d2 <= 1.0) & (d2 < best_d2[y0:y1, x0:x1])
        if not hit.any():
            continue
        u = np.clip((sx * nx + sy * ny) / max(0.5, r), -1.0, 1.0)
        best_d2[y0:y1, x0:x1] = np.where(hit, d2, best_d2[y0:y1, x0:x1])
        best_u[y0:y1, x0:x1] = np.where(hit, u, best_u[y0:y1, x0:x1])
        best_nx[y0:y1, x0:x1] = np.where(hit, nx, best_nx[y0:y1, x0:x1])
        best_ny[y0:y1, x0:x1] = np.where(hit, ny, best_ny[y0:y1, x0:x1])
        best_s[y0:y1, x0:x1] = np.where(hit, arc, best_s[y0:y1, x0:x1])

    mask = best_d2 <= 1.0
    if not mask.any():
        return

    u = best_u[mask]
    nz = np.sqrt(np.clip(1.0 - u * u, 0.0, 1.0))
    ndotl = np.clip(best_nx[mask] * u * -0.42 + best_ny[mask] * u * -0.54 + nz * 0.73, 0.0, 1.0)

    sc = best_s[mask] / max(0.5, s)
    twist = np.sin(sc * 0.16) * 0.30
    rib = np.sin((u - twist) * 8.5)
    seg_env = np.clip(np.sin(sc * 0.42 + u * 3.2) * np.cos(sc * 0.25 - u * 4.5) + 0.35, 0.0, 1.0)
    is_crack = (rib < -0.58) & (seg_env > 0.45) & (fissure_w > 0.2)
    is_ridge = (rib > 0.45) & (seg_env > 0.40) & (ndotl > 0.48)
    is_fleck = (rib > 0.62) & (ndotl > 0.70) & (np.sin(sc * 0.78 + u * 2.1) > 0.55)

    base_t = 0.65 + (ndotl ** 1.55) * 4.45 - dark_bias * 3.2
    base_t = np.where(is_crack, base_t - 0.95 * fissure_w, base_t)
    base_t = np.where(is_ridge, base_t + 0.55, base_t)
    base_t = np.where(is_fleck, base_t + 1.35, base_t)
    edge_d = np.where(best_d2[mask] > 0.78, 0.95, 0.0)
    ti = np.clip(np.round(base_t - edge_d + rng.uniform(-0.22, 0.22, u.shape)).astype(int), 0, 6)

    # Vectorized spatial palette choice (mossy olive middle bend, warm lower belly, cool upper)
    ys, xs = np.nonzero(mask)
    yf = ys.astype(np.float32) / max(1.0, float(h))
    wb = belly_w * np.clip((yf - 0.52) / 0.22, 0.12, 1.0)
    wm = moss_w * np.exp(-((yf - 0.48) / 0.12) ** 2)
    wc = cool_w * np.clip((0.50 - yf) / 0.26, 0.08, 1.0)

    use_moss = (wm >= wb) & (wm >= wc)
    use_warm = (~use_moss) & (wb >= wc)
    cols = CRAFT_PALETTES["bark_cool"][ti]
    cols = np.where(use_warm[:, None], CRAFT_PALETTES["bark_warm"][ti], cols)
    cols = np.where(use_moss[:, None], CRAFT_PALETTES["bark_moss"][ti], cols)
    rgba[ys, xs, :3] = cols
    rgba[ys, xs, 3] = 255


def paint_wood_contour(rgba: np.ndarray, max_y: float, col: tuple[int, int, int] = (46, 36, 35)) -> np.ndarray:
    """Delicate 1px dark-umber contour above `max_y` (leaves roots outline-free to blend into turf)."""
    solid = rgba[..., 3] > 128
    pad = np.pad(solid, 1)
    border = (~solid) & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    border[int(max(0, max_y)) :, :] = False
    rgba[border, :3] = col
    rgba[border, 3] = 255
    return rgba


def paint_tufted_meadow(
    w: int,
    h: int,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    s: float,
    rng: np.random.Generator,
    ground: bool = True,
    shadow: bool = True,
    shadow_dx: float = 11.8,
) -> np.ndarray:
    """Vectorized layered V-tuft grass mound + stepped lavender cast shadow (zero flat diamond)."""
    out = np.zeros((h, w, 4), np.uint8)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    if shadow:
        scx, scy = cx + shadow_dx * s, cy + 0.5 * s
        d = np.abs(xx - scx) / max(2.0, rx * 0.90) + np.abs(yy - scy) / max(2.0, ry * 0.82)
        jit = np.sin(xx * 0.55 / max(0.4, s)) * np.cos(yy * 0.62 / max(0.4, s)) * 0.13
        out[(d + jit) <= 1.00] = (188, 191, 204, 165)

    if not ground:
        return out

    pal = CRAFT_PALETTES["grass"]
    core = (np.abs(xx - cx) / max(2.0, rx * 0.88) + np.abs(yy - cy) / max(2.0, ry * 0.86)) <= 0.96
    out[core, :3] = pal[2]
    out[core, 3] = 255

    tufts: list[tuple[float, float, int]] = []
    for bx, by, n_t, bt in [
        (cx - 11.5 * s, cy - 4.5 * s, 10, 2),
        (cx - 7.5 * s, cy - 6.5 * s, 8, 1),
        (cx + 9.0 * s, cy - 6.8 * s, 12, 1),
        (cx + 13.0 * s, cy - 4.2 * s, 10, 2),
    ]:
        for _ in range(n_t):
            tufts.append((bx + rng.normal(0, 2.4 * s), by + rng.normal(0, 1.8 * s), bt))

    for _ in range(115):
        u, v = rng.uniform(-1.0, 1.0), rng.uniform(-1.0, 1.0)
        if abs(u) + abs(v) > 1.02:
            continue
        tx, ty = cx + u * rx, cy + v * ry
        dist_root = math.hypot(u / 0.52, (v + 0.16) / 0.52)
        t_val = 1.6 + 3.2 * (v + 1.0) * 0.5 + 1.0 * (1.0 - u) * 0.5 + rng.uniform(-0.7, 0.7)
        if dist_root < 0.82:
            t_val -= 2.4 * (1.0 - dist_root / 0.82)
        tufts.append((tx, ty, int(np.clip(round(t_val), 0, 5))))

    for tx, ty, bt in sorted(tufts, key=lambda t: t[1]):
        st = TUFT_STAMPS[int(rng.integers(0, len(TUFT_STAMPS)))]
        stamp_kernel(out, tx, ty, st, pal, bt, level_bias=1, s=s, min_px=2, anchor_y=0.6)
    return out


def paint_root_tufts(
    rgba: np.ndarray,
    cx: float,
    base_y: float,
    offsets: list[tuple[float, float, int]],
    s: float,
) -> np.ndarray:
    """Stamp sunlit foreground grass tufts climbing organically up the root clefts."""
    pal = CRAFT_PALETTES["grass"]
    for gx_off, gy_off, bt in offsets:
        stamp_kernel(rgba, cx + gx_off * s, base_y + gy_off * s, TUFT_STAMPS[1], pal, bt, level_bias=1, s=s, min_px=2, anchor_y=1.0)
    return rgba


# ---------------------------------------------------------------------------
# Eroded Granite Crag, Moss, Fern & Botanical Rosette Primitives
# (distilled from our `r05_c06.png` micro-studies)
# ---------------------------------------------------------------------------

STONE_TONES: dict[str, np.ndarray] = {
    "ivory": np.array([238, 236, 208], np.float32),
    "cream": np.array([212, 208, 180], np.float32),
    "tan": np.array([176, 174, 152], np.float32),
    "pit": np.array([108, 110, 98], np.float32),
    "warm_wall": np.array(
        [[52, 56, 52], [76, 80, 72], [104, 108, 96], [134, 135, 118], [168, 166, 146]],
        np.float32,
    ),
    "cool_wall": np.array(
        [[30, 40, 50], [46, 58, 70], [68, 82, 94], [94, 110, 124], [120, 138, 152]],
        np.float32,
    ),
}

FERN_PALETTES: dict[str, np.ndarray] = {
    "cool": np.array(
        [[24, 50, 44], [36, 70, 50], [56, 98, 56], [86, 132, 60], [124, 162, 68]],
        np.uint8,
    ),
    "warm": np.array(
        [[40, 64, 38], [66, 96, 44], [102, 134, 52], [136, 168, 62], [168, 194, 76]],
        np.uint8,
    ),
    "moss": np.array(
        [[42, 66, 38], [72, 102, 44], [112, 142, 54], [152, 180, 68]],
        np.uint8,
    ),
}

# Jagged 1-indexed moss cluster kernels (0=transparent, 1..4 -> shadow..chartreuse tip)
MOSS_CLUSTERS: list[np.ndarray] = [
    np.array(
        [
            [0, 3, 0, 2, 0],
            [2, 4, 3, 3, 1],
            [1, 3, 4, 2, 1],
            [0, 2, 3, 1, 0],
            [0, 1, 2, 1, 0],
        ],
        np.int8,
    ),
    np.array(
        [
            [0, 2, 3, 0],
            [3, 4, 2, 1],
            [1, 3, 3, 1],
            [0, 1, 2, 0],
        ],
        np.int8,
    ),
]


def compile_pixel_sprite(grid: list[str], palette: dict[str, tuple[int, int, int, int]]) -> np.ndarray:
    """Compile an ASCII pixel-art sprite definition once into a reusable (H, W, 4) uint8 RGBA array."""
    gh, gw = len(grid), len(grid[0])
    arr = np.zeros((gh, gw, 4), np.uint8)
    for r, row in enumerate(grid):
        for c, ch in enumerate(row):
            if ch != ".":
                arr[r, c] = palette[ch]
    return arr


def stamp_pixel_sprite(
    rgba: np.ndarray,
    sprite: np.ndarray,
    ox: float,
    oy: float,
    s: float,
    flip_x: bool = False,
) -> None:
    """Vectorized nearest-neighbor stamp of a compiled RGBA pixel sprite at native coords (ox, oy)."""
    h, w = rgba.shape[:2]
    sp = sprite[:, ::-1] if flip_x else sprite
    gh, gw = sp.shape[:2]
    inv_s = 1.0 / max(1e-4, s)
    px0 = max(0, int(math.floor(ox * s)) - 1)
    py0 = max(0, int(math.floor(oy * s)) - 1)
    px1 = min(w, int(math.ceil((ox + gw) * s)) + 1)
    py1 = min(h, int(math.ceil((oy + gh) * s)) + 1)
    if px0 >= px1 or py0 >= py1:
        return

    ix = np.floor(np.arange(px0, px1, dtype=np.float32) * inv_s - ox + 0.05).astype(np.int32)
    iy = np.floor(np.arange(py0, py1, dtype=np.float32) * inv_s - oy + 0.05).astype(np.int32)
    vx = (ix >= 0) & (ix < gw)
    vy = (iy >= 0) & (iy < gh)
    if not (vx.any() and vy.any()):
        return

    sampled = sp[np.ix_(np.clip(iy, 0, gh - 1), np.clip(ix, 0, gw - 1))]
    hit = vy[:, None] & vx[None, :] & (sampled[..., 3] > 0)
    if hit.any():
        patch = rgba[py0:py1, px0:px1]
        patch[hit] = sampled[hit]


ROSETTE_PLANTS: dict[str, np.ndarray] = {
    "rock_fern": compile_pixel_sprite(
        [
            ".....ss0..............",
            "....s6540.............",
            "....065430............",
            "...0765540............",
            "...06545630...........",
            "...03455630.00000.....",
            "..00534453035665400...",
            ".056434430456654330...",
            "0655431123445665400...",
            "035643123345654300....",
            ".033321130000000......",
            "....034343999.........",
            "....065454999.........",
            "....076554399.........",
            ".....06566439.........",
            ".....06756530.........",
            "......0645530.........",
            "......0544430.........",
            "......054430..........",
            ".......0430...........",
            ".......883............",
            "......888.............",
        ],
        {
            "0": (44, 56, 38, 255),
            "s": (82, 90, 62, 255),
            "1": (74, 70, 54, 255),
            "2": (44, 48, 44, 255),
            "3": (62, 80, 44, 255),
            "4": (104, 128, 54, 255),
            "5": (136, 158, 62, 255),
            "6": (166, 188, 74, 255),
            "7": (188, 206, 90, 255),
            "8": (66, 104, 60, 255),
            "9": (44, 66, 64, 255),
        },
    ),
}


def _smoothstep(edge0: float | np.ndarray, edge1: float | np.ndarray, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / np.maximum(1e-5, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _sample_ramp(ramp: np.ndarray, t: np.ndarray) -> np.ndarray:
    tc = np.clip(t, 0.0, 1.0) * (len(ramp) - 1)
    i0 = np.floor(tc).astype(np.int32)
    i1 = np.minimum(i0 + 1, len(ramp) - 1)
    f = (tc - i0)[..., None]
    return ramp[i0] * (1.0 - f) + ramp[i1] * f


def make_granite_fields(
    w: int,
    h: int,
    s: float,
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Build native-space coordinates (ux, uy) + deterministic 2px mottle & 1px mineral speckle fields."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    inv_s = 1.0 / max(1e-4, s)
    ux, uy = xx * inv_s, yy * inv_s

    ny2, nx2 = max(4, int(math.ceil(h / max(1.0, 2.0 * s)))), max(4, int(math.ceil(w / max(1.0, 2.0 * s))))
    coarse = rng.uniform(-1.0, 1.0, (ny2, nx2)).astype(np.float32)
    giy = np.clip((yy / max(1.0, 2.0 * s)).astype(np.int32), 0, ny2 - 1)
    gix = np.clip((xx / max(1.0, 2.0 * s)).astype(np.int32), 0, nx2 - 1)
    mottle = coarse[giy, gix] * 0.55 + 0.45 * np.sin(ux * 0.85 + uy * 0.45) * np.cos(ux * 0.42 - uy * 0.78)

    ny1, nx1 = max(4, int(math.ceil(h * inv_s))), max(4, int(math.ceil(w * inv_s)))
    fine = rng.uniform(-1.0, 1.0, (ny1, nx1)).astype(np.float32)
    speckle = fine[np.clip((yy * inv_s).astype(np.int32), 0, ny1 - 1), np.clip((xx * inv_s).astype(np.int32), 0, nx1 - 1)]
    return ux, uy, mottle, speckle


def paint_stepped_shadow(
    rgba: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    ellipses: list[tuple[float, float, float, float]],
) -> None:
    """Paint a stepped cool-lavender isometric ground shadow from one or more native-space ellipses."""
    sh_d = np.full(ux.shape, 1e9, np.float32)
    for cx, cy, rx, ry in ellipses:
        sh_d = np.minimum(sh_d, ((ux - cx) / rx) ** 2 + ((uy - cy) / ry) ** 2)
    sh_n = np.sin(ux * 0.65) * 0.07 + np.cos(uy * 0.85) * 0.06
    rgba[(sh_d + sh_n) < 1.0] = (206, 206, 218, 175)
    rgba[(sh_d + sh_n) < 0.68] = (182, 184, 198, 210)


def paint_crag_shoulder(
    stones: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    mottle: np.ndarray,
    speckle: np.ndarray,
    s: float,
    cx: float,
    top_y: float,
    bot_y: float,
    rx_top: float,
    rx_bot: float,
    top_h: float,
    ridge_x: float = 0.0,
    tilt: float = 0.0,
    cool_right: float = 0.35,
    cool_left: float = 0.0,
    lit_bias: float = 0.0,
    round_bot: bool = False,
    soft_seam: bool = True,
    arris_strength: float = 0.65,
    crack_frac: float = 0.0,
) -> None:
    """Vectorized, bbox-sliced eroded pyramidal granite shoulder painted into a unified `stones` mass."""
    h, w = stones.shape[:2]
    max_r = max(rx_top, rx_bot) + 3.5
    px0 = max(0, int(math.floor((cx - max_r) * s)))
    px1 = min(w, int(math.ceil((cx + max_r + 2.5) * s)) + 1)
    py0 = max(0, int(math.floor((top_y - 3.5) * s)))
    py1 = min(h, int(math.ceil((bot_y + 3.5) * s)) + 1)
    if px0 >= px1 or py0 >= py1:
        return

    st = stones[py0:py1, px0:px1]
    ux_b, uy_b = ux[py0:py1, px0:px1], uy[py0:py1, px0:px1]
    mot_b, spk_b = mottle[py0:py1, px0:px1], speckle[py0:py1, px0:px1]

    h_tot = max(1.0, bot_y - top_y)
    dx = ux_b - cx
    wob = 0.45 * np.sin(uy_b * 0.62 + cx * 0.37) + 0.30 * np.cos(ux_b * 0.72 - top_y * 0.29)
    chip = 0.55 * np.sin(dx * 1.15 + top_y * 0.5) + 0.42 * np.cos(dx * 2.05 - cx * 0.3) + 0.32 * mot_b

    t_v = np.clip((uy_b - top_y) / h_tot, 0.0, 1.0)
    t_crest = np.clip((uy_b - top_y) / max(1.0, top_h), 0.0, 1.0)
    cur_rx = np.where(uy_b < top_y + top_h, rx_top * (0.46 + 0.54 * (t_crest ** 0.60)), rx_top + (rx_bot - rx_top) * (t_v ** 0.85))
    bot_curve = (
        top_y + h_tot * np.sqrt(np.clip(1.0 - (dx / max(1.0, rx_bot * 1.05)) ** 2, 0.0, 1.0))
        if round_bot
        else bot_y - 1.1 * (dx / max(1.0, rx_bot)) ** 2
    )

    lip_drop = 1.0 - np.clip(np.abs(dx - ridge_x * 0.65) / max(1.0, rx_top * 1.04), 0.0, 1.0) ** 1.35
    lip_y = top_y + top_h * (0.56 + 0.46 * lip_drop) + tilt * dx + 0.65 * chip
    top_curve = top_y + 2.15 * (dx / max(1.0, rx_top * 0.84)) ** 2 + tilt * dx * 0.45 + 0.65 * chip

    in_col = (np.abs(dx) <= (cur_rx + 0.35 * wob)) & (uy_b >= top_curve) & (uy_b <= bot_curve + 0.3 * wob)
    if not in_col.any():
        return

    in_top = in_col & (uy_b <= lip_y)
    in_wall = in_col & (uy_b > lip_y)

    if soft_seam:
        existing = st[..., 3] > 128
        ao_m = existing & (~in_col) & (np.abs(dx) <= (cur_rx + 1.35 + 0.35 * wob)) & (uy_b >= top_curve - 0.9) & (uy_b <= bot_curve + 0.9)
        cast_m = existing & (~in_col) & (np.abs(dx - 1.6) <= (cur_rx + 0.6)) & ((uy_b - 1.4) >= top_curve) & ((uy_b - 1.4) <= bot_curve)
        if ao_m.any():
            st[ao_m, :3] = (st[ao_m, :3].astype(np.float32) * 0.68).astype(np.uint8)
        if cast_m.any():
            sh_rgb = st[cast_m, :3].astype(np.float32)
            sh_rgb *= np.array([0.66, 0.70, 0.77], np.float32)
            st[cast_m, :3] = np.clip(sh_rgb, 0, 255).astype(np.uint8)

    warm_r, cool_r = STONE_TONES["warm_wall"], STONE_TONES["cool_wall"]
    ivory, cream, tan, pit = STONE_TONES["ivory"], STONE_TONES["cream"], STONE_TONES["tan"], STONE_TONES["pit"]

    if in_wall.any():
        rx_pos = cx + ridge_x + 0.55 * np.sin((uy_b - top_y) * 0.38)
        right_side = _smoothstep(rx_pos - 0.80, rx_pos + 0.80, ux_b)
        v_frac = np.clip((uy_b - lip_y) / max(1.0, bot_y - top_y - top_h * 0.45), 0.0, 1.0)
        bot_drop = 0.54 * (v_frac ** 1.15) if round_bot else 0.44 * v_frac
        fracture = 0.11 * np.sin(dx * 1.45 + 0.4 * np.sin(uy_b * 0.45)) + 0.17 * mot_b + 0.10 * spk_b

        lum_l = 0.76 - bot_drop + lit_bias + fracture
        lum_r = 0.38 - bot_drop * 0.78 + lit_bias + fracture * 0.85
        w_l = _sample_ramp(warm_r, lum_l) * (1.0 - cool_left) + _sample_ramp(cool_r, lum_l) * cool_left
        w_r = _sample_ramp(warm_r, lum_r) * (1.0 - cool_right) + _sample_ramp(cool_r, lum_r) * cool_right
        wall_rgb = w_l * (1.0 - right_side[..., None]) + w_r * right_side[..., None]

        lip_under = np.exp(-((uy_b - (lip_y + 1.1)) / 1.1) ** 2) * (0.16 + 0.14 * right_side)
        wall_rgb *= (1.0 - lip_under)[..., None]

        if arris_strength > 0.0:
            arris = np.exp(-((ux_b - rx_pos) / 0.82) ** 2) * (1.0 - 0.55 * v_frac) * arris_strength * (0.65 + 0.35 * np.sin(uy_b * 0.85 + cx))
            wall_rgb = wall_rgb * (1.0 - arris[..., None]) + ivory * arris[..., None]

        rill_x = cx - 0.32 * rx_top + 0.4 * np.sin(uy_b * 0.6)
        rill = np.exp(-((ux_b - rill_x) / 0.70) ** 2) * np.exp(-((uy_b - (lip_y + 2.0)) / 2.2) ** 2) * 0.36
        wall_rgb *= (1.0 - rill)[..., None]

        if crack_frac > 0.0:
            crack_y = lip_y + (bot_y - lip_y) * crack_frac + 0.45 * np.sin(ux_b * 0.65)
            wall_rgb *= (1.0 - np.exp(-((uy_b - crack_y) / 0.78) ** 2) * 0.46)[..., None]

        st[in_wall, :3] = np.clip(wall_rgb[in_wall], 0, 255).astype(np.uint8)
        st[in_wall, 3] = 255

    if in_top.any():
        lip_dist = np.maximum(0.0, lip_y - uy_b)
        chip_mask = _smoothstep(-0.35, 0.35, np.sin(dx * 1.4 + top_y) + 0.6 * mot_b)
        bevel = np.exp(-((lip_dist - 0.45) / 1.05) ** 2) * (0.45 + 0.55 * chip_mask)
        slope_f = np.clip(1.0 - lip_dist / max(1.5, top_h), 0.0, 1.0)
        lr_shade = _smoothstep(cx - rx_top * 0.5, cx + rx_top * 0.95, ux_b) * 0.22

        pit_hit = _smoothstep(0.42, 0.78, -(mot_b * 0.65 + spk_b * 0.55 + 0.28 * np.sin(ux_b * 1.35 - uy_b * 1.1)))
        lip_notch = np.exp(-((ux_b - (cx - 0.32 * rx_top)) / 0.85) ** 2) * np.exp(-((lip_dist) / 1.6) ** 2)

        tex = mot_b * 0.12 + spk_b * 0.095
        top_rgb = tan * (1.0 - 0.60 * slope_f[..., None]) + cream * (0.60 * slope_f[..., None])
        top_rgb = top_rgb * (1.0 - 0.76 * bevel[..., None]) + ivory * (0.76 * bevel[..., None])
        erode_w = np.clip(pit_hit * 0.62 + lip_notch * 0.55, 0.0, 0.78)[..., None]
        top_rgb = top_rgb * (1.0 - erode_w) + pit * erode_w

        if cool_left > 0.0:
            cool_top = np.array([118.0, 136.0, 148.0], np.float32)
            top_rgb = top_rgb * (1.0 - cool_left * 0.75) + cool_top * (cool_left * 0.75)
        top_rgb = top_rgb * (1.0 + tex[..., None] + lit_bias * 0.24 - lr_shade[..., None])
        st[in_top, :3] = np.clip(top_rgb[in_top], 0, 255).astype(np.uint8)
        st[in_top, 3] = 255


def shade_crag_volume(
    stones: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    pocket: tuple[float, float, float, float] | None = None,
    sky_bounce: tuple[float, float, float, float] | None = None,
    ground_ao_y: tuple[float, float] | None = None,
) -> None:
    """Global directional shade pass: shadow pocket, cool sky-bounce catchlight, and ground-contact AO."""
    stone_m = stones[..., 3] > 128
    if not stone_m.any():
        return
    srgb = stones[..., :3].astype(np.float32)
    if pocket is not None:
        px, py, rx, ry = pocket
        pk = np.exp(-(((ux - px) / rx) ** 2 + ((uy - py) / ry) ** 2))
        srgb[..., 0] *= 1.0 - 0.30 * pk
        srgb[..., 1] *= 1.0 - 0.24 * pk
        srgb[..., 2] *= 1.0 - 0.16 * pk
    if sky_bounce is not None:
        sx, sy, rx, ry = sky_bounce
        sk = np.exp(-(((ux - sx) / rx) ** 2 + ((uy - sy) / ry) ** 2))
        srgb = srgb * (1.0 - 0.36 * sk[..., None]) + np.array([118.0, 138.0, 152.0], np.float32) * (0.36 * sk[..., None])
    if ground_ao_y is not None:
        y0, y1 = ground_ao_y
        srgb *= (1.0 - _smoothstep(y0, y1, uy) * 0.24)[..., None]
    stones[stone_m, :3] = np.clip(srgb[stone_m], 0, 255).astype(np.uint8)


def paint_fern_frond(
    rgba: np.ndarray,
    ux: np.ndarray,
    uy: np.ndarray,
    s: float,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    width: float,
    palette: np.ndarray,
    arch: float = 0.0,
) -> None:
    """Bbox-sliced arched serrated woodland fern frond with sunlit upper edge & dark-green separation."""
    h, w = rgba.shape[:2]
    pad = width + abs(arch) + 2.5
    px0 = max(0, int(math.floor((min(x0, x1) - pad) * s)))
    px1 = min(w, int(math.ceil((max(x0, x1) + pad) * s)) + 1)
    py0 = max(0, int(math.floor((min(y0, y1) - pad) * s)))
    py1 = min(h, int(math.ceil((max(y0, y1) + pad) * s)) + 1)
    if px0 >= px1 or py0 >= py1:
        return

    ux_b, uy_b = ux[py0:py1, px0:px1], uy[py0:py1, px0:px1]
    vx, vy = x1 - x0, y1 - y0
    length = max(1.0, math.hypot(vx, vy))
    tx, ty = vx / length, vy / length
    nx, ny = -ty, tx
    if ny > 0:
        nx, ny = -nx, -ny

    dx, dy = ux_b - x0, uy_b - y0
    u = (dx * tx + dy * ty) / length
    v = dx * nx + dy * ny - arch * (4.0 * u * (1.0 - u))

    u_c = np.clip(u, 0.0, 1.0)
    half_w = width * (np.maximum(0.0, np.sin(u_c * math.pi)) ** 0.65) * (1.0 - 0.25 * u_c) * (1.0 + 0.15 * np.sin(u_c * 12.0))
    m = (u >= -0.02) & (u <= 1.02) & (np.abs(v) <= half_w)
    if not m.any():
        return

    side = np.clip(v[m] / np.maximum(0.4, half_w[m]), -1.0, 1.0)
    lum = 0.46 + 0.38 * side + 0.24 * u_c[m] - 0.20 * (np.abs(side) > 0.76).astype(np.float32)
    idx = np.clip(np.round(lum * (len(palette) - 1)).astype(np.int32), 0, len(palette) - 1)
    patch = rgba[py0:py1, px0:px1]
    patch[m, :3] = palette[idx]
    patch[m, 3] = 255


# ---------------------------------------------------------------------------
# Row 1 Tree Craft Primitives: Starburst Rosettes, Unified Deciduous Crowns,
# Tiered Evergreen Boughs, and Cascading Weeping Willow Curtains
# ---------------------------------------------------------------------------

OUTLINE_PRESETS: dict[str, tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]] = {
    "green": ((56, 68, 38), (34, 54, 44), (24, 42, 46), (20, 34, 42)),
    "forest": ((40, 62, 42), (26, 48, 46), (18, 36, 44), (15, 29, 38)),
    "autumn": ((96, 54, 38), (74, 39, 35), (56, 28, 32), (44, 22, 28)),
    "pine": ((46, 64, 38), (28, 48, 42), (19, 36, 40), (15, 28, 35)),
    "willow": ((66, 78, 40), (38, 58, 42), (25, 44, 42), (19, 34, 38)),
    "blue": ((42, 68, 76), (28, 50, 64), (20, 38, 54), (15, 29, 44)),
    "sakura": ((118, 62, 82), (88, 44, 62), (66, 32, 48), (50, 22, 38)),
}

# 4 lush flower-like 5-to-6 petal radiating leaf-rosette kernels (11x10 / 10x9 / 9x9)
# Calibrated from 8x oak_sections.png: gentle 2-to-3 step internal contrast (levels 2..5,
# with only a single center-stem pixel at level 1) so sunlit petals sit on lush mid-green
# valleys rather than dark-navy lakes.
LEAF_ROSETTES: list[np.ndarray] = [
    # 6-petal lush flower-rosette (11x10)
    np.array([
        [0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0],
        [0, 0, 4, 5, 4, 0, 4, 5, 4, 0, 0],
        [0, 5, 4, 4, 3, 1, 3, 4, 4, 5, 0],
        [5, 4, 4, 3, 2, 1, 2, 3, 4, 4, 5],
        [4, 4, 3, 2, 1, 1, 1, 2, 3, 4, 4],
        [0, 1, 2, 3, 2, 2, 2, 3, 2, 1, 0],
        [0, 4, 4, 3, 1, 3, 1, 3, 4, 4, 0],
        [0, 3, 4, 3, 1, 4, 1, 3, 4, 3, 0],
        [0, 0, 2, 2, 0, 3, 0, 2, 2, 0, 0],
        [0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0],
    ], dtype=np.int8),
    # 5-petal sunlit star-rosette with top-center petal (11x10)
    np.array([
        [0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0],
        [0, 0, 5, 0, 4, 5, 4, 0, 5, 0, 0],
        [0, 4, 5, 4, 4, 4, 4, 4, 5, 4, 0],
        [5, 4, 4, 3, 2, 3, 2, 3, 4, 4, 5],
        [0, 3, 3, 2, 1, 1, 1, 2, 3, 3, 0],
        [0, 1, 3, 3, 2, 1, 2, 3, 3, 1, 0],
        [0, 4, 4, 3, 1, 3, 1, 3, 4, 4, 0],
        [0, 3, 4, 2, 0, 3, 0, 2, 4, 3, 0],
        [0, 0, 2, 2, 0, 2, 0, 2, 2, 0, 0],
        [0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0],
    ], dtype=np.int8),
    # Asymmetric 5-petal fan-flower (10x9)
    np.array([
        [0, 0, 5, 0, 0, 5, 4, 0, 0, 0],
        [0, 4, 5, 4, 2, 4, 5, 4, 0, 0],
        [5, 4, 4, 3, 3, 3, 4, 4, 5, 0],
        [4, 4, 3, 3, 2, 2, 3, 4, 4, 4],
        [0, 2, 3, 3, 2, 1, 2, 3, 3, 0],
        [0, 4, 4, 3, 2, 2, 3, 4, 3, 0],
        [0, 3, 3, 2, 2, 3, 4, 3, 0, 0],
        [0, 0, 2, 2, 0, 2, 3, 2, 0, 0],
        [0, 0, 0, 0, 0, 2, 2, 0, 0, 0],
    ], dtype=np.int8),
    # Compact 5-petal rim puff rosette (9x9)
    np.array([
        [0, 0, 5, 0, 0, 0, 5, 0, 0],
        [0, 4, 5, 4, 0, 4, 5, 4, 0],
        [5, 4, 4, 3, 2, 3, 4, 4, 5],
        [0, 3, 3, 3, 1, 3, 3, 3, 0],
        [0, 2, 3, 2, 2, 2, 3, 2, 0],
        [0, 4, 4, 3, 2, 3, 4, 4, 0],
        [0, 2, 3, 2, 3, 2, 3, 2, 0],
        [0, 0, 2, 0, 2, 0, 2, 0, 0],
        [0, 0, 0, 0, 2, 0, 0, 0, 0],
    ], dtype=np.int8),
]


def paint_deciduous_crown(
    w: int,
    h: int,
    s: float,
    rng: np.random.Generator,
    palette: np.ndarray,
    outline_preset: str,
    hull_blobs: list[tuple[float, float, float, float, int]],
    rosettes: list[tuple[float, float, int, float, int]],
    fill_clusters: list[tuple[float, float, int, float]] | None = None,
    crevice_dots: list[tuple[float, float, float]] | None = None,
) -> np.ndarray:
    """Render a unified deciduous canopy built from softly-lit scalloped leaf-puff volumes
    shingled with dense, velvety flower-like leaf rosettes (no dark-navy background lakes and
    no smooth bowl-cut outer ellipse!).
    """
    rgba = np.zeros((h, w, 4), np.uint8)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    n_pal = len(palette) - 1

    # 1. Softly-lit scalloped leaf-puff base (each puff keeps its own local sunlight gradient
    #    so the upper crown base is vibrant mid-green, NOT dark navy!).
    if hull_blobs:
        gx, gy = xx / max(0.5, s), yy / max(0.5, s)
        dapple = np.sin(gx * 2.0 + gy * 1.6) * np.cos(gx * 1.4 - gy * 2.1)
        for bcx, bcy, brx, bry, ti in hull_blobs:
            dx = (xx - bcx) / max(1.0, brx)
            dy = (yy - bcy) / max(1.0, bry)
            ang = np.arctan2(dy, dx)
            scallop = 1.0 + 0.12 * np.sin(ang * 5.0 + bcx * 0.25) + 0.06 * np.cos(ang * 8.0 - bcy * 0.25)
            d2 = (dx * dx + dy * dy) / (scallop * scallop)
            m = d2 <= 1.0
            if not m.any():
                continue
            # Local spherical shading inside each puff: sunlit top-left, shaded underside
            local_t = ti + 1.3 * (-dy[m] * 0.65 - dx[m] * 0.30) + 0.65 * (1.0 - np.sqrt(d2[m])) + 0.45 * dapple[m]
            ci = np.clip(np.round(local_t).astype(np.int32), 0, n_pal)
            rgba[m, :3] = palette[ci]
            rgba[m, 3] = 255

    # 2. Optional dense under-shingling fans
    if fill_clusters:
        for i, (fx, fy, tone, smul) in enumerate(sorted(fill_clusters, key=lambda b: (-b[1], b[2]))):
            k = LEAF_FANS[i % len(LEAF_FANS)]
            stamp_kernel(
                rgba, fx, fy, k, palette, tone, level_bias=4, s=s * smul, min_px=4, flip_x=bool(rng.integers(0, 2))
            )

    # 3. Shingled flower-like leaf rosettes (sorted back-to-front by tone, then bottom-to-top)
    # Subtle tone-relative underside shade (tone - 3) keeps upper crown velvety & bright while
    # carving crisp dark crevices along the lower shaded skirt.
    for rx, ry, tone, smul, kind in sorted(rosettes, key=lambda r: (r[2], -r[1])):
        k = LEAF_ROSETTES[kind % len(LEAF_ROSETTES)]
        if tone >= 4:
            sh_rx = 3.2 * s * smul
            sh_ry = 1.6 * s * smul
            sh_m = (((xx - rx) / max(1.0, sh_rx)) ** 2 + ((yy - (ry + 2.4 * s * smul)) / max(1.0, sh_ry)) ** 2 <= 1.0) & (
                rgba[..., 3] > 128
            )
            if sh_m.any():
                rgba[sh_m, :3] = palette[max(0, tone - 3)]
        stamp_kernel(
            rgba, rx, ry, k, palette, tone, level_bias=4, s=s * smul, min_px=6, flip_x=bool(rng.integers(0, 2))
        )

    top_c, mid_c, dark_c, bot_c = OUTLINE_PRESETS[outline_preset]
    return hue_outline(rgba, top_col=top_c, mid_col=mid_c, dark_col=dark_c, bot_col=bot_c)


def paint_pine_tier(
    rgba: np.ndarray,
    xx: np.ndarray,
    yy: np.ndarray,
    cx: float,
    top_y: float,
    half_w: float,
    drop_h: float,
    n_fingers: int,
    s: float,
    rng: np.random.Generator,
    palette: np.ndarray,
    sun_tier: float,
    cast_shadow: bool = True,
) -> None:
    """Paint one clearly-separated evergreen spruce bough tier (calibrated from 8x `pine_sections.png`).

    Key craft rules:
      1. Clear level separation: casts a continuous 2.5px scalloped dark-spruce shadow band onto
         the tier below so every level boundary reads cleanly.
      2. Clean, readable downward-draping needle fingers (no noisy checkerboard confetti!): each
         finger has a sunlit center ridge, crisp 1px dark-teal side separation from adjacent fingers,
         and a distinct warm-to-cool color progression climbing up each tier.
      3. Secondary stepped outer twig-tips on the far-left & far-right edges of each level.
    """
    h, w = rgba.shape[:2]
    n_pal = len(palette) - 1

    # Helper to paint a single clean needle-blade finger + its underside cast shadow
    def _paint_finger(
        x0: float, y0: float, x1: float, y1: float, fw: float, droop: float, abs_u: float, u_pos: float, idx_seed: int
    ) -> None:
        pad = fw + abs(droop) + 3.5 * s
        px0 = max(0, int(math.floor(min(x0, x1) - pad)))
        px1 = min(w, int(math.ceil(max(x0, x1) + pad)) + 1)
        py0 = max(0, int(math.floor(min(y0, y1) - pad)))
        py1 = min(h, int(math.ceil(max(y0, y1) + pad)) + 1)
        if px0 >= px1 or py0 >= py1:
            return

        xb, yb = xx[py0:py1, px0:px1], yy[py0:py1, px0:px1]
        vx, vy = x1 - x0, y1 - y0
        L = max(1.0, math.hypot(vx, vy))
        tx, ty = vx / L, vy / L
        nx, ny = -ty, tx
        if ny > 0:
            nx, ny = -nx, -ny

        dx, dy = xb - x0, yb - y0
        t = (dx * tx + dy * ty) / L
        tc = np.clip(t, 0.0, 1.0)
        v = dx * nx + dy * ny + droop * (tc * tc)

        # Clean pointed-rounded evergreen needle-blade silhouette (subtle serration, no noisy spikes)
        tip_taper = np.sqrt(np.clip(1.0 - np.maximum(0.0, (tc - 0.55) / 0.45) ** 2, 0.0, 1.0))
        half_thick = fw * (1.0 - 0.25 * tc) * tip_taper * np.minimum(1.0, (tc + 0.25) * 3.0)
        hit = (t >= -0.05) & (t <= 1.02) & (np.abs(v) <= half_thick)
        if not hit.any():
            return

        patch = rgba[py0:py1, px0:px1]
        # Strong 2.6px scalloped cast shadow band below this finger onto lower tier (clear level separation!)
        if cast_shadow:
            sh_y = yb - 2.6 * s
            sdx, sdy = xb - x0, sh_y - y0
            st = (sdx * tx + sdy * ty) / L
            stc = np.clip(st, 0.0, 1.0)
            sv = sdx * nx + sdy * ny + droop * (stc * stc)
            sh_hit = (st >= 0.0) & (st <= 1.08) & (np.abs(sv) <= half_thick * 1.18) & (~hit) & (patch[..., 3] > 128)
            if sh_hit.any():
                patch[sh_hit, :3] = palette[0]

        vh = v[hit]
        v_signed = vh / np.maximum(0.4, half_thick[hit])
        v_norm = np.abs(v_signed)
        t_h = tc[hit]

        # Clean, smooth needle-blade shading (sunlit center/upper ridge, crisp 1px dark edge separation)
        upper_ridge = np.clip(v_signed * 0.5 + 0.5, 0.0, 1.0) * abs_u
        center_glow = (1.0 - abs_u * 0.86) ** 1.30
        subtle_var = np.sin(t_h * 5.0 + idx_seed * 1.7) * 0.05

        lum = (
            0.06
            + 0.48 * (sun_tier ** 1.02)
            + 0.42 * center_glow
            + 0.22 * upper_ridge
            - 0.05 * u_pos
            + 0.16 * (1.0 - v_norm)
            + 0.14 * np.sin(t_h * math.pi)
            + subtle_var
            - 0.30 * (v_norm > 0.72).astype(np.float32)  # crisp dark separation between neighboring fingers
            - 0.22 * (v_signed < -0.58).astype(np.float32)  # cool blue-teal underside
            - 0.14 * (t_h < 0.16).astype(np.float32)
        )
        ci = np.clip(np.round(lum * n_pal).astype(np.int32), 0, n_pal)
        patch[hit, :3] = palette[ci]
        patch[hit, 3] = 255

    # 1. Secondary upper-outer edge twigs (adds fine stepped detail on the left & right edges of each level!)
    if half_w >= 8.0 * s:
        for side in (-1.0, 1.0):
            tx0 = cx + side * half_w * 0.46
            ty0 = top_y + drop_h * 0.06
            tx1 = tx0 + side * (half_w * 0.46 + 1.2 * s)
            ty1 = ty0 + drop_h * 0.42
            _paint_finger(tx0, ty0, tx1, ty1, 2.0 * s, 1.0 * s, 0.92, side, int(side * 10))

    # 2. Main tier bough fingers painted outer-to-inner so center sunlit pendants overlap outer boughs
    order = sorted(range(n_fingers), key=lambda idx: abs((idx / max(1, n_fingers - 1)) * 2.0 - 1.0), reverse=True)
    for idx in order:
        u_pos = 0.0 if n_fingers == 1 else (idx / (n_fingers - 1)) * 2.0 - 1.0
        abs_u = abs(u_pos)

        x0 = cx + u_pos * half_w * 0.42 + rng.uniform(-0.3, 0.3) * s
        y0 = top_y + (abs_u ** 1.30) * drop_h * 0.24 + rng.uniform(-0.2, 0.2) * s

        splay_x = u_pos * (half_w * 0.68 + 1.8 * s) * rng.uniform(0.95, 1.05)
        flen = drop_h * (1.08 - 0.26 * abs_u) * rng.uniform(0.93, 1.07)
        x1 = x0 + splay_x
        y1 = y0 + flen * (0.94 - 0.24 * abs_u)

        fw = (2.60 + 0.55 * (1.0 - abs_u)) * s * rng.uniform(0.94, 1.06)
        droop = (1.7 * abs_u) * s
        _paint_finger(x0, y0, x1, y1, fw, droop, abs_u, u_pos, idx)


# 4 hand-crafted dappled willow leaf-wisp micro-stamps (NOT smooth plastic tubes!)
# 1=dark crevice, 2=shaded leaf, 3=mid leaf, 4=sunlit leaf, 5=bright chartreuse flick
WILLOW_WISPS: list[np.ndarray] = [
    np.array([
        [0, 5, 4, 0],
        [4, 5, 3, 0],
        [3, 4, 3, 2],
        [2, 4, 2, 1],
        [0, 3, 2, 0],
        [0, 2, 1, 0],
        [0, 1, 0, 0],
    ], dtype=np.int8),
    np.array([
        [0, 4, 5, 0],
        [3, 5, 4, 3],
        [2, 4, 3, 2],
        [0, 3, 4, 1],
        [0, 2, 3, 0],
        [0, 1, 2, 0],
    ], dtype=np.int8),
    np.array([
        [0, 5, 0],
        [4, 5, 3],
        [3, 4, 2],
        [2, 3, 1],
        [1, 2, 0],
        [0, 1, 0],
        [0, 1, 0],
    ], dtype=np.int8),
    np.array([
        [0, 4, 5, 4, 0],
        [3, 5, 4, 3, 0],
        [2, 4, 3, 4, 2],
        [0, 3, 2, 3, 1],
        [0, 2, 1, 2, 0],
    ], dtype=np.int8),
]


def paint_willow_foliage(
    w: int,
    h: int,
    s: float,
    rng: np.random.Generator,
    palette: np.ndarray,
    outline_preset: str,
    cloud_lobes: list[tuple[float, float, float, float, float]],
    fringe_wisps: list[tuple[float, float, float, float, float]],
    dapple_count: int = 160,
    is_back: bool = False,
) -> np.ndarray:
    """Render natural painterly weeping-willow foliage from dappled vertical leaf-wisp clusters
    and irregular frayed lower hanging tendrils (zero smooth mathematical plastic tubes!).

    - `cloud_lobes`: (cx, cy, rx, ry, sun_bias) soft irregular upper/mid canopy volumes.
    - `fringe_wisps`: (x, y_start, drop_len, tone_top, tone_bot) ragged cascading bottom tendrils
      built out of overlapping offset `WILLOW_WISPS` micro-stamps with 1px pixel-grain dither.
    """
    rgba = np.zeros((h, w, 4), np.uint8)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    n_pal = len(palette) - 1

    # 1. Painterly vertically-grained foliage volume (dappled 1-2px vertical leaf strokes inside lobes)
    if cloud_lobes:
        vol_m = np.zeros((h, w), dtype=bool)
        lum_map = np.zeros((h, w), dtype=np.float32)
        weight_map = np.zeros((h, w), dtype=np.float32)

        # Organic vertical leaf-grain noise (1px horizontal x 3px vertical dappled leaf clusters)
        gx = xx / max(0.5, s)
        gy = yy / max(0.5, s)
        v_grain = (
            np.sin(gx * 2.3 + np.sin(gy * 0.45) * 1.6) * 0.45
            + np.cos(gx * 1.4 - gy * 0.85) * 0.35
            + np.sin(gx * 3.7 + gy * 1.9) * 0.20
        )

        for lcx, lcy, lrx, lry, sbias in cloud_lobes:
            # Break up elliptical boundary with organic ruffled leaf-edge modulation
            dx = (xx - lcx) / max(1.0, lrx)
            dy = (yy - lcy) / max(1.0, lry)
            ang = np.arctan2(dy, dx)
            ruffle = 1.0 + 0.11 * np.sin(ang * 5.0 + lcx * 0.2) + 0.07 * np.cos(ang * 9.0 - lcy * 0.3)
            d2 = (dx * dx + dy * dy) / (ruffle * ruffle)
            m = d2 <= 1.0
            if not m.any():
                continue
            vol_m |= m
            # Top-left sunlight + soft vertical falloff inside each cloud lump
            l_val = 0.56 - 0.34 * dy[m] - 0.12 * dx[m] + 0.18 * (1.0 - np.sqrt(d2[m])) + sbias
            w_val = np.maximum(0.05, 1.0 - d2[m])
            lum_map[m] += l_val * w_val
            weight_map[m] += w_val

        if vol_m.any():
            base_l = lum_map[vol_m] / np.maximum(1e-4, weight_map[vol_m])
            # Add rich vertical leaf-dapple texture + occasional tiny dark interior pockets
            dappled = base_l + 0.17 * v_grain[vol_m] + rng.uniform(-0.04, 0.04, base_l.shape)
            if is_back:
                dappled = np.minimum(dappled * 0.45, 0.36)
            ci = np.clip(np.round(dappled * n_pal).astype(np.int32), 0, n_pal)
            rgba[vol_m, :3] = palette[ci]
            rgba[vol_m, 3] = 255

        # 2. Scatter overlapping dappled vertical willow-wisp stamps across the canopy mass
        # so the surface reads as thousands of tiny hanging leaves, NOT smooth gradients!
        if not is_back:
            wisp_pts: list[tuple[float, float, int, float]] = []
            for _ in range(dapple_count):
                lcx, lcy, lrx, lry, sbias = cloud_lobes[int(rng.integers(0, len(cloud_lobes)))]
                ang = rng.uniform(0, 2 * math.pi)
                rad = math.sqrt(rng.uniform(0.0, 0.96))
                wx = lcx + math.cos(ang) * rad * lrx
                wy = lcy + math.sin(ang) * rad * lry
                yf = (wy - lcy) / max(1.0, lry)
                xf = (wx - lcx) / max(1.0, lrx)
                tone = int(np.clip(round((0.60 - 0.32 * yf - 0.10 * xf + sbias + rng.uniform(-0.14, 0.14)) * n_pal), 2, n_pal))
                wisp_pts.append((wx, wy, tone, rng.uniform(0.85, 1.15)))
            for i, (wx, wy, tone, smul) in enumerate(sorted(wisp_pts, key=lambda p: (p[1], p[2]))):
                k = WILLOW_WISPS[i % len(WILLOW_WISPS)]
                stamp_kernel(rgba, wx, wy, k, palette, tone, level_bias=4, s=s * smul, min_px=3, flip_x=bool(rng.integers(0, 2)))

    # 3. Irregular frayed hanging willow wisps along the lower cascading fringe
    # Each tendril is chained from 2-5 staggered `WILLOW_WISPS` stamps stepping downward with organic
    # 1px jitter and broken pixel tips — ZERO continuous plastic stripes!
    for idx, (fx, fy0, flen, t_top, t_bot) in enumerate(fringe_wisps):
        n_steps = max(2, int(round(flen / max(2.8, 4.2 * s))))
        cur_x = fx
        for step in range(n_steps):
            u = step / max(1, n_steps - 1)
            cur_y = fy0 + u * flen
            # Organic 1px wind-drift wobble rather than smooth sine tube
            cur_x += rng.uniform(-0.55, 0.55) * s
            tone = int(np.clip(round(t_top + (t_bot - t_top) * (u ** 1.1) + rng.uniform(-0.5, 0.5)), 0 if is_back else 1, n_pal))
            if is_back:
                tone = min(tone, 3)
            # Taper from fuller wisp at top to delicate 1-2px dangling tip at bottom
            k = WILLOW_WISPS[2] if u > 0.65 else WILLOW_WISPS[(idx + step) % 2]
            smul = (1.05 - 0.30 * u) * rng.uniform(0.90, 1.10)
            stamp_kernel(
                rgba, cur_x, cur_y, k, palette, tone, level_bias=4, s=s * smul, min_px=2, anchor_y=0.25,
                flip_x=bool((idx + step) % 2),
            )

    top_c, mid_c, dark_c, bot_c = OUTLINE_PRESETS[outline_preset]
    if is_back:
        return hue_outline(rgba, top_col=dark_c, mid_col=dark_c, dark_col=bot_c, bot_col=bot_c)
    return hue_outline(rgba, top_col=top_c, mid_col=mid_c, dark_col=dark_c, bot_col=bot_c)


def paint_willow_bough(
    rgba: np.ndarray,
    xx: np.ndarray,
    yy: np.ndarray,
    cx: float,
    cap_y: float,
    half_w: float,
    cap_h: float,
    drape_lens: list[float],
    s: float,
    rng: np.random.Generator,
    palette: np.ndarray,
    sun_bias: float = 0.0,
    cast_shadow: bool = True,
) -> None:
    """Paint ONE distinct cascading weeping-willow bough-cluster onto `rgba` (calibrated from
    8x `willow_sections.png`).

    Each bough has:
      1. Optional deep dark-olive shadow halo along its top/sides separating it cleanly from the
         bough behind it (so the willow reads as 5 separate cascading boughs, NOT one giant blob!).
      2. A soft sunlit golden-chartreuse dome-cap with cohesive vertical leaf-lock shading.
      3. `len(drape_lens)` irregular cascading locks draping down from the cap, tapering to crisp
         1-2px cool olive-teal tips with open gaps between lower ends.
    """
    h, w = rgba.shape[:2]
    n_pal = len(palette) - 1
    n_locks = len(drape_lens)
    max_drape = max(drape_lens) if drape_lens else 10.0 * s

    pad = half_w + 5.0 * s
    px0 = max(0, int(math.floor(cx - pad)))
    px1 = min(w, int(math.ceil(cx + pad)) + 1)
    py0 = max(0, int(math.floor(cap_y - cap_h - 3.5 * s)))
    py1 = min(h, int(math.ceil(cap_y + max_drape + 3.0 * s)) + 1)
    if px0 >= px1 or py0 >= py1:
        return

    xb, yb = xx[py0:py1, px0:px1], yy[py0:py1, px0:px1]
    patch = rgba[py0:py1, px0:px1]

    # 1. Build this bough's unified alpha mask & vertical lock-ridge shading
    bough_m = np.zeros(xb.shape, dtype=bool)
    bough_lum = np.zeros(xb.shape, dtype=np.float32)

    # Rounded dome-cap at top of this bough (ruffled multi-frequency contour so caps aren't smooth helmets!)
    dx_c = (xb - cx) / max(1.0, half_w)
    dy_c = (yb - cap_y) / max(1.0, cap_h)
    ang_c = np.arctan2(dy_c, dx_c)
    cap_ruffle = (
        1.0
        + 0.13 * np.sin(ang_c * 5.0 + cx * 0.25)
        + 0.08 * np.cos(ang_c * 9.0 - cap_y * 0.3)
        + 0.05 * np.sin(ang_c * 13.0 + cx * 0.1)
    )
    cap_m = (dx_c * dx_c + dy_c * dy_c) <= (cap_ruffle * cap_ruffle)
    if cap_m.any():
        bough_m |= cap_m
        # Vertical lock-grain inside the sunlit cap (cohesive 2-3px wide vertical drape strokes)
        lock_wave = np.sin((xb[cap_m] - cx) * (1.75 / max(0.5, s)) + np.sin(yb[cap_m] * 0.3 / max(0.5, s)) * 0.8)
        bough_lum[cap_m] = (
            0.66
            - 0.24 * dy_c[cap_m]
            - 0.14 * dx_c[cap_m]
            + 0.14 * lock_wave
            + sun_bias
        )

    # Individual cascading locks draping down from the cap arch
    for i, dlen in enumerate(drape_lens):
        u_x = 0.0 if n_locks == 1 else (i / (n_locks - 1)) * 2.0 - 1.0
        lx0 = cx + u_x * half_w * 0.86
        ly0 = cap_y - cap_h * 0.22 * (1.0 - u_x * u_x)
        # Lock width tapers organically toward a crisp 1-2px drooping tip
        lw0 = (2.85 + 0.55 * (1.0 - abs(u_x))) * s
        v = (yb - ly0) / max(1.0, dlen)
        vc = np.clip(v, 0.0, 1.0)
        # Gentle organic drape curve + 1px pixel wobble
        curve = u_x * 1.4 * s * (vc ** 1.3) + np.sin(vc * 4.5 + i * 2.2) * (0.45 * s)
        half_lw = lw0 * 0.5 * (1.0 - 0.68 * (vc ** 1.35))
        ldx = xb - (lx0 + curve)
        lm = (v >= 0.0) & (v <= 1.02) & (np.abs(ldx) <= np.maximum(0.52, half_lw))
        if not lm.any():
            continue

        # Subtle 1px dark crevice along the right edge of each lock to separate neighboring locks
        crev = (v >= 0.12) & (v <= 0.96) & (ldx > half_lw) & (ldx <= half_lw + 1.0 * max(0.7, s)) & bough_m
        if crev.any():
            bough_lum[crev] = np.minimum(bough_lum[crev], 0.26 + sun_bias * 0.3)

        bough_m |= lm
        edge_r = np.abs(ldx[lm]) / np.maximum(0.52, half_lw[lm])
        left_lit = -0.10 * (ldx[lm] / np.maximum(0.52, half_lw[lm]))
        # Smooth sunlit top-of-lock -> cool olive-teal tip gradient + occasional bright leaf-flick
        flick = (np.sin(vc[lm] * 14.0 + i * 3.1) > 0.78).astype(np.float32) * 0.10
        lock_l = (
            0.70
            - 0.54 * (vc[lm] ** 1.15)
            - 0.12 * abs(u_x)
            + left_lit
            - 0.16 * (edge_r > 0.72).astype(np.float32)
            + flick
            + sun_bias
        )
        bough_lum[lm] = lock_l

    if not bough_m.any():
        return

    # 2. Shadow separation crease around this bough onto any bough ALREADY painted behind it
    #    (softer mid-olive on upper sunlit crown, deep dark-olive on lower overhanging boughs).
    if cast_shadow:
        pad_m = np.pad(bough_m, 1)
        dil = pad_m[:-2, 1:-1] | pad_m[1:-1, :-2] | pad_m[1:-1, 2:] | pad_m[2:, 1:-1]
        crease = dil & (~bough_m) & (patch[..., 3] > 128)
        if crease.any():
            sh_idx = 3 if sun_bias > 0.05 else 1
            patch[crease, :3] = palette[sh_idx]

    ci = np.clip(np.round(bough_lum[bough_m] * n_pal).astype(np.int32), 0, n_pal)
    patch[bough_m, :3] = palette[ci]
    patch[bough_m, 3] = 255


# ---------------------------------------------------------------------------
# Row 2 Specialty Tree Primitives: Serrated Palm Fronds & Fruit/Blossom Sprites
# ---------------------------------------------------------------------------

def paint_palm_frond(
    w: int,
    h: int,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    arch_y: float,
    width: float,
    s: float,
    palette: np.ndarray,
    sun_shift: float = 0.0,
    n_notches: int = 5,
) -> np.ndarray:
    """Render one broad, lush arching tropical palm frond (calibrated from 14x `palm_frond_14x.png`).

    Key craft rules from `palm_frond_14x.png`:
      - Broad, full blade (nearly 2x wider than a fern) sweeping down from a dark-teal crown hub.
      - Bright sunlit chartreuse-gold upper arch spine (`#b7d05e` / `#9ec055`).
      - Thick `2-3px` hanging parallel leaflet ribbons dropping downward from the spine, separated
        by soft `1px` dark-olive grooves (`#4d854e` / `#3a704f`) and curling into cool blue-teal underside.
    """
    rgba = np.zeros((h, w, 4), np.uint8)
    n_pal = len(palette) - 1
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    mx = (x0 + x1) * 0.5
    my = (y0 + y1) * 0.5 - arch_y
    n_samp = max(32, int(round(math.hypot(x1 - x0, y1 - y0) * 1.6)))
    ts = np.linspace(0.0, 1.0, n_samp, dtype=np.float32)
    bx = (1 - ts) ** 2 * x0 + 2 * (1 - ts) * ts * mx + ts ** 2 * x1
    by = (1 - ts) ** 2 * y0 + 2 * (1 - ts) * ts * my + ts ** 2 * y1

    pad = width * 1.4 + 4.0 * s
    px0 = max(0, int(math.floor(float(bx.min()) - pad)))
    px1 = min(w, int(math.ceil(float(bx.max()) + pad)) + 1)
    py0 = max(0, int(math.floor(float(by.min()) - pad)))
    py1 = min(h, int(math.ceil(float(by.max()) + pad)) + 1)
    if px0 >= px1 or py0 >= py1:
        return rgba

    xb, yb = xx[py0:py1, px0:px1], yy[py0:py1, px0:px1]
    best_d2 = np.full(xb.shape, 1e9, np.float32)
    best_t = np.zeros(xb.shape, np.float32)
    best_v = np.zeros(xb.shape, np.float32)

    for i in range(n_samp):
        p0x, p0y = float(bx[max(0, i - 1)]), float(by[max(0, i - 1)])
        p1x, p1y = float(bx[min(n_samp - 1, i + 1)]), float(by[min(n_samp - 1, i + 1)])
        tx, ty = p1x - p0x, p1y - p0y
        tl = math.hypot(tx, ty) or 1.0
        tx, ty = tx / tl, ty / tl
        nx, ny = -ty, tx
        if ny > 0:
            nx, ny = -nx, -ny

        dx = xb - float(bx[i])
        dy = yb - float(by[i])
        d2 = dx * dx + dy * dy
        hit = d2 < best_d2
        if hit.any():
            v_val = dx * nx + dy * ny
            best_d2 = np.where(hit, d2, best_d2)
            best_t = np.where(hit, float(ts[i]), best_t)
            best_v = np.where(hit, v_val, best_v)

    # Full, broad palm-frond silhouette with plump mid-section and distinct hanging leaflet lobes
    env = (np.maximum(0.0, np.sin(np.clip(best_t, 0.0, 1.0) * math.pi)) ** 0.50) * (1.0 - 0.12 * best_t)
    # Soft overhanging leaflet-ribbon notches along the lower edge
    leaflet_wave = np.sin(best_t * math.pi * n_notches * 2.0)
    up_w = width * 0.42 * env
    dn_w = width * 1.08 * env * np.where(best_t > 0.14, 1.0 + 0.22 * leaflet_wave, 1.0)

    inside = (best_d2 <= (width * 1.35) ** 2) & (best_v <= up_w) & (best_v >= -dn_w) & (best_t > 0.01) & (best_t < 0.99)
    if not inside.any():
        return rgba

    t_in = best_t[inside]
    v_in = best_v[inside]
    norm_up = np.clip(v_in / np.maximum(0.5, up_w[inside]), 0.0, 1.0)
    norm_dn = np.clip(-v_in / np.maximum(0.5, dn_w[inside]), 0.0, 1.0)

    # Broad sunlit chartreuse-gold upper arch spine + 2-3px hanging leaflet ribbons separated by 1px olive grooves
    spine_glow = np.exp(-(((v_in - 0.8 * s) / max(1.2, 2.2 * s)) ** 2)) * 0.26
    # Angled parallel leaflet ribbons sweeping downward from the spine
    ribbon_phase = (t_in * n_notches * 1.15 - np.clip(-v_in, 0.0, 20.0 * s) / max(3.5, 11.0 * s)) % 1.0
    is_groove = (ribbon_phase < 0.20) & (v_in < 0.5 * s) & (t_in > 0.15) & (t_in < 0.92)
    is_lit_rib = (ribbon_phase >= 0.28) & (ribbon_phase < 0.68) & (v_in < 1.2 * s)
    hub_ao = np.clip((0.26 - t_in) / 0.26, 0.0, 1.0) * 0.44

    lum = (
        0.54
        + 0.22 * (1.0 - t_in * 0.42)
        + 0.16 * norm_up
        - 0.36 * (norm_dn ** 1.25)
        + spine_glow
        - hub_ao
        + sun_shift
    )
    lum = np.where(is_groove, lum - 0.18, lum)
    lum = np.where(is_lit_rib, lum + 0.08, lum)
    # Cool blue-teal underside shadow near the bottom curl-under edge
    lum = np.where(norm_dn > 0.78, lum - 0.18, lum)

    ci = np.clip(np.round(lum * n_pal).astype(np.int32), 0, n_pal)
    patch = rgba[py0:py1, px0:px1]
    patch[inside, :3] = palette[ci]
    patch[inside, 3] = 255

    # Softer dark-olive/teal contour (no harsh heavy black wire cutting across the palm crown)
    return hue_outline(rgba, top_col=(62, 80, 44), mid_col=(40, 62, 48), dark_col=(28, 48, 50), bot_col=(22, 38, 44))


# Pixel-true fruit & flower micro-sprites calibrated directly from 16x `apple_top/bot_16x.png` & `flower_16x.png`
APPLE_SPRITE = compile_pixel_sprite(
    [
        "..kkkkk..",
        ".kDOsOOk.",
        "kOYYOORRk",
        "kOYYOORRk",
        "kOORRRRDk",
        "kDRRRRDDk",
        ".kDDDDdk.",
        "..kkkkk..",
    ],
    {
        "k": (52, 36, 34, 255),    # soft dark-umber/plum pocket shadow
        "s": (88, 42, 18, 255),    # indented warm brown stem-notch
        "d": (106, 42, 46, 255),   # dusty plum underside
        "D": (162, 54, 48, 255),   # deep crimson-rose shadow
        "R": (218, 78, 48, 255),   # warm vermilion-red body
        "O": (238, 134, 62, 255),  # rich tangerine-apricot
        "Y": (250, 206, 114, 255), # warm butter-yellow cheek highlight
    },
)

APPLE_SPRITE_MED = compile_pixel_sprite(
    [
        "..kkkk..",
        ".kOsOOk.",
        "kYYOORRk",
        "kOORRRDk",
        "kDRRRDDk",
        ".kDDDdk.",
        "..kkkk..",
    ],
    {
        "k": (52, 36, 34, 255),
        "s": (88, 42, 18, 255),
        "d": (106, 42, 46, 255),
        "D": (162, 54, 48, 255),
        "R": (218, 78, 48, 255),
        "O": (238, 134, 62, 255),
        "Y": (250, 206, 114, 255),
    },
)

# Calibrated directly pixel-by-pixel from 16x `flower_16x.png`:
# Plump 3x3 rounded cream petals, soft warm terracotta-ochre center gradient, and sage-olive transition edges
WHITE_BLOSSOM_LARGE = compile_pixel_sprite(
    [
        "....WWW....",
        "..s.WCW.s..",
        ".CWgCGCs...",
        ".WWgTaTCW..",
        ".CGCaOaCCs.",
        "..sGCCCgs..",
        "...WWgWWC..",
        "...WWg.CC..",
        "...sC..s...",
    ],
    {
        "W": (248, 244, 228, 255), # sunlit warm cream petal tip
        "C": (232, 224, 198, 255), # soft ivory-cream petal body
        "G": (204, 192, 148, 255), # warm cream-olive inner petal shade
        "T": (184, 152, 110, 255), # warm tan petal-center transition
        "a": (208, 148, 92, 255),  # soft amber-ochre stamen halo
        "O": (182, 110, 52, 255),  # warm terracotta-ochre center dot
        "g": (146, 152, 112, 255), # soft sage-olive anti-alias valley
        "s": (122, 134, 92, 255),  # muted olive edge transition
    },
)

WHITE_BLOSSOM_SMALL = compile_pixel_sprite(
    [
        "..WW...",
        "s.WC.s.",
        "WWaOWW.",
        ".gCGCs.",
        ".WW.WW.",
        "..s..s.",
    ],
    {
        "W": (248, 244, 228, 255),
        "C": (232, 224, 198, 255),
        "G": (204, 192, 148, 255),
        "a": (208, 148, 92, 255),
        "O": (182, 110, 52, 255),
        "g": (146, 152, 112, 255),
        "s": (122, 134, 92, 255),
    },
)






