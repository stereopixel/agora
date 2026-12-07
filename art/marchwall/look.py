"""Marchwall's look: the palette, procedural stone, glow and the ink outline. Loaded by build.py into
its own namespace (so `bpy`, `mat`, `srgb`... are the ones defined there)."""

def fresh(key):
    """(material, its Principled node), or (material, None) when it already exists."""
    name = f"mw.{key}"
    m = bpy.data.materials.get(name)
    if m is not None:
        return m, None
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")


def glow(key, colour, strength=3.0):
    m, b = fresh(key)
    if b is None:
        return m
    c = (*srgb(colour), 1)
    b.inputs["Base Color"].default_value = c
    b.inputs["Emission Color"].default_value = c
    b.inputs["Emission Strength"].default_value = strength
    return m


def rubble(key, tones, scale=34.0, mortar=MORTAR, gap=0.05):
    """Fitted stones: a random tone per Voronoi cell, dark mortar along the cell edges. Works on
    every face (it reads the world position), so walls and towers need no unwrap."""
    m, b = fresh(key)
    if b is None:
        return m
    t = m.node_tree
    geo = t.nodes.new("ShaderNodeNewGeometry")
    cells = t.nodes.new("ShaderNodeTexVoronoi")
    cells.voronoi_dimensions, cells.feature = "3D", "F1"
    edges = t.nodes.new("ShaderNodeTexVoronoi")
    edges.voronoi_dimensions, edges.feature = "3D", "DISTANCE_TO_EDGE"
    for n in (cells, edges):
        n.inputs["Scale"].default_value = scale
        t.links.new(geo.outputs["Position"], n.inputs["Vector"])
    bw = t.nodes.new("ShaderNodeRGBToBW")
    t.links.new(cells.outputs["Color"], bw.inputs["Color"])
    ramp = t.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (*srgb(tones[0]), 1)
    els[1].position, els[1].color = 1.0, (*srgb(tones[-1]), 1)
    if len(tones) > 2:
        els.new(0.5).color = (*srgb(tones[1]), 1)
    t.links.new(bw.outputs["Val"], ramp.inputs["Fac"])
    cut = t.nodes.new("ShaderNodeMath")
    cut.operation = "LESS_THAN"
    cut.inputs[1].default_value = gap
    t.links.new(edges.outputs["Distance"], cut.inputs[0])
    mix = t.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    t.links.new(cut.outputs[0], mix.inputs[0])
    t.links.new(ramp.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (*srgb(mortar), 1)
    t.links.new(mix.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    return m


def patchy(key, tones, scale=40.0):
    """Blotchy ground: noise on the world position blended between two or three tones."""
    m, b = fresh(key)
    if b is None:
        return m
    t = m.node_tree
    geo = t.nodes.new("ShaderNodeNewGeometry")
    noise = t.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 5.0
    t.links.new(geo.outputs["Position"], noise.inputs["Vector"])
    ramp = t.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.35, (*srgb(tones[0]), 1)
    els[1].position, els[1].color = 0.65, (*srgb(tones[-1]), 1)
    if len(tones) > 2:
        els.new(0.5).color = (*srgb(tones[1]), 1)
    t.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    t.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.95
    return m


def shingles(key, colour, rows=110.0):
    """A roof of shingle rows: a dark line at the foot of every row, each shingle its own shade."""
    m, b = fresh(key)
    if b is None:
        return m
    t = m.node_tree
    geo = t.nodes.new("ShaderNodeNewGeometry")
    sep = t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(geo.outputs["Position"], sep.inputs["Vector"])
    row = t.nodes.new("ShaderNodeMath")
    row.operation = "MULTIPLY"
    row.inputs[1].default_value = rows
    t.links.new(sep.outputs["Z"], row.inputs[0])
    frac = t.nodes.new("ShaderNodeMath")
    frac.operation = "FRACT"
    t.links.new(row.outputs[0], frac.inputs[0])
    line = t.nodes.new("ShaderNodeMath")
    line.operation = "LESS_THAN"
    line.inputs[1].default_value = 0.16
    t.links.new(frac.outputs[0], line.inputs[0])
    cells = t.nodes.new("ShaderNodeTexVoronoi")
    cells.voronoi_dimensions, cells.feature = "3D", "F1"
    cells.inputs["Scale"].default_value = 90.0
    t.links.new(geo.outputs["Position"], cells.inputs["Vector"])
    bw = t.nodes.new("ShaderNodeRGBToBW")
    t.links.new(cells.outputs["Color"], bw.inputs["Color"])
    shade = t.nodes.new("ShaderNodeValToRGB")
    els = shade.color_ramp.elements
    els[0].position, els[0].color = 0.0, (0.85, 0.85, 0.85, 1)
    els[1].position, els[1].color = 1.0, (1.0, 1.0, 1.0, 1)
    t.links.new(bw.outputs["Val"], shade.inputs["Fac"])
    tint = t.nodes.new("ShaderNodeMix")
    tint.data_type, tint.blend_type = "RGBA", "MULTIPLY"
    tint.inputs[0].default_value = 1.0
    tint.inputs[6].default_value = (*srgb(colour), 1)
    t.links.new(shade.outputs["Color"], tint.inputs[7])
    dark = t.nodes.new("ShaderNodeMix")
    dark.data_type = "RGBA"
    t.links.new(line.outputs[0], dark.inputs[0])
    t.links.new(tint.outputs[2], dark.inputs[6])
    dark.inputs[7].default_value = (*[c * 0.55 for c in srgb(colour)], 1)
    t.links.new(dark.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.85
    return m


def ink_mat():
    """Dark on the far faces of the outline shell, and only to the camera: no shadow, no bounce."""
    m, b = fresh("ink")
    if b is None:
        return m
    t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    out = t.nodes.new("ShaderNodeOutputMaterial")
    geo = t.nodes.new("ShaderNodeNewGeometry")
    path = t.nodes.new("ShaderNodeLightPath")
    front = t.nodes.new("ShaderNodeMath")  # the shell's faces point inward: the far side, which only
    front.operation = "LESS_THAN"  # shows round the silhouette, is the one that faces the camera
    front.inputs[1].default_value = 0.5
    t.links.new(geo.outputs["Backfacing"], front.inputs[0])
    both = t.nodes.new("ShaderNodeMath")
    both.operation = "MULTIPLY"
    t.links.new(front.outputs[0], both.inputs[0])
    t.links.new(path.outputs["Is Camera Ray"], both.inputs[1])
    clear = t.nodes.new("ShaderNodeBsdfTransparent")
    dark = t.nodes.new("ShaderNodeEmission")
    dark.inputs["Color"].default_value = (*srgb(INK), 1)
    mix = t.nodes.new("ShaderNodeMixShader")
    t.links.new(both.outputs[0], mix.inputs[0])
    t.links.new(clear.outputs[0], mix.inputs[1])
    t.links.new(dark.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def inked(o, w=0.0045):
    """A cartoon outline: a shell a little larger than the (closed) mesh, seen only from behind."""
    o.data.materials.append(ink_mat())
    mod = o.modifiers.new("ink", "SOLIDIFY")
    mod.thickness, mod.offset = w, 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = 1
    return o


def local(at, turn, lx, ly):
    """A point given in a turned object's own frame."""
    c, s = math.cos(turn), math.sin(turn)
    return (at[0] + lx * c - ly * s, at[1] + lx * s + ly * c)
