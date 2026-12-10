"""A hamlet where three or four roads meet: thatched cottages tucked into the corners between the roads,
each with a fenced kitchen garden, and a haystack or a cart in a spare corner. The roads stay clear; the
crossing itself is a flagstone square with a small stone cross."""
import math

import numpy as np

from build import FRONT, ROOF_L, SIDE, courses, face, planks, shingles
from canvas import hash01
from figure import part

CORNERS = {"nw": (27, 30), "ne": (73, 30), "sw": (27, 76), "se": (73, 76)}


def cottage(cv, T, x, y, seed, flip=False):
    """A low cottage: whitewashed walls, a deep thatched roof, a door and a window, a chimney."""
    k = T.k
    w, fh, rh = 19 * k, 7.5 * k, 12 * k
    x0 = x - w / 2
    front = cv.rect(x0, y - fh, x0 + w, y)
    face(cv, front, "plaster", FRONT, lo=2.8, hi=6.0, seed=seed, noise=0.4)
    foot = cv.rect(x0, y - 1.6 * k, x0 + w, y)
    face(cv, foot, "wall", FRONT, lo=2.0, hi=5.0, seed=seed + 1)
    courses(cv, foot, bw=4, bh=2, seed=seed)
    for px in (x0, x0 + w - 1.2):
        cv.fill(cv.rect(px, y - fh, px + 1.2, y), "timber", tone=2.2, new_obj=False)
    dx = x0 + (w * 0.62 if flip else w * 0.2)
    door = cv.rect(dx, y - 5.6 * k, dx + 3.4 * k, y)
    cv.fill(door, "wood", light=cv.plane(door, FRONT), lo=1.4, hi=3.2, new_obj=False)
    cv.shift(door & (cv.xx.astype(int) % 2 == 0), -0.6)
    cv.put(int(dx + 2.6 * k), int(y - 2.8 * k), "gold", 5)
    wx = x0 + (w * 0.2 if flip else w * 0.6)
    win = cv.rect(wx, y - 5.4 * k, wx + 3 * k, y - 2.4 * k)
    glow = np.clip(1 - np.hypot(cv.xx - wx - k, cv.yy - y + 3 * k) / (3 * k), 0, 1)
    cv.fill(win, "gold", light=glow, lo=2.6, hi=5.8, dither=0.5, new_obj=False)
    cv.fill(cv.rect(wx + 1.5 * k - 0.4, y - 5.4 * k, wx + 1.5 * k + 0.4, y - 2.4 * k), "timber", tone=1.6, new_obj=False)
    cv.fill(cv.rect(wx - 0.8, y - 2.4 * k, wx + 3 * k + 0.8, y - 2.4 * k + 1.2), "timber", tone=3, new_obj=False)
    # deep thatch: a rounded near slope overhanging the walls, a lit far slope
    top = y - fh
    near = cv.poly([(x0 - 2.4 * k, top + 1.6 * k), (x0 + w + 2.4 * k, top + 1.6 * k), (x0 + w + 1.4 * k, top - rh * 0.58), (x0 - 1.4 * k, top - rh * 0.58)])
    near |= cv.ellipse(x0 - 1.4 * k, top - rh * 0.2, 1.6 * k, rh * 0.42) | cv.ellipse(x0 + w + 1.4 * k, top - rh * 0.2, 1.6 * k, rh * 0.42)
    far = cv.poly([(x0 - 1.4 * k, top - rh * 0.58), (x0 + w + 1.4 * k, top - rh * 0.58), (x0 + w, top - rh), (x0, top - rh)])
    part(cv, near, "thatch", lo=1.6, hi=5.2, light=cv.plane(near, FRONT) * 0.7 + cv.dome(near, radius=4 * k) * 0.3)
    face(cv, far, "thatch", ROOF_L, lo=3.6, hi=6.2, seed=seed + 2)
    straw = (near | far) & (hash01(cv.xx.astype(int), cv.yy.astype(int) // 2, seed) < 0.3)
    cv.shift(straw, -0.9)
    cv.fill(cv.line_mask([(x0 - 1.4 * k, top - rh * 0.58), (x0 + w + 1.4 * k, top - rh * 0.58)], 0.9 * k), "thatch", tone=6.2, new_obj=False)
    cv.shift(cv.line_mask([(x0 - 2.4 * k, top + 1.8 * k), (x0 + w + 2.4 * k, top + 1.8 * k)], 0.6), -1.8)
    cx = x0 + (w * 0.25 if flip else w * 0.72)
    ch = cv.rect(cx, top - rh * 0.9, cx + 2.6 * k, top - rh * 0.5)
    face(cv, ch, "wall", FRONT, lo=2.0, hi=5.6, seed=seed + 3)
    smoke = hash01(int(x), int(y), seed + 11) > 0.45
    for i, (sx, sy, rr) in enumerate([(1.3, -2.4, 1.2), (2.4, -4.8, 1.6), (1.6, -7.4, 1.9)] if smoke else []):
        puff = cv.circle(cx + sx * k, top - rh * 0.9 + sy * k, rr * k)
        cv.fill(puff, "smoke", light=cv.dome(puff), lo=3.0 - i * 0.3, hi=5.6, dither=0.6, new_obj=False)


def garden(cv, T, x0, y0, x1, y1, seed):
    """A kitchen garden: rows of greens on dug earth behind a wattle fence (posts and rails)."""
    k = T.k
    bed = cv.rect(x0, y0, x1, y1)
    cv.fill(bed, "earth", tone=2.4, dither=0.3)
    rows = bed & (cv.yy.astype(int) % 3 == 1)
    cv.fill(rows & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed) < 0.8), "leaf", tone=4.2, new_obj=False)
    cv.fill(rows & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed + 3) < 0.08), "flower_red", tone=3, new_obj=False)
    fence(cv, T, [(x0, y1), (x1, y1)])


