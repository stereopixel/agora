"""Quayside's shop tiles in pixel art: a raised square tile on its lot, seen from above, in a 1970s
decal style.

- The frame is seat cloth, bevelled, so the tile wears its owner's colour (`<id>.seat-N.png`).
- The face is the trade's colour (`--trade-N` in app.css) with a sunburst of rays, so a business
  reads as a run of matching tiles.
- On the face stands the trade's icon (`ICONS`, one function each): a lit, outlined shape drawn on
  its own canvas and laid on with a drop shadow, like an enamel badge.
- The tile stands proud of the lot: a thick lip on its lower and right sides and a cast shadow.

A tile sprite is one lot (`L` art px) square, laid with its top-left on the lot's top-left.
"""
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "pixel"), HERE]

import numpy as np

from canvas import Canvas, hash01, paste
from color import ramp
from figure import part

CSS = os.path.join(HERE, "..", "..", "..", "web", "src", "app.css")
TRADES = [
    "chandler", "sailmaker", "lanterns", "fishmonger", "bakery", "cooper",
    "ropewalk", "smokehouse", "tavern", "shipyard", "warehouse", "brewery",
]
TRADE_HEX = {int(n): c for n, c in re.findall(r"--trade-(\d+):\s*(#[0-9a-fA-F]{6})", open(CSS).read())}

RAMPS = {
    **{f"trade{n}": ramp(h, 9, lo=0.12, hi=0.9, shift=0.28) for n, h in TRADE_HEX.items()},
    "base": ramp("#6c6458", 8, lo=0.12, hi=0.8, shift=0.3),
}

# the icons' own colours: a 70s decal palette, lit from the upper left
ICON_RAMPS = {
    "cream": ramp("#f1e6c8", 7, lo=0.42, hi=0.99, shift=0.22),
    "mustard": ramp("#e0a92c", 8, lo=0.22, hi=0.97, shift=0.3),
    "orange": ramp("#d8662a", 8, lo=0.2, hi=0.95, shift=0.3),
    "avocado": ramp("#7f9a34", 8, lo=0.18, hi=0.93, shift=0.3),
    "teal": ramp("#2f8a8a", 8, lo=0.16, hi=0.92, shift=0.25),
    "brown": ramp("#8a5630", 8, lo=0.14, hi=0.88, shift=0.3),
    "steel": ramp("#8a96a4", 8, lo=0.16, hi=0.96, shift=0.22),
    "glass": ramp("#9fd2d8", 7, lo=0.4, hi=0.99, shift=0.2),
    "fish": ramp("#7fa2b6", 8, lo=0.2, hi=0.97, shift=0.22),
    "foam": ramp("#f6f0e0", 6, lo=0.6, hi=1.0, shift=0.15),
    "beer": ramp("#d89024", 8, lo=0.2, hi=0.96, shift=0.3),
    "flame": ramp("#f0a030", 7, lo=0.4, hi=0.99, shift=0.35),
    "smoke": ramp("#c8c2ba", 6, lo=0.5, hi=0.97, shift=0.15),
    "rope": ramp("#c9a462", 8, lo=0.2, hi=0.95, shift=0.28),
    "red": ramp("#c0392b", 8, lo=0.18, hi=0.92, shift=0.28),
}


# ---------------------------------------------------------------- icons (a 64 x 64 box, scaled by s)


def _c(s):
    """A blank icon canvas for a box of 64*s px."""
    n = int(round(64 * s))
    cv = Canvas(n, n, ICON_RAMPS)
    return cv, n


def chandler(s):
    """A church candle in a brass stick: wax with drips, a wick, a teardrop flame with a halo."""
    cv, n = _c(s)
    cx = n * 0.5
    dish = cv.ellipse(cx, 54 * s, 20 * s, 6 * s)
    part(cv, dish, "mustard", lo=1.4)
    stem = cv.rect(cx - 5 * s, 44 * s, cx + 5 * s, 54 * s) | cv.ellipse(cx, 44 * s, 9 * s, 3 * s)
    part(cv, stem, "mustard", light=cv.cylinder(stem, cx, 9 * s), lo=1.6)
    wax = cv.rect(cx - 7 * s, 18 * s, cx + 7 * s, 44 * s) | cv.ellipse(cx, 18 * s, 7 * s, 2.6 * s)
    part(cv, wax, "cream", light=cv.cylinder(wax, cx, 7 * s), lo=1.2)
    for dx, ln in ((-5, 9), (2, 14), (5.5, 6)):
        d = cv.capsule(cx + dx * s, 18 * s, cx + dx * s, (18 + ln) * s, 1.6 * s)
        part(cv, d, "cream", lo=3, line=False)
    cv.fill(cv.ellipse(cx, 18 * s, 6 * s, 2 * s), "cream", tone=5.6, new_obj=False)
    cv.fill(cv.rect(cx - 0.6 * s, 13 * s, cx + 0.8 * s, 18 * s), "brown", tone=1, new_obj=False)
    flame = cv.ellipse(cx, 8 * s, 4.2 * s, 6.5 * s) | cv.poly([(cx - 3 * s, 6 * s), (cx + 1 * s, -1 * s), (cx + 3.4 * s, 7 * s)])
    part(cv, flame, "flame", lo=2.6, line=False)
    cv.fill(cv.ellipse(cx, 10 * s, 1.8 * s, 3 * s), "foam", tone=5, new_obj=False)
    return cv


