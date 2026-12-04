"""The warriors and the pawn: each one thick piece sawn from a plank, standing, with a few painted
details. Loaded by `build.py` into its namespace.
"""

import math

THICK = 0.12
FACE = -THICK / 2 - 0.001  # where paint sits on the front of a piece


def paints(name):
    """A figure's body wood and the shades its details are painted in."""
    return (wood(PAINT, name), wood(PAINT_PALE, name + "-pale", fill=0.82),
            wood(PAINT_DEEP, name + "-deep"), wood(PAINT_INK, name + "-ink"))


def eye(c, m, x, z, tilt, rx=0.022, rz=0.011):
    paint(c, m, oval(x, z, rx, rz, 14, tilt), FACE - 0.003)


def spear(c, x, top, y=-0.05):
    dowel(c, wood(PAINT_DEEP, "spear"), (x, y, 0.0), (x, y, top), 0.015)
    cut(c, wood(PAINT_PALE, "spearhead", fill=0.82),
        [(x, top + 0.105), (x + 0.036, top + 0.035), (x + 0.012, top - 0.008),
         (x - 0.012, top - 0.008), (x - 0.036, top + 0.035)], 0.036, (0, y, 0), bevel=0.007,
        hand=0.0)


def build_cat():
    """A soldier of the Marquise: upright, one paw on a spear, tail swept up behind."""
    c = coll("warrior-cat")
    body, pale, deep, ink = paints("cat")
    outline = curve([
        (-0.135, 0.0, 1), (-0.14, 0.042, 1), (-0.088, 0.07), (-0.078, 0.15), (-0.092, 0.2, 1),
        (-0.068, 0.255, 1), (-0.098, 0.308), (-0.172, 0.272, 1), (-0.208, 0.322), (-0.18, 0.365, 1),
        (-0.118, 0.372), (-0.07, 0.388, 1), (-0.128, 0.418, 1), (-0.106, 0.455), (-0.108, 0.5),
        (-0.126, 0.612, 1), (-0.046, 0.548, 1), (0.0, 0.556), (0.046, 0.548, 1), (0.126, 0.612, 1),
        (0.108, 0.5), (0.106, 0.455), (0.128, 0.418, 1), (0.07, 0.388, 1), (0.122, 0.358),
        (0.142, 0.29), (0.128, 0.215, 1), (0.088, 0.222, 1), (0.08, 0.29, 1), (0.066, 0.24),
        (0.092, 0.182, 1), (0.13, 0.142), (0.182, 0.15), (0.198, 0.23), (0.172, 0.33),
        (0.188, 0.425), (0.238, 0.458, 1), (0.248, 0.39), (0.234, 0.3), (0.254, 0.2),
        (0.228, 0.1), (0.166, 0.064), (0.09, 0.088, 1), (0.094, 0.05), (0.138, 0.036, 1),
        (0.134, 0.0, 1), (0.036, 0.0, 1), (0.024, 0.098), (0.0, 0.126, 1), (-0.024, 0.098),
        (-0.036, 0.0, 1),
    ])
    cut(c, body, outline, THICK, bevel=0.011, seed=1)
    for s in (-1, 1):
        paint(c, deep, [(s * 0.108, 0.576), (s * 0.058, 0.534), (s * 0.097, 0.506)], FACE)
        eye(c, ink, s * 0.045, 0.468, s * 0.42, 0.025, 0.011)
    paint(c, ink, [(-0.015, 0.436), (0.015, 0.436), (0.0, 0.418)], FACE - 0.003)
    # belt and a pale buckle
    paint(c, deep, [(-0.078, 0.236), (0.074, 0.236), (0.088, 0.198), (-0.089, 0.198)], FACE)
    paint(c, pale, [(-0.022, 0.238), (0.022, 0.238), (0.022, 0.196), (-0.022, 0.196)], FACE - 0.004)
    spear(c, -0.205, 0.575)
    lean(c, 27.0, -7.0)


def build_eagle():
    c = coll("warrior-eagle")
    body, pale, deep, ink = paints("eagle")
    half = [
        (-0.112, 0.0, 1), (-0.07, 0.072, 1), (-0.098, 0.128, 1), (-0.18, 0.098, 1),
        (-0.162, 0.168, 1), (-0.238, 0.17, 1), (-0.205, 0.236, 1), (-0.27, 0.268, 1),
        (-0.228, 0.318), (-0.238, 0.428, 1), (-0.162, 0.402), (-0.092, 0.35, 1),
    ]
    head = [
        (-0.074, 0.4), (-0.094, 0.475), (-0.078, 0.542), (-0.026, 0.58), (0.044, 0.572),
        (0.09, 0.532, 1), (0.152, 0.502), (0.168, 0.456), (0.154, 0.404, 1), (0.128, 0.434, 1),
        (0.078, 0.426, 1), (0.078, 0.386),
    ]
    other = [(-p[0], *p[1:]) for p in reversed(half)]
    feet = [(0.032, 0.0, 1), (0.0, 0.05, 1), (-0.032, 0.0, 1)]
    cut(c, body, curve(half + head + other + feet), THICK, bevel=0.011, seed=2)
    paint(c, pale, curve([(0.074, 0.502, 1), (0.146, 0.492), (0.16, 0.455), (0.151, 0.414, 1),
                          (0.126, 0.446, 1), (0.074, 0.44, 1)]), FACE)
    eye(c, ink, 0.03, 0.508, -0.12, 0.02, 0.016)
    paint(c, ink, [(-0.016, 0.534), (0.08, 0.528), (0.078, 0.545), (-0.014, 0.556)], FACE - 0.003)
    for z, w in ((0.318, 0.068), (0.25, 0.058), (0.182, 0.044)):  # breast feathers
        paint(c, deep, [(-w, z), (0.0, z - 0.034), (w, z), (w, z + 0.02), (0.0, z - 0.012),
                        (-w, z + 0.02)], FACE)
    for s in (-1, 1):  # the wings' long feathers
        for a, b in (((0.11, 0.33), (0.214, 0.352)), ((0.115, 0.275), (0.222, 0.272)),
                     ((0.108, 0.222), (0.184, 0.196))):
            paint(c, deep, [(s * a[0], a[1]), (s * b[0], b[1] + 0.008), (s * b[0], b[1] - 0.008),
                            (s * a[0], a[1] - 0.012)], FACE)
    lean(c, 27.0, 6.0)


