"""Building painters for the pixel kit: lit faces, planks, shingles, stone courses.

Buildings are seen at the board's 3/4 slant: a front face (facing the viewer, lit moderately), a side face (turned
right, away from the light, darker) and a roof (facing up, lit most). Helpers fill a face mask with a material and
its texture; the sprite file arranges faces and adds hand details.
"""
import numpy as np

from canvas import hash01, value_noise

FRONT = (-0.15, 0.25, 1.0)
SIDE = (1.0, 0.1, 0.35)
ROOF_L = (-0.7, -0.8, 0.6)
ROOF_R = (0.6, -0.8, 0.5)


def face(cv, m, ramp, normal, lo=1.0, hi=None, noise=0.4, seed=0, dither=0.3, new_obj=True):
    n = len(cv.ramps[ramp])
    L = cv.plane(m, normal)
    tex = value_noise(cv.w, cv.h, 1.6, seed=seed, octaves=2)
    return cv.fill(m, ramp, light=L, lo=lo, hi=hi or n - 1.3, noise=tex, gain=noise, dither=dither, new_obj=new_obj)


def planks(cv, m, every=3, horizontal=True, seed=0, by=-1.0):
    """Board seams across a face, with staggered butt joints and the odd knot."""
    coord = cv.yy if horizontal else cv.xx
    seam = m & ((coord.astype(int) % every) == 0)
    cv.shift(seam, by)
    other = (cv.xx if horizontal else cv.yy).astype(int)
    row = (coord.astype(int) // every)
    h = hash01(row, other // 7, seed)
    joint = m & (((other + row * 5) % 9) == 0) & ~seam & (h < 0.6)
    cv.shift(joint, by * 0.8)
    knot = m & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed + 3) < 0.015) & ~seam
    cv.shift(knot, -0.7)
    # lit lip on the top of each board
    lip = m & ((coord.astype(int) % every) == 1)
    cv.shift(lip, 0.35)


def shingles(cv, m, ramp_shift=0, w=3, h=2, seed=0):
    """Rows of overlapping shingles: a dark lower edge per row, staggered gaps."""
    yy = cv.yy.astype(int)
    xx = cv.xx.astype(int)
    row = yy // h
    edge = m & ((yy % h) == h - 1)
    cv.shift(edge, -1.0)
    gap = m & (((xx + (row % 2) * (w // 2 + 1)) % w) == 0) & ~edge
    cv.shift(gap, -0.7)
    lit = m & ((yy % h) == 0) & ~gap
    cv.shift(lit, 0.4)
    rough = m & (hash01(xx, yy, seed) < 0.06)
    cv.shift(rough, 0.6)


def courses(cv, m, bw=4, bh=3, seed=0):
    """Stone courses: mortar lines and per-block tone variety."""
    yy = cv.yy.astype(int)
    xx = cv.xx.astype(int)
    row = yy // bh
    col = (xx + (row % 2) * (bw // 2)) // bw
    mortar = m & (((yy % bh) == 0) | (((xx + (row % 2) * (bw // 2)) % bw) == 0))
    var = (hash01(col, row, seed) - 0.5) * 1.2
    cv.shift(m & ~mortar, var)
    cv.shift(mortar, -1.3)
    top = m & ((yy % bh) == 1) & ~mortar
    cv.shift(top, 0.4)


def recolor_ramp(ramp_from, ramp_to):
    return {tuple(a): tuple(b) for a, b in zip(ramp_from, ramp_to)}
