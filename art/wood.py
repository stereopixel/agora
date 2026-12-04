"""The wood every game's pieces are cut from: a photographed oak veneer (CC0, see LICENSES.md) laid
over a piece and recoloured. A game's `build.py` loads this file into a namespace of its own and
takes what it needs; materials are keyed `wood.*`, so a builder can drop stale ones.

Tinted pieces use neutral greys only (the web multiplies the seat colour over them), so their grain
is a difference in value, never in hue.
"""

import math
import pathlib
import random
import zlib

import bpy
import numpy as np


def hexc(h):
    h = h.lstrip("#")
    v = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in v)


def _new(key):
    """A fresh node material under `key`, or the existing one: (material, needs building)."""
    if key in bpy.data.materials:
        return bpy.data.materials[key], False
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    return m, True


class Nodes:
    """Just enough of a node graph to read as arithmetic."""

    def __init__(self, m):
        self.t = m.node_tree
        self.bsdf = next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")
        self.geo = self.t.nodes.new("ShaderNodeNewGeometry")

    def set(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, socket)
        else:
            socket.default_value = v

    def math(self, op, a, b=0.0):
        n = self.t.nodes.new("ShaderNodeMath")
        n.operation = op
        self.set(n.inputs[0], a)
        self.set(n.inputs[1], b)
        return n.outputs[0]

    def vec(self, op, a, b=None, out="Vector"):
        n = self.t.nodes.new("ShaderNodeVectorMath")
        n.operation = op
        self.set(n.inputs[0], a)
        if b is not None:
            self.set(n.inputs["Scale"] if op == "SCALE" else n.inputs[1], b)
        return n.outputs[out]

    def noise(self, vector, scale, detail=2.0, rough=0.5):
        """Noise centred on zero, about -0.5..0.5."""
        n = self.t.nodes.new("ShaderNodeTexNoise")
        self.set(n.inputs["Vector"], vector)
        self.set(n.inputs["Scale"], scale)
        self.set(n.inputs["Detail"], detail)
        self.set(n.inputs["Roughness"], rough)
        return self.math("SUBTRACT", n.outputs[0], 0.5)

    def ramp(self, fac, stops):
        n = self.t.nodes.new("ShaderNodeValToRGB")
        els = n.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for el, (pos, color) in zip(els, stops):
            el.position = pos
            el.color = (*hexc(color), 1)
        self.set(n.inputs[0], fac)
        return n.outputs[0]

    def bump(self, height, strength, distance, normal=None):
        n = self.t.nodes.new("ShaderNodeBump")
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = distance
        self.set(n.inputs["Height"], height)
        if normal is not None:
            self.set(n.inputs["Normal"], normal)
        return n.outputs[0]

    def edge(self, radius):
        """0 on a flat face, rising towards a corner: where paint wears."""
        n = self.t.nodes.new("ShaderNodeBevel")
        n.samples = 8
        n.inputs["Radius"].default_value = radius
        flat = self.vec("DOT_PRODUCT", n.outputs[0], self.geo.outputs["Normal"], "Value")
        return self.math("MINIMUM", self.math("MULTIPLY", self.math("SUBTRACT", 1.0, flat), 9.0), 1.0)

    def finish(self, color, rough, normal=None, specular=0.25, fill=0.0, shade=0.0):
        """`fill` lets a surface glow a little with its own colour: the shared sun comes from
        behind, and an upright cut face would otherwise sit in shadow."""
        b = self.bsdf
        glow = color
        if shade:  # the glow still dims in corners, so joins and cuts keep their depth
            ao = self.t.nodes.new("ShaderNodeAmbientOcclusion")
            ao.samples = 12
            ao.inputs["Distance"].default_value = shade
            glow = self.vec("SCALE", color, ao.outputs["AO"])
        self.set(b.inputs["Emission Color"], glow)
        self.set(b.inputs["Emission Strength"], fill)
        self.set(b.inputs["Base Color"], color)
        self.set(b.inputs["Roughness"], rough)
        self.set(b.inputs["Specular IOR Level"], specular)
        if normal is not None:
            self.set(b.inputs["Normal"], normal)


# Wood tones as (deepest grain, grain, body, pale fleck).
PAINT = ("#686868", "#ababab", "#e2e2e2", "#ffffff")  # a tinted piece
PAINT_MID = ("#4c4c4c", "#808080", "#b4b4b4", "#e0e0e0")  # a body that pale details stand off
PAINT_PALE = ("#8c8c8c", "#c6c6c6", "#f0f0f0", "#ffffff")
PAINT_WHITE = ("#d0d0d0", "#ececec", "#ffffff", "#ffffff")
PAINT_DEEP = ("#3e3e3e", "#676767", "#939393", "#bdbdbd")  # darker details on a tinted piece
PAINT_INK = ("#161616", "#242424", "#343434", "#4c4c4c")
TIMBER = ("#5e3818", "#9a6a3b", "#d6ab76", "#f0d6ac")  # sawn faces, true colour
OAK = ("#38220f", "#62401f", "#936439", "#bd9060")

