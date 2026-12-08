"""Builds Briarwood's clearings, woods, figures, buildings and tokens from scratch in Blender.

The models are code, so this script is their source of truth. `art/render.py` runs
`build_all(fresh=False)` before rendering (`just art briarwood [--only warrior-cat,mill]`). Over the
MCP: exec this file with `AGORA_NO_MAIN` set and call `build_all()`.

Conventions (art/README.md): one unit is 100 board units (a clearing is about 0.92 across its
radius), front toward -Y, +Z up. Everything the web tints (clearings, trees, a player's pieces) is
neutral grey with darker and paler details that survive the multiply.
"""

import math
import pathlib
import random

import bmesh
import bpy


def coll(name):
    old = bpy.data.collections.get(name)
    if old is not None:
        for o in list(old.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(old)
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def blob(c, m, radius, z0, h, rng, wobble=0.06, seg=40, taper=0.94, bevel=0.03):
    """A round slab with an uneven edge: a clearing, a pool, a mound's foot."""
    bm = bmesh.new()
    phase = [rng.uniform(0, math.tau) for _ in range(3)]
    rs = []
    for i in range(seg):
        a = i / seg * math.tau
        k = 1 + wobble * (math.sin(3 * a + phase[0]) * 0.6 + math.sin(5 * a + phase[1]) * 0.3
                          + math.sin(9 * a + phase[2]) * 0.2)
        rs.append((a, radius * k))
    low = [bm.verts.new((r * math.cos(a), r * math.sin(a), z0)) for a, r in rs]
    top = [bm.verts.new((r * taper * math.cos(a), r * taper * math.sin(a), z0 + h)) for a, r in rs]
    bm.faces.new(low[::-1])
    bm.faces.new(top)
    for i in range(seg):
        bm.faces.new((low[i], low[(i + 1) % seg], top[(i + 1) % seg], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(c, bm, m, bevel=bevel)


# the wood and the cut shapes every game shares, each loaded into a namespace of its own
for _name, _take in (("wood", ("hexc", "_new", "Nodes", "wood")),
                     ("shapes", ("obj", "curve", "solid", "cut", "carve", "dowel", "paint", "oval", "lean"))):
    _path = pathlib.Path(__file__).parents[1] / f"{_name}.py"
    _space = {"__file__": str(_path)}
    exec(compile(_path.read_text(), str(_path), "exec"), _space)
    globals().update({k: v for k, v in _space.items() if k in _take or k.isupper()})

# the land and the pieces, each in its own file beside this one
for part in ("materials", "land", "figures", "buildings", "tokens", "underworld"):
    source = pathlib.Path(__file__).with_name(f"{part}.py")
    exec(compile(source.read_text(), str(source), "exec"), globals())


def build_all(fresh=True):
    if fresh:
        bpy.ops.wm.read_homefile(use_empty=True)
    for m in list(bpy.data.materials):  # a saved .blend's materials may be older than this code
        if m.name.startswith(("bw.", "wood.")):
            bpy.data.materials.remove(m)
    build_glade("glade-a", 21)
    build_glade("glade-b", 47)
    build_grove("grove-a", 1, [(-0.34, 0.08, 0.95), (0.02, 0.28, 1.15), (0.36, 0.02, 0.9),
                               (-0.06, -0.22, 0.8), (0.27, -0.3, 0.6)])
    build_grove("grove-b", 2, [(-0.24, 0.22, 1.05), (0.27, 0.2, 0.95), (0.02, -0.16, 1.1),
                               (-0.37, -0.22, 0.65)])
    build_grove("pine", 4, [(0.0, 0.0, 1.0)])
    for f in (build_cat, build_eagle, build_hedgehog, build_otter, build_lodge, build_mill,
              build_workshop, build_eyrie, build_den, build_ruin, build_timber, build_dam,
              build_unrest, build_lizard, build_company_otter, build_crow, build_mole, build_garden,
              build_citadel, build_market, build_trade, build_tunnel, build_plot, build_ferry,
              build_tower, build_rubble, build_crag, build_reeds):
        f()


if not globals().get("AGORA_NO_MAIN"):
    build_all()
