"""Briarwood's materials: sawn ends, bark, worn earth, felted foliage and stone. The painted wood
itself is shared (`art/wood.py`). Loaded by `build.py` into its namespace.
"""

import bpy


def rings(tone, seed, at, freq, axis=(0.0, 0.0, 1.0)):
    """A sawn end: growth rings round the log's axis through `at`."""
    m, fresh = _new(f"bw.rings.{tone[2]}.{seed}.{freq}")
    if not fresh:
        return m
    g = Nodes(m)
    pos = g.geo.outputs["Position"]
    rel = g.vec("SUBTRACT", pos, tuple(at))
    run = g.vec("DOT_PRODUCT", rel, tuple(axis), "Value")
    rel = g.vec("SUBTRACT", rel, g.vec("SCALE", tuple(axis), run))
    wander = g.math("MULTIPLY", g.noise(pos, 24.0), 0.012)
    ring = g.math("FRACT", g.math("MULTIPLY", g.math("ADD", g.vec("LENGTH", rel, out="Value"), wander), freq))
    color = g.ramp(ring, [(0.0, tone[2]), (0.5, tone[2]), (0.82, tone[0]), (0.96, tone[2])])
    g.finish(color, 0.8, g.bump(ring, 0.3, 0.003), 0.15, 0.2)
    return m


def mottled(name, stops, big=3.0, fine=38.0, mix=0.45, bump=0.012, stretch=(1, 1, 1), rough=0.97, fill=0.0):
    """A matte, uneven surface: soft patches with a grit over them. `stops` are (dark, body,
    light); `stretch` squeezes the grit into fibres."""
    m, fresh = _new(f"bw.{name}.{stops}.{fill}")
    if not fresh:
        return m
    g = Nodes(m)
    pos = g.geo.outputs["Position"]
    drawn = g.vec("MULTIPLY", pos, tuple(stretch))
    patches = g.noise(pos, big, 3.0, 0.62)
    grit = g.noise(drawn, fine, 2.0, 0.6)
    t = g.math("ADD", g.math("MULTIPLY", patches, 1.0 - mix), g.math("MULTIPLY", grit, mix))
    t = g.math("ADD", g.math("MULTIPLY", t, 2.4), 0.5)
    color = g.ramp(t, [(0.05, stops[0]), (0.5, stops[1]), (0.95, stops[2])])
    g.finish(color, rough, g.bump(g.math("ADD", grit, patches), 0.6, bump), 0.08, fill)
    return m


def earth(stops=("#cfcfcf", "#e0e0e0", "#ececec")):
    return mottled("earth", stops, big=3.2, fine=34.0, mix=0.42, bump=0.016)


def foliage(stops):
    return mottled("foliage", stops, big=9.0, fine=48.0, mix=0.68, bump=0.022, stretch=(1, 1, 0.35), fill=0.3)


def stone(stops=("#8d8d8d", "#adadad", "#c6c6c6")):
    return mottled("stone", stops, big=7.0, fine=60.0, mix=0.4, bump=0.01, rough=0.9, fill=0.08)
