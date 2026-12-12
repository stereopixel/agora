"""Towns on a Marchwall tile: limestone ashlar walls with merlons, cylindrical towers and arched
gatehouses; timber-framed medieval houses built directly from `art/assets/buildings/` components
under a unified terracotta roof palette; and the heraldic banner keep tower.

Everything is placed in a `Scene` by the y of its base, so it sorts cleanly back to front.
"""

from __future__ import annotations

import math
import numpy as np
from scipy import ndimage

from assets_bridge import (
    add_soft_outline,
    composite_bottom_center,
    composite_rgba,
    ellipse_mask,
    hash01,
    line_mask,
    poly_mask,
    rect_mask,
)
from houses_lib import get_building_sprite

from art.assets.buildings._common import PALETTES as BLD_PAL
from art.assets.buildings.stone_wall import _LIME_OLIVE, _LIME_WARM

# Heights in tile units (a tile is 100 across): walls stand well over a 1-storey house front
HOUSE_FRONT = 9.0
STOREY = 5.5
WALL = 17.0
WALL_THICK = 3.2

_WARM_RAMP = np.array(_LIME_WARM, dtype=np.uint8)
_OLIVE_RAMP = np.array(_LIME_OLIVE, dtype=np.uint8)
_MORTAR = np.array([76, 63, 52], dtype=np.uint8)
_OUTLINE = (38, 28, 22)
_MOSS = np.array([72, 108, 52], dtype=np.uint8)
_MOSS_HI = np.array([104, 142, 62], dtype=np.uint8)


def _paint_ashlar_into(
    buf: np.ndarray,
    mask: np.ndarray,
    y_top_ref: np.ndarray | float,
    seed: int,
    cyl_cx: float | None = None,
    cyl_r: float | None = None,
    bh: int = 4,
    bw: int = 7,
    shade_bias: float = 0.0,
) -> None:
    """Paint weathered limestone ashlar masonry directly into RGBA `buf` where `mask` is True.

    Uses the exact `_LIME_WARM` / `_LIME_OLIVE` limestone ramps from `art/assets/buildings/stone_wall.py`
    with 1px soft warm olive-taupe mortar, top-left stone bevels, cylindrical/planar shading,
    and warm plum-umber AO below `y_top_ref`.
    """
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return
    row_idx = ys // bh
    stagger = (row_idx % 2) * (bw // 2)
    bx = (xs + stagger) // bw
    ly = ys % bh
    lx = (xs + stagger) % bw

    is_mortar = (ly == bh - 1) | (lx == bw - 1)
    h_blk = hash01(bx, row_idx, seed + 17)
    h_px = hash01(xs, ys, seed + 31)

    # Base stone tone 3..5 with slight per-block warmth variation
    base = 4.2 + (h_blk - 0.5) * 1.4 + shade_bias
    # Top-left sunlit bevel, bottom-right shaded edge
    base = np.where((ly == 0) | (lx == 0), base + 0.9, base)
    base = np.where((ly == bh - 2) | (lx == bw - 2), base - 0.85, base)
    # Subtle micro-grain
    base = np.where(h_px > 0.84, base + 0.6, np.where(h_px < 0.14, base - 0.6, base))

    # Optional cylindrical lighting for round towers
    if cyl_cx is not None and cyl_r is not None and cyl_r > 0:
        nx = np.clip((xs - cyl_cx) / cyl_r, -1.0, 1.0)
        # Light from top-left (-0.45)
        lit = np.cos(np.clip((nx + 0.35) * 1.35, -1.5, 1.5))
        base = base - 1.4 + 2.2 * lit

    # Under-parapet / under-eave AO
    if np.ndim(y_top_ref) == 0:
        dy_top = ys - float(y_top_ref)
    else:
        dy_top = ys - y_top_ref[xs]
    ao = np.clip(1.0 - dy_top / 5.0, 0.0, 1.0)
    base -= ao * 1.65

    tone = np.clip(np.round(base), 1, 7).astype(np.int32)
    use_olive = h_blk > 0.58
    rgb = np.where(use_olive[:, None], _OLIVE_RAMP[tone], _WARM_RAMP[tone])
    rgb[is_mortar] = _MORTAR
    buf[ys, xs, :3] = rgb
    buf[ys, xs, 3] = 255


def dense_line(pts: list[tuple[float, float]]) -> tuple[list[tuple[float, float]], np.ndarray]:
    """Resample polyline to ~1 point per pixel, returning `(points, cumulative_distance)`."""
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0)))
        out += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    out.append(pts[-1])
    along = np.concatenate([[0.0], np.cumsum([math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(out, out[1:])])])
    return out, along


