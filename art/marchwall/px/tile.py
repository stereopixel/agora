"""One Marchwall tile in pixel art, seen in 3/4: the ground from above, and what stands on it (walls,
houses, the priory, trees) with its south face showing, rising over the tile to its north.

The tile's ground is an S x S square at the bottom of the image; HEAD rows above it hold what rises
past the tile's north edge. The board draws tiles north to south, so a tile covers the one behind.

The join contract (geometry.py) makes edges meet: a town side is town corner to corner, a road meets
its edge in the middle at a fixed width, the rest is meadow. On top of that every ground texture is
periodic with period S and drawn in board orientation (after the tile is turned), so any two tiles
that may touch share the same pixels across their edge. Nothing standing is drawn across a side edge.
"""

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))

import numpy as np

np.seterr(over="ignore")
from scipy import ndimage

from build import FRONT, ROOF_L, SIDE, courses, face, shingles
from canvas import Canvas, hash01
from color import ramp
from figure import part
from nature import canopy, trunk

import church
import hamlet
import town as towns

SHAPES = os.path.join(HERE, "..", "..", "..", "web", "src", "lib", "games", "marchwall", "shapes.json")

RAMPS = {
    "meadow": ramp("#6aa040", 8, lo=0.22, hi=0.9, shift=0.3),
    "road": ramp("#b08a58", 8, lo=0.2, hi=0.93, shift=0.28),
    "cobble": ramp("#a49a88", 8, lo=0.2, hi=0.93, shift=0.3, chroma=1.2),
    "wall": ramp("#c2b291", 9, lo=0.14, hi=0.95, shift=0.32, chroma=1.2),
    "plaster": ramp("#e4d2a8", 7, lo=0.3, hi=0.97, shift=0.25),
    "timber": ramp("#5a3a24", 7, lo=0.12, hi=0.62, shift=0.3),
    "slate": ramp("#5d6a7e", 8, lo=0.14, hi=0.86, shift=0.25),
    "banner": ramp("#2c4c98", 7, lo=0.16, hi=0.88, shift=0.2),
    "hedge": ramp("#3f7a34", 8, lo=0.12, hi=0.86, shift=0.32),
    "roof": ramp("#b8552c", 8, lo=0.16, hi=0.9, shift=0.3),
    "shutter": ramp("#3f6a5a", 7, lo=0.16, hi=0.8, shift=0.25),
    "smoke": ramp("#c8c4c0", 6, lo=0.5, hi=0.97, shift=0.15),
}


def shapes():
    with open(SHAPES) as f:
        return json.load(f)


def turn(p, rot):
    """geometry.ts turnPoint: a point of the unturned 100-unit tile, turned `rot` quarters clockwise."""
    x, y = p
    for _ in range(rot % 4):
        x, y = 100 - y, x
    return (x, y)


def turned(shape, rot):
    t = lambda line: [turn(p, rot) for p in line]
    return {
        "towns": [t(l) for l in shape["towns"]],
        "walls": [t(l) for l in shape["walls"]],
        "roads": [t(l) for l in shape["roads"]],
        "village": shape["village"],
        "priory": shape["priory"],
        "banner": turn(shape["banner"], rot) if shape["banner"] else None,
    }


