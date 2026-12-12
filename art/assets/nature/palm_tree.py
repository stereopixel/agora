"""Row 2, Asset 1: Tropical Palm Tree (calibrated from 40x matched-box micro-studies, native 69x97).

Every area calibrated directly against matched native-pixel boxes:
  - Area 1 (`area1_frond_40x.png`): Broad arching fronds with 2-3px vertical/angled sunlit
    chartreuse-gold leaflet strips, 1px dark-olive separation grooves, emerald-teal drooping tips,
    and cool ocean-teal curl-under shadow.
  - Area 3 (`area3_trunk_36x.png`): 10-11px wide smoothly-rolled plum-umber -> warm chestnut ->
    honey-ochre trunk (NO 5px flat black wall!), clearly visible up to y=31 under the crown hub,
    with 3 organic curved ring scars & warm cream belly flecks.
  - Area 4 (`area4_base_24x.png`): Slender dark-brown baby offshoot stems tucked under lush
    arching mini-fronds, 5 warm flaring roots, and a full velvety grass mound.
"""

from __future__ import annotations

import math
import numpy as np

from ._common import composite_over, resolve_scale
from ._craft import (
    CRAFT_PALETTES,
    hue_outline,
    paint_gnarled_branch,
    paint_root_tufts,
    paint_tufted_meadow,
    paint_wood_contour,
)

DEFAULT_SIZE = (69, 97)

# Dedicated palm-frond palette calibrated from `area1_frond_40x.png`
# (deep ocean-teal underside -> forest emerald -> rich olive -> sunlit chartreuse -> warm golden-cream)
_PALM_LEAF = np.array([
    [22, 44, 52],    # 0 deep ocean-teal curl-under shadow
    [32, 64, 70],    # 1 cool blue-teal underside
    [42, 84, 74],    # 2 dark forest-teal
    [54, 102, 70],   # 3 emerald leaf shade
    [72, 118, 66],   # 4 rich olive-emerald
    [98, 138, 62],   # 5 mid sunlit olive
    [130, 162, 66],  # 6 bright olive-green
    [164, 188, 76],  # 7 sunlit chartreuse
    [194, 208, 92],  # 8 warm golden-chartreuse
    [214, 222, 122], # 9 peak sunlit cream-gold sheen
], dtype=np.uint8)

# Smoothly rolled palm-bark ramp calibrated from `area3_trunk_36x.png`
# (no abrupt jump from tan to pitch black — smooth plum-umber -> chestnut -> honey-ochre -> cream fleck)
_PALM_BARK = np.array([
    [46, 34, 38],    # 0 deep plum-umber right rim / ring scar
    [62, 46, 46],    # 1 dark plum-brown crown shadow
    [82, 60, 52],    # 2 cool chestnut-umber
    [104, 76, 56],   # 3 warm mid-chestnut
    [130, 94, 62],   # 4 warm tan-chestnut
    [160, 118, 70],  # 5 sunlit honey-ochre
    [190, 150, 84],  # 6 bright warm ochre belly
    [218, 186, 112], # 7 peak cream-gold scar highlight
], dtype=np.uint8)


