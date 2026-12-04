"""The buildings: chunky blocks of wood with a few large cuts. Loaded by `build.py` into its
namespace.
"""

import math
import random

import bmesh


def planks(c, m, cx, y, eave, ridge, half, depth, thick=0.042, seed=0):
    """A pitched roof of two boards over a gable `half` wide, from `eave` up to `ridge`."""
    pitch = math.atan2(ridge - eave, half)
    length = math.hypot(half, ridge - eave) + 0.055
    for s in (-1, 1):
        x = cx + s * (half / 2 + 0.014 + math.sin(pitch) * thick / 2)
        z = (eave + ridge) / 2 - 0.013 + math.cos(pitch) * thick / 2
        carve(c, m, (x, y, z), (length, depth, thick), (0, s * pitch, 0), bevel=0.009,
              hand=0.004, seed=seed + s + 2)


def arch(cx, w, h, z=0.0):
    return curve([(cx - w, z, 1), (cx + w, z, 1), (cx + w, z + h * 0.62), (cx, z + h),
                  (cx - w, z + h * 0.62)])


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def build_lodge():
    c = coll("lodge")
    walls = wood(PAINT, "lodge", along=(1, 0, 0))
    roof = wood(PAINT_PALE, "lodge-roof", along=(1, 0, 0), grain=0.5)
    deep, ink = wood(PAINT_DEEP, "lodge-deep"), wood(PAINT_INK, "lodge-ink")
    cut(c, walls, [(-0.17, 0.0), (0.17, 0.0), (0.172, 0.205), (0.0, 0.362), (-0.172, 0.205)], 0.28,
        (0, 0.02, 0), bevel=0.016, hand=0.003, seed=8)
    planks(c, roof, 0.0, 0.02, 0.205, 0.37, 0.172, 0.35, seed=9)
    carve(c, deep, (0.105, 0.08, 0.37), (0.068, 0.075, 0.16), (0, 0, 0.07), seed=11)
    face = -0.123
    for z in (0.066, 0.136):  # the joints between its logs
        paint(c, deep, rect(-0.166, z, 0.166, z + 0.011), face)
    paint(c, ink, arch(-0.062, 0.048, 0.158), face - 0.005)
    paint(c, deep, rect(0.036, 0.078, 0.128, 0.166), face - 0.005)
    paint(c, ink, rect(0.05, 0.092, 0.114, 0.152), face - 0.009)
    paint(c, deep, oval(0.0, 0.266, 0.032, 0.032, 12), face)


def build_mill():
    c = coll("mill")
    walls = wood(PAINT_MID, "mill")
    roof = wood(PAINT_PALE, "mill-roof", along=(1, 0, 0), grain=0.5)
    deep, ink = wood(PAINT_DEEP, "mill-deep"), wood(PAINT_INK, "mill-ink")
    cut(c, walls, [(-0.215, 0.0), (0.075, 0.0), (0.077, 0.22), (-0.07, 0.355), (-0.217, 0.22)], 0.26,
        (0, 0.05, 0), bevel=0.016, hand=0.003, seed=12)
    planks(c, roof, -0.07, 0.05, 0.22, 0.362, 0.147, 0.33, seed=13)
    paint(c, ink, arch(-0.14, 0.045, 0.15), -0.083)
    paint(c, deep, oval(-0.07, 0.262, 0.028, 0.028, 12), -0.083)
    # the saw blade: one hooked disc, standing proud of the front
    cx, cz, y = 0.13, 0.168, -0.15
    teeth = []
    for i in range(13):
        a = i / 13 * math.tau
        for da, r in ((0.0, 0.172), (0.12, 0.13), (0.3, 0.126)):
            teeth.append((cx + r * math.cos(a + da), cz + r * math.sin(a + da)))
    cut(c, wood(PAINT_PALE, "saw", grain=0.5, fill=0.8), teeth, 0.045, (0, y, 0), bevel=0.004, hand=0.0)
    paint(c, deep, oval(cx, cz, 0.072, 0.072, 20), y - 0.025)
    paint(c, ink, oval(cx, cz, 0.026, 0.026, 12), y - 0.031)