def wall_run(T, scene, line, seed: int, gates=()) -> None:
    """Curved limestone town wall along `line` (tile units): beveled ashlar face, sunlit walkway,
    3D crenellated merlons, recessed arrow slits, mossy plinth, round towers, and arched gatehouses.

    Split into short y-sorted segments so town houses sort cleanly around curved walls.
    """
    k = T.k
    WH, TH = WALL * k, WALL_THICK * k
    dense, along = dense_line(T.line(line))
    gate_px = [(T.P(g), facing) for g, facing in gates]
    step = max(3, int(3.0 * k))

    for i in range(0, len(dense) - 1, step):
        seg = dense[i : i + step + 1]
        y_sort = max(p[1] for p in seg)
        if any(math.hypot(seg[0][0] - gx, seg[0][1] - gy) < (11.5 if _f in 'WE' else 8.5) * k for (gx, gy), _f in gate_px):
            continue
        a0 = float(along[i])

        def draw_seg(dst: np.ndarray, seg=seg, a0=a0):
            h, w = dst.shape[:2]
            # Local bounding box for speed
            xs_s = [p[0] for p in seg]
            ys_s = [p[1] for p in seg]
            x0 = max(0, int(min(xs_s) - TH - 4))
            x1 = min(w, int(max(xs_s) + TH + 5))
            y0 = max(0, int(min(ys_s) - WH - 6 * k - 4))
            y1 = min(h, int(max(ys_s) + TH + 4))
            lw, lh = x1 - x0, y1 - y0
            if lw <= 0 or lh <= 0:
                return

            loc = np.zeros((lh, lw, 4), dtype=np.uint8)
            lseg = [(px - x0, py - y0) for px, py in seg]

            # 1. Wall body mask
            body = np.zeros((lh, lw), dtype=bool)
            for (ax, ay), (bx, by) in zip(lseg, lseg[1:]):
                body |= poly_mask(lw, lh, [(ax, ay + TH * 0.5), (bx, by + TH * 0.5), (bx, by - WH), (ax, ay - WH)])
            body |= line_mask(lw, lh, lseg, TH * 0.5)

            # Reference top-y per column for under-parapet AO
            top_y = np.full(lw, float(min(p[1] for p in lseg) - WH), dtype=np.float32)
            for px, py in lseg:
                ix = int(np.clip(round(px), 0, lw - 1))
                top_y[ix] = py - WH

            _paint_ashlar_into(loc, body, top_y, seed=seed, bh=4, bw=7)

            # Dark plinth line + subtle moss at wall foot
            base_pts = [(px, py + TH * 0.5) for px, py in lseg]
            base_m = line_mask(lw, lh, base_pts, 0.9) & body
            loc[base_m, :3] = _WARM_RAMP[1]
            yy_l, xx_l = np.mgrid[0:lh, 0:lw]
            moss_m = body & (yy_l > max(p[1] for p in lseg) - 2.6 * k) & (hash01(xx_l + x0, yy_l + y0, seed + 9) < 0.20)
            loc[moss_m, :3] = _MOSS

            # 2. Sunlit stone walkway on top with shaded inner lip
            top_pts = [(px, py - WH) for px, py in lseg]
            walk = line_mask(lw, lh, top_pts, TH * 0.62)
            loc[walk, :3] = _WARM_RAMP[6]
            loc[walk, 3] = 255
            lip = line_mask(lw, lh, [(px, py + TH * 0.45) for px, py in top_pts], 0.7) & walk
            loc[lip, :3] = _WARM_RAMP[3]
            top_hi = line_mask(lw, lh, [(px, py - TH * 0.42) for px, py in top_pts], 0.55) & walk
            loc[top_hi, :3] = _WARM_RAMP[7]

            # 3. 3D crenellated merlons along top edge
            for j, (px, py) in enumerate(top_pts):
                d = (a0 + j) / (2.7 * k)
                if int(d) % 2 == 0:
                    m = rect_mask(lw, lh, px - 0.6, py - 2.9 * k, px + 0.6, py + TH * 0.35)
                    col = _WARM_RAMP[5] if (d % 1.0) > 0.55 else _WARM_RAMP[6]
                    loc[m, :3] = col
                    loc[m, 3] = 255
                    # Bright top coping pixel
                    cy = int(round(py - 2.9 * k))
                    cx = int(round(px))
                    if 0 <= cy < lh and 0 <= cx < lw:
                        loc[cy, cx, :3] = _WARM_RAMP[7]
                        loc[cy, cx, 3] = 255

            # 4. Recessed arrow slits
            for j, (px, py) in enumerate(lseg):
                if int(a0 + j) % max(8, int(14 * k)) == int(7 * k):
                    slit = rect_mask(lw, lh, px - 0.55, py - WH * 0.64, px + 0.55, py - WH * 0.64 + 3.2 * k) & body
                    loc[slit, :3] = (32, 24, 20)
                    # Lit left chamfer beside slit
                    sx_l = int(round(px - 1.3))
                    for sy in range(int(py - WH * 0.64), int(py - WH * 0.64 + 3.2 * k)):
                        if 0 <= sy < lh and 0 <= sx_l < lw and body[sy, sx_l]:
                            loc[sy, sx_l, :3] = _WARM_RAMP[6]

            # Selective warm outer outline on top & bottom edges (never breaking east/west wall continuity)
            a_m = loc[..., 3] > 0
            pad = np.pad(a_m, 1, constant_values=False)
            tb_edge = ~a_m & (pad[:-2, 1:-1] | pad[2:, 1:-1])
            loc[tb_edge, :3] = _OUTLINE
            loc[tb_edge, 3] = 255

            composite_rgba(dst, loc, x0, y0)

        scene.add(y_sort, draw_seg)

    # Directional gatehouses where roads pierce the wall (facing the incoming road!)
    for (gx, gy), facing in gate_px:
        add_gatehouse(T, scene, gx, gy, facing, seed)

    # Round watchtowers along long wall runs (never at tile edges)
    total = float(along[-1])
    if total > 44.0 * k:
        n = int(total // (38.0 * k))
        for t in range(1, n + 1):
            j = int(np.searchsorted(along, total * t / (n + 1)))
            tx, ty = dense[min(j, len(dense) - 1)]
            if not (8.5 * k < tx < T.S - 8.5 * k):
                continue
            if any(math.hypot(tx - gx, ty - gy) < 16.5 * k for (gx, gy), _ in gate_px):
                continue
            scene.add(ty + 0.6, lambda dst, tx=tx, ty=ty, t=t: tower(dst, T, tx, ty, seed + t))


def tower(dst: np.ndarray, T, x: float, y: float, seed: int, r: float = 5.4, h: float = WALL + 8.0) -> None:
    """Cylindrical limestone watchtower with beveled ashlar courses, overhanging crenellated
    parapet, recessed arrow slits, and subtle mossy plinth."""
    k = T.k
    rp, hp = r * k, h * k
    lw = int(math.ceil(rp * 2 + 10))
    lh = int(math.ceil(hp + rp + 10 * k))
    cx = lw / 2.0
    cy = lh - rp * 0.55 - 2.0
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)

    body = rect_mask(lw, lh, cx - rp, cy - hp, cx + rp, cy + 1.0) | ellipse_mask(lw, lh, cx, cy, rp, rp * 0.44)
    _paint_ashlar_into(loc, body, cy - hp + 2.0, seed=seed, cyl_cx=cx, cyl_r=rp, bh=4, bw=6)

    # Plinth shadow + moss
    base_rim = ellipse_mask(lw, lh, cx, cy, rp, rp * 0.44) & ~ellipse_mask(lw, lh, cx, cy - 1.5, rp, rp * 0.44)
    loc[base_rim, :3] = _WARM_RAMP[1]
    yy_l, xx_l = np.mgrid[0:lh, 0:lw]
    moss = body & (yy_l > cy - 3.0 * k) & (hash01(xx_l, yy_l, seed + 5) < 0.22)
    loc[moss, :3] = _MOSS

    # Overhanging parapet ring
    cap_outer = ellipse_mask(lw, lh, cx, cy - hp, rp + 1.4, rp * 0.52)
    cap_inner = ellipse_mask(lw, lh, cx, cy - hp + 0.5, max(1.0, rp - 1.6), rp * 0.30)
    loc[cap_outer, :3] = _WARM_RAMP[6]
    loc[cap_outer, 3] = 255
    loc[cap_inner, :3] = _WARM_RAMP[2]

    # Crenellated merlons around parapet
    for dx in np.linspace(-rp * 0.82, rp * 0.82, 4):
        m = rect_mask(lw, lh, cx + dx - 1.0 * k, cy - hp - 3.0 * k, cx + dx + 1.0 * k, cy - hp + rp * 0.16)
        loc[m, :3] = _WARM_RAMP[6] if dx < 0 else _WARM_RAMP[4]
        loc[m, 3] = 255
        m_top = rect_mask(lw, lh, cx + dx - 1.0 * k, cy - hp - 3.0 * k, cx + dx + 1.0 * k, cy - hp - 2.3 * k)
        loc[m_top, :3] = _WARM_RAMP[7]

    # Arrow slits
    for sy in (0.38, 0.68):
        slit = rect_mask(lw, lh, cx - 0.6, cy - hp * sy, cx + 0.7, cy - hp * sy + 3.4 * k) & body
        loc[slit, :3] = (30, 22, 18)

    loc = add_soft_outline(loc, _OUTLINE)
    ox = int(round(x - cx))
    oy = int(round(y - cy))
    composite_rgba(dst, loc, ox, oy, clip_x=(1, T.S - 1))