def periodic_noise(S, cell, seed, octaves=3):
    """Smooth noise in -1..1 with period S on both axes, so it runs on across any tile edge."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    out = np.zeros((S, S), np.float32)
    amp = total = 0.0
    amp = 1.0
    n = max(2, round(S / cell))
    for _ in range(octaves):
        g = rng.uniform(-1, 1, (n, n)).astype(np.float32)
        out += amp * ndimage.map_coordinates(g, [yy * n / S, xx * n / S], order=3, mode="grid-wrap")
        total += amp
        amp *= 0.5
        n *= 2
    return np.clip(out / total * 1.6, -1, 1)


class Tile:
    def __init__(self, S):
        self.S = S
        self.k = S / 100.0
        self.HEAD = round(S * 0.5)
        self.H = S + self.HEAD

    def P(self, p):
        return (p[0] * self.k, self.HEAD + p[1] * self.k)

    def line(self, pts):
        return [self.P(p) for p in pts]


# ------------------------------------------------------------------ ground


def ground(T, sh, seed):
    """Meadow, roads and town cobbles: periodic textures in board orientation."""
    S, HEAD = T.S, T.HEAD
    cv = Canvas(S, T.H, RAMPS)
    g = np.zeros((T.H, S), bool)
    g[HEAD:, :] = True
    pad = lambda a: np.pad(a, ((HEAD, 0), (0, 0)))
    xx = cv.xx.astype(int) % S
    yy = (cv.yy.astype(int) - HEAD) % S
    big = pad(periodic_noise(S, S / 3, 11))
    fine = pad(periodic_noise(S, S / 12, 12, octaves=2))
    # meadow: broad light patches, mown stripes of tone, blades and the odd flower
    light = 0.56 + 0.2 * big + 0.06 * fine
    cv.fill(g, "meadow", light=light, lo=1.6, hi=6.0, dither=0.3)
    # blades: short upright strokes, lit tip over a dark foot, thicker in the lush patches
    blade = g & (hash01(xx // 1, yy // 2, 3) < 0.035 + 0.03 * (big > 0.1))
    cv.shift(blade & ((yy % 2) == 0), 0.9)
    cv.shift(blade & ((yy % 2) == 1), -0.7)
    inner = g.copy()
    inner[: HEAD + 2], inner[-2:], inner[:, :2], inner[:, -2:] = False, False, False, False
    for name, rate, h in (("flower_yel", 0.0016, 5), ("flower_vio", 0.001, 6), ("cream", 0.0013, 7)):
        f = inner & (hash01(xx, yy, h) < rate)
        for y, x in zip(*np.nonzero(f)):
            for dx, dy, t in ((0, 0, 3), (1, 0, 2), (0, 1, 1)):
                if inner[min(y + dy, T.H - 1), min(x + dx, S - 1)]:
                    cv.put(x + dx, y + dy, name, t + (2 if name == "cream" else 0))
    # town ground: cobbles, a little darker towards the walls
    town = np.zeros_like(g)
    for poly in sh["towns"]:
        town |= cv.poly(T.line(poly))
    town &= g
    if town.any():
        cv.fill(town, "cobble", light=0.55 + 0.12 * fine, lo=1.5, hi=5.5, dither=0.3)
        bh = 4 if S % 4 == 0 else 3
        courses(cv, town, bw=bh + 1 if S % (bh + 1) == 0 else bh * 2, bh=bh, seed=seed)
    # a village's square: roads stop at it
    plaza = hamlet.plaza_mask(T, cv, seed) if sh["village"] else np.zeros_like(g)
    # roads: verge, packed earth, two ruts and a grassy crown, all concentric with the centre line
    r = 6.4 * T.k
    for road in sh["roads"]:
        pts = T.line(road)
        verge = cv.line_mask(pts, r + 1.3) & g & ~town & ~plaza
        cv.shift(verge & ~cv.line_mask(pts, r), -1.1, dither=0.4)
        bed = cv.line_mask(pts, r) & g & ~town & ~plaza
        cv.fill(bed, "road", light=0.55 + 0.15 * fine, lo=1.6, hi=6.0, dither=0.5)
        ruts = cv.line_mask(pts, r * 0.6) & ~cv.line_mask(pts, r * 0.42) & bed
        cv.shift(ruts, -0.8, dither=0.3)
        edge = bed & ~cv.line_mask(pts, r - 1)
        cv.shift(edge, -0.6)
        crown = cv.line_mask(pts, r * 0.12) & bed & (hash01(xx, yy // 2, 22) < 0.45)
        cv.fill(crown, "meadow", light=0.5 + 0.2 * fine, lo=2.0, hi=4.5, new_obj=False)
        pebble = bed & (hash01(xx, yy, 21) < 0.03)
        cv.shift(pebble, 1.4)
    if sh["village"]:
        hamlet.paint_plaza(T, cv, plaza, fine, seed)
    return cv


# ------------------------------------------------------------------ standing things

class Scene:
    """What stands on the tile, painted back to front by the y of its base."""

    def __init__(self, T):
        self.T = T
        self.items = []

    def add(self, y, fn):
        self.items.append((y, len(self.items), fn))

    def paint(self, cv):
        for _, _, fn in sorted(self.items):
            fn(cv)


def meadow_dressing(T, scene, sh, blocked, seed):
    """A few bushes, trees and stones on open meadow, kept off roads, towns, spots and the edges."""
    k = T.k
    S = T.S
    rng = np.random.default_rng(seed + 99)
    placed = []
    for _ in range(40):
        x = rng.uniform(9, 91)
        y = rng.uniform(12, 92)
        px, py = T.P((x, y))
        if blocked[int(py), int(px)]:
            continue
        if any(math.hypot(x - sx, y - sy) < 13 for sx, sy in sh["spots"]):
            continue
        if any(math.hypot(x - a, y - b) < 15 for a, b in placed):
            continue
        placed.append((x, y))
        kind = rng.random()
        s = int(rng.integers(0, 1 << 20))
        if kind < 0.35:
            scene.add(py, lambda cv, px=px, py=py, s=s: tree(cv, T, px, py, s))
        elif kind < 0.8:
            scene.add(py, lambda cv, px=px, py=py, s=s: bush(cv, T, px, py, s))
        else:
            scene.add(py, lambda cv, px=px, py=py, s=s: rock(cv, T, px, py, s))
        if len(placed) >= 3:
            break


def tree(cv, T, x, y, seed):
    k = T.k
    trunk(cv, x, y - 7 * k, y, 1.0 * k, 1.4 * k, seed, roots=2, moss=0.2)
    canopy(cv, x, y - 11 * k, 6.5 * k, 5.5 * k, seed, ramp="leaf", leaf=1.8 * k)


def bush(cv, T, x, y, seed):
    k = T.k
    canopy(cv, x, y - 2.6 * k, 4.2 * k, 3.0 * k, seed, ramp="hedge", leaf=1.5 * k)


def rock(cv, T, x, y, seed):
    k = T.k
    m = cv.ellipse(x, y - 1.4 * k, 3.2 * k, 2.2 * k)
    part(cv, m, "stone", lo=1.4, hi=6.6, radius=2 * k)


# ------------------------------------------------------------------ the tile


def gates(sh):
    """Where roads cross a town wall: the point on the wall nearest each road, if the road reaches it."""
    out = []
    for road in sh["roads"]:
        for line in sh["walls"]:
            best = min(((math.hypot(rx - wx, ry - wy), (wx, wy)) for rx, ry in road for wx, wy in line), default=None)
            if best and best[0] < 3.0:
                out.append(best[1])
    return out


def seed_of(layout, rot):
    return (sum(map(ord, layout)) * 7 + rot) % 9973


def fixed(T, scene, sh, gcv, seed):
    """What stands wherever the followers go (walls, the banner tower, the priory, the hamlet), into
    `scene`; returns the towns' and the walls' pixel masks and the banner's clearing."""
    town = np.zeros((T.H, T.S), bool)
    for poly in sh["towns"]:
        town |= gcv.poly(T.line(poly))
    wall_px = np.zeros_like(town)
    gate_pts = gates(sh)
    for line in sh["walls"]:
        wall_px |= gcv.line_mask(T.line(line), 1.0)
        towns.wall_run(T, scene, line, seed, [g for g in gate_pts if g in [tuple(p) for p in line]])
    avoid = []
    if sh["banner"]:
        bx, by = T.P(sh["banner"])
        by = min(by + 8 * T.k, T.HEAD + T.S - 2)
        scene.add(by, lambda cv: towns.banner_tower(cv, T, bx, by, seed))
        r = 9 * T.k
        avoid.append((bx - r, by - r, bx + r, by + r))
    if sh["priory"]:
        church.priory(T, scene, seed)
    if sh["village"]:
        hamlet.hamlet(T, scene, sh, seed)
    return town, wall_px, avoid