def build_workshop():
    c = coll("workshop")
    walls = wood(PAINT, "workshop", along=(1, 0, 0))
    roof = wood(PAINT_PALE, "workshop-roof", along=(1, 0, 0), grain=0.5)
    deep, ink = wood(PAINT_DEEP, "workshop-deep"), wood(PAINT_INK, "workshop-ink")
    # one block for the house, sawn to a slope
    cut(c, walls, [(-0.215, 0.0), (0.215, 0.0), (0.22, 0.205), (-0.222, 0.318)], 0.27,
        (0, 0.035, 0), bevel=0.018, hand=0.003, seed=4)
    # a single thick roof board, overhanging
    carve(c, roof, (-0.002, 0.03, 0.296), (0.52, 0.35, 0.055), (0, math.radians(14.6), 0.012),
          bevel=0.01, seed=5)
    carve(c, deep, (-0.135, 0.1, 0.4), (0.085, 0.085, 0.2), (0, 0, 0.06), seed=6)
    carve(c, roof, (-0.136, 0.1, 0.512), (0.118, 0.118, 0.036), (0, 0, -0.05), bevel=0.01, seed=7)
    face = -0.103
    paint(c, ink, curve([(-0.01, 0.0, 1), (0.17, 0.0, 1), (0.168, 0.115), (0.08, 0.172),
                         (-0.008, 0.115)]), face)
    paint(c, deep, [(-0.165, 0.075), (-0.085, 0.074), (-0.084, 0.15), (-0.166, 0.152)], face)
    paint(c, ink, [(-0.152, 0.088), (-0.098, 0.087), (-0.097, 0.138), (-0.153, 0.139)], face - 0.004)
    # the anvil, sawn from one offcut and stood before the door
    anvil = curve([
        (-0.05, 0.0, 1), (0.072, 0.0, 1), (0.06, 0.03), (0.036, 0.048), (0.04, 0.066, 1),
        (0.086, 0.07, 1), (0.088, 0.12, 1), (-0.04, 0.12, 1), (-0.116, 0.108, 1),
        (-0.062, 0.078), (-0.022, 0.064, 1), (-0.016, 0.046), (-0.038, 0.028),
    ], 4)
    cut(c, wood(PAINT, "anvil", along=(1, 0, 0), grain=0.45), anvil, 0.085, (0.055, -0.2, 0),
        bevel=0.009)


def egg(c, m, loc, size, tilt):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=14, radius=0.5)
    for v in bm.verts:  # narrower towards the top
        v.co.x *= 1.0 - 0.28 * v.co.z
        v.co.y *= 1.0 - 0.28 * v.co.z
    obj(c, bm, m, loc, size, (0, tilt, 0), True)


def build_eyrie():
    """A great nest on a stump: a woven ring of cut sticks round pale eggs, with sticks jutting out
    past the rim so it still reads as a nest when it is a thumbnail."""
    c = coll("eyrie")
    rng = random.Random(5)
    dowel(c, wood(PAINT, "eyrie-stump"), (0, 0, 0.0), (0, 0, 0.12), 0.15, 0.12, 11, 0.012)
    dowel(c, wood(PAINT_DEEP, "eyrie-bowl"), (0, 0, 0.1), (0, 0, 0.19), 0.17, 0.235, 16, 0.01)
    dowel(c, wood(PAINT_INK, "eyrie-hollow"), (0, 0, 0.185), (0, 0, 0.2), 0.2, None, 20, 0.002)
    sticks = [wood(PAINT_MID, "stick-a", grain=0.45), wood(PAINT, "stick-b", grain=0.45),
              wood(PAINT_DEEP, "stick-c", grain=0.45)]
    for layer, (z, r, n) in enumerate(((0.19, 0.235, 12), (0.228, 0.222, 11), (0.265, 0.212, 10))):
        for i in range(n):
            a = (i + layer * 0.45) / n * math.tau + rng.uniform(-0.1, 0.1)
            span = rng.uniform(0.36, 0.5)
            ends = []
            for s in (-1, 1):
                rr = r + rng.uniform(-0.016, 0.022)
                ends.append((rr * math.cos(a + s * span), rr * math.sin(a + s * span),
                             z + rng.uniform(-0.024, 0.024)))
            dowel(c, sticks[(i + layer) % 3], ends[0], ends[1], rng.uniform(0.018, 0.025), None, 8, 0.004)
    for i in range(6):  # sticks poking out
        a = i / 6 * math.tau + 0.5
        dowel(c, sticks[i % 2], (0.17 * math.cos(a), 0.17 * math.sin(a), 0.2),
              (0.325 * math.cos(a + 0.22), 0.325 * math.sin(a + 0.22), rng.uniform(0.23, 0.31)),
              0.017, 0.008, 7, 0.003)
    shell = wood(PAINT_PALE, "egg", grain=0.34, wear=0.0, fill=0.7)
    for x, y, t in ((-0.078, -0.02, -0.22), (0.082, -0.035, 0.24), (0.004, 0.075, 0.04)):
        egg(c, shell, (x, y, 0.295), (0.115, 0.115, 0.17), t)


