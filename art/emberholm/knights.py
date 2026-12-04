"""Ashfleet's knights: standing figures sawn from wood, on a round base. Rank changes the whole
outline (helmet, shield, weapon, then a cape and a crown), and the shield carries as many chevrons.
Neutral greys, as the web tints them. Loaded by `build.py` into its namespace.

x is right, z up, the front toward -Y. Each figure is modelled upright with its feet at z = 0, then
leaned back to meet the tilted camera and stood on its base.
"""

from mathutils import Matrix

BASE = 0.045  # the base's height
BODY = 0.11  # the thickness of the figure's plank
FACE = -BODY / 2 - 0.001  # where paint sits on the figure's front
PROUD = -0.088  # the shield's plank, held in front


def woods(name):
    """A knight's woods: armour, the cloth under it, pale metal, dark trim and ink."""
    return (wood(PAINT, name, fill=0.8), wood(PAINT_MID, name + "-cloth", fill=0.9),
            wood(PAINT_PALE, name + "-pale", fill=0.82), wood(PAINT_DEEP, name + "-deep"),
            wood(PAINT_INK, name + "-ink"))


def chevron(c, m, x, z, w, y):
    paint(c, m, [(x - w, z), (x, z + w * 0.62), (x + w, z), (x + w, z - 0.026),
                 (x, z + w * 0.62 - 0.028), (x - w, z - 0.026)], y)


def blazon(c, m, outline, rim, face, x, zs, w, seed):
    """A shield held in front: its dark rim, its pale face and a chevron at each height in `zs`."""
    cut(c, rim, outline, 0.045, (0, PROUD, 0), bevel=0.009, seed=seed)
    xs, zz = [p[0] for p in outline], [p[1] for p in outline]
    mx, mz = (min(xs) + max(xs)) / 2, (min(zz) + max(zz)) / 2
    inner = [(mx + (px - mx) * 0.8, mz + (pz - mz) * 0.82) for px, pz in outline]
    paint(c, face, inner, PROUD - 0.024)
    for z in zs:
        chevron(c, m, x, z, w, PROUD - 0.029)


def hand(c, m, x, z):
    cut(c, m, oval(x, z, 0.033, 0.03, 12), 0.1, (0, -0.045, 0), bevel=0.012, hand=0.0)


def sword(c, m_blade, m_grip, x, hilt, tip, width):
    """Held point up: pommel, grip, crossguard and a blade."""
    y = -0.058
    cut(c, m_blade, [(x - width, hilt), (x + width, hilt), (x + width, tip - 0.06), (x, tip),
                     (x - width, tip - 0.06)], 0.036, (0, y, 0), bevel=0.007, hand=0.0)
    paint(c, m_grip, [(x - 0.004, hilt + 0.01), (x + 0.004, hilt + 0.01), (x + 0.004, tip - 0.075),
                      (x - 0.004, tip - 0.075)], y - 0.019)
    dowel(c, m_grip, (x - width - 0.05, y, hilt), (x + width + 0.05, y, hilt), 0.018)
    dowel(c, m_grip, (x, y, hilt - 0.085), (x, y, hilt), 0.016)
    dowel(c, m_blade, (x, y, hilt - 0.115), (x, y, hilt - 0.08), 0.027, 0.027, 10, 0.008)


