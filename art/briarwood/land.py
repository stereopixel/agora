"""The land: trodden clearings of worn earth and felted pines. Not wood, so the pieces stand out
from it. Loaded by `build.py` into its namespace.
"""

import math
import random

import bmesh


def tuft(c, m, x, y, z, s, rng):
    for _ in range(rng.randint(4, 7)):
        a, r = rng.uniform(0, math.tau), rng.uniform(0, 0.035) * s
        px, py = x + r * math.cos(a), y + r * math.sin(a)
        h = rng.uniform(0.055, 0.11) * s
        tip = (px + math.cos(a) * h * 0.55, py + math.sin(a) * h * 0.55, z + h)
        dowel(c, m, (px, py, z), tip, 0.023 * s, 0.002, 5, 0.0)


def pebble(c, m, x, y, z, s, rng):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5)
    for v in bm.verts:
        v.co *= rng.uniform(0.82, 1.18)
    obj(c, bm, m, (x, y, z), (0.12 * s, 0.095 * s, 0.075 * s), (0, 0, rng.uniform(0, 3)), True)


def stump(c, x, y, s, rng):
    seed = f"stump{rng.random():.4f}"
    dowel(c, wood(PAINT_DEEP, seed), (x, y, 0.06), (x, y, 0.06 + 0.1 * s),
          0.062 * s, 0.05 * s, 11, 0.006)
    top = 0.06 + 0.1 * s
    dowel(c, rings(PAINT_PALE, seed, (x, y, 0), 70.0),
          (x, y, top - 0.004), (x, y, top + 0.008), 0.044 * s, None, 11, 0.003)


def fern(c, m, x, y, z, s, rng):
    """A rosette of arching fronds, like the leaf rosettes round Marchwall's ground."""
    n = rng.randint(6, 9)
    spin = rng.uniform(0, math.tau)
    for i in range(n):
        a = spin + i / n * math.tau + rng.uniform(-0.15, 0.15)
        h = rng.uniform(0.1, 0.16) * s
        out = rng.uniform(0.08, 0.13) * s
        mid = (x + math.cos(a) * out * 0.55, y + math.sin(a) * out * 0.55, z + h)
        tip = (x + math.cos(a) * out * 1.1, y + math.sin(a) * out * 1.1, z + h * 0.45)
        dowel(c, m, (x, y, z), mid, 0.017 * s, 0.012 * s, 5, 0.0)
        dowel(c, m, mid, tip, 0.012 * s, 0.002, 5, 0.0)


def mushroom(c, m, cap, x, y, z, s):
    dowel(c, m, (x, y, z), (x, y, z + 0.05 * s), 0.014 * s, 0.012 * s, 7, 0.002)
    dowel(c, cap, (x, y, z + 0.045 * s), (x, y, z + 0.085 * s), 0.04 * s, 0.012 * s, 9, 0.006)