def draw(layout, rot=0, S=160, shape=None):
    """RGBA of one layout at one turn: S x S ground at the bottom, HEAD rows above for what rises."""
    ground_px, up = layers(layout, rot, S, shape)
    out = up.copy()
    rows = out[-S:]
    bare = rows[..., 3] == 0
    rows[bare] = ground_px[bare]
    return out


_LAST = {}


def layers(layout, rot=0, S=160, shape=None):
    """(ground, standing) of one layout at one turn: the S x S ground with its cast shadows, and what
    stands on it, S wide by S + HEAD tall with the ground's rows at the bottom. The board draws every
    ground, then the lines between tiles, then what stands, north to south. The last pair is kept, so
    the two sprites of a tile cost one drawing."""
    key = (layout, rot, S)
    if key not in _LAST:
        _LAST.clear()
        _LAST[key] = _layers(layout, rot, S, shape)
    return _LAST[key]


def _layers(layout, rot, S, shape):
    from stands import stands  # noqa: E402 (stands reads this module)

    sh = turned(shape or shapes()[layout], rot)
    T = Tile(S)
    seed = seed_of(layout, rot)
    # where the followers stand on this turn of the tile: houses and dressing keep off them
    st = stands(layout, rot, S, shape)
    sh["spots"] = [p for k in ("towns", "roads", "fields") for p in st[k]] + (
        [st["priory"]] if st["priory"] else []
    )
    gcv = ground(T, sh, seed)
    scene = Scene(T)
    town, wall_px, avoid = fixed(T, scene, sh, gcv, seed)
    for p in st["towns"]:
        # a knight's lane: nothing stands on its feet, nor south of it close enough to rise over them
        x, y = T.P(p)
        avoid.append((x - 8 * T.k, y - 5 * T.k, x + 8 * T.k, y + 26 * T.k))
    towns.town_houses(T, scene, town, wall_px, seed, avoid)
    road = np.zeros_like(town)
    for line in sh["roads"]:
        road |= gcv.line_mask(T.line(line), 9 * T.k)
    blocked = ndimage.binary_dilation(town | wall_px, iterations=int(6 * T.k)) | road
    if sh["priory"]:
        blocked |= gcv.rect(*T.P((8, 18)), *T.P((92, 72)))
    if sh["village"]:
        blocked[:] = True
    meadow_dressing(T, scene, sh, blocked, seed)

    ocv = Canvas(S, T.H, RAMPS)
    scene.paint(ocv)
    things = ocv.render(outline="outer")
    # cast shadows: what stands throws its shape down and to the right onto the ground
    a = things[..., 3] > 0
    sx, sy = max(1, round(2.2 * T.k)), max(1, round(1.0 * T.k))
    sh_m = np.zeros_like(a)
    sh_m[sy:, sx:] = a[:-sy, :-sx]
    gcv.shift(sh_m & ~a & (gcv.rid >= 0), -1.6, dither=0.3)
    out = gcv.render(outline=None, cleanup=False)
    return np.ascontiguousarray(out[T.HEAD :]), things