def sailmaker(s):
    """Two bellied sails on a mast over a small hull, a pennant at the top."""
    cv, n = _c(s)
    cv.fill(cv.rect(30 * s, 4 * s, 32.4 * s, 50 * s), "brown", tone=2.4)
    main = cv.poly([(33 * s, 7 * s), (33 * s, 46 * s), (58 * s, 46 * s)]) | cv.ellipse(42 * s, 32 * s, 9 * s, 13 * s) & cv.rect(33 * s, 0, n, 46 * s)
    part(cv, main, "cream", lo=2.0, flat=0.4)
    for y in (18, 28, 38):
        cv.shift(cv.rect(33 * s, y * s, 60 * s, y * s + max(1, s)) & main, -0.8)
    jib = cv.poly([(29 * s, 10 * s), (29 * s, 46 * s), (8 * s, 46 * s)])
    part(cv, jib, "orange", lo=1.8, flat=0.4)
    hull = cv.poly([(4 * s, 48 * s), (60 * s, 48 * s), (52 * s, 58 * s), (12 * s, 58 * s)])
    part(cv, hull, "teal", lo=1.4)
    cv.fill(cv.rect(8 * s, 50 * s, 57 * s, 52 * s) & hull, "cream", tone=5, new_obj=False)
    flag = cv.poly([(32.4 * s, 4 * s), (42 * s, 6.5 * s), (32.4 * s, 9 * s)])
    part(cv, flag, "red", lo=2, line=False)
    return cv


def lanterns(s):
    """A hurricane lantern: a ring handle, a cap, a glass chimney with a lit wick, a fuel tank."""
    cv, n = _c(s)
    cx = n * 0.5
    ring = cv.ellipse(cx, 7 * s, 8 * s, 6 * s) & ~cv.ellipse(cx, 7 * s, 5.6 * s, 3.8 * s)
    part(cv, ring, "steel", lo=1.6)
    cap = cv.poly([(cx - 12 * s, 18 * s), (cx + 12 * s, 18 * s), (cx + 6 * s, 11 * s), (cx - 6 * s, 11 * s)])
    part(cv, cap, "red", lo=1.6, flat=0.3)
    glass = cv.ellipse(cx, 32 * s, 12 * s, 15 * s) & cv.rect(0, 18 * s, n, 46 * s)
    part(cv, glass, "glass", lo=1.6, flat=0.5)
    glow = cv.ellipse(cx, 33 * s, 7 * s, 9 * s)
    part(cv, glow, "flame", lo=3.2, line=False)
    cv.fill(cv.ellipse(cx, 34 * s, 2.4 * s, 4 * s), "foam", tone=5, new_obj=False)
    for dx in (-9, 9):
        cv.fill(cv.rect(cx + dx * s - 0.8 * s, 18 * s, cx + dx * s + 0.8 * s, 46 * s), "steel", tone=2.4, new_obj=False)
    tank = cv.rect(cx - 14 * s, 46 * s, cx + 14 * s, 56 * s) | cv.ellipse(cx, 56 * s, 14 * s, 3.5 * s)
    part(cv, tank, "red", light=cv.cylinder(tank, cx, 14 * s), lo=1.4)
    cv.fill(cv.rect(cx - 14 * s, 46 * s, cx + 14 * s, 48 * s), "steel", tone=4, new_obj=False)
    cv.fill(cv.ellipse(cx + 16 * s, 51 * s, 2.4 * s, 2.4 * s), "mustard", tone=4, new_obj=False)
    return cv