def _paint_palm_frond_v2(
    w: int,
    h: int,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    arch_y: float,
    width: float,
    s: float,
    sun_shift: float = 0.0,
    n_leaflets: int = 6,
    outline: bool = True,
) -> np.ndarray:
    """Calibrated against `area1_frond_40x.png`: broad arching palm frond with distinct 2-3px
    hanging leaflet strips, 1px dark-olive grooves, emerald-teal drooping tips, and ocean-teal curl."""
    rgba = np.zeros((h, w, 4), np.uint8)
    n_pal = len(_PALM_LEAF) - 1
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    mx = (x0 + x1) * 0.5
    my = (y0 + y1) * 0.5 - arch_y
    n_samp = max(36, int(round(math.hypot(x1 - x0, y1 - y0) * 1.8)))
    ts = np.linspace(0.0, 1.0, n_samp, dtype=np.float32)
    bx = (1 - ts) ** 2 * x0 + 2 * (1 - ts) * ts * mx + ts ** 2 * x1
    by = (1 - ts) ** 2 * y0 + 2 * (1 - ts) * ts * my + ts ** 2 * y1

    pad = width * 1.5 + 4.0 * s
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

    env = (np.maximum(0.0, np.sin(np.clip(best_t, 0.0, 1.0) * math.pi)) ** 0.52) * (1.0 - 0.10 * best_t)
    # Distinct hanging leaflet teeth along the underside
    l_wave = np.sin(best_t * math.pi * n_leaflets * 2.0)
    up_w = width * 0.36 * env
    dn_w = width * 1.05 * env * np.where(best_t > 0.14, 1.0 + 0.24 * l_wave, 1.0)

    inside = (best_d2 <= (width * 1.35) ** 2) & (best_v <= up_w) & (best_v >= -dn_w) & (best_t > 0.01) & (best_t < 0.99)
    if not inside.any():
        return rgba

    t_in = best_t[inside]
    v_in = best_v[inside]
    norm_up = np.clip(v_in / np.maximum(0.5, up_w[inside]), 0.0, 1.0)
    norm_dn = np.clip(-v_in / np.maximum(0.5, dn_w[inside]), 0.0, 1.0)

    # 1. Warm golden-chartreuse sunlit upper arch (peaks around t=0.25..0.60, cools toward tip & hub)
    arch_sun = np.exp(-(((t_in - 0.38) / 0.34) ** 2)) * 0.34
    hub_ao = np.clip((0.24 - t_in) / 0.24, 0.0, 1.0) * 0.48
    tip_cool = np.clip((t_in - 0.62) / 0.38, 0.0, 1.0) * 0.36

    # 2. 2-3px hanging leaflet ribbons separated by crisp 1px dark-olive grooves (`area1_frond_40x.png`)
    rib_phase = (t_in * n_leaflets * 1.05 - np.clip(-v_in, 0.0, 20.0 * s) / max(3.0, 10.5 * s)) % 1.0
    is_groove = (rib_phase < 0.22) & (v_in < 0.8 * s) & (t_in > 0.14) & (t_in < 0.92)
    is_ridge = (rib_phase >= 0.30) & (rib_phase < 0.70) & (v_in < 1.2 * s)

    lum = (
        0.46
        + arch_sun
        + 0.14 * norm_up
        - 0.34 * (norm_dn ** 1.15)
        - hub_ao
        - tip_cool
        + sun_shift
    )
    lum = np.where(is_groove, lum - 0.22, lum)
    lum = np.where(is_ridge, lum + 0.09, lum)
    # Cool ocean-teal curl-under shadow right along the bottom edge
    lum = np.where(norm_dn > 0.72, lum - 0.24, lum)

    ci = np.clip(np.round(lum * n_pal).astype(np.int32), 0, n_pal)
    patch = rgba[py0:py1, px0:px1]
    patch[inside, :3] = _PALM_LEAF[ci]
    patch[inside, 3] = 255

    if not outline:
        return rgba
    return hue_outline(rgba, top_col=(56, 76, 48), mid_col=(36, 58, 52), dark_col=(26, 46, 52), bot_col=(20, 36, 44))


def _paint_palm_trunk_v2(
    wood: np.ndarray,
    xx: np.ndarray,
    yy: np.ndarray,
    cx: float,
    y_top: float,
    y_bot: float,
    r_top: float,
    r_bot: float,
    s: float,
    ring_ys: list[float],
    lean_x: float = 0.0,
) -> None:
    """Smoothly rolled palm trunk calibrated pixel-by-pixel from `area3_trunk_36x.png`."""
    t = np.clip((yy - y_top) / max(1.0, y_bot - y_top), 0.0, 1.0)
    x_center = cx + lean_x * (1.0 - t) ** 1.5
    rad = r_top + (r_bot - r_top) * (t ** 1.55)
    # Gentle organic swell between rings
    bulge = 1.0 + 0.05 * np.sin(t * math.pi * (len(ring_ys) + 1) * 2.0)
    half_w = rad * bulge

    m = (yy >= y_top) & (yy <= y_bot) & (np.abs(xx - x_center) <= half_w)
    if not m.any():
        return

    u = np.clip((xx[m] - x_center[m]) / np.maximum(0.5, half_w[m]), -1.0, 1.0)
    ym = yy[m]
    tm = t[m]

    # Smooth cylindrical illumination peaking around u = -0.25 (left-front belly), rolling softly
    # to warm chestnut at u = +0.45 and plum-umber only at the far-right rim u > +0.75!
    belly = np.exp(-(((u + 0.22) / 0.56) ** 2))
    right_roll = np.clip((u - 0.15) / 0.85, 0.0, 1.0)
    left_rim = np.clip((-0.68 - u) / 0.32, 0.0, 1.0)
    crown_ao = np.clip((0.32 - tm) / 0.32, 0.0, 1.0) * 3.0
    bark_var = np.sin(u * 8.0 + ym * 0.7 / max(0.5, s)) * 0.25

    tone = 1.2 + 4.4 * belly - 1.6 * right_roll - 1.4 * left_rim - crown_ao + bark_var

    # Curved horizontal ring scars with 1px dark groove + warm cream-gold highlight directly below!
    for ry in ring_ys:
        # Slight downward dip across the center of the trunk
        dy = ym - (ry + 0.9 * s * (1.0 - u * u))
        in_scar = (np.abs(dy) <= 0.85 * s) & (u > -0.78) & (u < 0.82)
        in_lip = (dy > 0.85 * s) & (dy <= 2.4 * s) & (u > -0.58) & (u < 0.18)
        tone = np.where(in_scar, tone - 2.4, tone)
        tone = np.where(in_lip, tone + 1.35, tone)

    ci = np.clip(np.round(tone).astype(np.int32), 0, len(_PALM_BARK) - 1)
    wood[m, :3] = _PALM_BARK[ci]
    wood[m, 3] = 255


