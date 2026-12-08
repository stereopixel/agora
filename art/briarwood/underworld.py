"""The Riverfolk and Underworld pieces: the lizard, otter, crow and mole warriors, the garden,
citadel and market, the trade, tunnel and plot tokens, the Lake's ferry and the Mountain's tower.
Same cut-wood look as the rest. Loaded by `build.py` into its namespace.
"""

import math


def _face_paints(c, name):
    return paints(name)


def build_lizard():
    """A Lost Souls cultist: a slim lizard in a hood, tail curling up behind, crest on its head."""
    c = coll("warrior-lizard")
    body, pale, deep, ink = paints("lizard")
    outline = curve([
        (-0.12, 0.0, 1), (-0.09, 0.1), (-0.085, 0.24), (-0.1, 0.36), (-0.075, 0.46), (-0.095, 0.55, 1),
        (-0.03, 0.6), (0.01, 0.66, 1), (0.04, 0.6), (0.085, 0.585), (0.17, 0.545, 1), (0.1, 0.5),
        (0.08, 0.44), (0.1, 0.34), (0.13, 0.22), (0.2, 0.18), (0.27, 0.22), (0.3, 0.32), (0.27, 0.4, 1),
        (0.235, 0.3), (0.2, 0.26), (0.165, 0.28), (0.14, 0.12), (0.13, 0.0, 1), (0.03, 0.0, 1),
        (0.0, 0.07, 1), (-0.03, 0.0, 1),
    ])
    cut(c, body, outline, THICK, bevel=0.011, seed=21)
    eye(c, ink, 0.035, 0.575, -0.1, 0.02, 0.015)
    for z in (0.5, 0.42, 0.34, 0.26, 0.18):  # belly scales
        paint(c, pale, [(-0.04, z), (0.0, z - 0.028), (0.04, z), (0.04, z + 0.012), (0.0, z - 0.012),
                        (-0.04, z + 0.012)], FACE)
    for z in (0.62, 0.55):  # the crest
        paint(c, deep, [(-0.02, z), (0.012, z + 0.04), (0.012, z)], FACE)
    paint(c, deep, [(0.085, 0.575), (0.165, 0.548), (0.16, 0.562), (0.085, 0.592)], FACE - 0.003)
    lean(c, 27.0, 6.0)


def build_company_otter():
    """A Riverfolk Company hand: a stout otter in a flat cap with a coin sack over the shoulder."""
    c = coll("warrior-otter")
    body, pale, deep, ink = paints("otter-w")
    outline = curve([
        (-0.17, 0.0, 1), (-0.13, 0.12), (-0.12, 0.26), (-0.15, 0.36), (-0.1, 0.43), (-0.12, 0.5, 1),
        (-0.08, 0.57), (-0.12, 0.6, 1), (0.0, 0.63), (0.12, 0.6, 1), (0.09, 0.57), (0.13, 0.5, 1),
        (0.1, 0.43), (0.15, 0.36), (0.21, 0.31), (0.3, 0.33, 1), (0.34, 0.24), (0.3, 0.12),
        (0.2, 0.1), (0.15, 0.0, 1), (0.04, 0.0, 1), (0.0, 0.04, 1), (-0.04, 0.0, 1),
    ])
    cut(c, body, outline, THICK, bevel=0.012, seed=22)
    paint(c, deep, [(-0.125, 0.585), (0.125, 0.585), (0.1, 0.63), (-0.1, 0.63)], FACE)  # the cap
    paint(c, pale, curve([(-0.07, 0.5), (0.0, 0.54), (0.07, 0.5), (0.05, 0.42), (-0.05, 0.42)]), FACE)
    for s in (-1, 1):
        eye(c, ink, s * 0.03, 0.495, s * 0.2, 0.012, 0.012)
    paint(c, ink, oval(0.0, 0.46, 0.018, 0.012), FACE - 0.003)
    paint(c, deep, oval(-0.04, 0.2, 0.09, 0.09, 14), FACE)  # the coin sack's bulge
    paint(c, pale, oval(-0.04, 0.2, 0.035, 0.035, 10), FACE - 0.004)
    lean(c, 27.0, -6.0)