def fishmonger(s):
    """A big fish side-on: a lit body with rows of scales, a forked tail, fins, gill line and eye."""
    cv, n = _c(s)
    body = cv.ellipse(28 * s, 32 * s, 22 * s, 12 * s)
    tail = cv.poly([(46 * s, 32 * s), (62 * s, 18 * s), (57 * s, 32 * s), (62 * s, 46 * s)])
    part(cv, tail, "teal", lo=1.6, flat=0.3)
    fin = cv.poly([(20 * s, 22 * s), (36 * s, 14 * s), (38 * s, 22 * s)])
    part(cv, fin, "teal", lo=1.8, flat=0.3)
    part(cv, body, "fish", lo=1.4)
    belly = body & (cv.yy > 34 * s)
    cv.shift(belly, 1.4)
    for i, x in enumerate(np.arange(18 * s, 44 * s, 4.4 * s)):
        for y in np.arange(26 * s, 40 * s, 4 * s):
            arc = cv.ellipse(x + (i % 2) * 2 * s, y, 2.4 * s, 2.2 * s) & ~cv.ellipse(x + (i % 2) * 2 * s - 0.9 * s, y, 2.4 * s, 2.2 * s) & body
            cv.shift(arc, -0.9)
    gill = cv.ellipse(18 * s, 32 * s, 5 * s, 9 * s) & ~cv.ellipse(16.6 * s, 32 * s, 5 * s, 9 * s) & body
    cv.shift(gill, -1.6)
    cv.fill(cv.circle(12 * s, 29 * s, 2.8 * s), "cream", tone=6, new_obj=False)
    cv.fill(cv.circle(12.4 * s, 29.4 * s, 1.5 * s), "brown", tone=0, new_obj=False)
    cv.put(int(11.4 * s), int(28.2 * s), "cream", 6)
    cv.fill(cv.line_mask([(6 * s, 35 * s), (10 * s, 36 * s)], 0.6 * s), "brown", tone=1, new_obj=False)
    pec = cv.poly([(24 * s, 38 * s), (32 * s, 40 * s), (26 * s, 46 * s)])
    part(cv, pec, "teal", lo=2, line=False)
    return cv


def bakery(s):
    """A crusty loaf with slashed scores, and two ears of wheat crossed behind it."""
    cv, n = _c(s)
    for a in (-1, 1):
        stalk = cv.line_mask([(32 * s + a * 22 * s, 6 * s), (32 * s - a * 6 * s, 50 * s)], 1.0 * s)
        cv.fill(stalk, "mustard", tone=3.4)
        for j in range(5):
            t = 0.1 + j * 0.09
            gx = 32 * s + a * 22 * s * (1 - t) - a * 6 * s * t
            gy = 6 * s + 44 * s * t
            for side in (-1, 1):
                g = cv.ellipse(gx + side * 2.6 * s, gy, 2.2 * s, 3.4 * s)
                part(cv, g, "mustard", lo=2.4, line=False)
    loaf = cv.ellipse(32 * s, 40 * s, 27 * s, 14 * s)
    part(cv, loaf, "orange", lo=1.2)
    cv.shift(loaf & (cv.yy < 36 * s), 1.0)
    for i, x in enumerate((16, 26, 36, 46)):
        sl = cv.line_mask([(x * s - 3 * s, 34 * s), (x * s + 3 * s, 46 * s)], 1.2 * s) & loaf
        cv.fill(sl, "cream", light=cv.dome(sl, radius=1.5 * s), lo=3.4, hi=5.8, new_obj=False)
        cv.shift(cv.line_mask([(x * s - 2 * s, 34 * s), (x * s + 4 * s, 46 * s)], 0.5 * s) & loaf & ~sl, -1.4)
    return cv


def cooper(s):
    """A barrel standing: curved staves lit from the left, two iron hoops, a bung and the top's rim."""
    cv, n = _c(s)
    cx = n * 0.5
    bulge = np.clip(1 - ((cv.yy - 32 * s) / (26 * s)) ** 2, 0, 1)
    half = 15 * s + 5 * s * bulge
    body = (np.abs(cv.xx - cx) < half) & (cv.yy > 8 * s) & (cv.yy < 58 * s)
    part(cv, body, "brown", light=cv.cylinder(body, cx, 20 * s), lo=1.4)
    rel = (cv.xx - cx) / np.maximum(half, 1)
    for t in np.linspace(-0.75, 0.75, 6):
        cv.shift(body & (np.abs(rel - t) < 0.035), -1.4)
    for y in (16, 48):
        hoop = body & (cv.yy > y * s) & (cv.yy < (y + 3.4) * s)
        cv.fill(hoop, "steel", light=cv.cylinder(hoop, cx, 20 * s), lo=1.4, hi=6.4, new_obj=False)
    top = cv.ellipse(cx, 8 * s, 15 * s, 4 * s)
    part(cv, top, "brown", lo=3.6)
    cv.fill(cv.ellipse(cx, 8 * s, 12 * s, 2.8 * s), "brown", tone=2.2, new_obj=False)
    cv.fill(cv.circle(cx + 6 * s, 32 * s, 2.4 * s), "brown", tone=0.8, new_obj=False)
    return cv


