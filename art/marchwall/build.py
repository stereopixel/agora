"""Marchwall's art, built from code: the 24 tile layouts in all four turns, and the two
followers. Geometry comes from `geometry.py` (shared with the web); this file builds them and loads
the fantasy look from beside it: `look.py` (palette, materials), `nature.py` (ground, plants, rocks)
and `places.py` (roads, houses, walls, shrine). Run by `art/render.py` before rendering (`just art marchwall`), or exec'd over the
Blender MCP with AGORA_NO_MAIN set. Needs no .blend of its own and no textures.

Join contract (see geometry.py): a road meets its edge in the middle, square to it; a town side is
town from corner to corner with its walls starting at the corners; the meadow's mottling fades to
one flat colour at every edge; nothing else stands within MARGIN of an edge. Each tile is modelled
a little past its edges, so the camera, which frames exactly one tile, cuts it cleanly.
"""

import json
import math
import pathlib
import random
import zlib

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = pathlib.Path(__file__).resolve().parent
OVER = 8.0  # how far past an edge the ground, roads and towns run


def load_geometry():
    ns = {"__file__": str(HERE / "geometry.py"), "__name__": "geometry"}
    exec(compile((HERE / "geometry.py").read_text(), "geometry.py", "exec"), ns)
    return ns


def tiles_data():
    local = HERE / "tiles.json"
    if local.exists():
        return json.loads(local.read_text())
    return json.loads((HERE.parents[1] / "web/src/lib/games/marchwall/tiles.json").read_text())


def srgb(h):
    h = h.lstrip("#")
    v = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in v)


def mat(key, colour, rough=0.92, vertex=False):
    name = f"mw.{key}"
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.15
    if vertex:
        a = t.nodes.new("ShaderNodeAttribute")
        a.attribute_name = "col"
        t.links.new(a.outputs["Color"], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*srgb(colour), 1)
    return m


def P(x, y, z=0.0):
    """A point of the tile frame (100 across, y down) in board units: one tile is 1, north is +Y."""
    return Vector(((x - 50) / 100, (50 - y) / 100, z / 100))


def new_object(coll, bm, material, name="o", smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def prism(coll, outline, z0, z1, material):
    """A flat-topped block over a frame outline, from height z0 to z1 (frame units)."""
    pts = []
    for p in outline:
        if not pts or math.dist(p, pts[-1]) > 0.05:
            pts.append(p)
    if math.dist(pts[0], pts[-1]) < 0.05:
        pts.pop()
    bm = bmesh.new()
    low = [bm.verts.new(P(x, y, z0)) for x, y in pts]
    high = [bm.verts.new(P(x, y, z1)) for x, y in pts]
    bm.faces.new(high)
    bm.faces.new(list(reversed(low)))
    n = len(pts)
    for i in range(n):
        bm.faces.new((low[i], low[(i + 1) % n], high[(i + 1) % n], high[i]))
    return new_object(coll, bm, material)


def extend(line, by=OVER):
    """A polyline run on past each end that sits on the tile's edge, square to the edge."""
    def out(p):
        dx = -by if p[0] < 0.5 else by if p[0] > 99.5 else 0
        dy = -by if p[1] < 0.5 else by if p[1] > 99.5 else 0
        return (p[0] + dx, p[1] + dy) if (dx == 0) != (dy == 0) else None
    line = list(line)
    a, b = out(line[0]), out(line[-1])
    return ([a] if a else []) + line + ([b] if b else [])


def ribbon(coll, line, width, z0, z1, material):
    """A solid band of `width` along a frame polyline."""
    left, right = [], []
    for i, p in enumerate(line):
        a, b = Vector(line[max(i - 1, 0)]), Vector(line[min(i + 1, len(line) - 1)])
        t = (b - a).normalized()
        n = Vector((-t.y, t.x)) * width / 2
        left.append((p[0] + n.x, p[1] + n.y))
        right.append((p[0] - n.x, p[1] - n.y))
    bm = bmesh.new()
    rows = []
    for z in (z0, z1):
        rows.append(([bm.verts.new(P(*q, z)) for q in left], [bm.verts.new(P(*q, z)) for q in right]))
    (l0, r0), (l1, r1) = rows
    for i in range(len(line) - 1):
        bm.faces.new((l1[i], l1[i + 1], r1[i + 1], r1[i]))
        bm.faces.new((l0[i], r0[i], r0[i + 1], l0[i + 1]))
        bm.faces.new((l0[i], l0[i + 1], l1[i + 1], l1[i]))
        bm.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
    bm.faces.new((l0[0], l1[0], r1[0], r0[0]))
    bm.faces.new((l0[-1], r0[-1], r1[-1], l1[-1]))
    return new_object(coll, bm, material)


def box(coll, at, size, z0, material, turn=0.0):
    """A block `size` (w, d, h) at frame point `at`, turned `turn` radians."""
    w, d, h = size
    c, s = math.cos(turn), math.sin(turn)
    corners = [(at[0] + x * c - y * s, at[1] + x * s + y * c)
               for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
    return prism(coll, corners, z0, z0 + h, material)


def gable(coll, at, w, d, z0, rise, material, turn=0.0):
    """A pitched roof, ridge along its width."""
    c, s = math.cos(turn), math.sin(turn)
    def q(x, y, z):
        return P(at[0] + x * c - y * s, at[1] + x * s + y * c, z)
    bm = bmesh.new()
    a, b, cc, dd = (bm.verts.new(q(x, y, z0)) for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)))
    e, f = bm.verts.new(q(-w / 2, 0, z0 + rise)), bm.verts.new(q(w / 2, 0, z0 + rise))
    for face in ((a, b, f, e), (cc, dd, e, f), (b, cc, f), (dd, a, e), (dd, cc, b, a)):
        bm.faces.new(face)
    return new_object(coll, bm, material)


