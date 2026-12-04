"""The cut-wood shapes every game's pieces are made of: silhouettes sawn from a plank, carved
blocks, turned rods and painted details. Loaded by a game's `build.py` into a namespace of its own.
"""

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector


def obj(c, bm, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), smooth=False, bevel=0.0):
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new("o", me)
    o.location, o.scale, o.rotation_euler = loc, scale, rot
    c.objects.link(o)
    me.materials.append(m)
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 2
    return o


def curve(points, steps=5):
    """A closed outline through `points` (x, z), rounded between them. A point written (x, z, 1)
    is a sharp corner."""
    n = len(points)
    out = []
    for i in range(n):
        p1, p2 = points[i], points[(i + 1) % n]
        a, b = Vector(p1[:2]), Vector(p2[:2])
        before = a if len(p1) > 2 else Vector(points[i - 1][:2])
        after = b if len(p2) > 2 else Vector(points[(i + 2) % n][:2])
        m1, m2 = (b - before) * 0.5, (after - a) * 0.5
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            v = ((2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m1
                 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m2)
            out.append((v.x, v.y))
    return out


def solid(c, m, bm, bevel, segments=2, loc=(0, 0, 0), rot=(0, 0, 0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj(c, bm, m, loc, rot=rot, smooth=True)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    if bevel:
        mod = o.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, segments
        mod.limit_method, mod.angle_limit = "ANGLE", math.radians(40)
        mod.use_clamp_overlap = True
        mod.harden_normals = True
    return o


def cut(c, m, outline, thick, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.011, hand=0.0015, seed=0):
    """A silhouette sawn from a plank: an outline in the XZ plane (x right, z up), thick along Y,
    never quite true to the line."""
    rng = random.Random(seed)
    pts = [(x + rng.uniform(-hand, hand), z + (rng.uniform(-hand, hand) if z > 0 else 0))
           for x, z in outline]
    bm = bmesh.new()
    front = [bm.verts.new((x, -thick / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, thick / 2, z)) for x, z in pts]
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    n = len(pts)
    for i in range(n):
        bm.faces.new((front[i], front[(i + 1) % n], back[(i + 1) % n], back[i]))
    return solid(c, m, bm, bevel, loc=loc, rot=rot)


def carve(c, m, loc, size, rot=(0, 0, 0), bevel=0.012, hand=0.006, seed=0):
    """A block whittled by hand: slightly out of square, its corners taken off."""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    for v in bm.verts:
        v.co += Vector([rng.uniform(-hand, hand) for _ in range(3)])
    return solid(c, m, bm, bevel, 2, loc, rot)


def dowel(c, m, a, b, r1, r2=None, seg=14, bevel=0.006):
    """A turned rod from `a` to `b`."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1,
                          radius2=r1 if r2 is None else r2, depth=d.length)
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_euler()
    return solid(c, m, bm, bevel, 2, tuple((a + b) / 2), tuple(rot))


def paint(c, m, outline, y, thick=0.007):
    """A flat painted detail on a face at depth `y`, standing just proud of it."""
    return cut(c, m, outline, thick, (0, y, 0), bevel=0.002, hand=0.0)


def oval(cx, cz, rx, rz, n=18, tilt=0.0):
    ca, sa = math.cos(tilt), math.sin(tilt)
    pts = []
    for i in range(n):
        a = i / n * math.tau
        x, z = rx * math.cos(a), rz * math.sin(a)
        pts.append((cx + x * ca - z * sa, cz + x * sa + z * ca))
    return pts


def lean(c, degrees=18.0, turn=0.0):
    """Tip a standing piece back (and turn it a little), so its face meets the tilted camera."""
    m = Matrix.Rotation(math.radians(-degrees), 4, "X") @ Matrix.Rotation(math.radians(turn), 4, "Z")
    for o in c.objects:
        o.matrix_basis = m @ Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