def ropewalk(s):
    """A coil of rope seen from above, its strands twisted, the free end trailing off in a knot."""
    cv, n = _c(s)
    cx, cy = 30 * s, 32 * s
    for r in (24, 18.5, 13, 7.5):
        ring = cv.circle(cx, cy, r * s) & ~cv.circle(cx, cy, (r - 5.2) * s)
        L = cv.dome(cv.circle(cx, cy, r * s), radius=r * s) * 0.5 + 0.35
        cv.fill(ring, "rope", light=L, lo=1.6, hi=6.4, dither=0.2, new_obj=False)
        ang = np.arctan2(cv.yy - cy, cv.xx - cx)
        rad = np.hypot(cv.xx - cx, cv.yy - cy)
        twist = ((ang * r * 0.9 + rad * 1.4) % (2 * math.pi)) < 1.2
        cv.shift(ring & twist, -1.3)
        cv.shift(ring & (rad > (r - 0.9) * s), -1.0)
    # Curved S-tail trailing naturally off the outer coil
    tail_pts = [(48 * s, 45 * s), (54 * s, 49 * s), (51 * s, 56 * s), (58 * s, 59 * s)]
    for (ax, ay), (bx, by) in zip(tail_pts, tail_pts[1:]):
        part(cv, cv.capsule(ax, ay, bx, by, 2.5 * s), "rope", lo=2.0, line=False)
    part(cv, cv.circle(58 * s, 59 * s, 3.0 * s), "rope", lo=2.2)
    cv.fill(cv.circle(cx, cy, 2.2 * s), "brown", tone=0.6, new_obj=False)
    return cv


def smokehouse(s):
    """Three kippers hung by their tails from a rail, smoke curling up between them."""
    cv, n = _c(s)
    # smoke curling up from the rail in soft S-curves
    for i, x in enumerate((14, 32, 50)):
        pts = [((x + 3 * math.sin(t * 2.2 + i)) * s, (21 - t * 5.4) * s) for t in np.linspace(0, 3.4, 14)]
        for j, (px, py) in enumerate(pts):
            r = (1.2 + 0.55 * j / len(pts) * 3) * s
            puff = cv.circle(px, py, r)
            cv.fill(puff, "smoke", light=cv.dome(puff, radius=r), lo=2.2 + j * 0.08, hi=5.6, dither=0.4, new_obj=False)
    rail = cv.rect(4 * s, 22 * s, 60 * s, 25 * s)
    part(cv, rail, "brown", lo=1.6)
    for i, x in enumerate((14, 32, 50)):
        cv.fill(cv.rect(x * s - 0.6 * s, 25 * s, x * s + 0.8 * s, 29 * s), "steel", tone=2.4, new_obj=False)
        tail = cv.poly([(x * s, 28 * s), (x * s - 5 * s, 31 * s), (x * s + 5 * s, 31 * s)])
        part(cv, tail, "orange", lo=1.6, line=False)
        body = cv.ellipse(x * s, 45 * s, 6.4 * s, 15 * s)
        part(cv, body, "orange", lo=1.2)
        cv.shift(body & (cv.xx > x * s + 2 * s), -0.8)
        cv.fill(cv.circle(x * s - 1.4 * s, 56 * s, 1.3 * s), "cream", tone=6, new_obj=False)
        for y in np.arange(36 * s, 56 * s, 3 * s):
            cv.shift(cv.rect(x * s - 5 * s, y, x * s + 5 * s, y + max(1, 0.6 * s)) & body, -0.7)
    return cv


