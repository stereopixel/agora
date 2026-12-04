"""Builds Emberholm's terrain tiles, robber, pieces and knights from scratch in Blender.

The models are code, so this script is their source of truth (the Blender MCP machine can't hand
a .blend back). `art/render.py` runs `build_all(fresh=False)` before rendering, so

    just art emberholm [--only hex-forest,robber]

builds these collections into the session and renders them with the others in `emberholm.blend`
(card, die). Over the MCP: exec this file with `AGORA_NO_MAIN` set and call
`build_all()`.

The settlement, city and road are in `pieces.py` and the knights in `knights.py`; their wood is
`art/wood.py`.

Conventions (art/README.md): board units (a hex corner is 1 from its centre), front toward -Y,
+Z up. Tiles are pointy-top, flat and calm: a coloured slab with a few low shapes hugging the
rim, so the number token (centre, radius ~0.42) and the resource glyph (top, |x| < 0.16,
0.38 < y < 0.70) stay clear and pieces read first. The robber is a dark figure.
"""

import math
import pathlib
import random

import bmesh
import bpy

# Cycles' sun + sky (render.py) light a flat surface to about this much of its albedo, so
# materials are brightened by the inverse: a tile then shows the board's own colour.
EXPOSURE = 1.0

# --- palette: the board's tokens (web/src/app.css) -------------------------------------------
RIM = "#ece4d0"
GROUND = {
    "forest": "#2f6b35", "hills": "#a9492a", "pasture": "#7a9a3c", "fields": "#b8861c",
    "mountain": "#6a6f77", "desert": "#d9c18c", "mist": "#b9c3c6", "vein": "#c99a2e",
}


# ---------------------------------------------------------------------------------- helpers


def reset():
    bpy.ops.wm.read_homefile(use_empty=True)


def hexc(h, k=1.0):
    h = h.lstrip("#")
    v = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(k * (((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92) for x in v)


def mat(name, color, rough=0.9, noise=0.0, exposure=None):
    """A matte material. `color` is "#rrggbb" (the board's colour) or a linear (r, g, b)."""
    key = f"eh.{name}"
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = rough
    k = EXPOSURE if exposure is None else exposure
    base = hexc(color, k) if isinstance(color, str) else tuple(k * c for c in color)
    if noise > 0:  # a faint tone variation, never a pattern
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 9
        tex.inputs["Detail"].default_value = 2
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs[6].default_value = (*base, 1)
        mix.inputs[7].default_value = (*[c * (1 - noise) for c in base], 1)
        nt.links.new(tex.outputs["Fac"], mix.inputs[0])
        nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*base, 1)
    return m


def shade(color, k):
    """`color` ("#rrggbb") lighter (k > 1) or darker (k < 1), as a "#rrggbb"."""
    h = color.lstrip("#")
    v = [min(255, max(0, round(int(h[i : i + 2], 16) * k))) for i in (0, 2, 4)]
    return "#%02x%02x%02x" % tuple(v)


def coll(name):
    old = bpy.data.collections.get(name)
    if old is not None:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(old)
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def put(o, c, m=None):
    for cc in list(o.users_collection):
        cc.objects.unlink(o)
    c.objects.link(o)
    if m is not None:
        o.data.materials.append(m)
    return o


def prim(kind, c, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), radius=0.5, radius1=0.5,
         radius2=0.0, depth=1.0, vertices=12, segments=12, ring_count=8, smooth=False):
    """A primitive built with bmesh (works in an empty, context-less scene), flat-shaded.
    cube: `scale` is the full size; sph: `scale` is the diameter; cyl/cone: radius/depth."""
    bm = bmesh.new()
    if kind == "cube":
        bmesh.ops.create_cube(bm, size=1.0)
    elif kind == "cyl":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=vertices, radius1=radius, radius2=radius, depth=depth)
    elif kind == "cone":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=vertices, radius1=radius1, radius2=radius2, depth=depth)
    elif kind == "sph":
        bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=ring_count, radius=0.5)
    me = bpy.data.meshes.new("m")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    o = bpy.data.objects.new("o", me)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    return put(o, c, m)


def slab(c, m, r, z0, h, r_top=None, rot_deg=0):
    """A hex prism (bmesh's hexagon already has a corner straight up, as the board's hexes),
    optionally tapering to `r_top`."""
    return prim("cone", c, m, (0, 0, z0 + h / 2), radius1=r, radius2=r if r_top is None else r_top,
                depth=h, vertices=6, rot=(0, 0, math.radians(rot_deg)))