def _gatehouse_ns(dst: np.ndarray, T, x: float, y: float, seed: int) -> None:
    """South/North-facing limestone gatehouse straddling a N-S road between West & East towers."""
    k = T.k
    w = 8.4 * k
    h = (WALL + 3.4) * k
    lw = int(math.ceil(w * 2 + 12))
    lh = int(math.ceil(h + 14))
    cx = lw / 2.0
    cy = lh - 3.0
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)

    block = rect_mask(lw, lh, cx - w, cy - h, cx + w, cy + 1.0)
    _paint_ashlar_into(loc, block, cy - h + 2.0, seed=seed + 31, bh=4, bw=6)

    parapet = rect_mask(lw, lh, cx - w, cy - h - 1.0, cx + w, cy - h + 1.6)
    loc[parapet, :3] = _WARM_RAMP[6]
    loc[parapet, 3] = 255
    for dx in np.linspace(-w * 0.72, w * 0.72, 3):
        m = rect_mask(lw, lh, cx + dx - 1.2 * k, cy - h - 2.9 * k, cx + dx + 1.2 * k, cy - h)
        loc[m, :3] = _WARM_RAMP[6]
        loc[m, 3] = 255

    ar = 4.6 * k
    arch_y = cy - 8.2 * k
    yy_l, xx_l = np.mgrid[0:lh, 0:lw]
    arch = rect_mask(lw, lh, cx - ar, arch_y, cx + ar, cy + 1.5) | ellipse_mask(lw, lh, cx, arch_y, ar, ar)
    ring = (
        ellipse_mask(lw, lh, cx, arch_y, ar + 1.6 * k, ar + 1.6 * k)
        & ~ellipse_mask(lw, lh, cx, arch_y, ar, ar)
        & (yy_l <= arch_y + 1.5)
    )
    loc[ring, :3] = _WARM_RAMP[7]
    loc[ring, 3] = 255
    loc[arch, :3] = (22, 16, 14)
    loc[arch, 3] = 255

    grate = arch & (yy_l < cy - 5.0 * k) & ((xx_l % 3 == 0) | (yy_l % 3 == 0))
    loc[grate, :3] = BLD_PAL["iron"][2]

    road_in = arch & (yy_l >= cy - 3.0 * k)
    loc[road_in, :3] = (146, 116, 80)

    loc = add_soft_outline(loc, _OUTLINE)
    composite_rgba(dst, loc, int(round(x - cx)), int(round(y - cy)), clip_x=(1, T.S - 1))


