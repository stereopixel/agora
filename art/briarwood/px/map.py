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
    d, glades, w, h = layout(map_id)
    season = SEASONS.get(map_id, SEASONS["standard"])
    cv = Canvas(w, h, {**RAMPS, **season["ramps"]})
    grass(cv, cv.rect(0, 0, w, h), seed, ramp="floor", tufts=0.05, flowers=0.0005, base=np.full((h, w), 0.35, np.float32), patch=0.8)
    rr = np.random.default_rng(seed)
    gm = np.zeros((h, w), bool)
    masks = []
    for g in glades:
        m = wobbly(cv, g["px"], g["py"], R_PX, seed + g["index"], amt=0.08)
        masks.append(m)
        gm |= m
    # paths: dirt between neighbouring glades, outside the clearings
    pm = np.zeros((h, w), bool)
    paths = d["paths"]
    mids = []  # where each path's midpoint is painted, for rubble on a closed one
    for a, b in paths:
        ga, gb = glades[a], glades[b]
        L = math.hypot(gb["px"] - ga["px"], gb["py"] - ga["py"])
        seg = curve((ga["px"], ga["py"]), (gb["px"], gb["py"]), (1 if (a + b) % 2 else -1) * L * 0.06, seed + a * 13 + b, wiggle=L * 0.03)
        mids.append([a, b, round(seg[len(seg) // 2][0], 1), round(seg[len(seg) // 2][1], 1)])
        m = cv.line_mask(seg, 7.0)
        wob = value_noise(w, h, 7, seed=seed + a * 31 + b, octaves=2)
        dd = ndimage.distance_transform_edt(m)
        pm |= m & (dd > 0.6 + wob * 1.6)
    # river through its glades
    wm = np.zeros((h, w), bool)
    if d["lake"]:
        # the Lake's links are crossings of the lake itself (UW12.1): one body of water, no streams;
        # the shore glades sit on its edge, a strip of beach between
        wm |= lake_shape(cv, glades, d["lake"], seed) & ~ndimage.binary_dilation(gm, iterations=5)
    elif d["rivers"]:
        wm |= cv.line_mask(river_line(glades, d["rivers"], w, h, seed), 10)
        wob = value_noise(w, h, 9, seed=seed + 5, octaves=2)
        wm = wm & (ndimage.distance_transform_edt(wm) > 0.8 + wob * 2)
    # clearings
    for g, m in zip(glades, masks):
        base = np.clip(0.52 - (cv.xx - g["px"]) / R_PX * 0.12 - (cv.yy - g["py"]) / R_PX * 0.16, 0.25, 0.75)
        grass(cv, m, seed + 2 + g["index"], ramp="glade", tufts=0.09, flowers=0.006, base=base)
    ring = ndimage.binary_dilation(gm, iterations=4) & ~gm
    cv.shift(ring, 0.5, dither=1.0)
    cv.shift(gm & ~ndimage.binary_erosion(gm, iterations=3), -0.5, dither=1.0)
    path_out = pm & ~ndimage.binary_erosion(gm, iterations=10)
    dirt(cv, path_out, seed + 3)
    cv.shift(ndimage.binary_dilation(path_out, iterations=1) & ~path_out & ~gm, -0.8)
    # water
    bank = ndimage.binary_dilation(wm, iterations=2) & ~wm
    cv.fill(bank & ~gm | bank & gm, "earth", light=np.full((h, w), 0.25, np.float32), lo=1.0, hi=3.5, noise=value_noise(w, h, 3, seed=seed), gain=0.6, dither=0.6)
    depth = ndimage.distance_transform_edt(wm)
    flow = value_noise(w, h * 3, 4.0, seed=seed + 1, octaves=2)[::3][:h]
    deep = 13 if not d["lake"] else 60
    cv.fill(wm, "water", light=np.clip(0.8 - depth / deep, 0.15, 0.9), lo=1.6 if d["lake"] else 1.2, hi=5.2, noise=flow, gain=0.5, dither=0.6)
    ys, xs = np.nonzero(wm & (depth > 1.5))
    for i in rr.choice(len(ys), size=len(ys) // 40, replace=False):
        x, y = int(xs[i]), int(ys[i])
        for k in range(int(rr.integers(2, 5))):
            if x + k < w and wm[y, x + k]:
                cv.put(x + k, y, "water", 6 if k == 0 else 5)
    # suit ring: a band of the suit's colour round each clearing (wildflowers and painted stones), dark-edged
    for g, m in zip(glades, masks):
        if not g.get("suit"):
            continue
        name = f"suit_{g['suit']}"
        band = m & ~ndimage.binary_erosion(m, iterations=5) & ~wm
        L = cv.dome(band, radius=2.5, ambient=0.2)
        tex = value_noise(w, h, 1.6, seed=seed + 90 + g["index"], octaves=2)
        cv.fill(band, name, light=L, lo=1.6, hi=5.4, noise=tex, gain=0.7, dither=0.5)
        cv.shift(band & (cv.yy < g["py"]) & (cv.xx < g["px"]), 0.5)
        outer = ndimage.binary_dilation(m, iterations=1) & ~m & ~wm
        cv.shift(outer, -1.4)
        inner = ndimage.binary_erosion(m, iterations=5) & ~ndimage.binary_erosion(m, iterations=6) & ~wm
        cv.shift(inner, -1.0)
        ys, xs = np.nonzero(band)
        for i in rr.choice(len(ys), size=len(ys) // 9, replace=False):
            cv.put(int(xs[i]), int(ys[i]), name, 6)
    # slots and ruins
    spots = {}
    for g in glades:
        spots[g["index"]] = slot_spots(g, g["slots"])
        for k, (x, y) in enumerate(spots[g["index"]]):
            cv.local(x, y, 20, lambda s, lx, ly, k=k, g=g: slot_pad(s, lx, ly, 14, seed + 70 + g["index"] * 5 + k))
    # stones round each clearing
    for g in glades:
        for k in range(6):
            a = rr.uniform(0, 2 * math.pi)
            x, y = g["px"] + math.cos(a) * R_PX * 1.03, g["py"] + math.sin(a) * R_PX
            if wm[min(h - 1, max(0, int(y))), min(w - 1, max(0, int(x)))] or pm[min(h - 1, max(0, int(y))), min(w - 1, max(0, int(x)))]:
                continue
            r = rr.uniform(4.5, 7.5)

            def st(s, lx, ly, r=r, k=k, g=g):
                ground_shadow(s, lx + 3, ly + 3, r * 1.4, r * 0.8)
                stone(s, s.ellipse(lx, ly, r * 1.3, r), seed + 20 + g["index"] * 9 + k, moss=0.6)

            cv.local(x, y, r * 2 + 4, st)
    # woods: everything away from clearings, paths and water
    blocked = ndimage.binary_dilation(gm | pm | wm, iterations=8)
    clear = ndimage.distance_transform_edt(~(pm | wm))
    trees = []
    crags = []
    for k in range(int(w * h / 700)):
        x, y = rr.uniform(-30, w + 30), rr.uniform(-30, h + 30)
        xi, yi = min(w - 1, max(0, int(x))), min(h - 1, max(0, int(y)))
        r = rr.uniform(21, 36)
        if any(math.hypot(x - g["px"], y - g["py"]) < R_PX + r * 0.7 + 10 for g in glades):
            continue
        if blocked[yi, xi] or clear[yi, xi] < r * 0.95 + 4:
            continue
        kinds, weights = season["trees"]
        if rr.random() < season["crags"]:
            crags.append((x, y, r * 0.75))
            continue
        trees.append((x, y, r, rr.choice(kinds, p=weights)))
    open_floor = ~ndimage.binary_dilation(gm | pm | wm, iterations=5)
    for k in range(int(w * h / 1400)):
        x, y = rr.uniform(0, w), rr.uniform(0, h)
        if not open_floor[min(h - 1, int(y)), min(w - 1, int(x))]:
            continue
        t = rr.random()
        if t < 0.5:
            r = rr.uniform(5, 10)

            def bush(s, lx, ly, r=r, k=k):
                ground_shadow(s, lx + r * 0.5, ly + r * 0.5, r * 1.1, r * 0.7, by=-1.4)
                canopy(s, lx, ly, r, r * 0.85, seed + 500 + k, ramp=["dark_leaf", "oak", "pine"][k % 3], leaf=2.0, sparkle=0.4, clump=r * 0.6, tone=(k % 7) / 7 - 0.3)

            cv.local(x, y, r * 2 + 4, bush)
        elif t < 0.85:
            cv.local(x, y, 20, lambda s, lx, ly, k=k: fern(s, lx, ly, 9 + k % 4, seed + 600 + k, ramp=["oak", "birch"][k % 2]))
        else:
            mushroom(cv, int(x), int(y))
    # crags: big mossy boulders among the trees (the Mountain, a few in the frost)
    for i, (x, y, r) in enumerate(crags):
        def crag(s, lx, ly, r=r, i=i):
            ground_shadow(s, lx + r * 0.5, ly + r * 0.45, r * 1.2, r * 0.75, by=-2.0)
            stone(s, s.ellipse(lx, ly, r * 1.15, r * 0.85) | s.ellipse(lx + r * 0.5, ly + r * 0.2, r * 0.7, r * 0.6), seed + 800 + i, radius=r, crack=0.6, moss=0.5)

        cv.local(x, y, r * 1.8 + 4, crag)
    # reeds along the lake shore
    if d["lake"]:
        shore = wm & ~ndimage.binary_erosion(wm, iterations=3) & ~gm
        ys, xs = np.nonzero(shore)
        for i in rr.choice(len(ys), size=len(ys) // 14, replace=False):
            x, y = int(xs[i]), int(ys[i])
            for k in range(int(rr.integers(2, 4))):
                cv.fill(cv.line_mask([(x + k, y), (x + k + rr.uniform(-1, 1), y - rr.uniform(3, 7))], 0.4), "oak", tone=3 + k * 0.6, new_obj=False)
    trees.sort(key=lambda t: t[1])
    for i, (x, y, r, kind) in enumerate(trees):
        cv.local(x + r * 0.45, y + r * 0.55, r * 1.3, lambda s, lx, ly, r=r: ground_shadow(s, lx, ly, r * 1.05, r * 0.8, by=-2.2))
    for i, (x, y, r, kind) in enumerate(trees):
        tone = rr.uniform(-0.8, 0.3)
        cv.local(x, y - r * 0.2, r * 1.5, lambda s, lx, ly, r=r, kind=kind, i=i, tone=tone: canopy(s, lx, ly, r, r * 0.88, seed + 300 + i, ramp=kind, sparkle=0.6, leaf=2.6, tone=tone))
    # light: a gold pool on every clearing, shade between, broad shafts
    dmin = np.full((h, w), 9.0, np.float32)
    for g in glades:
        dmin = np.minimum(dmin, np.hypot(cv.xx - g["px"] + R_PX * 0.2, cv.yy - g["py"] + R_PX * 0.25) / (R_PX * 1.4))
    cv.shift(np.ones((h, w), bool), np.clip(0.55 - dmin * 0.75, -0.55, 0.55), dither=0.9)
    band = ((cv.xx * 0.8 + cv.yy) % 105) < 11
    soft = ((cv.xx * 0.8 + cv.yy) % 105) < 16
    wob = value_noise(w, h, 14, seed=seed + 50, octaves=2)
    cv.shift(soft & (wob > -0.3), 0.35, dither=1.0)
    cv.shift(band & (wob > -0.1), 0.4, dither=1.0)
    # the frost: snow sits on everything lit from above; a cold cast over the whole scene
    if map_id == "frost":
        cv.shift(np.ones((h, w), bool), 0.25, dither=0.8)
    d["transform"]["suits"] = all(g.get("suit") for g in glades)
    d["transform"]["mids"] = mids
    return cv, {"glades": glades, "slots": spots, "w": w, "h": h, "transform": d["transform"]}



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