def militia(c):
    """Rank 1: a round open helm with a brim, the face showing, a small round shield and a spear."""
    armour, cloth, pale, deep, ink = woods("militia")
    cut(c, cloth, curve([
        (-0.105, 0.0, 1), (-0.088, 0.1), (-0.122, 0.115, 1), (-0.095, 0.2), (-0.12, 0.3),
        (-0.06, 0.345, 1), (0.06, 0.345, 1), (0.12, 0.3), (0.095, 0.2), (0.122, 0.115, 1),
        (0.088, 0.1), (0.105, 0.0, 1), (0.025, 0.0, 1), (0.0, 0.075, 1), (-0.025, 0.0, 1),
    ]), BODY, seed=11)
    paint(c, deep, [(-0.1, 0.178), (0.1, 0.178), (0.098, 0.148), (-0.098, 0.148)], FACE)  # belt
    cut(c, pale, oval(0.0, 0.385, 0.072, 0.075, 18), 0.095, (0, 0, 0), bevel=0.014, hand=0.0)
    for s in (-1, 1):
        paint(c, ink, oval(s * 0.028, 0.385, 0.012, 0.014, 10), -0.049)
    paint(c, deep, [(-0.025, 0.34), (0.025, 0.34), (0.018, 0.352), (-0.018, 0.352)], -0.05)
    cut(c, armour, curve([  # the helm and its brim
        (-0.14, 0.436, 1), (-0.082, 0.456, 1), (-0.07, 0.512), (0.0, 0.546), (0.07, 0.512),
        (0.082, 0.456, 1), (0.14, 0.436, 1), (0.13, 0.421, 1), (0.0, 0.438), (-0.13, 0.421, 1),
    ]), 0.125, bevel=0.009, hand=0.0)
    dowel(c, deep, (-0.178, -0.05, 0.0), (-0.178, -0.05, 0.545), 0.016)
    cut(c, pale, [(-0.178, 0.665), (-0.138, 0.575), (-0.164, 0.535), (-0.192, 0.535),
                  (-0.218, 0.575)], 0.036, (0, -0.05, 0), bevel=0.007, hand=0.0)
    hand(c, armour, -0.172, 0.255)
    blazon(c, ink, oval(0.07, 0.188, 0.112, 0.115, 22), deep, pale, 0.07, (0.205,), 0.062, 12)


def veteran(c):
    """Rank 2: shoulder plates, a closed helm with a swept plume, a pointed shield and a sword."""
    armour, cloth, pale, deep, ink = woods("veteran")
    cut(c, cloth, curve([
        (-0.115, 0.0, 1), (-0.095, 0.105), (-0.13, 0.12, 1), (-0.102, 0.215), (-0.135, 0.325),
        (-0.065, 0.375, 1), (0.065, 0.375, 1), (0.135, 0.325), (0.102, 0.215), (0.13, 0.12, 1),
        (0.095, 0.105), (0.115, 0.0, 1), (0.028, 0.0, 1), (0.0, 0.08, 1), (-0.028, 0.0, 1),
    ]), BODY, seed=21)
    paint(c, deep, [(-0.105, 0.19), (0.105, 0.19), (0.103, 0.158), (-0.103, 0.158)], FACE)
    for s in (-1, 1):
        cut(c, armour, curve([(s * 0.05, 0.36), (s * 0.12, 0.375), (s * 0.175, 0.33), (s * 0.17, 0.285, 1),
                              (s * 0.07, 0.31, 1)]), 0.135, bevel=0.01, hand=0.0)
    # the plume sweeps up and back over the helm
    cut(c, pale, curve([(-0.012, 0.545, 1), (-0.01, 0.625), (0.07, 0.668), (0.16, 0.645),
                        (0.215, 0.575), (0.222, 0.49, 1), (0.17, 0.548), (0.125, 0.52, 1),
                        (0.11, 0.575), (0.055, 0.58), (0.035, 0.545, 1)]), 0.06, (0, 0.01, 0),
        bevel=0.009, hand=0.0)
    cut(c, armour, curve([(-0.085, 0.35, 1), (-0.092, 0.46), (-0.075, 0.535), (0.0, 0.562),
                          (0.075, 0.535), (0.092, 0.46), (0.085, 0.35, 1)]), 0.13, bevel=0.012, hand=0.0)
    paint(c, ink, [(-0.074, 0.478), (0.074, 0.478), (0.07, 0.448), (-0.07, 0.448)], -0.066)  # visor
    paint(c, deep, [(-0.007, 0.555), (0.007, 0.555), (0.007, 0.35), (-0.007, 0.35)], -0.067)
    paint(c, ink, [(-0.007, 0.48), (0.007, 0.48), (0.007, 0.446), (-0.007, 0.446)], -0.071)
    for s in (-1, 1):
        for x, z in ((0.032, 0.41), (0.05, 0.388), (0.028, 0.375)):
            paint(c, ink, oval(s * x, z, 0.008, 0.008, 8), -0.067)
    sword(c, pale, deep, -0.205, 0.285, 0.665, 0.03)
    hand(c, armour, -0.205, 0.236)
    blazon(c, ink, curve([(-0.052, 0.3, 1), (0.082, 0.315), (0.216, 0.3, 1), (0.205, 0.17),
                          (0.15, 0.075), (0.082, 0.018, 1), (0.014, 0.075), (-0.041, 0.17)]),
           deep, pale, 0.082, (0.232, 0.178), 0.07, 22)