def _paint_ashlar_uv(buf, mask, U, V, seed, shade_bias=0.0, bh=4, bw=6):
    """Ashlar masonry laid in a face's own (U along, V up) coordinates, so courses follow a
    foreshortened side face instead of the screen's rows."""
    ys, xs = np.nonzero(mask)
    if len(ys) == 0:
        return
    u = U[ys, xs]
    v = V[ys, xs]
    row = np.floor(v / bh).astype(np.int64)
    uu = u + (row % 2) * (bw / 2.0)
    col = np.floor(uu / bw).astype(np.int64)
    lv = v - row * bh
    lu = uu - col * bw
    mortar = (lv < 1.0) | (lu < 1.0)
    hb = hash01(col, row, seed + 17)
    hp = hash01(xs, ys, seed + 31)
    t = 4.2 + (hb - 0.5) * 1.4 + shade_bias
    t = np.where(lv >= bh - 1.0, t + 0.9, t)   # lit top edge of each course
    t = np.where(lu < 2.0, t - 0.6, t)
    t = np.where(hp > 0.85, t + 0.5, np.where(hp < 0.13, t - 0.5, t))
    tone = np.clip(np.round(t), 1, 7).astype(np.int32)
    rgb = np.where((hb > 0.58)[:, None], _OLIVE_RAMP[tone], _WARM_RAMP[tone])
    rgb[mortar] = _MORTAR
    buf[ys, xs, :3] = rgb
    buf[ys, xs, 3] = 255


