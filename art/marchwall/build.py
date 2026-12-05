"""Marchwall's art, built from code: the 24 tile layouts in all four turns, and the two
followers. Geometry comes from `geometry.py` (shared with the web); this file only gives it relief
and colour. Run by `art/render.py` before rendering (`just art marchwall`), or exec'd over the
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


MEADOW = ("#93b05f", "#7d9c4e", "#a6c06e", "#8aa857")


def meadow(coll, seed):
    """The ground: mottled grass that fades to one flat colour at the edges."""
    rng = random.Random(seed)
    knots = [[rng.random() for _ in range(16)] for _ in range(16)]
    fine = [[rng.random() for _ in range(40)] for _ in range(40)]

    def noise(table, x, y, cell):
        fx, fy = (x + OVER) / cell, (y + OVER) / cell
        i, j = int(fx), int(fy)
        u, v = fx - i, fy - j
        u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        k = len(table)
        a, b = table[j % k][i % k], table[j % k][(i + 1) % k]
        c, d = table[(j + 1) % k][i % k], table[(j + 1) % k][(i + 1) % k]
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v

    n = 130
    lo, hi = -OVER, 100 + OVER
    bm = bmesh.new()
    layer = bm.verts.layers.float_color.new("col")
    cols = [srgb(c) for c in MEADOW]
    verts = []
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            x, y = lo + (hi - lo) * i / n, lo + (hi - lo) * j / n
            v = bm.verts.new(P(x, y, 0))
            edge = min(x, y, 100 - x, 100 - y)
            fade = max(0.0, min(1.0, (edge - 2) / 12))
            m = noise(knots, x, y, 15.0) * 0.7 + noise(fine, x, y, 5.0) * 0.3
            lo_, hi_ = (cols[1], cols[0]) if m < 0.5 else (cols[0], cols[2])
            w = max(0.0, min(1.0, m * 2 if m < 0.5 else m * 2 - 1))
            pick = [lo_[k] * (1 - w) + hi_[k] * w for k in range(3)]
            grain = (rng.random() - 0.5) * 0.05 * fade
            c = [cols[0][k] * (1 - fade) + pick[k] * fade for k in range(3)]
            v[layer] = (*[max(0.0, c[k] * (1 + grain)) for k in range(3)], 1.0)
            row.append(v)
        verts.append(row)
    for j in range(n):
        for i in range(n):
            bm.faces.new((verts[j][i], verts[j + 1][i], verts[j + 1][i + 1], verts[j][i + 1]))
    new_object(coll, bm, mat("meadow", "#93b05f", vertex=True), "meadow")


ROOFS = ("#b4533a", "#a0432f", "#c26a43", "#8f4a3c", "#6f6c7a")


def house(coll, rng, at, turn, scale=1.0):
    w, d = rng.uniform(7.5, 10) * scale, rng.uniform(6, 7.2) * scale
    wall = mat("plaster", "#e9dfc6") if rng.random() < 0.65 else mat("stone", "#c3b496")
    box(coll, at, (w, d, 4.2 * scale), 1.5, wall, turn)
    colour = rng.choice(ROOFS)
    gable(coll, at, w * 1.12, d * 1.18, 1.5 + 4.2 * scale, 3.8 * scale, mat(f"roof{colour}", colour, 0.8), turn)
    if rng.random() < 0.5:
        c, s = math.cos(turn), math.sin(turn)
        box(coll, (at[0] + w * 0.28 * c, at[1] + w * 0.28 * s), (1.6, 1.6, 4.0), 1.5 + 4.2 * scale, mat("chimney", "#7d6a55"), turn)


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


def build_tile(coll, tile, G):
    s = G["layout"](tile)
    grid = s["grid"]
    rng = random.Random(zlib.crc32(tile["id"].encode()))
    spots = list(s["spots"].values()) + ([s["banner"]] if s["banner"] else [])
    clear = G["clearance"]
    meadow(coll, zlib.crc32(tile["id"].encode()) + 1)

    for line in s["roads"]:
        run = extend(line)
        ribbon(coll, run, G["ROAD"] + 2.6, 0.0, 0.25, mat("verge", "#8f7c54"))
    for line in s["roads"]:
        run = extend(line)
        ribbon(coll, run, G["ROAD"], 0.0, 0.5, mat("dirt", "#dcc593"))
        for i in range(3, len(line) - 3, 3):  # pebbles, kept off the edges
            p = line[i]
            if edge_dist(p) > G["MARGIN"]:
                q = (p[0] + rng.uniform(-4, 4), p[1] + rng.uniform(-4, 4))
                blob(coll, q, rng.uniform(0.5, 0.9), 0.55, mat("pebble", "#bba777"), 0.4)

    floor = mat("floor", "#c4a475")
    for j, (poly, mask) in enumerate(zip(s["towns"], tile["towns"])):
        prism(coll, poly, 0.0, 1.5, floor)
        for d in range(4):
            if mask >> d & 1:
                strip = [G["at_side"](d, 0, 0.3), G["at_side"](d, 100, 0.3), G["at_side"](d, 100, -OVER), G["at_side"](d, 0, -OVER)]
                # a hair lower than the floor it overlaps: two tops at one height render a dark line
                prism(coll, strip, 0.0, 1.48 - 0.005 * d, floor)
        cells = [c for c, label in grid.items() if label == ("town", j)]
        depth = clear(set(cells))
        for p in scatter(rng, cells, 90, lambda p, out: edge_dist(p) > 5 and depth[int(p[0]), int(p[1])] > 3):
            cone(coll, p, rng.uniform(0.9, 1.6), 0.8, 1.45, 0.2, mat("cobble", "#ae9064"), 6)

        def room(p, out):
            if edge_dist(p) < G["MARGIN"] - 2 or depth[int(p[0]), int(p[1])] < 6:
                return False
            if any(math.dist(p, q) < 11.5 for q in spots):
                return False
            return all(math.dist(p, q) >= 9.4 for q in out)

        for p in scatter(rng, cells, 400, room):
            house(coll, rng, p, rng.choice((0, math.pi / 2)) + rng.uniform(-0.3, 0.3), 0.86 if edge_dist(p) > G["MARGIN"] else 0.7)

    stone, cap_ = mat("wall", "#bcae93"), mat("wallcap", "#ded3ba")
    for k, wall in enumerate(s["walls"]):
        # each wall a hair lower than the last: where two meet in a corner, equal tops render black
        top = 5.2 - 0.04 * k
        ribbon(coll, wall, 4.2, 0.0, top, stone)
        length = [0.0]
        for a, b in zip(wall, wall[1:]):
            length.append(length[-1] + math.dist(a, b))
        total, at = length[-1], 3.0
        while at < total - 2.5:
            i = next(k for k in range(1, len(wall)) if length[k] >= at)
            a, b = wall[i - 1], wall[i]
            t = (at - length[i - 1]) / max(length[i] - length[i - 1], 1e-6)
            p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            turn = math.atan2(b[1] - a[1], b[0] - a[0])
            if edge_dist(p) > 3:
                box(coll, p, (2.6, 4.8, 1.5), top, cap_, turn)
            at += 5.4
        mid = wall[len(wall) // 2]
        if edge_dist(mid) > 12:
            cone(coll, mid, 4.4, 4.4, 0, 7.6, stone, 10)
            cone(coll, mid, 5.4, 0.2, 7.6, 5.0, mat("towerroof", "#9a4433", 0.8), 10)

    # gates where a road passes through a wall
    for line in s["roads"]:
        for wall in s["walls"]:
            hit = next((p for p in line if G["to_path"](p, wall) < 2.2), None)
            if hit is None:
                continue
            i = line.index(hit)
            a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            turn = math.atan2(b[1] - a[1], b[0] - a[0])
            n = (-math.sin(turn), math.cos(turn))
            box(coll, hit, (4.6, 7.0, 0.5), 6.8, mat("gate", "#5b4530"), turn)
            for side in (-1, 1):
                p = (hit[0] + n[0] * 5.6 * side, hit[1] + n[1] * 5.6 * side)
                cone(coll, p, 3.2, 3.2, 0, 8.4, stone, 8)
                cone(coll, p, 3.9, 0.2, 8.4, 3.6, mat("towerroof", "#9a4433", 0.8), 8)

    if s["village"]:
        cone(coll, (50, 50), G["VILLAGE_R"] + 1.2, G["VILLAGE_R"], 0.0, 0.8, mat("square", "#c2ab7d"), 20)
        house(coll, rng, (50, 49), 0.35, 1.2)
        box(coll, (55.5, 56), (4.2, 3.6, 2.6), 0.8, mat("stone", "#c3b496"), -0.4)
        gable(coll, (55.5, 56), 4.8, 4.2, 3.4, 2.2, mat("roofshed", "#8f4a3c"), -0.4)

    if s["priory"]:
        cone(coll, (50, 49), 17.5, 16.5, 0.0, 0.7, mat("yard", "#cfc09a"), 28)
        for k in range(26):
            a = k / 26 * math.tau
            if 1.15 < a < 2.0:
                continue  # the gate, to the south
            box(coll, (50 + 17.2 * math.cos(a), 49 + 17.2 * math.sin(a)), (2.0, 3.6, 2.2), 0.4, mat("fence", "#a89a7c"), a)
        plaster, slate = mat("chapel", "#f0e9d8"), mat("slate", "#5d6a80", 0.75)
        box(coll, (53, 40.5), (19, 10.5, 7.0), 0.7, plaster)
        gable(coll, (53, 40.5), 20.5, 12.2, 7.7, 5.4, slate)
        box(coll, (41, 40.5), (8.6, 8.6, 13.0), 0.7, plaster)
        cone(coll, (41, 40.5), 7.4, 0.2, 13.7, 7.0, slate, 4)
        box(coll, (53, 40.5), (1.0, 5.2, 0.8), 13.0, mat("gold", "#e0b84a", 0.4))
        box(coll, (53.8, 40.5), (3.4, 1.0, 0.8), 13.0, mat("gold", "#e0b84a", 0.4))
        for p in ((38.5, 57), (62, 58), (64.5, 49)):
            blob(coll, p, 2.8, 2.6, mat("yew", "#4c6b38"), 1.1)

    if s["banner"]:
        x, y = s["banner"]
        shield = [(x - 6.4, y - 7), (x + 6.4, y - 7), (x + 6.4, y + 0.5), (x + 3.8, y + 4.8), (x, y + 7.4), (x - 3.8, y + 4.8), (x - 6.4, y + 0.5)]
        prism(coll, [(x + (px - x) * 1.18, y + (py - y) * 1.18) for px, py in shield], 1.5, 2.6, mat("rim", "#efe2bb"))
        prism(coll, shield, 1.5, 3.3, mat("banner", "#2f5c9e", 0.6))
        chevron = [(x - 5.0, y + 1.6), (x, y - 3.4), (x + 5.0, y + 1.6), (x + 3.2, y + 3.2), (x, y + 0.1), (x - 3.2, y + 3.2)]
        prism(coll, chevron, 3.3, 3.9, mat("rim", "#efe2bb"))

    greens = ("#557a37", "#486b31", "#66893f")
    open_cells = [c for c, label in grid.items() if label == "meadow"]
    depth = clear(set(open_cells))

    def space(gap, margin, spot_gap):
        def ok(p, out):
            if edge_dist(p) < margin or depth.get((int(p[0]), int(p[1])), 0) < gap:
                return False
            if any(math.dist(p, q) < spot_gap for q in spots):
                return False
            return all(math.dist(p, q) >= gap * 1.7 for q in out)
        return ok

    trees = scatter(rng, open_cells, 220, space(4.5, G["MARGIN"] + 2, 13.0))[:11]
    for p in trees:
        g = rng.choice(greens)
        r = rng.uniform(3.0, 4.3)
        cone(coll, p, 0.9, 0.7, 0.0, 3.0, mat("trunk", "#6b4b2c"), 6)
        if rng.random() < 0.4:
            cone(coll, p, r, 0.2, 2.0, r * 2.3, mat(f"leaf{g}", g), 7)
        else:
            blob(coll, p, r, 2.4 + r * 0.8, mat(f"leaf{g}", g))
    for p in scatter(rng, open_cells, 60, space(3.0, G["MARGIN"], 12.0))[:5]:
        if all(math.dist(p, q) > 7 for q in trees):
            if rng.random() < 0.25:
                cone(coll, p, 2.6, 0.4, 0.0, 3.4, mat("hay", "#d8b24c"), 9)
            else:
                blob(coll, p, rng.uniform(1.4, 2.0), 0.9, mat("bush", "#6f9247"), 0.7)
    for p in scatter(rng, open_cells, 150, space(2.0, G["MARGIN"] - 2, 8.0))[:38]:
        if rng.random() < 0.82:
            cone(coll, p, 0.75, 0.05, 0.0, 1.5, mat("tuft", "#7d9d4c"), 5)
        else:
            colour = rng.choice(("#f3efd8", "#f0d460", "#d98f9c"))
            blob(coll, p, 0.65, 0.7, mat(f"flower{colour}", colour), 0.6)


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


def collection(name):
    old = bpy.data.collections.get(name)
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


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
        build_tile(zero, tile, G)
        bpy.context.view_layer.update()
        for rot in (1, 2, 3):  # the same models, turned clockwise, so the light stays put
            c = collection(f"tile-{tile['id']}-{rot}")
            turn = Matrix.Rotation(-rot * math.pi / 2, 4, "Z")
            for o in zero.objects:
                copy = o.copy()
                copy.matrix_world = turn @ o.matrix_world
                c.objects.link(copy)
    standing(collection("follower"))
    lying(collection("herder"))


def manifest():
    assets = [{"id": f"tile-{t['id']}-{r}", "camera": "tile", "extent": 1.0, "tint": False, "sizes": [192]}
              for t in tiles_data() for r in range(4)]
    assets.append({"id": "follower", "camera": "piece", "extent": 0.34, "foot": 0.09, "tint": True, "sizes": [64, 128]})
    assets.append({"id": "herder", "camera": "piece", "extent": 0.34, "tint": True, "sizes": [64, 128]})
    return {"about": "Marchwall's art: every tile layout in four turns (seen straight down, one tile = 1) and the followers. Built by build.py from geometry.py.", "assets": assets}