def tavern(s):
    """A glass tankard of beer: a thick handle, bubbles rising, a head of foam spilling over."""
    cv, n = _c(s)
    handle = cv.ellipse(48 * s, 34 * s, 11 * s, 12 * s) & ~cv.ellipse(48 * s, 34 * s, 6 * s, 7 * s) & (cv.xx > 40 * s)
    part(cv, handle, "glass", lo=2)
    mug = cv.rect(10 * s, 16 * s, 44 * s, 58 * s)
    part(cv, mug, "beer", light=cv.cylinder(mug, 27 * s, 17 * s), lo=2.0)
    for x in (16, 27, 38):
        cv.shift(cv.rect(x * s, 20 * s, x * s + 2 * s, 56 * s) & mug, 1.2)
    rr = np.random.default_rng(3)
    for _ in range(int(14 * s)):
        bx, by = rr.uniform(13 * s, 41 * s), rr.uniform(24 * s, 54 * s)
        cv.fill(cv.circle(bx, by, max(0.6, 0.9 * s)), "foam", tone=4, new_obj=False)
    cv.fill(cv.rect(10 * s, 55 * s, 44 * s, 58 * s), "glass", tone=4.4, new_obj=False)
    foam = cv.ellipse(14 * s, 16 * s, 8 * s, 7 * s) | cv.ellipse(26 * s, 13 * s, 10 * s, 8 * s) | cv.ellipse(38 * s, 15 * s, 8 * s, 7 * s) | cv.rect(8 * s, 14 * s, 46 * s, 20 * s)
    drip = cv.capsule(40 * s, 16 * s, 41 * s, 28 * s, 2.4 * s) | cv.capsule(14 * s, 18 * s, 13 * s, 24 * s, 2 * s)
    part(cv, foam | drip, "foam", lo=1.6)
    return cv


def shipyard(s):
    """A ship's anchor: a ring, a stock across the shank, curved arms with flukes."""
    cv, n = _c(s)
    cx = n * 0.5
    ring = cv.circle(cx, 8 * s, 6 * s) & ~cv.circle(cx, 8 * s, 3.4 * s)
    part(cv, ring, "steel", lo=1.6)
    stock = cv.capsule(cx - 16 * s, 18 * s, cx + 16 * s, 18 * s, 2.6 * s)
    part(cv, stock, "brown", lo=1.6)
    for x in (cx - 16 * s, cx + 16 * s):
        part(cv, cv.circle(x, 18 * s, 3.4 * s), "brown", lo=2)
    shank = cv.rect(cx - 3 * s, 13 * s, cx + 3 * s, 54 * s)
    part(cv, shank, "steel", light=cv.cylinder(shank, cx, 3 * s), lo=1.4)
    arm = (cv.ellipse(cx, 36 * s, 24 * s, 20 * s) & ~cv.ellipse(cx, 36 * s, 18.5 * s, 14.5 * s)) & (cv.yy > 40 * s)
    part(cv, arm, "steel", lo=1.4)
    for d in (-1, 1):
        fl = cv.poly([(cx + d * 24 * s, 34 * s), (cx + d * 29 * s, 44 * s), (cx + d * 18 * s, 44 * s)])
        part(cv, fl, "steel", lo=2)
    crown = cv.poly([(cx - 6 * s, 52 * s), (cx + 6 * s, 52 * s), (cx, 60 * s)])
    part(cv, crown, "steel", lo=1.8)
    return cv


def warehouse(s):
    """A shipping container, corrugated, its doors and locking bars on the end, a crate on top."""
    cv, n = _c(s)
    top = cv.poly([(6 * s, 26 * s), (42 * s, 26 * s), (58 * s, 18 * s), (22 * s, 18 * s)])
    part(cv, top, "orange", lo=3.6, line=False)
    side = cv.rect(6 * s, 26 * s, 42 * s, 54 * s)
    part(cv, side, "orange", light=cv.plane(side, (-0.2, 0.2, 1)), lo=1.6)
    for x in np.arange(8 * s, 42 * s, 3 * s):
        cv.shift(cv.rect(x, 27 * s, x + max(1, s), 53 * s), -1.0)
    end = cv.poly([(42 * s, 26 * s), (58 * s, 18 * s), (58 * s, 46 * s), (42 * s, 54 * s)])
    part(cv, end, "orange", light=cv.plane(end, (1, 0.1, 0.4)), lo=0.8, hi=3.6)
    for t in (0.35, 0.7):
        x = 42 * s + 16 * s * t
        cv.fill(cv.line_mask([(x, 26 * s - 8 * s * t + 2 * s), (x, 54 * s - 8 * s * t - 2 * s)], 0.6 * s), "steel", tone=4.4, new_obj=False)
    # Wooden crate sitting cleanly on top of the shipping container
    c_top = cv.poly([(17 * s, 11 * s), (35 * s, 11 * s), (42 * s, 7 * s), (24 * s, 7 * s)])
    part(cv, c_top, "mustard", lo=4.0, line=False)
    c_front = cv.rect(17 * s, 11 * s, 35 * s, 23 * s)
    part(cv, c_front, "mustard", light=cv.plane(c_front, (-0.2, 0.2, 1)), lo=2.0)
    c_side = cv.poly([(35 * s, 11 * s), (42 * s, 7 * s), (42 * s, 19 * s), (35 * s, 23 * s)])
    part(cv, c_side, "mustard", light=cv.plane(c_side, (1, 0.1, 0.4)), lo=1.0, hi=3.4)
    cv.fill(cv.line_mask([(18 * s, 12 * s), (34 * s, 22 * s)], 0.9 * s) & c_front, "brown", tone=2.2, new_obj=False)
    cv.fill(cv.line_mask([(34 * s, 12 * s), (18 * s, 22 * s)], 0.9 * s) & c_front, "brown", tone=2.2, new_obj=False)
    return cv


