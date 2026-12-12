"""Shared pixel-art rendering primitives and calibrated palettes for the reusable nature asset library.

Every asset module in `art/assets/nature/` exports:
    DEFAULT_SIZE = (w, h)
    draw(size=None, seed=0, ground=True, shadow=True) -> np.ndarray  # RGBA uint8

`size` controls the output resolution cleanly:
  - None                 : native reference art-pixel size (e.g. 50x74 for a large tree)
  - float (e.g. 0.5, 1.5): scale multiplier relative to DEFAULT_SIZE
  - int (e.g. 48, 96)    : target height in art pixels (width scales proportionally)
"""

from __future__ import annotations

import math
import numpy as np


def _hex(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


PALETTES: dict[str, list[tuple[int, int, int]]] = {
    # Row 1: Oak (vibrant sunlit yellow-green tips, emerald mid, deep teal-navy shadows)
    "oak": [
        _hex("#16282b"),  # 0 outline / deepest crevice
        _hex("#1e4844"),  # 1 deep shadow teal-green
        _hex("#2d6f46"),  # 2 mid-dark forest green
        _hex("#4d983f"),  # 3 mid vibrant green
        _hex("#82be3f"),  # 4 bright sunlit lime
        _hex("#bad955"),  # 5 peak yellow-lime highlight
    ],
    # Row 1: Forest broadleaf (cooler deep emerald/blue-green with crisp mid-green stars)
    "forest": [
        _hex("#13242a"),
        _hex("#193e47"),
        _hex("#225c52"),
        _hex("#36814c"),
        _hex("#61a746"),
        _hex("#95c752"),
    ],
    # Row 1: Autumn maple/oak (warm sunlit gold top, amber/orange mid, deep rust underside)
    "autumn": [
        _hex("#3b1a18"),
        _hex("#6e2d24"),
        _hex("#a44b2b"),
        _hex("#cf742e"),
        _hex("#e8a33a"),
        _hex("#f4cc56"),
        _hex("#fce482"),
    ],
    # Row 1: Pine / spruce
    "pine": [
        _hex("#132527"),
        _hex("#1c403e"),
        _hex("#2a5f42"),
        _hex("#48823c"),
        _hex("#7ca93e"),
        _hex("#b5ce52"),
    ],
    # Row 1: Willow (bright sunlit chartreuse-olive crown & strands, deep cool-teal interior)
    "willow": [
        _hex("#182a27"),
        _hex("#22493d"),
        _hex("#3e6f3a"),
        _hex("#6c983c"),
        _hex("#9ec048"),
        _hex("#c9de64"),
    ],
    # Row 2: Palm
    "palm": [
        _hex("#152927"),
        _hex("#224c3e"),
        _hex("#36743e"),
        _hex("#5c9e40"),
        _hex("#90c448"),
        _hex("#c0df66"),
    ],
    # Row 2: Sakura
    "sakura": [
        _hex("#3d1d2c"),
        _hex("#7a3754"),
        _hex("#b0567a"),
        _hex("#d67da0"),
        _hex("#eda8c2"),
        _hex("#fae0ea"),
    ],
    # Row 2: Misty blue-spruce broadleaf
    "blue_leaf": [
        _hex("#152430"),
        _hex("#1f3f52"),
        _hex("#2d5e72"),
        _hex("#468292"),
        _hex("#6ea6b2"),
        _hex("#9cc8cf"),
    ],
    # Wood bark
    "bark": [
        _hex("#24171a"),
        _hex("#3a2422"),
        _hex("#56372a"),
        _hex("#7b5135"),
        _hex("#a07144"),
        _hex("#c4985c"),
    ],
    "bark_warm": [
        _hex("#241918"),
        _hex("#3e2b22"),
        _hex("#5e432c"),
        _hex("#846239"),
        _hex("#b08c4c"),
        _hex("#d4b468"),
    ],
    "cut_wood": [
        _hex("#38231a"),
        _hex("#664228"),
        _hex("#94663c"),
        _hex("#bd8d56"),
        _hex("#dab276"),
        _hex("#eed29a"),
    ],
    "grass": [
        _hex("#234836"),
        _hex("#376a39"),
        _hex("#548f3c"),
        _hex("#7db342"),
        _hex("#a8d054"),
    ],
    "rock": [
        _hex("#25272d"),
        _hex("#454a54"),
        _hex("#606772"),
        _hex("#82888d"),
        _hex("#a6a89e"),
        _hex("#c8c5b0"),
        _hex("#e4dfc6"),
    ],
    "apple": [_hex("#5a1816"), _hex("#a6281c"), _hex("#de4424"), _hex("#f67c3c"), _hex("#ffd28a")],
    "blossom_w": [_hex("#8c8e7c"), _hex("#c6cbb8"), _hex("#edf0e2"), _hex("#ffffff")],
    "flower_pink": [_hex("#7c2e48"), _hex("#c85a7c"), _hex("#f29cb8"), _hex("#ffe0ec")],
    "flower_orange": [_hex("#7a2c14"), _hex("#c8541c"), _hex("#f28824"), _hex("#ffc84a")],
    "flower_blue": [_hex("#263464"), _hex("#4664a8"), _hex("#769ce0"), _hex("#bdd6ff")],
    "flower_purple": [_hex("#322258"), _hex("#5c4296"), _hex("#886cc8"), _hex("#c0a8f2")],
    "flower_yellow": [_hex("#9a6a18"), _hex("#d8a428"), _hex("#f6d248"), _hex("#fff09a")],
    "dirt": [_hex("#4e3a28"), _hex("#74583c"), _hex("#987852"), _hex("#b8986c"), _hex("#d2b68a")],
    "shroom_red": [_hex("#3d1618"), _hex("#8c2420"), _hex("#c83828"), _hex("#e85838"), _hex("#f6ece0")],
    "shroom_tan": [_hex("#382820"), _hex("#6c5240"), _hex("#9c7e62"), _hex("#c8ac8a"), _hex("#e6d2b6")],
}


def resolve_scale(default_size: tuple[int, int], size: float | int | None) -> tuple[int, int, float]:
    dw, dh = default_size
    if size is None or isinstance(size, bool):
        return dw, dh, 1.0
    if isinstance(size, int) and size >= 8:
        s = size / dh
        return max(8, round(dw * s)), max(8, size), s
    s = float(size)
    return max(8, round(dw * s)), max(8, round(dh * s)), s


class Sprite:
    """Crisp pixel-art sprite buffer with per-object selective hue-matched outlines."""

    def __init__(self, w: int, h: int):
        self.w = w
        self.h = h
        self.rgb = np.zeros((h, w, 3), np.uint8)
        self.a = np.zeros((h, w), np.uint8)
        self.grp = np.zeros((h, w), np.int16)
        self.out_rgb: dict[int, tuple[int, int, int]] = {}
        self.yy, self.xx = np.mgrid[0:h, 0:w].astype(np.float32)

    def set_px(self, x: int, y: int, rgb: tuple[int, int, int], grp: int = 0, alpha: int = 255):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rgb[y, x] = rgb
            self.a[y, x] = alpha
            if grp >= 0:
                self.grp[y, x] = grp

    def fill_mask(self, mask: np.ndarray, rgb: tuple[int, int, int], grp: int = -1, alpha: int = 255):
        if not mask.any():
            return
        self.rgb[mask] = rgb
        self.a[mask] = alpha
        if grp >= 0:
            self.grp[mask] = grp

    def ellipse(self, cx: float, cy: float, rx: float, ry: float) -> np.ndarray:
        rx = max(0.5, rx)
        ry = max(0.5, ry)
        return ((self.xx - cx) / rx) ** 2 + ((self.yy - cy) / ry) ** 2 <= 1.0

    def line_mask(self, pts: list[tuple[float, float]], r: float) -> np.ndarray:
        r2 = max(0.5, r) ** 2
        m = np.zeros((self.h, self.w), bool)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = x1 - x0, y1 - y0
            l2 = dx * dx + dy * dy
            t = np.zeros_like(self.xx) if l2 < 1e-6 else np.clip(((self.xx - x0) * dx + (self.yy - y0) * dy) / l2, 0.0, 1.0)
            px = x0 + t * dx
            py = y0 + t * dy
            m |= (self.xx - px) ** 2 + (self.yy - py) ** 2 <= r2
        return m

    def poly(self, pts: list[tuple[float, float]]) -> np.ndarray:
        n = len(pts)
        inside = np.zeros((self.h, self.w), bool)
        x, y = self.xx + 0.5, self.yy + 0.5
        for i in range(n):
            x0, y0 = pts[i]
            x1, y1 = pts[(i + 1) % n]
            cond = (y0 > y) != (y1 > y)
            xint = x0 + (y - y0) * (x1 - x0) / np.where(np.abs(y1 - y0) < 1e-6, 1e-6, y1 - y0)
            inside ^= cond & (x < xint)
        return inside

    def apply_outlines(self) -> np.ndarray:
        """Return final RGBA image with 1px selective hue-matched outline around each group > 0."""
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[..., :3] = self.rgb
        out[..., 3] = self.a

        solid = self.grp > 0
        if not solid.any():
            return out

        pad_g = np.pad(self.grp, 1)
        up_g = pad_g[:-2, 1:-1]
        dn_g = pad_g[2:, 1:-1]
        lt_g = pad_g[1:-1, :-2]
        rt_g = pad_g[1:-1, 2:]

        border = (~solid) & ((up_g > 0) | (dn_g > 0) | (lt_g > 0) | (rt_g > 0))
        ys, xs = np.nonzero(border)
        for y, x in zip(ys, xs):
            g = 0
            for ng in (up_g[y, x], lt_g[y, x], rt_g[y, x], dn_g[y, x]):
                if ng > 0:
                    g = int(ng)
                    break
            out[y, x, :3] = self.out_rgb.get(g, (24, 34, 34))
            out[y, x, 3] = 255
        return out


def composite_over(dst: np.ndarray, src: np.ndarray, x: int = 0, y: int = 0) -> np.ndarray:
    H, W = dst.shape[:2]
    h, w = src.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return dst
    sx0, sy0 = x0 - x, y0 - y
    s = src[sy0 : sy0 + (y1 - y0), sx0 : sx0 + (x1 - x0)].astype(np.float32)
    d = dst[y0:y1, x0:x1].astype(np.float32)
    sa = s[..., 3:4] / 255.0
    da = d[..., 3:4] / 255.0
    oa = sa + da * (1.0 - sa)
    safe = np.where(oa > 1e-5, oa, 1.0)
    orgb = (s[..., :3] * sa + d[..., :3] * da * (1.0 - sa)) / safe
    dst[y0:y1, x0:x1, :3] = np.clip(orgb, 0, 255).astype(np.uint8)
    dst[y0:y1, x0:x1, 3] = np.clip(oa[..., 0] * 255.0, 0, 255).astype(np.uint8)
    return dst


def draw_shadow_and_grass(
    w: int,
    h: int,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    rng: np.random.Generator,
    ground: bool = True,
    shadow: bool = True,
    shadow_dx: float = 8.0,
    shadow_rx_scale: float = 0.92,
) -> np.ndarray:
    """Draw the fuller isometric diamond tufted grass base (outline-free) + cool lavender cast shadow."""
    out = np.zeros((h, w, 4), np.uint8)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    pal = PALETTES["grass"]

    if shadow:
        scx = cx + shadow_dx
        scy = cy + ry * 0.05
        srx = max(2.0, rx * shadow_rx_scale)
        sry = max(1.5, ry * 0.85)
        d = np.abs(xx - scx) / srx + np.abs(yy - scy) / sry
        jitter = rng.uniform(-0.14, 0.16, (h, w))
        sm = (d + jitter) <= 1.0
        out[sm, 0] = 178
        out[sm, 1] = 180
        out[sm, 2] = 196
        out[sm, 3] = 155

    if ground:
        dx = np.abs(xx - cx) / max(2.0, rx)
        dy = np.abs(yy - cy) / max(1.5, ry)
        diamond = dx + dy
        edge_jit = rng.uniform(-0.18, 0.22, (h, w))
        gm = (diamond + edge_jit) <= 1.05
        ys, xs = np.nonzero(gm)
        for y, x in zip(ys, xs):
            dist_center = math.hypot((x - cx) / max(1.0, rx), (y - cy) / max(1.0, ry))
            sun = 0.62 - 0.18 * ((x - cx) / max(1.0, rx)) + 0.14 * ((y - cy) / max(1.0, ry))
            if dist_center < 0.52:
                sun -= 0.34
            sun += rng.uniform(-0.15, 0.15)
            idx = int(np.clip(round(sun * (len(pal) - 1)), 0, len(pal) - 1))
            out[y, x, :3] = pal[idx]
            out[y, x, 3] = 255
        # Crisp upward grass tufts around the roots
        n_blades = max(8, int(rx * 1.4))
        for _ in range(n_blades):
            bx = int(round(cx + rng.uniform(-rx * 0.72, rx * 0.72)))
            by = int(round(cy + rng.uniform(-ry * 0.55, ry * 0.62)))
            if 1 <= bx < w - 1 and 2 <= by < h - 1:
                out[by, bx, :3] = pal[3]
                out[by, bx, 3] = 255
                if rng.random() < 0.65:
                    out[by - 1, bx, :3] = pal[4]
                    out[by - 1, bx, 3] = 255
    return out


def paint_bark_trunk(
    sp: Sprite,
    spine: list[tuple[float, float, float]],
    pal_name: str = "bark",
    grp: int = 2,
    rng: np.random.Generator | None = None,
    roots: list[tuple[float, float, float]] | None = None,
    canopy_shadow_y: float | None = None,
):
    """Paint a tapered, grooved trunk with flared roots and rich under-canopy neck shadow."""
    pal = PALETTES[pal_name]
    sp.out_rgb[grp] = pal[0]
    rng = rng or np.random.default_rng(1)

    mask = np.zeros((sp.h, sp.w), bool)
    side_u = np.zeros((sp.h, sp.w), np.float32)
    has_main = np.zeros((sp.h, sp.w), bool)

    for (x0, y0, r0), (x1, y1, r1) in zip(spine, spine[1:]):
        steps = max(2, int(math.hypot(x1 - x0, y1 - y0) * 2.5))
        for i in range(steps + 1):
            t = i / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t
            r = max(0.8, r0 + (r1 - r0) * t)
            m = ((sp.xx - x) ** 2 + (sp.yy - y) ** 2) <= r * r
            mask |= m
            has_main |= m
            u = (sp.xx - x) / max(1.0, r)
            side_u = np.where(m, u, side_u)

    if roots:
        bx, by, _ = spine[-1]
        for rx0, ry0, rrad in roots:
            steps = max(2, int(math.hypot(rx0 - bx, ry0 - by) * 2.5))
            for i in range(steps + 1):
                t = i / steps
                x = bx + (rx0 - bx) * t
                y = by + (ry0 - by) * t
                r = max(0.65, rrad * (1.0 - 0.55 * t))
                m = ((sp.xx - x) ** 2 + (sp.yy - y) ** 2) <= r * r
                mask |= m
                side_u = np.where(m & ~has_main, (sp.xx - x) / max(1.0, r) - 0.1, side_u)

    if not mask.any():
        return

    # Crisp bark ridges + sunlit highlight streak on left-center
    grooves = np.sin(sp.xx * 2.1 + np.sin(sp.yy * 0.25) * 1.1) * 0.22
    noise = rng.uniform(-0.07, 0.07, (sp.h, sp.w))
    lit = 0.58 - 0.36 * side_u + grooves + noise
    if canopy_shadow_y is not None:
        depth = np.clip((canopy_shadow_y - sp.yy) / max(3.5, 6.0), 0.0, 1.0)
        lit -= 0.55 * depth

    ys, xs = np.nonzero(mask)
    for y, x in zip(ys, xs):
        idx = int(np.clip(round(1 + lit[y, x] * (len(pal) - 2)), 1, len(pal) - 1))
        sp.set_px(int(x), int(y), pal[idx], grp=grp)


def paint_leaf_rosette(
    sp: Sprite,
    cx: float,
    cy: float,
    r: float,
    pal: list[tuple[int, int, int]],
    tone: float,
    grp: int,
    rng: np.random.Generator,
):
    """Paint one crisp 5-petal star leaf spray with dark underside pocket and bright sunlit tips."""
    n_max = len(pal) - 1
    # 1. Crisp dark crevice directly beneath the rosette
    sh_idx = max(0, min(n_max, int(round(tone - 2.0))))
    sh_m = sp.ellipse(cx + r * 0.12, cy + r * 0.68, max(0.8, r * 0.88), max(0.7, r * 0.50))
    sp.fill_mask(sh_m, pal[sh_idx], grp=grp)

    # 2. Mid-tone base
    mid_idx = max(1, min(n_max, int(round(tone - 0.35))))
    sp.fill_mask(sp.ellipse(cx, cy, max(0.8, r * 0.72), max(0.7, r * 0.62)), pal[mid_idx], grp=grp)

    # 3. 5 distinct radiating leaf blades (starburst silhouette)
    hi_idx = max(1, min(n_max, int(round(tone + 0.85))))
    pk_idx = max(1, min(n_max, int(round(tone + 1.45))))
    a0 = rng.uniform(-0.25, 0.25)
    for k in range(5):
        ang = a0 + (2 * math.pi * k) / 5.0 - math.pi / 2.0
        px = cx + math.cos(ang) * r * 0.85
        py = cy + math.sin(ang) * r * 0.74
        # Pointed little leaf blade
        pm = sp.line_mask([(cx, cy), (px, py)], max(0.55, r * 0.26))
        lit_petal = math.sin(ang) < 0.25
        sp.fill_mask(pm, pal[hi_idx if lit_petal else mid_idx], grp=grp)
        # Bright tip pixel on upper sunlit leaves
        if lit_petal and tone >= n_max - 2.6:
            sp.fill_mask(sp.ellipse(px, py, max(0.5, r * 0.24), max(0.5, r * 0.24)), pal[pk_idx], grp=grp)


def paint_foliage_mass(
    sp: Sprite,
    lobes: list[tuple[float, float, float, float]],
    pal_name: str,
    grp: int,
    scale: float,
    rng: np.random.Generator,
    sun_bias: float = 0.0,
    density: float = 1.0,
    flat_pads: bool = False,
):
    """Two-scale volumetric broadleaf crown:
    1. Builds scalloped leafy silhouette in deep shadow.
    2. Paints bold 3D sub-clump puffs with dark shadow troughs between them.
    3. Stamps crisp 5-petal star leaf sprays across the sunlit faces of each puff.
    """
    pal = PALETTES[pal_name]
    sp.out_rgb[grp] = pal[0]
    n_max = len(pal) - 1

    # Compute scalloped silhouette mask (lobes + bumpy perimeter tufts)
    mask = np.zeros((sp.h, sp.w), bool)
    for cx, cy, rx, ry in lobes:
        mask |= sp.ellipse(cx, cy, rx, ry)
        n_b = max(7, int((rx + ry) * 0.75))
        for i in range(n_b):
            ang = (2 * math.pi * i) / n_b + rng.uniform(-0.18, 0.18)
            bx = cx + math.cos(ang) * rx * rng.uniform(0.80, 1.02)
            by = cy + math.sin(ang) * ry * rng.uniform(0.80, 1.02)
            br = max(1.1, 2.3 * scale * rng.uniform(0.75, 1.15))
            mask |= sp.ellipse(bx, by, br, br * 0.9)
    if not mask.any():
        return

    ys_m, xs_m = np.nonzero(mask)
    min_y, max_y = float(ys_m.min()), float(ys_m.max())
    min_x, max_x = float(xs_m.min()), float(xs_m.max())
    span_y = max(1.0, max_y - min_y)
    span_x = max(1.0, max_x - min_x)

    # Pass 1: Deep shadow silhouette base
    sp.fill_mask(mask, pal[1], grp=grp)

    # Pass 2: Bold 3D bough puffs (large clumps with deep shadow troughs beneath them!)
    puff_step = max(3.5, 8.2 * scale / math.sqrt(max(0.5, density)))
    puffs = []
    row_i = 0
    y = min_y + puff_step * 0.35
    while y <= max_y - puff_step * 0.15:
        x = min_x + ((puff_step * 0.5) if (row_i % 2 == 1) else 0.0)
        while x <= max_x:
            jx = x + rng.uniform(-0.28, 0.28) * puff_step
            jy = y + rng.uniform(-0.28, 0.28) * puff_step
            ix = int(np.clip(round(jx), 0, sp.w - 1))
            iy = int(np.clip(round(jy), 0, sp.h - 1))
            if mask[iy, ix]:
                gy = 1.0 - (jy - min_y) / span_y
                gx = 1.0 - (jx - min_x) / span_x
                if flat_pads:
                    lit = 0.72 * gy + 0.14 * gx + 0.12 + sun_bias + rng.uniform(-0.08, 0.08)
                else:
                    lit = 0.62 * gy + 0.18 * gx + 0.14 + sun_bias + rng.uniform(-0.10, 0.10)
                tone = 1.4 + np.clip(lit, 0.0, 1.0) * (n_max - 1.65)
                pr = max(2.2, 4.8 * scale * rng.uniform(0.85, 1.18))
                puffs.append((jy, jx, pr, tone))
            x += puff_step
        y += puff_step * 0.82
        row_i += 1

    # Paint puffs bottom-to-top: deep shadow trough under each puff, then mid-tone dome, then rosette star!
    puffs.sort(key=lambda p: (-p[0], p[3]))
    for jy, jx, pr, tone in puffs:
        # Shadow trough under this puff (creates real 3D separation between foliage clouds)
        trough_idx = max(0, min(n_max, int(round(tone - 2.1))))
        sp.fill_mask(sp.ellipse(jx + pr * 0.12, jy + pr * 0.42, pr * 0.96, pr * 0.72) & mask, pal[trough_idx], grp=grp)
        # Main puff body
        body_idx = max(1, min(n_max, int(round(tone - 0.5))))
        sp.fill_mask(sp.ellipse(jx, jy, pr * 0.92, pr * 0.78) & mask, pal[body_idx], grp=grp)
        # Crisp 5-petal star leaf spray on the sunlit upper-left face of the puff
        paint_leaf_rosette(sp, jx - pr * 0.12, jy - pr * 0.18, pr * 0.66, pal, tone + 0.15, grp, rng)
        # Secondary smaller star spray on larger puffs
        if pr > 3.2 * scale:
            paint_leaf_rosette(
                sp,
                jx + pr * 0.34,
                jy + pr * 0.10,
                pr * 0.46,
                pal,
                tone - 0.35,
                grp,
                rng,
            )


def add_foreground_grass(
    img: np.ndarray,
    cx: float,
    base_y: float,
    rx: float,
    scale: float,
    rng: np.random.Generator,
    ground: bool = True,
) -> np.ndarray:
    """Paint a few crisp sunlit grass blades overlapping the very bottom of the roots/trunk."""
    if not ground:
        return img
    pal = PALETTES["grass"]
    h, w = img.shape[:2]
    n = max(6, int(10 * scale))
    for _ in range(n):
        gx = int(round(cx + rng.uniform(-rx * 0.65, rx * 0.65)))
        gy = int(round(base_y + rng.uniform(0.5, 4.0) * scale))
        if 1 <= gx < w - 1 and 2 <= gy < h - 1:
            img[gy, gx, :3] = pal[2]
            img[gy, gx, 3] = 255
            img[gy - 1, gx, :3] = pal[3 if rng.random() < 0.5 else 4]
            img[gy - 1, gx, 3] = 255
    return img


def paint_fern_blades(
    sp: Sprite,
    cx: float,
    cy: float,
    blades: list[tuple[float, float, float, float, float]],
    pal_name: str = "oak",
    grp: int = 1,
    s: float = 1.0,
):
    """Paint radiating arched grass/fern blades with crisp dark separation between blades."""
    pal = PALETTES[pal_name]
    sp.out_rgb[grp] = pal[0]
    for dx, dy, arch, bw, tone in blades:
        length = math.hypot(dx, dy)
        steps = max(4, int(length * 2.2))
        # Dark separation edge behind each blade so overlapping leaves read crisply
        for i in range(steps + 1):
            t = i / steps
            px = cx + dx * t
            py = cy + dy * t - math.sin(t * math.pi) * arch
            r = max(0.6, bw * (1.0 - 0.62 * t) + 0.55 * s)
            sp.fill_mask(sp.ellipse(px + 0.25 * s, py + 0.55 * s, r, r * 0.85), pal[1], grp=grp)
        # Lit blade body with bright sunlit upper edge
        for i in range(steps + 1):
            t = i / steps
            px = cx + dx * t
            py = cy + dy * t - math.sin(t * math.pi) * arch
            r = max(0.45, bw * (1.0 - 0.65 * t))
            t_lit = tone - 1.2 * (1.0 - t) + 0.65 * t
            idx = max(1, min(len(pal) - 1, int(round(t_lit))))
            sp.fill_mask(sp.ellipse(px, py - 0.15 * s, r, r * 0.72), pal[idx], grp=grp)


def paint_flower_dot(sp: Sprite, x: float, y: float, pal_name: str, r: float, grp: int = 1, center_pal: str | None = None):
    pal = PALETTES[pal_name]
    sp.fill_mask(sp.ellipse(x, y, max(0.7, r), max(0.65, r * 0.85)), pal[2], grp=grp)
    sp.fill_mask(sp.ellipse(x - r * 0.2, y - r * 0.2, max(0.45, r * 0.55), max(0.45, r * 0.5)), pal[3], grp=grp)
    if center_pal:
        cp = PALETTES[center_pal]
        sp.set_px(int(round(x)), int(round(y)), cp[2], grp=grp)


def paint_faceted_boulder(
    sp: Sprite,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    s: float,
    rng: np.random.Generator,
    grp: int = 3,
):
    """Paint a crisp multi-plane faceted granite boulder matching Row 5 of the reference:
    flat warm-lit top plane, 1px bright highlight ridge, warm-grey left plane, cool shadow right plane,
    and vertical crack crevices."""
    pal = PALETTES["rock"]
    sp.out_rgb[grp] = pal[0]

    # Angular polygonal boulder silhouette (7 vertices)
    pts = [
        (cx - rx * 0.85, cy + ry * 0.68),
        (cx - rx * 0.96, cy - ry * 0.05),
        (cx - rx * 0.52, cy - ry * 0.82),
        (cx + rx * 0.12, cy - ry * 0.98),
        (cx + rx * 0.74, cy - ry * 0.55),
        (cx + rx * 0.96, cy + ry * 0.22),
        (cx + rx * 0.68, cy + ry * 0.82),
        (cx - rx * 0.22, cy + ry * 0.88),
    ]
    # Add small deterministic vertex jitter
    jpts = [(x + rng.uniform(-0.8, 0.8) * s, y + rng.uniform(-0.6, 0.6) * s) for x, y in pts]
    body = sp.poly(jpts)
    if not body.any():
        return

    # Plane split coordinates: compact sunlit top cap (~28%), tall vertical front/side planes (~72%)
    ridge_x = cx + rng.uniform(-0.06, 0.16) * rx
    top_y = cy - ry * 0.50

    # Dark outer crease around this boulder so stacked sub-boulders separate cleanly!
    crease = sp.poly([(cx + (x - cx) * 1.08, cy + (y - cy) * 1.07) for x, y in jpts])
    sp.fill_mask(crease & ~body & (sp.grp == grp), pal[1], grp=grp)

    # Fill right cool-shadow plane (tone 2), left warm-mid plane (tone 3/4), and compact flat top plane (tone 5)
    sp.fill_mask(body, pal[2], grp=grp)
    left_face = body & (sp.xx < ridge_x + (sp.yy - top_y) * 0.14)
    sp.fill_mask(left_face, pal[3], grp=grp)
    left_lit = left_face & (sp.xx < cx - rx * 0.28) & (sp.yy < cy + ry * 0.20)
    sp.fill_mask(left_lit, pal[4], grp=grp)

    top_plane = body & (sp.yy < top_y + np.abs(sp.xx - ridge_x) * 0.22)
    sp.fill_mask(top_plane, pal[5], grp=grp)

    # Subtle stone texture speckles
    ys, xs = np.nonzero(body)
    for y, x in zip(ys, xs):
        if rng.random() < 0.09:
            cur = tuple(int(v) for v in sp.rgb[y, x])
            idx = pal.index(cur) if cur in pal else 3
            sp.set_px(int(x), int(y), pal[max(1, min(6, idx + (1 if rng.random() < 0.45 else -1)))], grp=grp)

    # Crisp 1px bright highlight ridge along the top-front bevel & vertical spine
    ridge_line = sp.line_mask(
        [(cx - rx * 0.50, top_y - ry * 0.12), (ridge_x, top_y + ry * 0.14), (cx + rx * 0.58, top_y - ry * 0.18)],
        max(0.55, 0.65 * s),
    ) & body
    sp.fill_mask(ridge_line, pal[6], grp=grp)
    spine_line = sp.line_mask([(ridge_x, top_y + ry * 0.14), (ridge_x + rx * 0.06, cy + ry * 0.65)], max(0.5, 0.6 * s)) & body
    sp.fill_mask(spine_line, pal[5], grp=grp)

    # Dark crevice crack on lower-right shadow face
    crack = sp.line_mask(
        [(ridge_x + rx * 0.28, top_y + ry * 0.25), (ridge_x + rx * 0.22, cy + ry * 0.72)],
        max(0.5, 0.55 * s),
    ) & body
    sp.fill_mask(crack, pal[1], grp=grp)

    # Dark ground-contact occlusion at bottom edge
    bot = body & (sp.yy > cy + ry * 0.62)
    sp.fill_mask(bot, pal[1], grp=grp)