def draw(size: float | int | None = None, seed: int = 21, ground: bool = True, shadow: bool = True) -> np.ndarray:
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    cx, base_y = w * 0.49, h * 0.83

    # 1. Full velvety V-tuft isometric grass mound + stepped lavender shadow (`area4_base_24x.png`)
    res = paint_tufted_meadow(
        w, h, cx, base_y + 2.2 * s, 23.5 * s, 11.8 * s, s, rng, ground=ground, shadow=shadow, shadow_dx=10.8
    )

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    # 2. Back baby palm fronds (tucked behind the slender baby shoots at y = h*0.56..0.68)
    for x0, y0, x1, y1, arch, fw, ss in [
        (cx - 8.5 * s, h * 0.60, cx - 23.5 * s, h * 0.54, 4.2 * s, 4.8 * s, -0.06),
        (cx - 7.8 * s, h * 0.60, cx - 10.5 * s, h * 0.48, 3.0 * s, 4.2 * s, -0.04),
        (cx + 8.5 * s, h * 0.61, cx + 22.0 * s, h * 0.56, 3.8 * s, 4.5 * s, -0.08),
        (cx + 7.8 * s, h * 0.61, cx + 12.5 * s, h * 0.50, 2.8 * s, 4.0 * s, -0.06),
    ]:
        res = composite_over(res, _paint_palm_frond_v2(w, h, x0, y0, x1, y1, arch, fw, s, sun_shift=ss, n_leaflets=4))

    # 3. Smoothly rolled 10-11px main palm trunk + slender dark-brown baby shoots + 5 warm roots
    wood = np.zeros((h, w, 4), np.uint8)
    for rc in [
        [(cx - 3.0 * s, base_y - 3.6 * s, 3.4 * s), (cx - 9.8 * s, base_y + 0.5 * s, 2.3 * s), (cx - 14.5 * s, base_y + 1.8 * s, 1.0 * s)],
        [(cx - 1.5 * s, base_y - 2.6 * s, 3.3 * s), (cx - 5.2 * s, base_y + 2.6 * s, 2.3 * s), (cx - 8.2 * s, base_y + 5.8 * s, 1.0 * s)],
        [(cx + 0.2 * s, base_y - 2.2 * s, 3.2 * s), (cx + 0.2 * s, base_y + 3.2 * s, 2.2 * s), (cx + 0.0 * s, base_y + 6.6 * s, 1.0 * s)],
        [(cx + 2.2 * s, base_y - 2.4 * s, 3.2 * s), (cx + 5.6 * s, base_y + 2.4 * s, 2.2 * s), (cx + 8.2 * s, base_y + 5.2 * s, 1.0 * s)],
        [(cx + 3.4 * s, base_y - 3.0 * s, 3.0 * s), (cx + 9.0 * s, base_y + 1.2 * s, 2.1 * s), (cx + 13.0 * s, base_y + 2.4 * s, 1.0 * s)],
    ]:
        paint_gnarled_branch(wood, xx, yy, rc, s, rng, 0.92, 0.12, 0.15, knobby=0.10, dark_bias=0.05, fissure_w=0.60)

    # Slender dark-brown baby offshoot stems curving gently outward (`area4_base_24x.png`)
    _paint_palm_trunk_v2(
        wood, xx, yy, cx - 6.8 * s, h * 0.62, base_y - 2.0 * s, 1.9 * s, 2.6 * s, s, ring_ys=[h * 0.70], lean_x=-2.8 * s
    )
    _paint_palm_trunk_v2(
        wood, xx, yy, cx + 6.8 * s, h * 0.63, base_y - 2.0 * s, 1.8 * s, 2.5 * s, s, ring_ys=[h * 0.71], lean_x=2.6 * s
    )
    # Main 10-11px rolled palm trunk visible cleanly up to y = h*0.30 (`area3_trunk_36x.png`)
    _paint_palm_trunk_v2(
        wood, xx, yy, cx, h * 0.28, base_y, 4.4 * s, 5.6 * s, s,
        ring_ys=[h * 0.43, h * 0.54, h * 0.65, h * 0.75],
    )
    res = composite_over(res, paint_wood_contour(wood, max_y=base_y - 1.2 * s))

    # 4. Foreground baby palm fronds arching cleanly over the slender side shoots (`area4_base_24x.png`)
    for x0, y0, x1, y1, arch, fw, ss in [
        (cx - 8.8 * s, h * 0.60, cx - 25.5 * s, h * 0.68, 6.2 * s, 5.4 * s, 0.04),
        (cx - 8.2 * s, h * 0.60, cx - 18.5 * s, h * 0.74, 4.8 * s, 5.0 * s, 0.06),
        (cx + 8.6 * s, h * 0.61, cx + 23.5 * s, h * 0.68, 5.8 * s, 5.0 * s, 0.00),
        (cx + 8.0 * s, h * 0.61, cx + 16.5 * s, h * 0.74, 4.4 * s, 4.6 * s, 0.02),
    ]:
        res = composite_over(res, _paint_palm_frond_v2(w, h, x0, y0, x1, y1, arch, fw, s, sun_shift=ss, n_leaflets=5))

    # 5. Dark-teal crown hub + 8 calibrated sweeping palm fronds (positioned to expose upper trunk cleanly!)
    crown_y = h * 0.25
    hub = np.zeros((h, w, 4), np.uint8)
    hm = ((xx - cx) / (6.4 * s)) ** 2 + ((yy - crown_y) / (4.6 * s)) ** 2 <= 1.0
    hub[hm, :3] = _PALM_LEAF[0]
    hub[hm, 3] = 255
    res = composite_over(res, hub)

    fronds = [
        # Back-upper arched fronds curving gracefully up & horizontally outward (tropical umbrella arch!)
        (cx - 0.5 * s, crown_y, cx - 22.0 * s, h * 0.09, 10.2 * s, 7.2 * s, 0.06, 5),
        (cx + 0.5 * s, crown_y, cx + 23.0 * s, h * 0.10, 10.0 * s, 7.2 * s, 0.02, 5),
        # Mid-upper wide sweeping side fronds
        (cx - 1.0 * s, crown_y, cx - 29.0 * s, h * 0.18, 9.8 * s, 7.6 * s, 0.04, 5),
        (cx + 1.0 * s, crown_y, cx + 29.5 * s, h * 0.19, 9.6 * s, 7.6 * s, 0.00, 5),
        # Broad arching outer side fronds curving down
        (cx - 1.5 * s, crown_y + 0.5 * s, cx - 31.8 * s, h * 0.35, 12.2 * s, 8.6 * s, 0.06, 6),
        (cx + 1.5 * s, crown_y + 0.5 * s, cx + 32.0 * s, h * 0.37, 12.0 * s, 8.6 * s, 0.02, 6),
        # Prominent sunlit foreground drooping fronds sweeping down-left & down-right (leaving trunk visible!)
        (cx - 2.0 * s, crown_y + 0.5 * s, cx - 23.0 * s, h * 0.49, 10.5 * s, 9.2 * s, 0.14, 6),
        (cx + 2.0 * s, crown_y + 0.5 * s, cx + 19.5 * s, h * 0.50, 10.0 * s, 8.8 * s, 0.10, 6),
    ]
    for x0, y0, x1, y1, arch, fw, ss, nl in fronds:
        res = composite_over(res, _paint_palm_frond_v2(w, h, x0, y0, x1, y1, arch, fw, s, sun_shift=ss, n_leaflets=nl))

    # 6. Bright sunlit grass tufts climbing organically into the 5 root clefts (`area4_base_24x.png`)
    if ground:
        paint_root_tufts(
            res, cx, base_y,
            [(-11.0, 1.6, 5), (-7.2, 3.4, 6), (-3.2, 4.6, 6), (0.8, 5.2, 5), (4.8, 4.2, 6), (8.6, 2.6, 5)],
            s,
        )
    return res