def brewery(s):
    """A hop cone on a twist of bine: overlapping bracts, two broad leaves."""
    cv, n = _c(s)
    cv.fill(cv.line_mask([(32 * s, 2 * s), (36 * s, 8 * s), (32 * s, 14 * s)], 1.2 * s), "avocado", tone=2.4)
    for d in (-1, 1):
        leaf = cv.poly([(32 * s, 12 * s), (32 * s + d * 26 * s, 6 * s), (32 * s + d * 22 * s, 22 * s)])
        part(cv, leaf, "avocado", lo=1.6, flat=0.4)
        cv.fill(cv.line_mask([(32 * s, 12 * s), (32 * s + d * 20 * s, 12 * s)], 0.5 * s), "avocado", tone=1.6, new_obj=False)
    # the cone: a tapering body covered in rows of overlapping, downward-pointing bracts
    cone = cv.ellipse(32 * s, 36 * s, 14 * s, 22 * s) & (cv.yy > 14 * s)
    cone |= cv.poly([(22 * s, 46 * s), (42 * s, 46 * s), (32 * s, 62 * s)])
    part(cv, cone, "avocado", lo=1.6)
    for j, y in enumerate(np.arange(16 * s, 60 * s, 5 * s)):
        for x in np.arange(18 * s + (j % 2) * 3.5 * s, 47 * s, 7 * s):
            br = cv.ellipse(x, y + 2 * s, 4 * s, 3.6 * s) & (cv.yy > y) & cone
            if not br.any():
                continue
            L = np.clip(0.75 - (cv.xx - 26 * s) / (40 * s) - (cv.yy - y) / (12 * s), 0, 1)
            cv.fill(br, "avocado", light=L, lo=2.4, hi=6.6, new_obj=False)
            cv.shift(br & ~cv.ellipse(x, y + 1.4 * s, 4 * s, 3.6 * s), -1.6)
    return cv


ICONS = {t: globals()[t] for t in TRADES}

# digits for the completion badge, 5 x 7
DIGITS = {
    "3": ["#####", "....#", "...#.", "..##.", "....#", "#...#", ".###."],
    "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
}


def full(trade):
    """Shops in a complete business of this trade (R1.4: 3, 4, 5 or 6 by threes)."""
    return 3 + TRADES.index(trade) // 3


# ---------------------------------------------------------------- the tile