def build_crow():
    """A Corvid conspirator: a sleek crow, beak forward, long tail feathers, one pale eye."""
    c = coll("warrior-crow")
    body, pale, deep, ink = paints("crow")
    outline = curve([
        (-0.1, 0.0, 1), (-0.14, 0.1), (-0.2, 0.0, 1), (-0.2, 0.12, 1), (-0.15, 0.24), (-0.14, 0.36),
        (-0.1, 0.46), (-0.06, 0.55, 1), (0.0, 0.6), (0.05, 0.58), (0.2, 0.52, 1), (0.05, 0.5),
        (0.06, 0.42), (0.12, 0.34), (0.15, 0.22), (0.1, 0.12), (0.06, 0.0, 1), (0.03, 0.06, 1),
        (0.0, 0.0, 1), (-0.04, 0.06, 1),
    ])
    cut(c, body, outline, THICK, bevel=0.011, seed=23)
    paint(c, pale, oval(0.02, 0.535, 0.022, 0.022, 10), FACE)
    paint(c, ink, oval(0.02, 0.535, 0.011, 0.011, 8), FACE - 0.003)
    for z in (0.34, 0.26, 0.18):  # wing feathers
        paint(c, deep, [(-0.1, z), (0.0, z - 0.05), (0.09, z), (0.09, z + 0.016), (0.0, z - 0.026),
                        (-0.1, z + 0.016)], FACE)
    paint(c, deep, [(-0.19, 0.12), (-0.15, 0.04), (-0.13, 0.12)], FACE)
    lean(c, 27.0, 6.0)


def build_mole():
    """A Duchy digger: a round mole with great claws forward and a shovel over one shoulder."""
    c = coll("warrior-mole")
    body, pale, deep, ink = paints("mole")
    outline = curve([
        (-0.15, 0.0, 1), (-0.18, 0.1), (-0.17, 0.26), (-0.13, 0.38), (-0.1, 0.5), (-0.04, 0.58),
        (0.04, 0.58), (0.12, 0.54), (0.24, 0.5, 1), (0.2, 0.45), (0.13, 0.42, 1), (0.16, 0.36),
        (0.28, 0.32, 1), (0.34, 0.27), (0.31, 0.2, 1), (0.25, 0.22, 1), (0.28, 0.13, 1), (0.2, 0.12),
        (0.17, 0.0, 1), (0.05, 0.0, 1), (0.0, 0.05, 1), (-0.05, 0.0, 1),
    ])
    cut(c, body, outline, THICK, bevel=0.012, seed=24)
    paint(c, pale, curve([(0.14, 0.5), (0.215, 0.495), (0.14, 0.47)]), FACE)  # the snout
    for s in (-0.02,):
        eye(c, ink, s, 0.525, 0.0, 0.012, 0.012)
    paint(c, deep, curve([(-0.09, 0.3), (0.0, 0.34), (0.1, 0.3), (0.09, 0.1), (-0.09, 0.1)]), FACE)  # waistcoat
    for z in (0.28, 0.2):
        paint(c, pale, oval(0.0, z, 0.014, 0.014, 8), FACE - 0.004)
    for z in (0.26, 0.2, 0.14):  # claws
        paint(c, pale, [(0.27, z), (0.33, z - 0.01), (0.27, z - 0.02)], FACE)
    spear(c, -0.22, 0.52)
    lean(c, 27.0, -6.0)


