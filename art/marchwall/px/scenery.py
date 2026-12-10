"""The countryside round the board: a seamless square of meadow with copses, hedgerows and stones,
a little darker than the tiles so the played land reads as the lit middle of the table."""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))

import numpy as np

np.seterr(over="ignore")

from canvas import Canvas, hash01
from nature import canopy, trunk
from figure import part
from tile import RAMPS, periodic_noise


def wrapped(cv, x, y, r, fn):
    """Paint `fn` at (x, y) and at its copies one square over, so what crosses an edge comes back."""
    T = cv.w
    for dx in (-T, 0, T):
        for dy in (-T, 0, T):
            px, py = x + dx, y + dy
            if -r <= px <= T + r and -r <= py <= T + r:
                cv.local(px, py, r, fn)


def draw(T=256, seed=7):
    cv = Canvas(T, T, RAMPS)
    xx, yy = cv.xx.astype(int), cv.yy.astype(int)
    big = periodic_noise(T, T / 3, seed)
    fine = periodic_noise(T, T / 16, seed + 1, octaves=2)
    allm = np.ones((T, T), bool)
    cv.fill(allm, "meadow", light=0.4 + 0.2 * big + 0.06 * fine, lo=0.8, hi=4.0, dither=0.3)
    blade = hash01(xx, yy // 2, seed) < 0.04 + 0.03 * (big > 0.1)
    cv.shift(blade & ((yy % 2) == 0), 0.8)
    cv.shift(blade & ((yy % 2) == 1), -0.7)
    rng = np.random.default_rng(seed)
    items = []
    # copses: a few trees huddled together, and loose bushes and stones
    for _ in range(4):
        cx, cy = rng.uniform(0, T), rng.uniform(0, T)
        for _ in range(int(rng.integers(3, 6))):
            items.append(("tree", cx + rng.normal(0, 12), cy + rng.normal(0, 8), int(rng.integers(0, 1 << 20))))
    for _ in range(14):
        items.append((rng.choice(["bush", "bush", "stone"]), rng.uniform(0, T), rng.uniform(0, T), int(rng.integers(0, 1 << 20))))
    for kind, x, y, s in sorted(items, key=lambda i: i[2]):
        x, y = x % T, y % T
        if kind == "tree":
            r = rng.uniform(7, 10)
            wrapped(cv, x, y - 8, 22, lambda c, lx, ly, r=r, s=s: (trunk(c, lx, ly + 2, ly + 9, 1.1, 1.6, s, roots=2, moss=0.2), canopy(c, lx, ly - 3, r, r * 0.85, s, ramp="leaf", leaf=2.0)))
        elif kind == "bush":
            wrapped(cv, x, y, 8, lambda c, lx, ly, s=s: canopy(c, lx, ly, 5, 3.6, s, ramp="hedge", leaf=1.6))
        else:
            wrapped(cv, x, y, 6, lambda c, lx, ly: part(c, c.ellipse(lx, ly, 3.4, 2.4), "stone", lo=1.4, hi=6.2, radius=2))
    return cv.render(outline=None, cleanup=False)