def _gate_frame(T, facing: str):
    """Oblique frame of an E/W gatehouse: (L along the wall, t thick, h tall, n north step)."""
    k = T.k
    L, t, h = 22.0 * k, 7.0 * k, (WALL + 4.0) * k
    # The north axis is drawn leaning toward the road's side so the face the road meets shows
    n = (0.42 if facing == "W" else -0.42, -0.62)
    return L, t, h, n


def _gatehouse_ew(dst: np.ndarray, T, x: float, y: float, facing: str, seed: int) -> None:
    """A gatehouse astride a road that comes in from the west or east, drawn so the face the road
    meets is seen: that face carries the arch, portcullis and the road running in under it; the
    south end and the crenellated top show beside it."""
    k = T.k
    L, t, h, (nx, ny) = _gate_frame(T, facing)
    pad = 6
    lw = int(math.ceil(t + abs(nx) * L + pad * 2))
    lh = int(math.ceil(h + abs(ny) * L + 4.0 * k + pad * 2))
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)
    yy, xx = np.mgrid[0:lh, 0:lw].astype(np.float32)

    # footprint: the face the road meets runs north from its south corner F0 along n
    fx = -t / 2.0 if facing == "W" else t / 2.0       # road-side x offset from centre
    cxl = lw / 2.0
    cyl = lh - pad - abs(ny) * L / 2.0
    F0 = (cxl + fx - nx * L / 2.0, cyl - ny * L / 2.0)             # south corner, road side
    B0 = (cxl - fx - nx * L / 2.0, cyl - ny * L / 2.0)             # south corner, town side

    def para(p0, a, b):
        return poly_mask(lw, lh, [p0, (p0[0] + a[0], p0[1] + a[1]),
                                   (p0[0] + a[0] + b[0], p0[1] + a[1] + b[1]), (p0[0] + b[0], p0[1] + b[1])])

    along = (nx * L, ny * L)
    up = (0.0, -h)
    side = para(F0, along, up)                       # face the road meets
    s_lo = (min(F0[0], B0[0]), F0[1])
    south = para(s_lo, (t, 0.0), up)                 # south end
    top = para((s_lo[0], s_lo[1] - h), (t, 0.0), along)

    # face coordinates: U along the wall (0 at south), V height above the foot
    U = (xx - F0[0]) / nx
    V = (F0[1] + U * ny) - yy
    _paint_ashlar_uv(loc, side, U, V, seed + 37, shade_bias=0.3 if facing == "W" else -1.1)
    Us = (xx - s_lo[0])
    Vs = s_lo[1] - yy
    _paint_ashlar_uv(loc, south & ~side, Us, Vs, seed + 41, shade_bias=-0.2 if facing == "W" else 0.4)
    loc[top, :3] = _WARM_RAMP[6]
    loc[top, 3] = 255
    inner = para((s_lo[0] + 1.6 * k, s_lo[1] - h + ny * 1.6 * k), (t - 3.2 * k, 0.0), (nx * (L - 3.2 * k), ny * (L - 3.2 * k)))
    loc[inner, :3] = _WARM_RAMP[3]

    # merlons along the road-side parapet, stepping with the face
    for i in range(5):
        u0 = (i + 0.15) * L / 5.0
        m = para((F0[0] + nx * u0, F0[1] + ny * u0 - h), (nx * L / 10.0, ny * L / 10.0), (0.0, -3.0 * k))
        loc[m, :3] = _WARM_RAMP[7] if facing == "W" else _WARM_RAMP[5]
        loc[m, 3] = 255
    for sx in (s_lo[0], s_lo[0] + t - 2.0 * k):
        m = rect_mask(lw, lh, sx, s_lo[1] - h - 3.0 * k, sx + 2.0 * k, s_lo[1] - h)
        loc[m, :3] = _WARM_RAMP[6]
        loc[m, 3] = 255

    # the arch on the road face, centred where the road meets it, in face coordinates
    au, aw, ah = L / 2.0, 5.2 * k, 7.6 * k
    arch = side & (np.abs(U - au) <= aw) & ((V <= ah) | (((U - au) / aw) ** 2 + ((V - ah) / (aw * 0.9)) ** 2 <= 1.0))
    ring = side & ~arch & (np.abs(U - au) <= aw + 1.6 * k) & (V > ah - 1.0) & (
        ((U - au) / (aw + 1.6 * k)) ** 2 + ((V - ah) / (aw * 0.9 + 1.6 * k)) ** 2 <= 1.0)
    loc[ring, :3] = _WARM_RAMP[7]
    loc[arch, :3] = (20, 14, 12)
    grate = arch & (V > 3.2 * k) & (((U - au) % 2.6 < 1.0) | (V % 3.0 < 1.0))
    loc[grate, :3] = BLD_PAL["iron"][2]
    loc[arch & (V <= 2.2 * k), :3] = (146, 116, 80)    # the road running in under the arch
    # plinth line along the foot of both faces
    foot = (side & (V < 1.0)) | (south & ~side & (Vs < 1.0))
    loc[foot & ~arch, :3] = _WARM_RAMP[1]

    loc = add_soft_outline(loc, _OUTLINE)
    composite_rgba(dst, loc, int(round(x - cxl)), int(round(y - cyl)), clip_x=(1, T.S - 1))