def build_den():
    c = coll("den")
    mound = wood(PAINT_MID, "den", along=(1, 0, 0))
    pale, deep, ink = (wood(PAINT_PALE, "den-pale", fill=0.82), wood(PAINT_DEEP, "den-deep"),
                       wood(PAINT_INK, "den-ink"))
    cut(c, mound, curve([(-0.268, 0.0, 1), (-0.252, 0.13), (-0.178, 0.268), (-0.045, 0.34),
                         (0.11, 0.315), (0.222, 0.2), (0.268, 0.0, 1)]), 0.25, (0, 0.03, 0),
        bevel=0.03, hand=0.003, seed=14)
    face = -0.096
    cut(c, pale, arch(-0.01, 0.112, 0.215), 0.04, (0, -0.1, 0), bevel=0.01, hand=0.0)
    paint(c, ink, arch(-0.01, 0.078, 0.168), -0.123)
    for x, z, t, m in ((-0.15, 0.222, 0.7, pale), (-0.082, 0.275, 0.15, deep), (0.118, 0.248, -0.5, pale),
                       (0.175, 0.162, -1.1, deep), (0.035, 0.282, -0.1, pale), (-0.19, 0.13, 1.1, deep)):
        leaf = [(-0.058, 0.0, 1), (-0.012, 0.03), (0.058, 0.0, 1), (-0.012, -0.03)]
        ca, sa = math.cos(t), math.sin(t)
        paint(c, m, curve([(x + p[0] * ca - p[1] * sa, z + p[0] * sa + p[1] * ca, *p[2:]) for p in leaf]),
              face - 0.006, 0.014)
    dowel(c, deep, (0.1, 0.07, 0.28), (0.125, 0.07, 0.42), 0.038, 0.032, 10)
    paint(c, deep, oval(0.045, 0.085, 0.012, 0.012, 8), -0.131)


def build_ruin():
    """Untinted: broken stonework on a mossy footing, with a fallen beam."""
    c = coll("ruin")
    rng = random.Random(11)
    rock = stone(("#666158", "#8f897d", "#b2ac9e"))
    dark = stone(("#4f4b44", "#706b61", "#8f897d"))
    moss = mottled("moss", ("#475530", "#6a7a45", "#8f9d62"), big=11.0, fine=55.0, mix=0.6, bump=0.018,
                   fill=0.12)
    blob(c, moss, 0.285, 0.0, 0.028, rng, 0.1, 40, 0.94, 0.012)
    cut(c, rock, [(-0.22, 0.0), (-0.07, 0.0), (-0.072, 0.15), (-0.105, 0.17), (-0.105, 0.272),
                  (-0.15, 0.285), (-0.152, 0.232), (-0.218, 0.222)], 0.085, (0, 0.1, 0), bevel=0.012,
        hand=0.004, seed=15)
    cut(c, rock, [(0.062, 0.0), (0.205, 0.0), (0.202, 0.26), (0.17, 0.262), (0.168, 0.345),
                  (0.1, 0.355), (0.098, 0.292), (0.06, 0.282)], 0.095, (0, 0.095, 0), bevel=0.012,
        hand=0.004, seed=16)
    for i, (x, z, w, h) in enumerate(((-0.035, 0.035, 0.09, 0.062), (0.028, 0.034, 0.075, 0.06),
                                      (-0.004, 0.097, 0.085, 0.056))):
        carve(c, dark if i % 2 else rock, (x, 0.11, z + 0.018), (w, 0.075, h), (0, rng.uniform(-0.06, 0.06), 0),
              bevel=0.012, seed=17 + i)
    for i in range(8):  # rubble
        carve(c, rock if i % 3 else dark,
              (rng.uniform(-0.19, 0.2), rng.uniform(-0.18, 0.0), 0.045),
              (rng.uniform(0.05, 0.095), rng.uniform(0.04, 0.075), rng.uniform(0.035, 0.055)),
              (rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), rng.uniform(0, 3)), 0.012, 0.007, 30 + i)
    dowel(c, wood(OAK, "beam", fill=0.3), (-0.17, -0.02, 0.05), (0.1, 0.04, 0.2), 0.022, 0.019, 7)