def build_garden():
    """A Lost Souls garden: a low fenced bed with three sprouts and a standing stone."""
    c = coll("garden")
    soil = wood(PAINT_DEEP, "garden-soil")
    fence = wood(PAINT, "garden-fence", along=(1, 0, 0))
    leaf = wood(PAINT_PALE, "garden-leaf", fill=0.82)
    dowel(c, soil, (0, 0, 0.0), (0, 0, 0.06), 0.24, 0.22, 20, 0.01)
    for i in range(12):
        a = i / 12 * math.tau
        x, y = 0.235 * math.cos(a), 0.235 * math.sin(a)
        dowel(c, fence, (x, y, 0.0), (x, y, 0.15), 0.017, 0.013, 7, 0.003)
    for k, (x, y, h) in enumerate(((-0.08, -0.05, 0.19), (0.08, -0.03, 0.15), (0.0, 0.08, 0.22))):
        dowel(c, wood(PAINT_MID, f"stem{k}"), (x, y, 0.05), (x, y, 0.05 + h), 0.012, 0.009, 6, 0.0)
        for s in (-1, 1):
            cut(c, leaf, curve([(0, 0, 1), (s * 0.07, 0.03), (s * 0.1, 0.0, 1), (s * 0.06, -0.035)]),
                0.02, (x, y, 0.05 + h * 0.75), hand=0.0, bevel=0.004)
        carve(c, leaf, (x, y, 0.07 + h), (0.05, 0.05, 0.05), bevel=0.01, hand=0.0)
    lean(c, 20.0)


def build_citadel():
    """A mole citadel: a stout stone keep with a crenellated top, a door and arrow slits."""
    c = coll("citadel")
    walls = wood(PAINT_MID, "citadel", along=(0, 0, 1))
    cap = wood(PAINT, "citadel-cap")
    deep, ink = wood(PAINT_DEEP, "citadel-deep"), wood(PAINT_INK, "citadel-ink")
    cut(c, walls, [(-0.2, 0.0), (0.2, 0.0), (0.17, 0.32), (-0.17, 0.32)], 0.3, (0, 0, 0), bevel=0.016,
        hand=0.003, seed=25)
    for i, x in enumerate((-0.13, -0.045, 0.045, 0.13)):  # battlements
        carve(c, cap, (x, 0.0, 0.365), (0.07, 0.32, 0.075), bevel=0.01, hand=0.002, seed=26 + i)
    carve(c, cap, (0, 0.0, 0.325), (0.4, 0.34, 0.025), bevel=0.008, hand=0.0, seed=30)
    face = -0.153
    paint(c, ink, arch(0.0, 0.06, 0.15), face)
    for x in (-0.12, 0.12):
        paint(c, ink, rect(x - 0.012, 0.15, x + 0.012, 0.25), face)
    paint(c, deep, rect(-0.19, 0.28, 0.19, 0.3), face)
    dowel(c, wood(PAINT_DEEP, "pole"), (0.0, 0.0, 0.35), (0.0, 0.0, 0.58), 0.009, None, 6, 0.0)
    cut(c, wood(PAINT_PALE, "flag", fill=0.82), [(0, 0.58), (0.12, 0.54), (0, 0.5)], 0.01,
        (0.0, 0.0, 0.0), hand=0.0, bevel=0.002)
    lean(c, 20.0)


def build_market():
    """A mole market: a plank stall under a scalloped awning with a crate and a sack."""
    c = coll("market")
    wall = wood(PAINT, "market", along=(1, 0, 0))
    awn = wood(PAINT_PALE, "market-awn", along=(1, 0, 0), grain=0.5)
    deep, ink = wood(PAINT_DEEP, "market-deep"), wood(PAINT_INK, "market-ink")
    cut(c, wall, [(-0.21, 0.0), (0.21, 0.0), (0.21, 0.2), (-0.21, 0.2)], 0.24, (0, 0.02, 0),
        bevel=0.014, hand=0.003, seed=31)
    carve(c, deep, (0.0, -0.03, 0.12), (0.34, 0.1, 0.045), bevel=0.01, hand=0.0, seed=32)  # counter
    for i in range(6):  # awning boards, alternate tone
        x = -0.175 + i * 0.07
        carve(c, awn if i % 2 else deep, (x, 0.0, 0.3), (0.07, 0.34, 0.03), (0.35, 0, 0), bevel=0.006,
              hand=0.0, seed=33 + i)
    for x in (-0.2, 0.2):
        dowel(c, wall, (x, -0.13, 0.0), (x, -0.13, 0.27), 0.015, 0.013, 7)
    face = -0.103
    paint(c, ink, rect(-0.05, 0.02, 0.05, 0.1), face)
    carve(c, deep, (0.27, -0.12, 0.05), (0.1, 0.1, 0.1), (0, 0, 0.3), bevel=0.01, seed=34)
    carve(c, wood(PAINT_PALE, "sack", fill=0.8), (-0.27, -0.1, 0.055), (0.1, 0.09, 0.11), (0, 0, -0.2),
          bevel=0.03, seed=35)
    lean(c, 20.0)