def add_gatehouse(T, scene, x: float, y: float, facing: str, seed: int) -> None:
    """A gatehouse where a road passes the wall, opening toward the road ('N'|'S'|'E'|'W'), with a
    round tower at each end."""
    k = T.k
    if facing in ("W", "E"):
        L, t, h, (nx, ny) = _gate_frame(T, facing)
        north = (x + nx * L / 2.0, y + ny * L / 2.0)
        scene.add(north[1], lambda dst: tower(dst, T, north[0], north[1], seed + 33, r=3.6, h=WALL + 9))
        # The gatehouse juts out toward its road, so it stands in front of the wall's next pieces
        # to the south (no tower there: it would hide the arch from the board's southern view).
        scene.add(y - ny * L / 2.0 + h * 0.6, lambda dst, f=facing: _gatehouse_ew(dst, T, x, y, f, seed))
    else:
        w = 8.8 * k
        scene.add(y + 0.5, lambda dst: _gatehouse_ns(dst, T, x, y, seed))
        scene.add(y + 1.0, lambda dst: tower(dst, T, x - w, y + 0.5, seed + 33, r=3.5, h=WALL + 8.5))
        scene.add(y + 1.0, lambda dst: tower(dst, T, x + w, y + 0.5, seed + 35, r=3.5, h=WALL + 8.5))