def face(L, trade):
    """The tile without its icon: (Canvas, face box). The frame is seat cloth."""
    k = L / 96
    cv = Canvas(L, L, RAMPS)
    tr = f"trade{TRADES.index(trade)}"
    g, T = round(5 * k), round(4 * k)
    x0, y0 = g, g
    x1, y1 = L - g - T, L - g - T
    # the cast shadow on the lot, then the lip on the lower and right sides
    sh = cv.rect(x0 + T + 2 * k, y0 + T + 2 * k, x1 + T + 3 * k, y1 + T + 3 * k)
    cv.fill(sh, "base", tone=0.3, new_obj=False)
    lip = cv.poly([(x1, y0), (x1 + T, y0 + T), (x1 + T, y1 + T), (x0 + T, y1 + T), (x0, y1), (x1, y1)])
    cv.fill(lip, "cloth", tone=1.2)
    cv.fill(lip & (cv.yy > y1) & (cv.xx < x1), "cloth", tone=1.8, new_obj=False)
    cv.fill(cv.line_mask([(x1, y1), (x1 + T, y1 + T)], 0.6), "cloth", tone=0.6, new_obj=False)
    # the frame in the owner's colour, bevelled: lit on top and left
    top = cv.rect(x0, y0, x1, y1)
    fw = round(7 * k)
    frame = top & ~cv.rect(x0 + fw, y0 + fw, x1 - fw, y1 - fw)
    cv.fill(frame, "cloth", tone=3.4, new_obj=False)
    cv.fill(frame & (cv.yy < y0 + fw) & (cv.xx - x0 > cv.yy - y0), "cloth", tone=4.8, new_obj=False)
    cv.fill(frame & (cv.xx < x0 + fw) & (cv.yy - y0 >= cv.xx - x0), "cloth", tone=4.2, new_obj=False)
    cv.fill(frame & (cv.yy >= y1 - fw) & (y1 - cv.yy < x1 - cv.xx), "cloth", tone=2.4, new_obj=False)
    cv.fill(cv.rect(x0, y0, x1, y0 + 1) | cv.rect(x0, y0, x0 + 1, y1), "cloth", tone=5.8, new_obj=False)
    # four rivets in the frame's corners
    for rx, ry in ((x0 + fw / 2, y0 + fw / 2), (x1 - fw / 2, y0 + fw / 2), (x0 + fw / 2, y1 - fw / 2), (x1 - fw / 2, y1 - fw / 2)):
        rv = cv.circle(rx, ry, 1.6 * k)
        cv.fill(rv, "cloth", light=cv.dome(rv, radius=1.6 * k), lo=2, hi=6.2, new_obj=False)
    # the face: the trade's colour, a sunburst of rays from the centre, darker towards the frame
    fx0, fy0, fx1, fy1 = x0 + fw, y0 + fw, x1 - fw, y1 - fw
    fm = cv.rect(fx0, fy0, fx1, fy1)
    cx, cy = (fx0 + fx1) / 2, (fy0 + fy1) / 2
    ang = np.arctan2(cv.yy - cy, cv.xx - cx)
    rays = ((ang + math.pi) / (2 * math.pi) * 24).astype(int) % 2 == 0
    rad = np.hypot(cv.xx - cx, cv.yy - cy) / ((fx1 - fx0) * 0.72)
    L_ = np.clip(0.78 - 0.55 * rad, 0, 1)
    cv.fill(fm, tr, light=L_, lo=2.0, hi=5.6, dither=0.45)
    cv.shift(fm & rays, -0.7)
    # an inner groove round the face
    groove = fm & ~cv.rect(fx0 + 1, fy0 + 1, fx1 - 1, fy1 - 1)
    cv.fill(groove, tr, tone=0.8, new_obj=False)
    return cv, (fx0, fy0, fx1, fy1)


def render(trade, L=96, seat=None):
    """The finished tile: the face rendered in `seat`'s cloth, the outlined icon laid on with a drop shadow."""
    from publish import seat_ramp

    cv, (fx0, fy0, fx1, fy1) = face(L, trade)
    if seat:
        cv.ramps["cloth"] = seat_ramp(seat, 1.15)
    img = cv.render(outline=None, cleanup=False)
    box = min(fx1 - fx0, fy1 - fy0) * 0.84
    icon = ICONS[trade](box / 64).render(outline="outer")
    ih, iw = icon.shape[:2]
    ox = int(round((fx0 + fx1) / 2 - iw / 2))
    oy = int(round((fy0 + fy1) / 2 - ih / 2))
    # the drop shadow: the icon's shape, darkened into the face below it and to the right
    k = L / 96
    d = max(1, round(2 * k))
    a = icon[..., 3] > 0
    for yy, xx in zip(*np.nonzero(a)):
        py, px = oy + yy + d, ox + xx + d
        if 0 <= py < L and 0 <= px < L and img[py, px, 3]:
            img[py, px, :3] = (img[py, px, :3].astype(int) * 0.55).astype(np.uint8)
    paste(img, icon, ox, oy)
    badge(img, L, trade, fx1, fy0)
    return img


def badge(img, L, trade, x1, y0):
    """The number of shops that completes this trade, on a cream disc pinned over the face's top
    right corner: what a player needs to know at a glance when building or trading."""
    k = L / 96
    r = 9 * k
    cx, cy = x1 - r + 2 * k, y0 + r - 2 * k
    cv = Canvas(L, L, {**ICON_RAMPS, **RAMPS})
    disc = cv.circle(cx, cy, r)
    part(cv, disc, "cream", lo=2.6)
    tr = f"trade{TRADES.index(trade)}"
    sc = max(1, round(1.6 * k))
    rows = DIGITS[str(full(trade))]
    ox, oy = int(round(cx - 5 * sc / 2)), int(round(cy - 7 * sc / 2))
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch == "#":
                for a in range(sc):
                    for b in range(sc):
                        cv.put(ox + i * sc + a, oy + j * sc + b, tr, 1.2)
    out = cv.render(outline="outer")
    paste(img, out, 0, 0)


def _hex_to_rgb(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32)