def build_trade():
    """A Company trade post: a crate with a rope and a coin on top."""
    c = coll("trade")
    crate = wood(PAINT, "trade", along=(1, 0, 0))
    deep = wood(PAINT_DEEP, "trade-deep")
    carve(c, crate, (0, 0, 0.09), (0.3, 0.26, 0.18), (0, 0, 0.1), bevel=0.012, seed=36)
    for x in (-0.09, 0.09):
        carve(c, deep, (x, -0.001, 0.09), (0.03, 0.27, 0.185), (0, 0, 0.1), bevel=0.004, hand=0.0, seed=37)
    dowel(c, wood(PAINT_PALE, "coin", fill=0.82), (0.0, 0.0, 0.2), (0.0, 0.0, 0.215), 0.08, None, 18, 0.004)
    lean(c, 20.0)


def build_tunnel():
    """A Duchy tunnel: a mound of earth with a dark round hole and a ring of loose clods."""
    c = coll("tunnel")
    rng = random.Random(9)
    dowel(c, wood(PAINT_MID, "tunnel-mound"), (0, 0, 0.0), (0, 0, 0.085), 0.215, 0.15, 18, 0.02)
    dowel(c, wood(PAINT_INK, "tunnel-hole"), (0, -0.03, 0.082), (0, -0.03, 0.095), 0.09, None, 16, 0.002)
    for i in range(7):
        a = i / 7 * math.tau + rng.uniform(-0.2, 0.2)
        r = rng.uniform(0.18, 0.22)
        carve(c, wood(PAINT_DEEP, f"clod{i}"), (r * math.cos(a), r * math.sin(a), 0.03),
              (rng.uniform(0.05, 0.08),) * 3, (0, 0, a), bevel=0.012, seed=40 + i)
    lean(c, 20.0)


def build_plot():
    """A Corvid plot token: a round slate, face down, with a crow feather pressed in."""
    c = coll("plot")
    dowel(c, wood(PAINT_DEEP, "plot"), (0, 0, 0.0), (0, 0, 0.055), 0.2, 0.19, 20, 0.014)
    dowel(c, wood(PAINT_MID, "plot-top"), (0, 0, 0.054), (0, 0, 0.062), 0.16, None, 20, 0.004)
    feather = curve([(0, -0.1, 1), (0.04, -0.03), (0.055, 0.05), (0.0, 0.12, 1), (-0.04, 0.05), (-0.04, -0.03)])
    cut(c, wood(PAINT_PALE, "plot-feather", fill=0.82), feather, 0.012, (0, 0, 0.07), (math.pi / 2, 0.4, 0),
        hand=0.0, bevel=0.003)
    lean(c, 20.0)


def build_ferry():
    """The Lake's ferry: a flat boat with a post and a pennant."""
    c = coll("ferry")
    hull = wood(PAINT, "ferry", along=(1, 0, 0))
    carve(c, hull, (0, 0, 0.05), (0.52, 0.22, 0.09), bevel=0.02, hand=0.003, seed=50)
    for s in (-1, 1):
        carve(c, wood(PAINT_DEEP, "ferry-bow"), (s * 0.27, 0, 0.09), (0.12, 0.16, 0.07), (0, 0, s * 0.5),
              bevel=0.012, hand=0.0, seed=51)
    dowel(c, wood(PAINT_DEEP, "mast"), (0, 0, 0.09), (0, 0, 0.4), 0.014, None, 7, 0.0)
    cut(c, wood(PAINT_PALE, "sail", fill=0.82), [(0.0, 0.38), (0.17, 0.2), (0.0, 0.14)], 0.012, (0, 0, 0),
        hand=0.0, bevel=0.003)
    lean(c, 20.0)


