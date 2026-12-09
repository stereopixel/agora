"""Nature painters for the pixel kit: leaf canopies, trunks, grass, dirt, stones, moss, ferns.

Each takes a Canvas and paints into it with tones, so later light passes (shadows, shafts) still apply. The look
these aim for: foliage built from overlapping clumps, each lit from the upper left with a bright rim and a dark
underside, so the canopy reads as layered masses; bark with vertical grain; moss sitting on top surfaces and
dripping; grass with tufts and the odd flower.
"""
import math

import numpy as np
from scipy import ndimage

from canvas import hash01, value_noise


def rng(seed):
    return np.random.default_rng(seed)


def leafy_disc(cv, cx, cy, r, seed, rough=0.22, bites=7):
    """A clump outline: a circle with a lobed, leaf-bitten edge."""
    dx, dy = cv.xx - cx, cv.yy - cy
    th = np.arctan2(dy, dx)
    rr = rng(seed)
    edge = np.zeros_like(th)
    for k in (3, 5, 7, 11):
        edge += rr.uniform(-1, 1) * np.sin(k * th + rr.uniform(0, 6.28)) / k * 2.2
    m = np.hypot(dx, dy * 1.08) <= r * (1 + rough * edge)
    for _ in range(bites):
        a = rr.uniform(0, 2 * math.pi)
        br = r * rr.uniform(0.12, 0.22)
        bx, by = cx + math.cos(a) * r * 0.98, cy + math.sin(a) * r * 0.98
        if rr.random() < 0.55:
            m |= cv.circle(bx, by, br)  # a leaf sticking out
        else:
            m &= ~cv.circle(bx + math.cos(a) * br * 0.5, by + math.sin(a) * br * 0.5, br)
    return m