# a photographed oak veneer (CC0, see art/LICENSES.md)
VENEER = "oak_veneer_01.jpg"


def veneer():
    """The photograph, and its brightness's mean and spread in linear light."""
    path = pathlib.Path(__file__).with_name("textures") / VENEER
    image = bpy.data.images.load(str(path), check_existing=True)
    px = np.empty(image.size[0] * image.size[1] * 4, np.float32)
    image.pixels.foreach_get(px)
    c = px.reshape(-1, 4)[:, :3]
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    light = c @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    return image, float(light.mean()), float(light.std())


def wood(tone=PAINT, seed="piece", along=(0.0, 0.0, 1.0), grain=0.62, wear=1.0, fill=0.66,
         size=(1.0, 1.0, 1.0), lay=None):
    """Sawn wood: the veneer's grain laid over a piece and recoloured to `tone`, running up the
    piece or, for `along` x, across it. `grain` is how many units one photograph covers: smaller
    is finer. Each `seed` takes its own patch, a few degrees off true. `size` is the scale of an object
    that was stretched rather than modelled at size; `lay` turns the photograph by hand (radians)."""
    key = f"wood.{tone[2]}.{seed}.{along}.{grain}.{wear}.{fill}.{tuple(size)}.{lay}"
    m, fresh = _new(key)
    if not fresh:
        return m
    rng = random.Random(zlib.crc32(seed.encode()))
    g = Nodes(m)
    image, mean, spread = veneer()
    coords = g.t.nodes.new("ShaderNodeTexCoord").outputs["Object"]
    turn = rng.uniform(-0.09, 0.09)
    across = abs(along[0]) > abs(along[2])
    mapping = g.t.nodes.new("ShaderNodeMapping")
    g.set(mapping.inputs["Vector"], coords)
    mapping.inputs["Rotation"].default_value = (
        (0.0, turn + (math.pi / 2 if across else 0.0), 0.0) if lay is None else (lay[0], lay[1], lay[2] + turn))
    mapping.inputs["Scale"].default_value = tuple(v / grain for v in size)
    mapping.inputs["Location"].default_value = (rng.random(), rng.random(), rng.random())
    photo = g.t.nodes.new("ShaderNodeTexImage")
    photo.image, photo.projection, photo.projection_blend = image, "BOX", 0.2
    g.set(photo.inputs["Vector"], mapping.outputs[0])
    bw = g.t.nodes.new("ShaderNodeRGBToBW")
    g.set(bw.inputs[0], photo.outputs["Color"])
    # how far from the photograph's middle brightness, in spreads
    t = g.math("MULTIPLY", g.math("SUBTRACT", bw.outputs[0], mean), 1.0 / spread)
    tint = g.ramp(g.math("ADD", g.math("MULTIPLY", t, 0.22), 0.55),
                  [(0.06, tone[0]), (0.33, tone[1]), (0.57, tone[2]), (0.97, tone[3])])
    # broad tone across the piece, as no board is one shade
    blotch = g.math("MULTIPLY", g.noise(coords, 4.5), 0.26)
    color = g.vec("SCALE", tint, g.math("ADD", 1.0, blotch))
    # paint rubbed off the corners
    worn = g.math("MULTIPLY", g.edge(0.01),
                  g.math("MULTIPLY", g.math("ADD", g.noise(coords, 34.0), 0.55), wear * 0.85))
    worn = g.math("MINIMUM", g.math("MAXIMUM", worn, 0.0), 1.0)
    lift = g.vec("SUBTRACT", tuple(hexc(tone[3])), color)
    color = g.vec("ADD", color, g.vec("SCALE", lift, worn))
    rough = g.math("MINIMUM", g.math("MAXIMUM", g.math("SUBTRACT", 0.74, g.math("MULTIPLY", t, 0.07)),
                                     0.55), 0.95)
    # the open grain sits a hair below the surface
    normal = g.bump(t, 0.45, 0.0028)
    # faces to the sky already catch the sun: glowing less keeps their grain from washing out
    up = g.math("MAXIMUM", g.vec("DOT_PRODUCT", g.geo.outputs["Normal"], (0.0, 0.0, 1.0), "Value"), 0.0)
    glow = g.math("MULTIPLY", g.math("SUBTRACT", 1.0, g.math("MULTIPLY", up, 0.85)), fill)
    g.finish(color, rough, normal, 0.18, glow, shade=0.05)
    return m
