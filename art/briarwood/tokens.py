"""The tokens: timber, the dam and unrest. Loaded by `build.py` into its namespace."""

import math


def log(c, x, y, z, length=0.37, r=0.062, turn=0.3, n=0):
    """A sawn log in true colour: bark round it, growth rings on both ends."""
    bark = mottled("bark", ("#3c2511", "#6b4526", "#8d6740"), big=14.0, fine=48.0, mix=0.62, bump=0.02,
                   stretch=(0.3, 1.0, 1.0), fill=0.18)
    axis = (math.cos(turn), math.sin(turn), 0.0)
    ends = [(x + s * axis[0] * length / 2, y + s * axis[1] * length / 2, z) for s in (-1, 1)]
    dowel(c, bark, ends[0], ends[1], r, None, 13, 0.008)
    for s, e in zip((-1, 1), ends):
        proud = (e[0] + s * axis[0] * 0.006, e[1] + s * axis[1] * 0.006, z)
        dowel(c, rings(TIMBER, f"log{n}{s}", e, 62.0, axis), e, proud, r * 0.83, None, 13, 0.002)


def build_timber():
    c = coll("timber")
    log(c, 0.0, -0.068, 0.064, n=1)
    log(c, -0.012, 0.062, 0.064, 0.35, n=2)
    log(c, 0.012, 0.0, 0.172, 0.34, 0.059, 0.25, 3)


def build_dam():
    c = coll("dam")
    bark = [wood(PAINT, "dam-a", grain=0.5), wood(PAINT_PALE, "dam-b", grain=0.5),
            wood(PAINT_DEEP, "dam-c", grain=0.5)]
    cap = wood(PAINT_PALE, "dam-cap", fill=0.82)
    for k in range(3):  # three courses of logs, bowed against the water
        joints = [-0.265, -0.105, 0.07, 0.262] if k % 2 == 0 else [-0.235, -0.025, 0.162, 0.235]
        for i, (a, b) in enumerate(zip(joints, joints[1:])):
            pa = (a, -0.045 + abs(a) ** 1.6 * 0.7, 0.058 + k * 0.078)
            pb = (b, -0.045 + abs(b) ** 1.6 * 0.7, 0.058 + k * 0.078)
            dowel(c, bark[(i + k) % 3], pa, pb, 0.043, 0.04, 11, 0.007)
    for x in (-0.205, 0.0, 0.205):
        y = -0.1 + abs(x) ** 1.6 * 0.7
        dowel(c, bark[2], (x, y, 0.0), (x, y, 0.285), 0.029, 0.026, 9)
        dowel(c, cap, (x, y, 0.285), (x, y, 0.315), 0.026, 0.006, 9, 0.002)


def build_unrest():
    c = coll("unrest")
    dowel(c, wood(PAINT_DEEP, "unrest-base"), (0, 0, 0.0), (0, 0, 0.05), 0.205, 0.19, 18, 0.012)

    def flame(m, s, y, thick):
        pts = [(0.0, 0.0, 1), (0.108, 0.035), (0.168, 0.14), (0.125, 0.29, 1), (0.096, 0.19, 1),
               (0.056, 0.265), (0.045, 0.47, 1), (-0.052, 0.355), (-0.062, 0.235, 1),
               (-0.13, 0.325, 1), (-0.17, 0.168), (-0.115, 0.048)]
        cut(c, m, curve([(p[0] * s, p[1] * s, *p[2:]) for p in pts]), thick, (0, y, 0.045),
            bevel=0.012, hand=0.0)

    flame(wood(PAINT_DEEP, "flame"), 1.0, 0.02, 0.085)
    flame(wood(PAINT_MID, "flame-mid"), 0.66, -0.048, 0.05)
    flame(wood(PAINT_PALE, "flame-core", fill=0.86), 0.36, -0.088, 0.034)
    lean(c, 20.0)