def leaflets(cv, m, size, seed, jitter=0.8):
    """Per-pixel light from a carpet of tiny leaves over `m`: each leaf a little dome lit from the upper left,
    so foliage gets the scaled, clustered texture of painted pixel art rather than smooth noise."""
    from scipy.spatial import cKDTree

    ys, xs = np.nonzero(m)
    if not len(ys):
        return np.zeros(m.shape, np.float32)
    rr = rng(seed)
    x0, x1, y0, y1 = xs.min() - size, xs.max() + size, ys.min() - size, ys.max() + size
    gx, gy = np.meshgrid(np.arange(x0, x1, size), np.arange(y0, y1, size * 0.8))
    gx = gx + (np.arange(gx.shape[0])[:, None] % 2) * size * 0.5
    pts = np.stack([gx.ravel(), gy.ravel()], -1).astype(np.float32)
    pts += rr.uniform(-jitter, jitter, pts.shape) * size * 0.5
    tree = cKDTree(pts)
    q = np.stack([xs + 0.5, ys + 0.5], -1)
    d, i = tree.query(q)
    dx = (q[:, 0] - pts[i, 0]) / size
    dy = (q[:, 1] - pts[i, 1]) / size
    nz = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0.05, 1))
    n = np.stack([dx * 1.6, dy * 1.6, nz], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    from canvas import LIGHT

    v = np.clip(n @ LIGHT, 0, 1)
    out = np.zeros(m.shape, np.float32)
    out[ys, xs] = v
    return out


def rim_edges(m):
    """Edge pixels of a mask on its lit (upper-left) and shadow (lower-right) sides."""
    up = np.roll(m, 1, 0)
    left = np.roll(m, 1, 1)
    down = np.roll(m, -1, 0)
    right = np.roll(m, -1, 1)
    lit = m & (~up | ~left)
    dark = m & (~down | ~right)
    return lit & ~dark, dark


def canopy(cv, cx, cy, rx, ry, seed, ramp="leaf", clump=None, count=None, sparkle=0.5, shade_lo=0.5, leaf=2.6, under=None, tone=0.0):
    """A tree crown of overlapping clumps, back to front (top to bottom), each a lit dome carpeted with leaflets,
    with a bright rim on its lit side and a dark line where it overlaps what is behind. Returns the crown mask."""
    rr = rng(seed)
    clump = clump or max(4.0, min(rx, ry) * 0.42)
    count = count or int(max(6, (rx * ry) / (clump * clump) * 2.2))
    pts = []
    for _ in range(count):
        a, d = rr.uniform(0, 2 * math.pi), math.sqrt(rr.uniform(0, 1))
        pts.append((cx + math.cos(a) * d * (rx - clump * 0.6), cy + math.sin(a) * d * (ry - clump * 0.6), clump * rr.uniform(0.75, 1.2)))
    pts.sort(key=lambda p: p[1] + 0.35 * p[0])  # light comes from the upper left: those clumps sit behind
    R = cv.ramps[ramp]
    n = len(R)
    crown = np.zeros((cv.h, cv.w), bool)
    gx = (cv.xx - cx) / rx
    gy = (cv.yy - cy) / ry
    big = np.clip(0.62 - 0.3 * gx - 0.42 * gy, 0, 1)
    leaves = leaflets(cv, cv.ellipse(cx, cy, rx * 1.25, ry * 1.25), leaf, seed + 77)
    for i, (px, py, pr) in enumerate(pts):
        m = leafy_disc(cv, px, py, pr, seed * 131 + i)
        L = cv.dome(m, radius=pr * 0.75, ambient=0.05)
        L = 0.42 * L + 0.33 * big + 0.25 * leaves
        L = np.clip((L - 0.18) * 1.45, 0, 1)
        cv.fill(m, ramp, light=L, lo=shade_lo, hi=n - 1.5 + tone, dither=0.35)
        lit, dark = rim_edges(m)
        behind = crown & ~m
        # dark contact line: this clump's lower-right edge, and the pixels just past it on clumps behind
        cv.shift(dark, -1.2)
        past = (np.roll(dark, 1, 0) | np.roll(dark, 1, 1)) & behind
        cv.shift(past, -1.6)
        cv.shift(lit & (L > 0.35), 0.9)
        crown |= m
    h = hash01(cv.xx.astype(int), cv.yy.astype(int), seed)
    lit = crown & (cv.val > n - 2.4) & (h < 0.06 * sparkle)
    cv.val[lit] = n - 1
    cv.dith[lit] = 0
    if under is not None:
        cv.shift(crown & (cv.yy > cy + ry * 0.45), -0.8, dither=0.6)
    return crown


def trunk(cv, x, top, bottom, r_top, r_bot, seed, ramp="bark", roots=3, moss=0.5):
    """A tapered trunk with flared roots and vertical grain; moss on the lit side."""
    rr = rng(seed)
    t = np.clip((cv.yy - top) / max(bottom - top, 1), 0, 1)
    r = r_top + (r_bot - r_top) * t ** 1.6
    sway = np.sin(t * 2.4 + seed) * 1.2
    m = (np.abs(cv.xx - x - sway) <= r) & (cv.yy >= top) & (cv.yy <= bottom)
    for k in range(roots):
        side = -1 if k % 2 == 0 else 1
        spread = r_bot * rr.uniform(1.3, 2.4)
        y0 = bottom - r_bot * rr.uniform(0.8, 1.6)
        m |= cv.capsule(x + side * r_bot * 0.3, y0, x + side * spread, bottom + rr.uniform(-1, 1.5), r_bot * 0.45, 1.0)
    L = cv.cylinder(m, x, max(r_bot, 2))
    grain = value_noise(cv.w, cv.h, 1.0, seed=seed, octaves=2)
    grain = ndimage.zoom(grain[:, :: 1], 1)  # keep shape
    streak = value_noise(cv.w, cv.h * 6, 3.0, seed=seed + 1, octaves=2)[:: 6][: cv.h]
    tex = 0.6 * streak + 0.25 * grain
    n = len(cv.ramps[ramp])
    cv.fill(m, ramp, light=L, lo=0.8, hi=n - 1.8, noise=tex, gain=1.1, dither=0.35)
    # bark cracks: darker vertical dashes
    h = hash01(cv.xx.astype(int), (cv.yy // 3).astype(int), seed)
    cv.shift(m & (h < 0.07), -1.2)
    if moss:
        moss_on(cv, m, seed + 5, amount=moss, side="left")
    return m


def moss_on(cv, m, seed, amount=0.5, side="top", ramp="moss", drips=True):
    """Moss patches on the lit/top part of `m`, with short drips hanging down."""
    n = len(cv.ramps[ramp])
    noise = value_noise(cv.w, cv.h, 3.0, seed=seed, octaves=3)
    if side == "top":
        d = ndimage.distance_transform_edt(m)
        top = m & ~np.roll(m, 1, 0)  # pixels with no shape above
        near = ndimage.binary_dilation(top, iterations=3, structure=np.array([[0, 0, 0], [0, 1, 0], [0, 1, 0]])) & m
        where = near & (noise > 0.15 - amount * 0.6)
    else:
        L = ndimage.distance_transform_edt(m)
        left = m & ~np.roll(m, 1, 1)
        near = ndimage.binary_dilation(left, iterations=3, structure=np.array([[0, 0, 0], [1, 1, 0], [0, 0, 0]])) & m
        where = near & (noise > 0.25 - amount * 0.7)
    if not where.any():
        return where
    L = cv.dome(where, radius=2.5)
    cv.fill(where, ramp, light=L, lo=1.5, hi=n - 1.3, new_obj=False, dither=0.4)
    if drips:
        ys, xs = np.nonzero(where & ~np.roll(where, -1, 0))
        rr = rng(seed)
        for y, x in zip(ys, xs):
            if rr.random() < 0.22 * amount:
                ln = rr.integers(1, 5)
                for k in range(1, ln + 1):
                    if y + k < cv.h and m[y + k, x]:
                        cv.put(x, y + k, ramp, max(1, n - 3 - k * 0.5))
    return where


def grass(cv, m, seed, ramp="grass", tufts=0.08, flowers=0.004, base=None, patch=0.6):
    """Grass ground over `m`: patchy tone, dithered transitions, tufts of blades and a few flowers."""
    n = len(cv.ramps[ramp])
    big = value_noise(cv.w, cv.h, 14.0, seed=seed, octaves=3)
    small = value_noise(cv.w, cv.h, 3.0, seed=seed + 9, octaves=2)
    L = np.full((cv.h, cv.w), 0.55, np.float32) if base is None else base
    cv.fill(m, ramp, light=L, lo=1.8, hi=n - 2.6, noise=big * patch + small * 0.2, gain=1.3, dither=0.5)
    rr = rng(seed)
    ys, xs = np.nonzero(m)
    k = int(len(ys) * tufts / 6)
    for i in rr.choice(len(ys), size=min(k, len(ys)), replace=False):
        tuft(cv, int(xs[i]), int(ys[i]), rr, ramp, m)
    k = int(len(ys) * flowers)
    for i in rr.choice(len(ys), size=min(k, len(ys)), replace=False):
        col = ["flower_red", "flower_yel", "flower_vio", "cream"][rr.integers(0, 4)]
        x, y = int(xs[i]), int(ys[i])
        cv.put(x, y, col, 3)
        if rr.random() < 0.5:
            cv.put(x + 1, y, col, 2)
            cv.put(x, y - 1, col, 4)


def tuft(cv, x, y, rr, ramp, m, top=True):
    """A tuft seen from above at a slant: a shadowed root pixel and 2-4 lit blade tips leaning up-left."""
    n = len(cv.ramps[ramp])
    if not (0 <= x < cv.w and 0 <= y < cv.h and m[y, x]):
        return
    base = cv.val[y, x]
    cv.put(x, y, ramp, max(0.6, base - 1.4))
    if y + 1 < cv.h and m[y + 1, x]:
        cv.put(x, y + 1, ramp, max(0.6, base - 0.8))
    blades = rr.integers(2, 5)
    for b in range(blades):
        dx = int(rr.integers(-2, 2))
        dy = -int(rr.integers(1, 3))
        px, py = x + dx, y + dy
        if 0 <= px < cv.w and 0 <= py < cv.h and m[py, px]:
            cv.put(px, py, ramp, min(n - 1.2, base + 1.2 + 0.4 * (dy < -1)))


def dirt(cv, m, seed, ramp="earth", pebbles=0.012, light=None):
    """Packed earth with grain and small lit pebbles."""
    n = len(cv.ramps[ramp])
    noise = value_noise(cv.w, cv.h, 6.0, seed=seed, octaves=3)
    L = np.full((cv.h, cv.w), 0.5, np.float32) if light is None else light
    cv.fill(m, ramp, light=L, lo=2.4, hi=n - 1.6, noise=noise, gain=0.8, dither=0.6)
    rr = rng(seed)
    ys, xs = np.nonzero(ndimage.binary_erosion(m, iterations=2))
    for i in rr.choice(len(ys), size=int(len(ys) * pebbles), replace=False) if len(ys) else []:
        x, y = int(xs[i]), int(ys[i])
        r = rr.choice([1.0, 1.3, 1.7, 2.2])
        p = cv.ellipse(x, y, r * 1.3, r)
        if (p & ~m).any():
            continue
        cv.shift(cv.ellipse(x + 1, y + 1, r * 1.3, r) & m, -1.2)
        cv.fill(p, "stone", light=cv.dome(p, radius=r), lo=2.5, hi=7, new_obj=False)


def stone(cv, m, seed, ramp="stone", radius=None, crack=0.5, moss=0.0, lo=1.2, hi=None):
    """One stone or block: a lit dome with grain, a crack or two, moss on top."""
    n = len(cv.ramps[ramp])
    L = cv.dome(m, radius=radius)
    tex = value_noise(cv.w, cv.h, 2.0, seed=seed, octaves=2)
    cv.fill(m, ramp, light=L, lo=lo, hi=hi or n - 1.6, noise=tex, gain=0.6, dither=0.45)
    if crack:
        rr = rng(seed)
        ys, xs = np.nonzero(ndimage.binary_erosion(m, iterations=2))
        if len(ys):
            i = rr.integers(0, len(ys))
            x, y = int(xs[i]), int(ys[i])
            for _ in range(int(3 + crack * 5)):
                if m[y, x]:
                    cv.put(x, y, ramp, 0.6)
                    if x + 1 < cv.w and m[y, x + 1] and cv.val[y, x + 1] > 3:
                        cv.val[y, x + 1] += 0.8
                x += rr.choice([-1, 0, 1])
                y += 1
                if not (0 <= y < cv.h and 0 <= x < cv.w):
                    break
    if moss:
        moss_on(cv, m, seed + 3, amount=moss)


def fern(cv, x, y, size, seed, ramp="leaf", spread=1.0):
    """A fern: 4-7 arched fronds with leaflets."""
    rr = rng(seed)
    n = len(cv.ramps[ramp])
    fronds = rr.integers(4, 8)
    for f in range(fronds):
        a = math.pi * (1.1 + 0.8 * f / max(fronds - 1, 1)) + rr.uniform(-0.12, 0.12)
        L = size * rr.uniform(0.7, 1.0)
        pts = []
        for k in range(int(L) + 1):
            t = k / L
            px = x + math.cos(a) * k * spread
            py = y + math.sin(a) * k + (t * t) * L * 0.55
            pts.append((px, py))
        for k, (px, py) in enumerate(pts):
            t = k / max(len(pts) - 1, 1)
            tone = 1.5 + (1 - abs(t - 0.4)) * (n - 3.5)
            cv.put(int(round(px)), int(round(py)), ramp, tone)
            if k % 2 == 0 and 0.1 < t < 0.92:
                w = (1 - t) * 2.2 + 0.6
                for s in (-1, 1):
                    lx = int(round(px + s * math.sin(a) * w * 0.7))
                    ly = int(round(py - s * math.cos(a) * w * 0.4 + 1))
                    cv.put(lx, ly, ramp, tone + (0.8 if s < 0 else -0.6))


def cast_shadow(cv, m, dx=2, dy=1, by=-1.5, soft=1, within=None):
    """Darken what lies under `m` moved down-right (light from the upper left), not `m` itself."""
    s = np.roll(np.roll(m, dy, 0), dx, 1)
    if soft:
        s = ndimage.binary_dilation(s, iterations=soft) & ~ndimage.binary_erosion(s, iterations=0 or 1) | s
    s &= ~m
    if within is not None:
        s &= within
    cv.shift(s, by, dither=0.6)
    return s


def ground_shadow(cv, cx, cy, rx, ry, by=-1.6, within=None):
    m = cv.ellipse(cx, cy, rx, ry)
    if within is not None:
        m &= within
    core = cv.ellipse(cx, cy, rx * 0.7, ry * 0.65) & m
    cv.shift(m, by * 0.6, dither=0.8)
    cv.shift(core, by * 0.5)
    return m