def build_hedgehog():
    c = coll("warrior-hedgehog")
    _, pale, deep, ink = paints("hedgehog")
    body = wood(PAINT_MID, "hedgehog")
    spikes = []
    for i in range(23):  # the bristling back, point by point from the left hip over to the right
        a = math.radians(208 - i * 236 / 22)
        k = 1.0 if i % 2 == 0 else 0.8
        lift = 0.14 if i % 2 == 0 else 0.0
        spikes.append((0.218 * k * math.cos(a - lift * math.cos(a)), 0.268 + 0.268 * k * math.sin(a), 1))
    feet = [(0.132, 0.05, 1), (0.14, 0.0, 1), (0.04, 0.0, 1), (0.0, 0.052, 1), (-0.04, 0.0, 1),
            (-0.14, 0.0, 1), (-0.132, 0.05, 1)]
    cut(c, body, curve(spikes + feet, 2), THICK, bevel=0.008, seed=3)
    paint(c, pale, curve([
        (-0.1, 0.335), (-0.068, 0.388), (0.0, 0.352, 1), (0.068, 0.388), (0.1, 0.335),
        (0.084, 0.215), (0.044, 0.128), (0.0, 0.11), (-0.044, 0.128), (-0.084, 0.215),
    ]), FACE)
    for s in (-1, 1):
        eye(c, ink, s * 0.043, 0.288, s * 0.3, 0.02, 0.013)
        # a paw folded over the belt, and quills painted behind the face
        paint(c, deep, oval(s * 0.062, 0.142, 0.026, 0.022), FACE - 0.003)
        for x, z, t in ((0.142, 0.35, 0.9), (0.128, 0.26, 0.45), (0.12, 0.18, 0.15),
                        (0.095, 0.43, 1.2), (0.035, 0.455, 1.5)):
            paint(c, deep, oval(s * x, z, 0.034, 0.008, 10, t if s > 0 else -t), FACE)
    paint(c, ink, oval(0.0, 0.222, 0.026, 0.02), FACE - 0.003)
    paint(c, ink, [(-0.003, 0.21), (0.003, 0.21), (0.003, 0.178), (-0.003, 0.178)], FACE - 0.003)
    spear(c, 0.225, 0.45)
    lean(c, 27.0, 6.0)


def build_otter():
    c = coll("pawn-otter")
    body, pale, deep, ink = paints("otter")
    outline = curve([
        (-0.162, 0.0, 1), (-0.126, 0.14), (-0.108, 0.3), (-0.152, 0.362, 1), (-0.124, 0.43),
        (-0.142, 0.52), (-0.118, 0.605), (-0.058, 0.655), (0.026, 0.7, 1), (0.078, 0.648),
        (0.132, 0.59), (0.142, 0.515), (0.122, 0.43), (0.162, 0.378, 1), (0.208, 0.34),
        (0.205, 0.212), (0.152, 0.182, 1), (0.124, 0.19, 1), (0.14, 0.105), (0.178, 0.0, 1),
        (0.05, 0.0, 1), (0.0, 0.04, 1), (-0.05, 0.0, 1),
    ])
    cut(c, body, outline, THICK, bevel=0.012, seed=4)
    # the hood's shadow, and the face looking out of it
    paint(c, deep, curve([(-0.104, 0.52), (-0.07, 0.598), (0.0, 0.626), (0.072, 0.598),
                          (0.104, 0.52), (0.074, 0.432), (0.0, 0.405), (-0.074, 0.432)]), FACE)
    paint(c, pale, curve([(-0.076, 0.522), (-0.048, 0.572), (0.0, 0.558, 1), (0.048, 0.572),
                          (0.076, 0.522), (0.052, 0.452), (0.0, 0.432), (-0.052, 0.452)]), FACE - 0.005)
    for s in (-1, 1):
        paint(c, ink, oval(s * 0.034, 0.522, 0.014, 0.012, 12, s * 0.3), FACE - 0.009)
    paint(c, ink, oval(0.0, 0.482, 0.021, 0.015), FACE - 0.009)
    # the satchel strap across the cloak, its buckle, and the pack's flap
    paint(c, deep, [(-0.112, 0.338), (-0.096, 0.372), (0.132, 0.222), (0.12, 0.186)], FACE)
    paint(c, pale, oval(-0.056, 0.318, 0.022, 0.022, 10), FACE - 0.004)
    paint(c, deep, [(0.128, 0.318), (0.194, 0.318), (0.192, 0.274), (0.13, 0.262)], FACE)
    # a walking staff with a carved knob
    x, y = -0.205, -0.05
    dowel(c, wood(PAINT_DEEP, "staff"), (x, y, 0.0), (x, y, 0.6), 0.016)
    cut(c, wood(PAINT_PALE, "knob", fill=0.82), oval(x, 0.628, 0.042, 0.042, 8), 0.062, (0, y, 0),
        bevel=0.012, hand=0.0)
    lean(c, 27.0, -6.0)