def town_houses(T, scene, town_full: np.ndarray, wall_px: np.ndarray, seed: int, avoid=()) -> None:
    """Fill a town interior with high-craft `@SEVVLEAVES` medieval houses (`houses_lib`) under a
    unifying terracotta roof palette, keeping strictly inside walls, off side edges, and clear of
    follower spots & banner towers."""
    k = T.k
    S = T.S
    rng = np.random.default_rng(seed)
    dist = ndimage.distance_transform_edt(town_full)
    away = ndimage.distance_transform_edt(~wall_px) if wall_px.any() else np.full(town_full.shape, 1e9)
    taken = np.zeros_like(town_full)
    for x0, y0, x1, y1 in avoid:
        taken[max(0, int(y0)) : int(y1) + 1, max(0, int(x0)) : int(x1) + 1] = True

    row_h = 17.5 * k
    y = T.HEAD + row_h * 0.88
    row = 0
    # Slightly denser packing with compact cottage widths tucked into snug wall-side nooks
    widths = [round(v * k) for v in (28, 25, 22, 19, 16, 14)]

    while y < T.HEAD + S + row_h * 0.55:
        x = (rng.uniform(1.0, 3.8) + (row % 2) * 5.0) * k
        yb = int(min(y, T.HEAD + S - 2))
        while x < S:
            w = widths[int(rng.integers(0, 3))]
            d = int(round(rng.uniform(10.5, 13.0) * k))
            x0 = int(x)
            placed = False
            if rng.random() > 0.06:
                for w2 in widths[widths.index(w) :]:
                    if x0 < 2 or x0 + w2 > S - 2:
                        continue
                    foot = np.zeros_like(town_full)
                    foot[max(0, int(yb - d * 0.52)) : yb + 1, x0 : x0 + w2] = True
                    if town_full[foot].all() and dist[foot].min() > 1.2 and away[foot].min() > 2.8 * k and not (taken & foot).any():
                        w, placed = w2, True
                        break
            if placed:
                taken |= foot
                r_pick = rng.random()
                if w >= round(24 * k):
                    arch = "house_a" if r_pick < 0.58 else "house_b"
                elif r_pick < 0.42:
                    arch = "gable"
                elif r_pick < 0.78:
                    arch = "cottage"
                else:
                    arch = "house_a"
                # Cohesive terracotta city palette with occasional warm ochre accent
                pal = "roof_ochre" if rng.random() < 0.18 else "roof_terracotta"
                var = int(rng.integers(0, 4))
                flip = bool(rng.random() < 0.5)
                smoke = bool(rng.random() < 0.25)
                spr = get_building_sprite(arch, target_w=w, roof_palette=pal, variant=var, flip=flip, smoke=smoke)
                cx_h = x0 + w / 2.0
                scene.add(yb, lambda dst, spr=spr, cx_h=cx_h, yb=yb: composite_bottom_center(dst, spr, cx_h, yb + 2, clip_x=(1, S - 1)))
                x += w + rng.uniform(0.8, 2.2) * k
            else:
                x += 2.5 * k
        y += row_h
        row += 1