def polygon(c, m, pts, thick, loc=(0, 0, 0), rot=(0, 0, 0)):
    """A flat solid from an outline in the XZ plane (x right, z up), thick along Y."""
    bm = bmesh.new()
    front = [bm.verts.new((x, -thick / 2, z)) for x, z in pts]
    back = [bm.verts.new((x, thick / 2, z)) for x, z in pts]
    bm.faces.new(front[::-1])
    bm.faces.new(back)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("poly")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    o = bpy.data.objects.new("poly", me)
    o.location, o.rotation_euler = loc, rot
    return put(o, c, m)


def flat_prism(c, m, pts, z0, h):
    """A prism standing on `z0` from a convex outline in the XY plane."""
    if len(pts) < 3:
        return None
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z0 + h)) for x, y in pts]
    bm.faces.new(lo[::-1])
    bm.faces.new(hi)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("fp")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    return put(bpy.data.objects.new("fp", me), c, m)


def clip(poly, window):
    """`poly` cut to the convex `window` (both counter-clockwise lists of (x, y))."""
    out = poly
    for i in range(len(window)):
        ax, ay = window[i]
        bx, by = window[(i + 1) % len(window)]
        side = lambda p: (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax)
        src, out = out, []
        for k in range(len(src)):
            p, q = src[k], src[(k + 1) % len(src)]
            sp, sq = side(p), side(q)
            if sp >= 0:
                out.append(p)
            if (sp >= 0) != (sq >= 0):
                t = sp / (sp - sq)
                out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
        if not out:
            break
    return out


def polar(r, deg):
    return (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)))