def fence(cv, T, pts):
    k = T.k
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(bx - ax, by - ay) / (3.4 * k)))
        for i in range(n + 1):
            px, py = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
            cv.fill(cv.rect(px - 0.5, py - 3.6 * k, px + 0.6, py + 0.5), "wood", tone=2.6, new_obj=False)
        for h in (1.2, 2.8):
            cv.fill(cv.line_mask([(ax, ay - h * k), (bx, by - h * k)], 0.5), "wood", tone=4.2, new_obj=False)


def haystack(cv, T, x, y, seed):
    k = T.k
    m = cv.ellipse(x, y - 4.4 * k, 5.4 * k, 5.0 * k) | cv.rect(x - 5.4 * k, y - 4.4 * k, x + 5.4 * k, y)
    part(cv, m, "thatch", lo=1.6, hi=6.2, radius=4 * k)
    cv.shift(m & (hash01(cv.xx.astype(int), cv.yy.astype(int) // 2, seed) < 0.3), -0.9)
    cv.fill(cv.line_mask([(x - 5.4 * k, y - 4.4 * k), (x + 5.4 * k, y - 4.4 * k)], 0.5), "thatch", tone=2, new_obj=False)
    cv.fill(cv.line_mask([(x + 6 * k, y), (x + 3.4 * k, y - 9 * k)], 0.5), "wood", tone=3.2, new_obj=False)


def cart(cv, T, x, y, seed):
    """A hand cart, its shafts on the ground, a barrel and sacks in it."""
    k = T.k
    part(cv, cv.ellipse(x + 3 * k, y - 3 * k, 1.6 * k, 1.3 * k), "wood", lo=1.6, hi=4.6)
    bed = cv.rect(x - 6 * k, y - 6.4 * k, x + 4 * k, y - 3 * k)
    face(cv, bed, "wood", FRONT, lo=2.2, hi=5.0, seed=seed)
    planks(cv, bed, every=2, horizontal=True, seed=seed)
    sack = cv.ellipse(x - 2.4 * k, y - 8 * k, 2.6 * k, 2.2 * k)
    part(cv, sack, "cream", lo=1.4, hi=5.0, radius=2 * k)
    barrel = cv.rect(x + 0.4 * k, y - 10 * k, x + 3.4 * k, y - 6 * k)
    part(cv, barrel, "wood", lo=1.6, hi=5.4, light=cv.cylinder(barrel, x + 1.9 * k, 1.6 * k))
    cv.fill(barrel & (cv.yy.astype(int) % int(2 * k) == 0), "iron", tone=2.4, new_obj=False)
    cv.fill(cv.line_mask([(x + 4 * k, y - 4.4 * k), (x + 11 * k, y - 0.5)], 0.6), "wood", tone=3.4, new_obj=False)
    wheel = cv.circle(x - 3 * k, y - 2.6 * k, 2.8 * k)
    part(cv, wheel, "wood", lo=1.4, hi=4.6, radius=2 * k)
    cv.fill(cv.circle(x - 3 * k, y - 2.6 * k, 1.6 * k), "wood", tone=1.2, new_obj=False)
    cv.fill(cv.circle(x - 3 * k, y - 2.6 * k, 0.6 * k), "iron", tone=4, new_obj=False)


def market_cross(cv, T, x, y):
    """At the crossing: a stone shaft on two steps, a small cross on top."""
    k = T.k
    for i, r in enumerate((4.2, 3.0)):
        st = cv.rect(x - r * k, y - (i + 1) * 1.6 * k, x + r * k, y - i * 1.6 * k)
        cv.fill(st, "wall", light=cv.plane(st, FRONT), lo=3.2 + i, hi=6 + i * 0.5, new_obj=False)
        cv.fill(cv.rect(x - r * k, y - (i + 1) * 1.6 * k, x + r * k, y - (i + 1) * 1.6 * k + 1), "wall", tone=7.2, new_obj=False)
    shaft = cv.rect(x - 0.9 * k, y - 11 * k, x + 0.9 * k, y - 3.2 * k)
    part(cv, shaft, "wall", lo=2.2, hi=6.6, light=cv.cylinder(shaft, x, 0.9 * k))
    cv.fill(cv.rect(x - 2.4 * k, y - 10.4 * k, x + 2.4 * k, y - 9.4 * k), "wall", tone=6.6, new_obj=False)
    cv.fill(cv.rect(x - 0.9 * k, y - 13 * k, x + 0.9 * k, y - 11 * k), "wall", tone=6.8, new_obj=False)


def plaza_mask(T, cv, seed):
    """The village's open ground: a worn dirt round at the tile's centre, its edge wobbling so it is no
    perfect circle. The roads stop where they reach it."""
    k = T.k
    cx, cy = T.P((50, 50))
    rng = np.random.default_rng(seed + 17)
    ang = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    wob = np.zeros_like(ang)
    for f, a in ((2, 1.1), (3, 0.9), (5, 0.6), (7, 0.35)):
        wob += a * np.sin(f * ang + rng.uniform(0, 2 * np.pi))
    r = (19.5 + wob) * k
    pts = [(cx + np.cos(t) * rr, cy + np.sin(t) * rr * 0.92) for t, rr in zip(ang, r)]
    return cv.poly(pts)


def paint_plaza(T, cv, m, fine, seed):
    """Packed earth, paler where feet wear it in the middle, darker and rutted towards the rim, pebbles
    and the odd tuft; a dark verge where the grass starts."""
    k = T.k
    cx, cy = T.P((50, 50))
    d = np.hypot(cv.xx - cx, cv.yy - cy) / (19.5 * k)
    cv.fill(m, "road", light=0.72 - 0.25 * d + 0.12 * fine, lo=1.6, hi=6.2, dither=0.5)
    xx, yy = cv.xx.astype(int), cv.yy.astype(int)
    rim = m & ~np.roll(np.roll(m, 2, 0), 0, 1) | m & ~np.roll(m, -2, 0) | m & ~np.roll(m, 2, 1) | m & ~np.roll(m, -2, 1)
    cv.shift(rim, -0.9, dither=0.4)
    cv.shift(m & (hash01(xx, yy, seed + 4) < 0.03), 1.4)
    cv.shift(m & (hash01(xx, yy, seed + 5) < 0.02), -1.2)
    tufts = m & (d > 0.55) & (hash01(xx // 2, yy // 2, seed + 6) < 0.05)
    cv.fill(tufts, "meadow", tone=3.6, new_obj=False)
    near = np.zeros_like(m)
    for dy in (-2, -1, 1, 2):
        for dx in (-2, -1, 1, 2):
            near |= np.roll(np.roll(m, dy, 0), dx, 1)
    cv.shift(near & ~m & (cv.rid == cv.ramp_id("meadow")), -1.0, dither=0.4)


def road_sides(sh):
    sides = set()
    for road in sh["roads"]:
        for x, y in road:
            if y <= 0.5:
                sides.add("n")
            if y >= 99.5:
                sides.add("s")
            if x <= 0.5:
                sides.add("w")
            if x >= 99.5:
                sides.add("e")
    return sides


# where each corner's cottage stands round the square: (x, front's y) in tile units
SEATS = {"nw": (30, 36), "ne": (70, 36), "sw": (30, 88), "se": (70, 88)}


def hamlet(T, scene, sh, seed):
    """Cottages gathered close round the square, one in each corner the roads leave; where a side has no
    road, a two-storey inn closes the square there, unless a town's wall already does. A cart, barrels and a haystack about the place."""
    import town as towns

    k = T.k
    rng = np.random.default_rng(seed)
    sides = road_sides(sh)
    missing = ({"n", "e", "s", "w"} - sides) or set()
    for c, (cx, cy) in SEATS.items():
        if c[0] in missing or c[1] in missing:
            continue  # the inn stands there
        x, y = T.P((cx, cy))
        s = int(rng.integers(0, 1 << 20))
        scene.add(y, lambda cv, x=x, y=y, s=s, c=c: cottage(cv, T, x, y, s, flip=c[1] == "e"))
        ox = -1 if c[1] == "w" else 1
        if hash01(int(x), int(y), seed) > 0.4:
            fx = x + ox * 13 * k
            scene.add(y + 1, lambda cv, fx=fx, y=y: fence(cv, T, [(fx - 3.5 * k, y), (fx + 3.5 * k, y)]))
    # where a town takes the side, its wall closes the square: no inn to crowd it
    for side in () if sh["towns"] else missing:
        if side == "n":
            x, y = T.P((50, 33))
            scene.add(y, lambda cv, x=x, y=y: towns.house(cv, T, x - 15 * k, y, round(30 * k), 13 * k, seed + 3, storeys=2, gable=False))
        elif side == "s":
            x, y = T.P((50, 93))
            scene.add(y, lambda cv, x=x, y=y: towns.house(cv, T, x - 15 * k, y, round(30 * k), 13 * k, seed + 3, storeys=2, gable=False))
        else:
            ex = 79 if side == "e" else 21
            x, y = T.P((ex, 66))
            scene.add(y, lambda cv, x=x, y=y: towns.house(cv, T, x - 12 * k, y, round(24 * k), 13 * k, seed + 3, storeys=2, gable=True))
    # about the square: a cart at its edge, barrels by a door, a haystack out behind
    x, y = T.P((44, 60))
    scene.add(y, lambda cv: cart(cv, T, x, y, seed))
    bx, by = T.P((40, 41))
    for i, (dx, dy) in enumerate(((0, 0), (2.8, 0.6), (1.2, 2.2))):
        scene.add(by + dy * k, lambda cv, X=bx + dx * k, Y=by + dy * k, i=i: barrel(cv, T, X, Y))
    hx, hy = T.P((88, 94) if "e" not in missing else (12, 94))
    scene.add(hy, lambda cv: haystack(cv, T, hx, hy, seed))


def barrel(cv, T, x, y):
    k = T.k
    b = cv.rect(x - 1.4 * k, y - 3.4 * k, x + 1.4 * k, y)
    part(cv, b, "wood", lo=1.6, hi=5.4, light=cv.cylinder(b, x, 1.4 * k))
    cv.fill(b & (np.abs(cv.yy - (y - 1)) < 0.5) | b & (np.abs(cv.yy - (y - 2.6 * k)) < 0.5), "iron", tone=2.4, new_obj=False)
    cv.fill(cv.ellipse(x, y - 3.4 * k, 1.4 * k, 0.6 * k), "wood", tone=4.6, new_obj=False)