def champion(c):
    """Rank 3: a flaring cape, a crowned great helm, a tall broad shield and a great sword."""
    armour, cloth, pale, deep, ink = woods("champion")
    cut(c, deep, curve([  # the cape
        (-0.1, 0.385, 1), (-0.155, 0.29), (-0.2, 0.16), (-0.265, 0.035, 1), (-0.17, 0.055),
        (-0.115, 0.008, 1), (0.0, 0.04), (0.115, 0.008, 1), (0.18, 0.06), (0.292, 0.04, 1),
        (0.235, 0.17), (0.2, 0.3), (0.1, 0.385, 1),
    ]), 0.045, (0, 0.062, 0), bevel=0.009, seed=30)
    cut(c, cloth, curve([
        (-0.118, 0.0, 1), (-0.098, 0.11), (-0.138, 0.125, 1), (-0.108, 0.22), (-0.145, 0.34),
        (-0.07, 0.395, 1), (0.07, 0.395, 1), (0.145, 0.34), (0.108, 0.22), (0.138, 0.125, 1),
        (0.098, 0.11), (0.118, 0.0, 1), (0.03, 0.0, 1), (0.0, 0.085, 1), (-0.03, 0.0, 1),
    ]), BODY, seed=31)
    paint(c, deep, [(-0.112, 0.2), (0.112, 0.2), (0.11, 0.165), (-0.11, 0.165)], FACE)
    for s in (-1, 1):
        cut(c, armour, curve([(s * 0.055, 0.378), (s * 0.135, 0.4), (s * 0.198, 0.352),
                              (s * 0.19, 0.298, 1), (s * 0.075, 0.322, 1)]), 0.14, bevel=0.011, hand=0.0)
        paint(c, pale, oval(s * 0.138, 0.35, 0.017, 0.017, 10), -0.073)
    cut(c, armour, curve([(-0.088, 0.37, 1), (-0.098, 0.46), (-0.094, 0.558, 1), (0.094, 0.558, 1),
                          (0.098, 0.46), (0.088, 0.37, 1)]), 0.135, bevel=0.014, hand=0.0)
    paint(c, ink, [(-0.077, 0.492), (0.077, 0.492), (0.074, 0.462), (-0.074, 0.462)], -0.069)
    paint(c, ink, [(-0.014, 0.49), (0.014, 0.49), (0.009, 0.39), (-0.009, 0.39)], -0.0695)
    cut(c, pale, [(-0.115, 0.545), (0.115, 0.545), (0.13, 0.665), (0.063, 0.605), (0.0, 0.69),
                  (-0.063, 0.605), (-0.13, 0.665)], 0.145, bevel=0.008, hand=0.0)  # the crown
    for x in (-0.063, 0.0, 0.063):
        paint(c, ink, oval(x, 0.572, 0.012, 0.012, 8), -0.075)
    sword(c, pale, deep, -0.222, 0.29, 0.735, 0.036)
    hand(c, armour, -0.222, 0.242)
    blazon(c, ink, curve([(-0.058, 0.325, 1), (0.085, 0.358), (0.228, 0.325, 1), (0.222, 0.12),
                          (0.178, 0.02, 1), (-0.008, 0.02, 1), (-0.052, 0.12)]),
           deep, pale, 0.085, (0.262, 0.205, 0.148), 0.072, 32)


def build_knight(rank):
    """`rank` 1..3: militia, veteran, champion. The web draws it untinted (pale wood) when idle and
    tinted with the seat colour when active."""
    name = f"knight-{rank}"
    c = coll(name)
    (militia, veteran, champion)[rank - 1](c)
    lean(c, 22.0)
    for o in c.objects:
        o.matrix_basis = Matrix.Translation((0, 0, BASE)) @ o.matrix_basis
    side = wood(PAINT_MID, "knight-base", grain=0.5)
    dowel(c, side, (0, 0, 0.0), (0, 0, BASE), 0.212, 0.2, 24, 0.012)
    dowel(c, wood(PAINT, "knight-base-top", fill=0.5), (0, 0, BASE), (0, 0, BASE + 0.008), 0.165,
          None, 24, 0.003)
    return name
