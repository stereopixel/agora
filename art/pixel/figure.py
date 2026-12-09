"""Figure kit: characters built from lit parts, then hand details.

At 36-44 px tall a figure is too big to place every pixel by hand well, and too small for a 3D render to read. So a
figure is assembled from parts (head, ears, muzzle, torso, arms, legs, tail, gear), each a lit volume from the
canvas's `dome`, drawn back to front. Where a part lies over another, its edge gets a contact line: dark on the
shadow side, a softer mid tone on the lit side, so arms read in front of bodies without a black cartoon outline.
Faces, stripes and buckles go on last with `put`/`stamp`.
"""
import math

import numpy as np
from scipy import ndimage

from canvas import LIGHT


def part(cv, m, ramp, lo=1.2, hi=None, radius=None, flat=0.0, line=True, dither=0.35, noise=None, gain=0.0, light=None):
    """Fill `m` as a lit volume; draw contact lines where it overlaps parts already drawn."""
    if not m.any():
        return m
    n = len(cv.ramps[ramp])
    hi = n - 1.4 if hi is None else hi
    under = cv.rid >= 0
    L = light if light is not None else cv.dome(m, radius=radius, flat=flat, ambient=0.08)
    cv.fill(m, ramp, light=L, lo=lo, hi=hi, dither=dither, noise=noise, gain=gain)
    if line:
        edge = m & ~ndimage.binary_erosion(m)
        over = edge & ndimage.binary_dilation(under & ~m)
        if over.any():
            shadow_side = over & (np.roll(~m, -1, 0) | np.roll(~m, -1, 1))
            cv.val[over] = np.minimum(cv.val[over], 1.6)
            cv.val[shadow_side] = 0.6
            cv.dith[over] = 0
    return m


def rim(cv, m, by=1.2):
    """Brighten the lit (upper-left) inner edge of `m`: rim light."""
    lit = m & (~np.roll(m, 1, 0) | ~np.roll(m, 1, 1)) & np.roll(m, -1, 0) & np.roll(m, -1, 1)
    cv.shift(lit, by)
    return lit


def stripes(cv, m, pts_list, by=-1.4, r=0.6):
    """Darker strokes (tabby stripes, feather lines) clipped to `m`."""
    for pts in pts_list:
        s = cv.line_mask(pts, r) & m
        cv.shift(s, by)


def spines(cv, m, cx, cy, seed, length=3, density=0.32):
    """Hedgehog spines: short strokes radiating from (cx, cy), lit tips, dark roots."""
    rr = np.random.default_rng(seed)
    ys, xs = np.nonzero(m)
    for i in rr.permutation(len(ys))[: int(len(ys) * density)]:
        x, y = xs[i], ys[i]
        a = math.atan2(y - cy, x - cx)
        for k in range(length):
            px, py = int(round(x + math.cos(a) * k)), int(round(y + math.sin(a) * k))
            if 0 <= px < cv.w and 0 <= py < cv.h and m[py, px]:
                cv.val[py, px] = cv.val[py, px] + (0.9 if k == length - 1 else -0.9)
                cv.dith[py, px] = 0


def eye(cv, x, y, h=3, glint=True, white=None, ink="ink"):
    """A 2-wide eye `h` tall with a glint up-left; optional white (sclera) ring pixel on the outer side."""
    for k in range(h):
        cv.put(x, y + k, ink, 0)
        cv.put(x + 1, y + k, ink, 0)
    if glint:
        cv.put(x, y, "cream", 6)
    if white:
        cv.put(x + 2, y + h - 1, white[0], white[1])


def spear(cv, x0, y0, x1, y1, shaft="wood", tip="iron", blade=7):
    """A spear from its point (x0, y0) to its butt (x1, y1): a long leaf blade, a binding, the shaft."""
    L = math.hypot(x1 - x0, y1 - y0)
    dx, dy = (x1 - x0) / L, (y1 - y0) / L
    px, py = -dy, dx
    bx, by = x0 + dx * blade, y0 + dy * blade
    m = cv.line_mask([(bx, by), (x1, y1)], 0.55)
    part(cv, m, shaft, lo=1.5, hi=5.5, line=False, light=np.where(m, 0.55 - 0.25 * (cv.xx > (bx + x1) / 2), 0).astype(np.float32))
    head = cv.poly([(x0, y0), (x0 + dx * blade * 0.55 + px * 1.9, y0 + dy * blade * 0.55 + py * 1.9), (bx, by),
                    (x0 + dx * blade * 0.55 - px * 1.9, y0 + dy * blade * 0.55 - py * 1.9)])
    part(cv, head, tip, lo=2.2, hi=6.4, radius=1.4)
    ridge = cv.line_mask([(x0 + dx, y0 + dy), (bx - dx, by - dy)], 0.35) & head
    cv.shift(ridge, 1.0)
    for k in (1, 2):
        cv.put(int(round(bx + dx * k)), int(round(by + dy * k)), "leather" if "leather" in cv.ramps else "bark", 2 + k)


def sword(cv, x, y, length=12, ang=-1.2):
    """Blade from the hilt at (x, y) towards `ang` (radians)."""
    dx, dy = math.cos(ang), math.sin(ang)
    blade = cv.capsule(x + dx * 2, y + dy * 2, x + dx * length, y + dy * length, 1.1, 0.6)
    part(cv, blade, "iron", lo=2.5, hi=6.2, radius=1.0)
    edge = cv.line_mask([(x + dx * 2 - dy * 0.6, y + dy * 2 + dx * 0.6), (x + dx * length, y + dy * length)], 0.4) & blade
    cv.shift(edge, 1.2)
    guard = cv.capsule(x - dy * 2.5, y + dx * 2.5, x + dy * 2.5, y - dx * 2.5, 0.8)
    part(cv, guard, "gold", lo=2, hi=5.5, radius=1)
