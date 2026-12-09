"""Briarwood card art: a woodland view per suit for every card's art window, and an emblem per card kind
(ambush, wrath, dominance, keep; item cards show their item from items.py) stood in front of it.

The views are painted wide (64x32) so a card of any width can crop them at a whole-pixel scale.
- fox: autumn woods under a warm morning sky
- rabbit: a golden meadow with a hedge, noon
- mouse: a violet dusk over dark pines, a moon
- bird: high blue sky over birch tops, birds in flight
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from buildings import RAMPS as BUILD
from canvas import Canvas
from color import RAMPS as BASE, ramp
from figure import part
from nature import canopy, grass
from woods import RAMPS as WOODS

W, H = 64, 32

SKY = {
    "fox": ramp("#e8a070", 7, lo=0.45, hi=0.95, shift=0.2),
    "rabbit": ramp("#9cc8e0", 7, lo=0.55, hi=0.97, shift=0.15),
    "mouse": ramp("#6a4e9a", 7, lo=0.2, hi=0.8, shift=0.25),
    "bird": ramp("#6aaee0", 7, lo=0.42, hi=0.96, shift=0.15),
}
TREES = {"fox": ["autumn", "autumn", "gold_leaf"], "rabbit": ["oak", "birch"], "mouse": ["dark_leaf", "dark_leaf"], "bird": ["birch", "oak"]}
GROUND = {"fox": "gold_leaf", "rabbit": "glade", "mouse": "floor", "bird": "glade"}


def ramps(suit):
    return {**BASE, **WOODS, **BUILD, "sky": SKY[suit]}


def view(suit, seed=0):
    cv = Canvas(W, H, ramps(suit))
    sky = cv.rect(0, 0, W, H)
    # sky: lighter toward the horizon (lower), lit from the upper left
    grad = np.clip(0.25 + cv.yy / H * 0.8 - cv.xx / W * 0.15, 0, 1)
    cv.fill(sky, "sky", light=grad, lo=1.5, hi=6.2, dither=0.8)
    rr = np.random.default_rng(seed + len(suit) * 7)
    if suit == "mouse":
        moon = cv.circle(50, 7, 3.2)
        cv.fill(moon, "cream", light=cv.dome(moon, radius=3), lo=4.5, hi=6.6, new_obj=False)
        for _ in range(9):
            cv.put(int(rr.integers(2, W - 2)), int(rr.integers(1, 12)), "cream", 6)
    elif suit == "bird":
        for x, y in ((14, 6), (22, 4), (40, 9)):
            for dx, dy in ((-2, -1), (-1, 0), (1, 0), (2, -1)):
                cv.put(x + dx, y + dy, "ink", 2)
    else:
        sun = cv.circle(10, 6, 4)
        cv.fill(sun, "gold", light=cv.dome(sun, radius=4), lo=5.0, hi=6.6, new_obj=False)
        # soft cumulus: a few overlapping puffs, lit on top, flat grey-blue undersides
        for cx, cy in ((34, 8), (50, 5)):
            puffs = np.zeros((H, W), bool)
            for dx, dy, r in ((-5, 1, 2.6), (-1, -1, 3.4), (3, 0, 3.0), (6, 1.5, 2.2)):
                puffs |= cv.circle(cx + dx, cy + dy, r)
            puffs &= cv.yy < cy + 2.5
            cv.fill(puffs, "cream", light=np.clip(1.1 - (cv.yy - cy + 3) / 6, 0, 1), lo=3.6, hi=6.6, dither=0.5, new_obj=False)
    # far treeline, then near trees
    far = cv.poly([(0, 22)] + [(x, 18 + 2.5 * np.sin(x * 0.4 + seed) + rr.uniform(-1, 1)) for x in range(0, W + 1, 4)] + [(W, 22), (W, H), (0, H)])
    kinds = TREES[suit]
    cv.fill(far, kinds[0], light=np.full((H, W), 0.25, np.float32), lo=1.0, hi=3.0, dither=0.6)
    for i, x in enumerate(range(-4, W + 8, 11)):
        r = rr.uniform(6.5, 9.5)
        y = 20 + rr.uniform(-2, 2)
        canopy(cv, x + rr.uniform(-2, 2), y, r, r * 0.85, seed + 50 + i, ramp=kinds[i % len(kinds)], leaf=1.9, sparkle=0.6, tone={"mouse": -0.3, "fox": -0.9}.get(suit, 0.1))
    ground = cv.rect(0, 26, W, H)
    grass(cv, ground, seed + 9, ramp=GROUND[suit], tufts=0.12, flowers=0.01 if suit == "rabbit" else 0.0, base=np.full((H, W), 0.6, np.float32), patch=0.5)
    # the trees' shade on the near grass
    cv.shift(cv.rect(0, 26, W, 28), -1.2, dither=0.6)
    if suit == "mouse":
        cv.shift(cv.rect(0, 0, W, H), -0.6, dither=0.7)
    return cv.render()


def emblem_cv():
    return Canvas(16, 16, {**BASE, **BUILD})


def ambush():
    """Two crossed daggers: a trap sprung from hiding."""
    c = emblem_cv()
    for (x0, y0, x1, y1) in ((2, 2, 12, 12), (14, 2, 4, 12)):
        blade = c.line_mask([(x0, y0), (x0 + (x1 - x0) * 0.62, y0 + (y1 - y0) * 0.62)], 0.8)
        part(c, blade, "iron", lo=2.4, hi=6.6, radius=1.2)
        gx, gy = x0 + (x1 - x0) * 0.66, y0 + (y1 - y0) * 0.66
        sgn = 1 if x1 > x0 else -1
        guard = c.line_mask([(gx - 2 * sgn, gy + 2), (gx + 2 * sgn, gy - 2)], 0.6)
        part(c, guard, "gold", lo=2, hi=5.6, radius=1)
        grip = c.line_mask([(gx, gy), (x1, y1 + 1)], 0.7)
        part(c, grip, "leather", lo=1.2, hi=4.2, radius=1)
    return c


def wrath():
    """A lightning bolt: the woodland's fury on one suit's enemies."""
    c = emblem_cv()
    bolt = c.poly([(9, 0), (3, 9), (7, 9), (5, 16), (13, 6), (9, 6), (12, 0)])
    c.fill(bolt, "gold", light=np.clip(1 - c.yy / 16, 0, 1), lo=3.6, hi=6.6, dither=0.3)
    c.fill(c.line_mask([(10, 1), (5, 8.5)], 0.3) & bolt, "cream", tone=6.4, new_obj=False)
    return c


def dominance():
    """A crown: rule enough of the woods and win outright."""
    c = emblem_cv()
    crown = c.poly([(1, 5), (5, 9), (8, 3), (11, 9), (15, 5), (14, 13), (2, 13)])
    part(c, crown, "gold", lo=2.2, hi=6.4, radius=5)
    band = c.rect(2, 11, 14, 14)
    part(c, band, "gold", lo=1.6, hi=5.0, radius=3)
    for x, k in ((5, "flower_red"), (8, "feather"), (11, "flower_red")):
        c.put(x, 12, k, 4)
    for x, y in ((1, 4), (8, 2), (15, 4)):
        c.put(x, y, "cream", 6)
    return c


def keep():
    """A wax-sealed scroll: a card that stays in front of you."""
    c = emblem_cv()
    paper = c.rect(3, 2, 13, 13)
    part(c, paper, "cream", lo=3.0, hi=6.0, radius=6)
    for y in (0, 13):
        roll = c.capsule(2, y + 1.5, 14, y + 1.5, 1.6)
        part(c, roll, "thatch", lo=2.4, hi=5.6, radius=1.5)
    for y in (5, 7, 9):
        c.fill(c.rect(5, y, 11, y + 1), "ink", tone=1, new_obj=False) if False else c.fill(c.rect(5, y, 11 - (y == 9) * 3, y + 1), "wood", tone=2, new_obj=False)
    seal = c.circle(11.5, 11.5, 2.6)
    part(c, seal, "flower_red", lo=1.5, hi=4.6, radius=2)
    return c


EMBLEMS = {"ambush": ambush, "wrath": wrath, "dominance": dominance, "keep": keep}
SUITS = ("fox", "rabbit", "mouse", "bird")


def emblem(name):
    return EMBLEMS[name]().render(outline="outer")


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([view(s) for s in SUITS] + [emblem(n) for n in EMBLEMS], zoom=6, bg="#efe3c6"))