def build_tower():
    """The Mountain's Tower: a tall stone tower with a pointed roof guarding the pass."""
    c = coll("tower")
    walls = wood(PAINT_MID, "tower", along=(0, 0, 1))
    roof = wood(PAINT_PALE, "tower-roof")
    ink = wood(PAINT_INK, "tower-ink")
    dowel(c, walls, (0, 0, 0.0), (0, 0, 0.5), 0.15, 0.125, 12, 0.012)
    dowel(c, roof, (0, 0, 0.5), (0, 0, 0.72), 0.19, 0.0, 12, 0.0)
    paint(c, ink, arch(0.0, 0.04, 0.14), -0.15)
    paint(c, ink, rect(-0.012, 0.3, 0.012, 0.4), -0.135)
    lean(c, 20.0)


def _rocks(c, name, seed, spots):
    """A heap of faceted stones: (x, y, size, height-scale) each, grey so the web can tint it."""
    rng = random.Random(seed)
    tones = [stone(("#8a8a8a", "#aaaaaa", "#c8c8c8")), stone(("#767676", "#999999", "#b8b8b8")),
             stone(("#9c9c9c", "#bcbcbc", "#dadada"))]
    for i, (x, y, s, h) in enumerate(spots):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.5)
        for v in bm.verts:
            v.co *= rng.uniform(0.8, 1.2)
        obj(c, bm, tones[i % 3], (x, y, s * h * 0.3), (s, s * rng.uniform(0.8, 1.1), s * h),
            (rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2), rng.uniform(0, 3)), False, 0.008)


def build_rubble():
    """A fall of stones across a closed Mountain path."""
    c = coll("rubble")
    _rocks(c, "rubble", 61, [(-0.2, 0.0, 0.26, 0.7), (0.05, 0.03, 0.3, 0.85), (0.24, -0.02, 0.22, 0.65),
                             (-0.05, -0.1, 0.2, 0.6), (0.12, 0.12, 0.18, 0.55), (-0.18, 0.12, 0.16, 0.5)])


def build_crag():
    """A craggy outcrop: tall faceted peaks leaning together, for the Mountain's wilds."""
    c = coll("crag")
    rng = random.Random(62)
    tones = [stone(("#7e7e7e", "#a0a0a0", "#c4c4c4")), stone(("#909090", "#b2b2b2", "#d2d2d2"))]
    for i, (x, y, r, h) in enumerate(((-0.16, 0.0, 0.2, 0.55), (0.12, 0.05, 0.24, 0.8), (0.0, -0.1, 0.16, 0.4),
                                      (0.26, -0.06, 0.13, 0.35), (-0.3, -0.04, 0.12, 0.3))):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=r, radius2=r * 0.12, depth=h)
        for v in bm.verts:
            v.co.x += rng.uniform(-0.02, 0.02)
            v.co.y += rng.uniform(-0.02, 0.02)
        solid(c, tones[i % 2], bm, 0.006, 1, (x, y, h / 2), (0, 0, rng.uniform(0, 3)))
    lean(c, 20.0)


def build_reeds():
    """A clump of reeds and cattails for a lake shore."""
    c = coll("reeds")
    rng = random.Random(63)
    stalk = wood(PAINT_MID, "reed")
    head = wood(PAINT_DEEP, "cattail")
    for i in range(9):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(0.0, 0.14)
        x, y = r * math.cos(a), r * math.sin(a)
        h = rng.uniform(0.28, 0.5)
        lx, ly = rng.uniform(-0.05, 0.05), rng.uniform(-0.05, 0.05)
        dowel(c, stalk, (x, y, 0.0), (x + lx, y + ly, h), 0.011, 0.006, 5, 0.0)
        if i % 3 == 0:
            dowel(c, head, (x + lx, y + ly, h * 0.78), (x + lx * 1.05, y + ly * 1.05, h * 0.78 + 0.1),
                  0.026, 0.02, 7, 0.004)
    lean(c, 20.0)
