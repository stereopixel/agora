"""Briarwood map: a whole board painted from a map file (glades, paths, river, slots, ruins, suits) in the woods.

Positions come from `web/src/lib/games/briarwood/maps/<id>.json`, spread like the table spreads them
(`board/shape.ts`: SPREAD 1.3 round the centre), at the locked density (glade radius 70 art px for R=110 units).
Returns the tone canvas plus where everything is, so a caller can stand pieces on it.
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np
from scipy import ndimage

from canvas import Canvas, value_noise
from nature import canopy, dirt, fern, grass, ground_shadow, stone
from color import ramp
from woods import RAMPS as WOODS, mushroom, path_dist, slot_pad, wobbly

# suit colours: three hues apart from the grass and from each other, and of different lightness
SUIT_HEX = {"fox": "#d2552e", "rabbit": "#e6b93a", "mouse": "#8a5cc8"}
RAMPS = {**WOODS, **{f"suit_{k}": ramp(v, 7, lo=0.22, hi=0.95, shift=0.25) for k, v in SUIT_HEX.items()}}

# each map's own setting: ramps swapped in over the woods, and the mix of trees in them
SEASONS = {
    "standard": {"ramps": {}, "trees": (["oak", "dark_leaf", "birch", "autumn", "gold_leaf"], [0.4, 0.24, 0.16, 0.1, 0.1]), "crags": 0.0},
    "lake": {
        "ramps": {"floor": ramp("#3a6030", 8, lo=0.14, hi=0.8, shift=0.34)},
        "trees": (["oak", "dark_leaf", "birch"], [0.46, 0.3, 0.24]),
        "crags": 0.0,
    },
    "mountain": {
        "ramps": {
            "floor": ramp("#556048", 8, lo=0.14, hi=0.8, shift=0.32),
            "glade": ramp("#8aa058", 8, lo=0.22, hi=0.92, shift=0.3),
            "earth": ramp("#8a7a66", 8, lo=0.18, hi=0.9, shift=0.28),
        },
        "trees": (["pine", "dark_leaf", "pine", "birch"], [0.45, 0.25, 0.15, 0.15]),
        "crags": 0.35,
    },
    "frost": {
        "ramps": {
            "floor": ramp("#a8b8cc", 8, lo=0.42, hi=0.97, shift=0.25),
            "glade": ramp("#c8d6e2", 8, lo=0.45, hi=0.98, shift=0.22),
            "pine": ramp("#3e6a62", 9, lo=0.12, hi=0.98, shift=0.3),
            "dark_leaf": ramp("#30584e", 9, lo=0.1, hi=0.96, shift=0.3),
            "water": ramp("#7aaccc", 8, lo=0.3, hi=0.98, shift=0.2),
            "earth": ramp("#8a7868", 8, lo=0.2, hi=0.9, shift=0.25),
        },
        "trees": (["pine", "dark_leaf", "pine"], [0.5, 0.3, 0.2]),
        "crags": 0.12,
    },
}

MAPS = os.path.join(HERE, "..", "..", "..", "web", "src", "lib", "games", "briarwood", "maps")
# shared with the table: where slots, warriors and tokens stand in a glade
PX_LAYOUT = json.load(open(os.path.join(MAPS, "..", "board", "px-layout.json")))
R_UNITS, R_PX, SPREAD, MARGIN = 110, PX_LAYOUT["rPx"], PX_LAYOUT["spread"], PX_LAYOUT["marginPx"]


def layout(map_id="standard"):
    d = json.load(open(os.path.join(MAPS, f"{map_id}.json")))
    gs = d["glades"]
    cx = (min(g["x"] for g in gs) + max(g["x"] for g in gs)) / 2
    cy = (min(g["y"] for g in gs) + max(g["y"] for g in gs)) / 2
    k = R_PX / R_UNITS
    pts = [((g["x"] - cx) * SPREAD, (g["y"] - cy) * SPREAD) for g in gs]
    x0 = min(p[0] for p in pts) * k - MARGIN
    y0 = min(p[1] for p in pts) * k - MARGIN
    w = int(max(p[0] for p in pts) * k + MARGIN - x0)
    h = int(max(p[1] for p in pts) * k + MARGIN - y0)
    glades = [dict(g, px=p[0] * k - x0, py=p[1] * k - y0) for g, p in zip(gs, pts)]
    # how a map point becomes an image pixel, for the table: px = (x - cx) * spread * k - x0
    d["transform"] = {"cx": cx, "cy": cy, "spread": SPREAD, "k": k, "x0": x0, "y0": y0, "w": w, "h": h}
    return d, glades, w, h


def slot_spots(g, n):
    """Slot centres inside a glade (px-layout.json): along its upper half, leaving the lower half for warriors."""
    return [(g["px"] + dx, g["py"] + dy) for dx, dy in PX_LAYOUT["slots"][str(n)]]


def curve(p, q, bend, seed, n=24, wiggle=0.0):
    """Points from p to q bowed sideways by `bend` px (a gentle S when `wiggle`), seeded."""
    rr = np.random.default_rng(seed)
    (x0, y0), (x1, y1) = p, q
    L = math.hypot(x1 - x0, y1 - y0) or 1
    nx, ny = -(y1 - y0) / L, (x1 - x0) / L
    ph = rr.uniform(0, 6.28)
    out = []
    for i in range(n + 1):
        t = i / n
        off = bend * math.sin(math.pi * t) + wiggle * math.sin(2 * math.pi * t * 1.5 + ph) * math.sin(math.pi * t)
        out.append((x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off))
    return out


def river_line(glades, rivers, w, h, seed):
    """The river as one meandering polyline through its glades, run off the board at both ends."""
    order = [rivers[0][0]] + [b for a, b in rivers]
    pts = [(glades[i]["px"], glades[i]["py"]) for i in order]

    def off_edge(p, q):
        dx, dy = p[0] - q[0], p[1] - q[1]
        L = math.hypot(dx, dy) or 1
        # leave toward the nearest edge, roughly continuing the river's direction
        cand = [(p[0], -40), (p[0], h + 40), (-40, p[1]), (w + 40, p[1])]
        return min(cand, key=lambda c: math.hypot(c[0] - p[0], c[1] - p[1]) - 0.4 * ((c[0] - p[0]) * dx + (c[1] - p[1]) * dy) / L)

    pts = [off_edge(pts[0], pts[1])] + pts + [off_edge(pts[-1], pts[-2])]
    line = []
    for k, (a, b) in enumerate(zip(pts, pts[1:])):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        line += curve(a, b, ((-1) ** k) * L * 0.08, seed + k, n=max(8, int(L / 6)), wiggle=L * 0.05)
    return line


def lake_shape(cv, glades, lake, seed):
    """The lake: a smooth blob reaching every shore glade (the table's links across it), a wobbly shore."""
    pts = [(glades[i]["px"], glades[i]["py"]) for i in lake]
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    ring = sorted(((cx + (x - cx) * 0.92, cy + (y - cy) * 0.92) for x, y in pts), key=lambda p: math.atan2(p[1] - cy, p[0] - cx))
    soft = ndimage.gaussian_filter(cv.poly(ring).astype(np.float32), 22)
    wob = value_noise(cv.w, cv.h, 18, seed=seed + 7, octaves=3)
    return soft + wob * 0.06 > 0.42


def draw(map_id="standard", seed=21):
    """Render the Briarwood map scene using the handcrafted nature-asset v2 renderer."""
    import terrain

    return terrain.build_map(map_id=map_id, seed=seed)



def plaque(suit):
    """A suit plaque on a short post: a round wooden disc with the suit's head."""
    import icons
    from canvas import paste

    cv = Canvas(21, 28, {**icons.RAMPS, **RAMPS})
    post = cv.rect(9, 16, 12, 28)
    cv.fill(post, "wood", light=cv.cylinder(post, 10.5, 1.5), lo=1.5, hi=4.5)
    disc = cv.circle(10.5, 10, 9.8)
    cv.fill(disc, "frame", light=cv.dome(disc, radius=5), lo=1.6, hi=5.6)
    inner = cv.circle(10.5, 10, 7.6)
    cv.fill(inner, f"suit_{suit}", light=cv.dome(inner, radius=5), lo=3.0, hi=5.6, new_obj=False)
    img = cv.render(outline="outer")
    ic = icons.icon(suit)
    paste(img, ic, int(10.5 - ic.shape[1] / 2), int(10 - ic.shape[0] / 2))
    return img

if __name__ == "__main__":
    import time

    from canvas import save, up

    t = time.time()
    cv, info = draw()
    img = cv.render()
    save(sys.argv[1], up(img, int(sys.argv[2]) if len(sys.argv) > 2 else 1))
    print(info["w"], info["h"], round(time.time() - t, 1), "s")
