"""The settlement, city and road: the shapes first modelled by hand in `emberholm.blend`, written out
as code (the same corners and bevels) and cut from wood. Loaded by `build.py` into its namespace.
"""

import math

import bpy
from mathutils import Matrix, Vector

# how a house stands on the board: turned to show its front and a gable, a little under full size
TURN, SIZE = -0.6109, 0.85
STAND = Matrix.Rotation(TURN, 4, "Z") @ Matrix.Scale(SIZE, 4)

# little glow: the shaded sides stay darker than the lit ones, so the shapes read as they did
GLOW = 0.34

BOX = ((0, 1, 3, 2), (2, 3, 7, 6), (6, 7, 5, 4), (4, 5, 1, 0), (2, 6, 4, 0), (7, 3, 1, 5))


def block(c, name, verts, faces, bevel, segments, m, at=Matrix.Identity(4)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    o.matrix_basis = at
    c.objects.link(o)
    mod = o.modifiers.new("bevel", "BEVEL")
    mod.width, mod.segments = bevel, segments
    mod.limit_method, mod.angle_limit = "ANGLE", math.radians(30)
    mod.harden_normals = True  # flat faces stay flat, so the grain lies straight on them
    return o


def cuboid(x0, x1, y0, y1, z0, z1):
    return [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]


def gable(c, name, x0, x1, eaves, ridge, m, at):
    """Walls with a pitched top, running along x."""
    verts = [(x, *p) for x in (x0, x1)
             for p in ((-0.15, 0.0), (0.15, 0.0), (0.15, eaves), (0.0, ridge), (-0.15, eaves))]
    faces = ((0, 4, 3, 2, 1), (9, 5, 6, 7, 8), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7),
             (3, 4, 9, 8), (4, 0, 5, 9))
    block(c, name, verts, faces, 0.018, 3, m, at)


def roof(c, name, x0, x1, section, m, at):
    """One roof board running along x; `section` is its four (y, z) corners, the first two along
    the underside. The mesh is laid flat and the object tipped to the pitch, so the grain runs
    along the ridge."""
    a, b = Vector(section[0]), Vector(section[1])
    run = (b - a) if (b - a).x > 0 else (a - b)
    tip = Matrix.Rotation(math.atan2(run.y, run.x), 4, "X")
    back = tip.inverted()
    verts = [back @ Vector((x, y, z)) for x in (x0, x1) for y, z in section]
    faces = ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0))
    block(c, name, verts, faces, 0.012, 3, m, at @ tip)


def roofs(c, name, x0, x1, lift, m, at):
    roof(c, name + ".roof-1", x0, x1,
         ((0.0, 0.415 + lift), (-0.182, 0.1966 + lift), (-0.2166, 0.2254 + lift), (-0.0346, 0.4438 + lift)),
         m, at)
    roof(c, name + ".roof1", x0, x1,
         ((0.0346, 0.4438 + lift), (0.2166, 0.2254 + lift), (0.182, 0.1966 + lift), (0.0, 0.415 + lift)),
         m, at)


def woods(name):
    return (wood(PAINT, name + "-walls", fill=GLOW), wood(PAINT, name + "-roof", fill=GLOW),
            wood(PAINT_MID, name + "-door", fill=GLOW))


def build_village():
    """The settlement."""
    c = coll("village")
    walls, boards, door = woods("village")
    gable(c, "village.walls", -0.22, 0.22, 0.22, 0.4, walls, STAND)
    roofs(c, "village", -0.26, 0.26, 0.0, boards, STAND)
    block(c, "village.door", cuboid(-0.045, 0.045, -0.162, -0.14, 0.0, 0.12), BOX, 0.008, 2, door, STAND)


def build_town():
    """The city: a hall and a tower with a spire."""
    c = coll("town")
    walls, boards, door = woods("town")
    gable(c, "town.hall.walls", -0.32, 0.08, 0.26, 0.44, walls, STAND)
    roofs(c, "town.hall", -0.36, 0.12, 0.04, boards, STAND)
    block(c, "town.tower", cuboid(0.06, 0.28, -0.11, 0.11, 0.0, 0.5), BOX, 0.018, 3,
          wood(PAINT, "town-tower", fill=GLOW), STAND)
    spire = [(0.03, -0.14, 0.5), (0.31, -0.14, 0.5), (0.31, 0.14, 0.5), (0.03, 0.14, 0.5), (0.17, 0.0, 0.72)]
    block(c, "town.spire", spire, ((3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)), 0.012, 3,
          wood(PAINT, "town-spire", fill=GLOW), STAND)
    block(c, "town.door", cuboid(0.125, 0.215, -0.122, -0.1, 0.0, 0.13), BOX, 0.008, 2, door, STAND)
    block(c, "town.window", cuboid(0.14, 0.2, -0.122, -0.1, 0.32, 0.41), BOX, 0.008, 2, door, STAND)


def build_trail():
    """The road: one rounded bar, its grain running along it."""
    c = coll("trail")
    block(c, "trail.bar", cuboid(-0.35, 0.35, -0.085, 0.085, 0.0, 0.11), BOX, 0.04, 4,
          wood(PAINT, "trail", grain=0.5, fill=0.8))


def build_pieces():
    build_village()
    build_town()
    build_trail()