def banner_tower(dst: np.ndarray, T, x: float, y: float, seed: int) -> None:
    """Square limestone keep tower rising above town roofs, bearing a pixel-centered royal-blue
    heraldic shield with a gold chevron and a centered flowing pennant."""
    k = T.k
    w = int(round(14.0 * k))
    h = int(round(38.0 * k))
    side_w = max(3, int(round(2.6 * k)))
    lw = w + side_w + int(round(18 * k))
    lh = h + int(round(22 * k))
    x0 = 4
    base_y = lh - 3
    loc = np.zeros((lh, lw, 4), dtype=np.uint8)

    # Front limestone masonry face matching the exact small-course ashlar of town walls
    front_m = rect_mask(lw, lh, x0, base_y - h, x0 + w - 1, base_y - 1)
    _paint_ashlar_into(loc, front_m, base_y - h + 2.0, seed=seed + 61, bh=4, bw=6)
    for qy in range(base_y - h + 2, base_y - 2, 8):
        ql = rect_mask(lw, lh, x0, qy, x0 + 2, qy + 3) & front_m
        qr = rect_mask(lw, lh, x0 + w - 3, qy + 4, x0 + w - 1, qy + 7) & front_m
        loc[ql, :3] = _WARM_RAMP[6]
        loc[qr, :3] = _WARM_RAMP[4]

    # Clearly darker shaded east side wall (3/4 depth) with a crisp 1px vertical corner edge
    side_m = poly_mask(
        lw,
        lh,
        [(x0 + w, base_y), (x0 + w, base_y - h), (x0 + w + side_w, base_y - h - 2 * k), (x0 + w + side_w, base_y - 2 * k)],
    )
    _paint_ashlar_into(loc, side_m, base_y - h, seed=seed + 63, bh=4, bw=5, shade_bias=-2.8)
    corner_edge = rect_mask(lw, lh, x0 + w, base_y - h, x0 + w, base_y - 1)
    loc[corner_edge, :3] = _OUTLINE
    loc[corner_edge, 3] = 255

    # Crenellated limestone top parapet
    top_bar = rect_mask(lw, lh, x0, base_y - h - 1, x0 + w + side_w, base_y - h + 1)
    loc[top_bar, :3] = _WARM_RAMP[7]
    loc[top_bar, 3] = 255
    for dx in np.arange(0, w + side_w, 2.7 * k):
        if int(dx / (2.7 * k)) % 2 == 0:
            m = rect_mask(lw, lh, x0 + dx, base_y - h - 3.2 * k, x0 + dx + 1.8 * k, base_y - h)
            loc[m, :3] = _WARM_RAMP[6] if dx < w else _WARM_RAMP[2]
            loc[m, 3] = 255

    # Heraldic blue & gold chevron shield — exact integer pixel symmetry on the front face!
    cx_s = x0 + (w - 1) / 2.0
    sw = max(10, int(round(w * 0.64)))
    if (w - sw) % 2 != 0:
        sw -= 1
    sx0 = x0 + (w - sw) // 2
    sx1 = sx0 + sw - 1
    sh = int(round(12.2 * k))
    st = int(round(base_y - h + 6.0 * k))
    shield_sh = poly_mask(
        lw,
        lh,
        [
            (sx0 + 1, st + 1),
            (sx1 + 1, st + 1),
            (sx1 + 1, st + sh * 0.56 + 1),
            (cx_s + 1, st + sh + 1),
            (sx0 + 1, st + sh * 0.56 + 1),
        ],
    ) & front_m
    loc[shield_sh, :3] = (loc[shield_sh, :3].astype(np.float32) * 0.58).astype(np.uint8)
    shield = poly_mask(
        lw,
        lh,
        [(sx0, st), (sx1, st), (sx1, st + sh * 0.56), (cx_s, st + sh), (sx0, st + sh * 0.56)],
    )
    inner = poly_mask(
        lw,
        lh,
        [
            (sx0 + 1.4, st + 1.4),
            (sx1 - 1.4, st + 1.4),
            (sx1 - 1.4, st + sh * 0.56),
            (cx_s, st + sh - 1.8),
            (sx0 + 1.4, st + sh * 0.56),
        ],
    )
    loc[shield, :3] = (214, 174, 62)
    loc[shield, 3] = 255
    loc[inner, :3] = (42, 76, 152)
    yy_l, xx_l = np.mgrid[0:lh, 0:lw]
    loc[inner & (xx_l < cx_s), :3] = (58, 98, 184)
    chev = line_mask(
        lw,
        lh,
        [(sx0 + 1.6, st + sh * 0.66), (cx_s, st + sh * 0.30), (sx1 - 1.6, st + sh * 0.66)],
        1.05 * k,
    ) & inner
    loc[chev, :3] = (242, 204, 86)

    # Centered flagpole & streaming pennant
    px = cx_s
    pole = rect_mask(lw, lh, px - 0.7, base_y - h - 16.5 * k, px + 0.7, base_y - h - 2.0 * k)
    loc[pole, :3] = BLD_PAL["timber"][2]
    loc[pole, 3] = 255
    finial = ellipse_mask(lw, lh, px, base_y - h - 17.0 * k, 1.2, 1.2)
    loc[finial, :3] = (242, 204, 86)
    loc[finial, 3] = 255

    fy = base_y - h - 15.8 * k
    flag = poly_mask(
        lw,
        lh,
        [
            (px + 0.8, fy),
            (px + 13.0 * k, fy + 1.8 * k),
            (px + 10.2 * k, fy + 3.4 * k),
            (px + 13.8 * k, fy + 5.0 * k),
            (px + 0.8, fy + 5.8 * k),
        ],
    )
    loc[flag, :3] = (52, 92, 176)
    loc[flag, 3] = 255
    stripe = flag & (yy_l >= fy + 2.4 * k) & (yy_l <= fy + 3.4 * k)
    loc[stripe, :3] = (242, 204, 86)

    loc = add_soft_outline(loc, _OUTLINE)
    ox = int(round(x - cx_s))
    oy = int(round(y - base_y))
    composite_rgba(dst, loc, ox, oy, clip_x=(1, T.S - 1))