# Where scenery goes: around the rim, clear of the token (r < 0.42) and the glyph at the top.
SIDE = [polar(0.60, a) for a in (0, 180, 240, 300)] + [(0.38, 0.52), (-0.38, 0.52)]
CORNER = [polar(0.80, a) for a in (30, 150, 210, 270, 330)]
HEX = [(0.9 * math.cos(math.radians(30 + 60 * k)), 0.9 * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
TOP = 0.085


def popup(c, x, y, z, tilt=60, size=1.0):
    """An empty leaned back toward +Y so the straight-down camera sees the front of what is modelled
    upright around it (a little isometric)."""
    e = bpy.data.objects.new("pop", None)
    e.location = (x, y, z)
    e.rotation_euler = (-math.radians(tilt), 0, 0)  # -X turns +Z toward +Y, the screen's up
    e.scale = (size, size, size)
    c.objects.link(e)
    return e


def pr(kind, c, m, par, loc, **kw):
    o = prim(kind, c, m, loc, **kw)
    o.parent = par
    return o  # the tile's top face


# ---------------------------------------------------------------------------------- terrain


def tile_base(c, kind):
    slab(c, mat("rim", RIM, 0.8), 0.975, 0.0, 0.055)
    slab(c, mat("g." + kind, GROUND[kind], 0.95, noise=0.05), 0.935, 0.055, 0.03, r_top=0.915)


def build_tile(kind):
    name = f"hex-{kind}"
    c = coll(name)
    tile_base(c, kind)
    rnd = random.Random(sum(map(ord, kind)))
    z = TOP
    if kind == "forest":
        dark, mid, light = mat("pine.d", "#1f4d27"), mat("pine.m", "#2d6a35"), mat("pine.l", "#3f8a45")
        for i, (x, y) in enumerate(SIDE + CORNER[:3]):
            for j in range(2 if i % 3 else 3):
                a = rnd.uniform(0, 6.28)
                dx, dy = 0.075 * math.cos(a) * (j > 0), 0.075 * math.sin(a) * (j > 0)
                r, h = rnd.uniform(0.075, 0.105), rnd.uniform(0.15, 0.21)
                m = (dark, mid, light)[(i + j) % 3]
                prim("cone", c, m, (x + dx, y + dy, z + h / 2), radius1=r, radius2=0.0, depth=h, vertices=7)
    elif kind == "hills":
        t1, t2, t3 = mat("clay.1", "#8f3d22"), mat("clay.2", "#b0502e"), mat("clay.3", "#c6683f")
        for i, (x, y) in enumerate(SIDE[:5]):
            s = rnd.uniform(0.9, 1.1)
            prim("sph", c, (t1, t2)[i % 2], (x, y, z), scale=(0.34 * s, 0.26 * s, 0.17), segments=9, ring_count=5)
            prim("sph", c, t3, (x + 0.03, y + 0.03, z + 0.045), scale=(0.2 * s, 0.15 * s, 0.1), segments=9, ring_count=5)
    elif kind == "pasture":
        tuft, tuft2 = mat("tuft", "#63832f"), mat("tuft.l", "#93b350")
        wool, dark = mat("wool", "#f4f1e8"), mat("sheep.head", "#3a3430")
        for i, (x, y) in enumerate(SIDE[:5]):
            prim("sph", c, (tuft, tuft2)[i % 2], (x, y, z), scale=(0.3, 0.2, 0.09), segments=9, ring_count=5,
                 rot=(0, 0, rnd.uniform(0, 3)))
        for x, y, a in ((-0.58, 0.0, 0.3), (0.5, -0.38, -0.4), (0.0, -0.66, 0.1)):
            prim("sph", c, wool, (x, y, z + 0.065), scale=(0.17, 0.12, 0.11), segments=8, ring_count=5, rot=(0, 0, a))
            prim("sph", c, dark, (x + 0.1 * math.cos(a), y + 0.1 * math.sin(a), z + 0.07), scale=(0.07, 0.065, 0.07),
                 segments=6, ring_count=4)
    elif kind == "fields":
        a, b = mat("furrow.a", "#c0901c"), mat("furrow.b", "#b4841a")
        wheat, stalk = mat("wheat", "#efc54a"), mat("stalk", "#b88a22")
        ca, sa = math.cos(math.radians(30)), math.sin(math.radians(30))
        for i in range(-6, 6):  # furrows: quiet ridges across the tile at 30 degrees, clipped to it
            u0, u1 = i * 0.15, i * 0.15 + 0.075
            strip = [(u * ca - v * sa, u * sa + v * ca) for u, v in ((u0, -2), (u1, -2), (u1, 2), (u0, 2))]
            flat_prism(c, a if i % 2 else b, clip(strip, HEX), z, 0.01)
        for x, y in (polar(0.66, 0), polar(0.66, 180), polar(0.66, 240), polar(0.66, 300)):  # a sheaf
            for k in range(3):
                ang = k * 2.1 + rnd.uniform(0, 1)
                prim("cone", c, wheat if k else stalk, (x + 0.035 * math.cos(ang), y + 0.035 * math.sin(ang), z + 0.06),
                     radius1=0.035, radius2=0.0, depth=0.12, vertices=5)
    elif kind == "mountain":
        r1, r2, r3, snow = mat("rock.1", "#555a62"), mat("rock.2", "#7b8088"), mat("rock.3", "#9096a0"), mat("snow", "#f6f6f8", 0.7)
        # peaks stand on pop-up empties leaned back, so the straight-down camera sees a front and
        # a side, a little isometric; the foot stays on the tile
        spots = [(polar(0.58, 180), 0.17, 0.30), (polar(0.56, 0), 0.19, 0.34), (polar(0.56, 240), 0.14, 0.24),
                 (polar(0.56, 300), 0.15, 0.27), ((-0.36, 0.5), 0.12, 0.2)]
        for i, ((x, y), r, h) in enumerate(spots):
            e = popup(c, x, y, z, tilt=55, size=1.0)
            m = (r1, r2, r3)[i % 3]
            pr("cone", c, m, e, (0, 0, h / 2), radius1=r, radius2=0.0, depth=h, vertices=5, rot=(0, 0, i))
            pr("cone", c, snow, e, (0, 0, h * 0.72), radius1=r * 0.66, radius2=0.0, depth=h * 0.62, vertices=5, rot=(0, 0, i))
    elif kind == "desert":
        d1, d2, cac, peb = mat("dune.1", "#e6cf9c"), mat("dune.2", "#c9ad74"), mat("cactus", "#5d8a4a"), mat("pebble", "#9d8a6e")
        for i, (x, y) in enumerate(SIDE[:5]):
            prim("sph", c, (d1, d2)[i % 2], (x, y, z), scale=(0.42, 0.2, 0.1), segments=9, ring_count=5,
                 rot=(0, 0, math.radians(30 + 40 * (i % 3))))
        for x, y in (SIDE[0], SIDE[3]):
            prim("cyl", c, cac, (x + 0.02, y, z + 0.07), radius=0.022, depth=0.14, vertices=6)
            prim("cyl", c, cac, (x - 0.035, y, z + 0.09), radius=0.014, depth=0.07, vertices=6)
        for x, y in (polar(0.72, 150), polar(0.72, 210)):
            prim("sph", c, peb, (x, y, z + 0.02), scale=(0.08, 0.06, 0.05), segments=6, ring_count=4)
    elif kind == "mist":
        cl, cl2 = mat("cloud.1", "#eef2f3", 1.0), mat("cloud.2", "#d6dee0", 1.0)
        for i, (x, y) in enumerate(SIDE + CORNER[:2]):
            for j in range(3):
                ox, oy = (j - 1) * 0.12, rnd.uniform(-0.04, 0.04)
                prim("sph", c, (cl, cl2)[(i + j) % 2], (x + ox, y + oy, z + 0.01 * j), scale=(0.2 - 0.02 * abs(j - 1), 0.13, 0.06),
                     segments=8, ring_count=5)
    elif kind == "vein":
        o1, o2, glint, rock = mat("ore.1", "#e8b44a", 0.4), mat("ore.2", "#a8741a", 0.5), mat("ore.glint", "#fff1b8", 0.35), mat("vrock", "#7f6a3a")
        for i, (x, y) in enumerate(SIDE[:5]):
            prim("sph", c, rock, (x, y, z), scale=(0.3, 0.22, 0.09), segments=7, ring_count=4, rot=(0, 0, i))
            for j in range(3):
                a = i + j * 2.1
                h = 0.12 + 0.04 * ((i + j) % 3)
                prim("cone", c, (o1, o2, glint)[(i + j) % 3], (x + 0.07 * math.cos(a), y + 0.07 * math.sin(a), z + h / 2),
                     radius1=0.045, radius2=0.0, depth=h, vertices=4, rot=(0, 0, a))
    return name


# ---------------------------------------------------------------------------------- robber


def build_robber():
    """A hooded figure with a sack. Its foot is the origin; it faces -Y."""
    c = coll("robber")
    cloak = mat("robber.cloak", (0.10, 0.09, 0.09))
    inner = mat("robber.inner", (0.20, 0.18, 0.18))
    sack = mat("robber.sack", hexc("#8a6a44"), 0.95)
    strap = mat("robber.strap", hexc("#5a4330"), 0.9)
    face = mat("robber.face", hexc("#d9c4a2"), 0.85)
    prim("cyl", c, inner, (0, 0, 0.02), radius=0.2, depth=0.04, vertices=14)  # base disc
    prim("cone", c, cloak, (0, 0, 0.215), radius1=0.18, radius2=0.075, depth=0.35, vertices=10)  # cloak
    prim("cone", c, cloak, (0, 0, 0.065), radius1=0.205, radius2=0.18, depth=0.05, vertices=10)  # hem
    prim("cyl", c, strap, (0, 0, 0.19), radius=0.128, depth=0.025, vertices=10)  # belt
    prim("sph", c, cloak, (0, 0, 0.375), scale=(0.27, 0.2, 0.14), segments=10, ring_count=6)  # shoulders
    prim("sph", c, cloak, (0, 0.005, 0.47), scale=(0.2, 0.2, 0.2), segments=10, ring_count=6)  # hood
    prim("cone", c, cloak, (0, 0.045, 0.565), radius1=0.095, radius2=0.0, depth=0.15, vertices=8,
         rot=(math.radians(-18), 0, 0))  # its tip, leaning back
    prim("sph", c, inner, (0, -0.075, 0.465), scale=(0.135, 0.07, 0.14), segments=8, ring_count=6)  # hood opening
    prim("sph", c, face, (0, -0.09, 0.455), scale=(0.1, 0.05, 0.1), segments=8, ring_count=6)
    prim("cube", c, cloak, (0, -0.118, 0.475), scale=(0.115, 0.022, 0.034))  # the mask
    prim("sph", c, sack, (0.15, 0.04, 0.3), scale=(0.17, 0.15, 0.2), segments=8, ring_count=6)  # sack
    prim("cone", c, sack, (0.15, 0.04, 0.42), radius1=0.045, radius2=0.012, depth=0.07, vertices=6)
    prim("cube", c, strap, (0.075, -0.02, 0.37), scale=(0.17, 0.02, 0.025), rot=(0, 0.5, 0))  # strap
    return "robber"


# ---------------------------------------------------------------------------------- wood


# the wood and the cut shapes every game shares, each loaded into a namespace of its own
for _name, _take in (("wood", ("wood",)), ("shapes", ("curve", "cut", "dowel", "paint", "oval", "lean"))):
    _path = pathlib.Path(__file__).parents[1] / f"{_name}.py"
    _space = {"__file__": str(_path)}
    exec(compile(_path.read_text(), str(_path), "exec"), _space)
    globals().update({k: v for k, v in _space.items() if k in _take or k.startswith("PAINT")})

# the wooden pieces, each in its own file beside this one
for _part in ("pieces", "knights"):
    _path = pathlib.Path(__file__).with_name(f"{_part}.py")
    exec(compile(_path.read_text(), str(_path), "exec"), globals())


def build_all(fresh=True):
    if fresh:
        reset()
    for m in list(bpy.data.materials):  # an earlier run's wood may be older than this code
        if m.name.startswith("wood."):
            bpy.data.materials.remove(m)
    for kind in GROUND:
        build_tile(kind)
    build_robber()
    build_pieces()
    for rank in (1, 2, 3):
        build_knight(rank)


if not globals().get("AGORA_NO_MAIN"):
    build_all()
    out = pathlib.Path(__file__).with_name("emberholm-new.blend")
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    print(f"saved {out}")