def build_glade(name, seed):
    """A trodden clearing: an uneven earth bank, a worn floor kept calm for the pieces, and grass,
    stones and stumps gathered in clumps on the bank only."""
    rng = random.Random(seed)
    c = coll(name)
    bank = mottled("bank", ("#686868", "#8a8a8a", "#a6a6a6"), big=5.0, fine=30.0, mix=0.55,
                   bump=0.025)
    floor = earth()
    grass = (foliage(("#6a6a6a", "#9a9a9a", "#bcbcbc")), foliage(("#8a8a8a", "#bbbbbb", "#dadada")))
    rock = stone()
    blob(c, bank, 1.0, 0.0, 0.07, rng, 0.075, 72, 0.945, 0.035)
    blob(c, floor, 0.87, 0.05, 0.05, rng, 0.05, 72, 0.975, 0.02)
    start = rng.uniform(0, math.tau)
    angle = 0.0
    while angle < math.tau - 0.35:
        a0 = start + angle
        kind = rng.random()
        for _ in range(rng.randint(2, 5)):
            a, r = a0 + rng.uniform(-0.13, 0.13), rng.uniform(0.885, 0.97)
            x, y = r * math.cos(a), r * math.sin(a)
            if kind < 0.6 or rng.random() < 0.3:
                tuft(c, rng.choice(grass), x, y, 0.07, rng.uniform(0.75, 1.15), rng)
            else:
                pebble(c, rock, x, y, 0.082, rng.uniform(0.55, 1.2), rng)
        if 0.45 < kind < 0.75:
            a, r = a0 + 0.1, rng.uniform(0.9, 0.97)
            fern(c, grass[1], r * math.cos(a), r * math.sin(a), 0.07, rng.uniform(0.9, 1.3), rng)
        if kind > 0.84:
            a = a0 + 0.22
            stump(c, 0.93 * math.cos(a), 0.93 * math.sin(a), rng.uniform(0.85, 1.15), rng)
        angle += rng.uniform(0.5, 0.95)
    for _ in range(3):  # toadstools at the bank's foot
        a = rng.uniform(0, math.tau)
        mushroom(c, wood(PAINT_PALE, "stalk", fill=0.8), wood(PAINT_DEEP, "cap"), 0.9 * math.cos(a),
                 0.9 * math.sin(a), 0.07, rng.uniform(0.8, 1.2))
    # a few small stones trodden into the floor, close to the bank
    for _ in range(14):
        a, r = rng.uniform(0, math.tau), rng.uniform(0.7, 0.84)
        pebble(c, rock, r * math.cos(a), r * math.sin(a), 0.094, rng.uniform(0.18, 0.42), rng)


def tier(c, m, x, y, z, r, h, rng, boughs=13):
    """One skirt of boughs: a ragged, drooping rim under a point."""
    bm = bmesh.new()
    top = bm.verts.new((x + rng.uniform(-0.012, 0.012), y + rng.uniform(-0.012, 0.012), z + h))
    n = boughs * 2
    spin = rng.uniform(0, math.tau)
    rim = []
    for i in range(n):
        a = spin + i / n * math.tau + rng.uniform(-0.07, 0.07)
        tipped = i % 2 == 0
        k = rng.uniform(0.93, 1.1) if tipped else rng.uniform(0.73, 0.84)
        drop = rng.uniform(-0.026, 0.0) if tipped else rng.uniform(0.008, 0.026)
        rim.append(bm.verts.new((x + r * k * math.cos(a), y + r * k * math.sin(a), z + drop * r * 5)))
    under = bm.verts.new((x, y, z + h * 0.18))
    for i in range(n):
        bm.faces.new((rim[i], rim[(i + 1) % n], top))
        bm.faces.new((rim[(i + 1) % n], rim[i], under))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj(c, bm, m)


def pine(c, x, y, s, rng):
    """A fir of five drooping skirts, darkest at the foot and palest at the tip, on a rooted trunk."""
    leaves = [foliage(("#707070", "#9a9a9a", "#bababa")), foliage(("#858585", "#b0b0b0", "#cccccc")),
              foliage(("#9a9a9a", "#c4c4c4", "#e0e0e0")), foliage(("#aeaeae", "#d8d8d8", "#f2f2f2"))]
    bark = wood(PAINT_DEEP, "trunk")
    dowel(c, bark, (x, y, 0.0), (x, y, 0.2 * s), 0.05 * s, 0.032 * s, 9)
    for i in range(4):  # roots flaring over the ground
        a = i / 4 * math.tau + rng.uniform(0, 1)
        dowel(c, bark, (x, y, 0.045 * s), (x + 0.075 * s * math.cos(a), y + 0.075 * s * math.sin(a), 0.0),
              0.02 * s, 0.012 * s, 5, 0.0)
    z = 0.1 * s
    tall = rng.uniform(0.95, 1.2)
    for k, (r, h) in enumerate([(0.29, 0.21), (0.245, 0.2), (0.2, 0.19), (0.155, 0.19), (0.1, 0.2)]):
        tier(c, leaves[min(k * 4 // 5, 3)], x, y, z, r * s * rng.uniform(0.92, 1.06), h * s * tall, rng,
             16 - k * 2)
        z += 0.1 * s * tall


def build_grove(name, seed, trees):
    rng = random.Random(seed)
    c = coll(name)
    for x, y, s in trees:
        pine(c, x, y, s * rng.uniform(0.86, 1.12), rng)