def cone(coll, at, r0, r1, z0, h, material, seg=8, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0 / 100, radius2=max(r1, 0.01) / 100, depth=h / 100)
    bmesh.ops.translate(bm, verts=bm.verts, vec=P(at[0], at[1], z0 + h / 2))
    return new_object(coll, bm, material, smooth=smooth)


def blob(coll, at, r, z, material, squash=0.85):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r / 100)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(1, 1, squash))
    bmesh.ops.translate(bm, verts=bm.verts, vec=P(at[0], at[1], z))
    return new_object(coll, bm, material)


def scatter(rng, cells, tries, ok):
    cells = sorted(cells)
    out = []
    for _ in range(tries):
        if not cells:
            break
        c = rng.choice(cells)
        p = (c[0] + rng.random(), c[1] + rng.random())
        if ok(p, out):
            out.append(p)
    return out


def edge_dist(p):
    return min(p[0], p[1], 100 - p[0], 100 - p[1])


# the look and the things, each in its own file beside this one, loaded into this namespace
for _part in ("palette", "look", "nature", "places"):
    _path = HERE / f"{_part}.py"
    exec(compile(_path.read_text(), str(_path), "exec"), globals())


def build_tile(coll, tile, G):
    s = G["layout"](tile)
    grid = s["grid"]
    rng = random.Random(zlib.crc32(tile["id"].encode()))
    spots = list(s["spots"].values()) + ([s["banner"]] if s["banner"] else [])
    meadow(coll, zlib.crc32(tile["id"].encode()) + 1)
    roads(coll, rng, s, G, grid, spots)
    towns(coll, rng, tile, s, G, grid, spots)
    walls(coll, s, G)
    gates(coll, s, G)
    if s["village"]:
        village(coll, rng, G)
    if s["priory"]:
        priory(coll, rng)
    wilds(coll, rng, G, grid, spots)
    return s["banner"]  # not built here: see build_all