def draw_business_outline(img, lot_coords, L=96, complete=False, seat_hex="#e08030"):
    """Draw a sleek, high-contrast illuminated perimeter outline covering any multi-lot business
    (`len >= 2` adjacent shops of the same player & same trade), tinted in a brighter luminous
    version of the owner's seat colour. No `2/5` text and no checkmark.

    - Outer casing (1.5–2px): deep dark shade of the owner's colour for crisp separation on all lots.
    - Core rim (2.5–3px): brighter, luminous tint of the owner's colour, with a subtle 1px top-left
      specular sheen (and slightly brighter outer-corner accents when the business is complete).
    - Inner hairline (1px): dark shade separating the luminous rim cleanly from the tile frame.
    `lot_coords` is a list of `(grid_x, grid_y, px_x, px_y)` for each lot in the business.
    """
    if len(lot_coords) < 2:
        return
    k = L / 96.0
    h, w = img.shape[:2]
    inset = max(1, round(2 * k))
    mask = np.zeros((h, w), bool)
    grid_set = {(gx, gy) for gx, gy, _, _ in lot_coords}
    for gx, gy, px, py in lot_coords:
        x0 = max(0, int(round(px + (0 if (gx - 1, gy) in grid_set else inset))))
        y0 = max(0, int(round(py + (0 if (gx, gy - 1) in grid_set else inset))))
        x1 = min(w, int(round(px + L - (0 if (gx + 1, gy) in grid_set else inset))))
        y1 = min(h, int(round(py + L - (0 if (gx, gy + 1) in grid_set else inset))))
        if x1 > x0 and y1 > y0:
            mask[y0:y1, x0:x1] = True

    from scipy import ndimage

    base = _hex_to_rgb(seat_hex)
    # Deep dark casing tinted in player's own hue
    dark_casing = np.clip(base * 0.22 + np.array([6, 6, 10]), 0, 255).astype(np.uint8)
    # Luminous brighter player colour (boosted brightness & warm lift so it glows cleanly on dark & bright trades)
    lift = 0.52 if complete else 0.40
    bright_core = np.clip(base * (1.0 - lift) + np.array([255, 252, 244]) * lift, 0, 255).astype(np.uint8)
    # Crisp specular highlight for upper-left rim edge (and complete shimmer)
    hi_lift = 0.78 if complete else 0.66
    bright_hi = np.clip(base * (1.0 - hi_lift) + np.array([255, 255, 250]) * hi_lift, 0, 255).astype(np.uint8)

    # Sleek, refined pixel-art contour (~5.5px total at L=96, instead of a clunky thick bar):
    # 1) outer dark casing (2px), 2) luminous player-colour rim (2.5px), 3) inner dark hairline (1px)
    ow = max(1, round(1.8 * k))
    rw = max(2, round(2.6 * k))
    iw = max(1, round(1.0 * k))

    outer_dil = ndimage.binary_dilation(mask, iterations=ow)
    outer_ink = outer_dil & ~mask
    inner_er1 = ndimage.binary_erosion(mask, iterations=rw)
    main_rim = mask & ~inner_er1
    inner_er2 = ndimage.binary_erosion(inner_er1, iterations=iw)
    inner_ink = inner_er1 & ~inner_er2

    # Subtle 1px specular sheen along the outer-top & outer-left pixels of `main_rim`
    rim_outer_edge = main_rim & ~ndimage.binary_erosion(mask, iterations=1)
    # Top/left facing pixels: pixel above or to the left is NOT inside `mask`
    pad = np.pad(mask, 1, constant_values=False)
    top_or_left = (~pad[:-2, 1:-1]) | (~pad[1:-1, :-2])
    sheen = rim_outer_edge & top_or_left

    # Soft 1px translucent outer glow in player's bright colour just outside `outer_ink`
    glow = ndimage.binary_dilation(outer_dil, iterations=1) & ~outer_dil
    if glow.any():
        sub_rgb = img[glow, :3].astype(np.float32)
        g_alpha = 0.42 if complete else 0.28
        img[glow, :3] = np.clip(sub_rgb * (1.0 - g_alpha) + bright_core.astype(np.float32) * g_alpha, 0, 255).astype(np.uint8)

    img[outer_ink, :3] = dark_casing
    img[outer_ink, 3] = 255
    img[main_rim, :3] = bright_core
    img[main_rim, 3] = 255
    img[sheen, :3] = bright_hi
    img[sheen, 3] = 255
    img[inner_ink, :3] = dark_casing
    img[inner_ink, 3] = 255


if __name__ == "__main__":
    from canvas import save
    from publish import seat_colours
    from sheet import sheet

    L = int(sys.argv[1]) if len(sys.argv) > 1 else 96
    seats = seat_colours()
    imgs = [render(t, L, seats[i % 5]) for i, t in enumerate(TRADES)]
    save(sys.argv[2], sheet(imgs, zoom=int(sys.argv[3]) if len(sys.argv) > 3 else 2, cols=6, bg="#7c766c"))