def wood(key="mw.wood"):
    """Neutral pale grain for a tinted piece, all procedural: the web multiplies the seat colour."""
    m = bpy.data.materials.get(key)
    if m is not None:
        return m
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    t = m.node_tree
    b = next(n for n in t.nodes if n.type == "BSDF_PRINCIPLED")
    geo = t.nodes.new("ShaderNodeNewGeometry")
    stretch = t.nodes.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = (70.0, 70.0, 7.0)
    t.links.new(geo.outputs["Position"], stretch.inputs[0])
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.0
    noise.inputs["Detail"].default_value = 3.0
    t.links.new(stretch.outputs[0], noise.inputs["Vector"])
    ramp = t.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.3, (*srgb("#d6d6d6"), 1)
    els[1].position, els[1].color = 0.7, (*srgb("#f6f6f6"), 1)
    t.links.new(noise.outputs[0], ramp.inputs[0])
    t.links.new(ramp.outputs[0], b.inputs["Base Color"])
    t.links.new(ramp.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.1
    b.inputs["Roughness"].default_value = 0.55
    return m


def turned(coll, profile, material, seg=28):
    """A piece turned on a lathe: (radius, height) pairs in board units, bottom up."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * math.cos(i / seg * math.tau), r * math.sin(i / seg * math.tau), z)) for i in range(seg)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    o = new_object(coll, bm, material, smooth=True)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    return o


# a wayfarer: a flared cloak, sleeves out, a round head under a pointed hood
CLOAK = [(0.082, 0.0), (0.084, 0.008), (0.070, 0.022), (0.052, 0.062), (0.040, 0.100), (0.044, 0.118),
         (0.050, 0.128), (0.040, 0.142), (0.018, 0.150)]
HEAD = [(0.016, 0.146), (0.032, 0.158), (0.038, 0.176), (0.034, 0.194), (0.018, 0.206), (0.004, 0.209)]
HOOD = [(0.050, 0.184), (0.047, 0.194), (0.030, 0.222), (0.015, 0.246), (0.003, 0.262)]


def rod(coll, a, b, r1, r2, material, seg=12):
    """A turned rod from a to b."""
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=(b - a).length)
    turn = Vector((0, 0, 1)).rotation_difference(b - a).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ turn, verts=bm.verts)
    return new_object(coll, bm, material, smooth=False)


def ball(coll, at, r, material):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(at))
    return new_object(coll, bm, material, smooth=True)


def figure(coll):
    w = wood()
    parts = [turned(coll, CLOAK, w), turned(coll, HEAD, w), turned(coll, HOOD, w)]
    for side in (-1, 1):
        hand = (side * 0.088, -0.004, 0.072)
        parts.append(rod(coll, (side * 0.028, 0.0, 0.132), hand, 0.020, 0.015, w))
        parts.append(ball(coll, hand, 0.018, w))
    for o in parts:
        inked(o, 0.0055)  # outlined, so it reads on any tile
    return parts


def standing(coll):
    figure(coll)


def lying(coll):
    """A herder: the wayfarer stretched out in the grass, a broad straw hat and a crook."""
    w = wood()
    parts = figure(coll)
    parts.append(turned(coll, [(0.080, 0.188), (0.078, 0.196), (0.040, 0.200), (0.032, 0.220), (0.010, 0.228)], w))
    lay = Matrix.Translation((-0.125, 0.012, 0.066)) @ Matrix.Rotation(math.radians(90), 4, "Y") @ Matrix.Rotation(math.radians(90), 4, "Z")
    turn = Matrix.Rotation(math.radians(-14), 4, "Z")
    for o in parts:
        o.matrix_world = turn @ lay @ o.matrix_world
    staff = wood("mw.wood")
    crook = [(-0.12, -0.085, 0.014), (0.075, -0.085, 0.014), (0.10, -0.080, 0.014), (0.112, -0.062, 0.014), (0.100, -0.048, 0.014), (0.084, -0.052, 0.014)]
    for a, b in zip(crook, crook[1:]):
        o = rod(coll, a, b, 0.011, 0.011, staff, 8)
        bpy.context.view_layer.update()
        o.matrix_world = turn @ o.matrix_world


def turn_point(p, rot):
    """A frame point after the tile is turned clockwise `rot` quarter turns about its centre."""
    a = -rot * math.pi / 2
    c, s = round(math.cos(a)), round(math.sin(a))
    x, y = (p[0] - 50) / 100, (50 - p[1]) / 100
    return (50 + 100 * (x * c - y * s), 50 - 100 * (x * s + y * c))


def collection(name):
    old = bpy.data.collections.get(name)
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


PROPS = 3  # plants and rocks for the land around the board, each its own render


def props():
    """The growth round the board (`Surroundings.svelte`): rosettes and boulders, one per collection."""
    for i in range(PROPS):
        rng = random.Random(100 + i)
        plant(collection(f"prop-plant-{i}"), (50, 50), rng.uniform(8.0, 11.0), rng)
        rock(collection(f"prop-rock-{i}"), (50, 50), rng.uniform(5.0, 7.0), rng, crystal=i == 0)


def build_all(fresh=True, only=None):
    if fresh:
        for o in list(bpy.data.objects):
            bpy.data.objects.remove(o)
        for c in list(bpy.data.collections):
            bpy.data.collections.remove(c)
    for m in list(bpy.data.materials):
        if m.name.startswith("mw."):
            bpy.data.materials.remove(m)
    G = load_geometry()
    for tile in tiles_data():
        if only and tile["id"] not in only:
            continue
        zero = collection(f"tile-{tile['id']}-0")
        banner_at = build_tile(zero, tile, G)
        bpy.context.view_layer.update()
        for rot in (1, 2, 3):  # the same models, turned clockwise, so the light stays put
            c = collection(f"tile-{tile['id']}-{rot}")
            turn = Matrix.Rotation(-rot * math.pi / 2, 4, "Z")
            for o in zero.objects:
                copy = o.copy()
                copy.matrix_world = turn @ o.matrix_world
                c.objects.link(copy)
            if banner_at:  # a flat cloth must face the camera in every turn: rebuilt, not turned
                banner(c, turn_point(banner_at, rot))
        if banner_at:
            banner(zero, banner_at)
    standing(collection("follower"))
    lying(collection("herder"))
    props()


def manifest():
    """Tiles are seen from the south, tilted 40 degrees (camera `slant`): the ground square is
    `cos(tilt)` as tall as it is wide, and `head` (in tile widths) is room above it for what stands up."""
    assets = [{"id": f"tile-{t['id']}-{r}", "camera": "slant", "extent": 1.0, "head": 0.16, "tint": False, "mood": "dusk", "sizes": [256]}
              for t in tiles_data() for r in range(4)]
    for i in range(PROPS):  # small, seen the same way as the tiles; `head` leaves room for a tall plant
        for kind in ("plant", "rock"):
            assets.append({"id": f"prop-{kind}-{i}", "camera": "slant", "extent": 0.3, "head": 0.7, "tint": False, "mood": "dusk", "sizes": [128]})
    assets.append({"id": "follower", "camera": "piece", "extent": 0.34, "foot": 0.09, "tint": True, "mood": "dusk-white", "sizes": [64, 128]})
    assets.append({"id": "herder", "camera": "piece", "extent": 0.34, "tint": True, "mood": "dusk-white", "sizes": [64, 128]})
    return {"about": "Marchwall's art: every tile layout in four turns (seen from the south, tilted 40 degrees, one tile = 1 wide) and the followers. Built by build.py from geometry.py.", "assets": assets}
