"""Where a follower stands on each segment of a tile, per turn, picked from the drawing itself.

geometry.py knows which unit square belongs to which segment. The art adds height: a wall's face, the
banner tower, the priory and the hamlet's cottages rise over the ground north of their base, and which
ground they hide depends on the turn. So the spots are picked here, after the turn, on ground nothing
standing hides:

- a knight in the middle of the town (deepest ground inside the walls; the houses leave it a lane),
- a herder on open field, clear of walls and roads,
- a traveller on the open part of the road, away from the priory,
- a monk at the church door, the cloister or the churchyard, whichever is farthest from the others.

Spots are `APART` units apart where the ground allows, never closer than `CLOSE`, so each is its own
tap target. Ground near a tile's south edge
is avoided, because a neighbour to the south may rise over it. The table reads `stands.json`.
"""

import json
import math
import os
import sys

import numpy as np
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))

import geometry  # noqa: E402
from canvas import Canvas  # noqa: E402
from tile import RAMPS, Scene, Tile, fixed, seed_of, shapes, turn, turned  # noqa: E402

APART = 24.0
CLOSE = 18.0
# a south neighbour's walls and houses may rise this far over the tile's south edge
SOUTH = 84
# where a monk stands, in board orientation (the priory is drawn the same way at every turn):
# the church door, the cloister garth, the churchyard; the door is preferred
MONK = [((50.5, 70.5), 8.0), ((73.5, 59.5), 0.0), ((26.5, 61.5), 0.0)]

_TILES = None
_CACHE = {}


def tiles():
    global _TILES
    if _TILES is None:
        _TILES = {t["id"]: t for t in json.loads((geometry.GAME / "tiles.json").read_text())}
    return _TILES


def labels(layout, rot):
    """100 x 100 array of segment labels in board orientation: 'town0', 'road1', 'field0', ''."""
    t = tiles()[layout]
    s = geometry.shape(t)
    grid = geometry.raster(s)
    fields = geometry.field_patches(t, s, grid)
    out = np.full((100, 100), "", dtype=object)
    for (x, y), lab in grid.items():
        if isinstance(lab, tuple):
            u, v = turn((x + 0.5, y + 0.5), rot)
            out[int(v), int(u)] = f"{lab[0]}{lab[1]}"
    for i, cells in enumerate(fields):
        for x, y in cells:
            u, v = turn((x + 0.5, y + 0.5), rot)
            out[int(v), int(u)] = f"field{i}"
    return out


def covered(layout, rot, S, shape):
    """100 x 100: unit squares whose ground a standing part of the drawing hides."""
    sh = turned(shape, rot)
    T = Tile(S)
    scene = Scene(T)
    fixed(T, scene, sh, Canvas(S, T.H, RAMPS), seed_of(layout, rot))
    cv = Canvas(S, T.H, RAMPS)
    scene.paint(cv)
    px = cv.render()[..., 3] > 0
    c = (np.arange(100) + 0.5) * T.k
    return px[np.ix_((T.HEAD + c).astype(int), c.astype(int))]


def candidates(seg, hidden, grow, least, score):
    """[(tier, -score, (x, y))] for every square of the segment, best first. Tier 0: ground kept `grow`
    squares clear of anything standing and `least` deep inside what is left; tier 1: any ground nothing
    hides; tier 2: the rest. `score(u, v, depth)` ranks squares within a tier."""
    near = ndimage.binary_dilation(hidden, iterations=grow) if grow else hidden
    strict = seg & ~near
    regions = [strict & (depth(strict) >= least), seg & ~hidden, seg]
    out, seen = [], np.zeros_like(seg)
    for tier, region in enumerate(regions):
        d = depth(region)
        vs, us = np.nonzero(region & ~seen)
        out += [(tier, -float(score(u + 0.5, v + 0.5, d[v, u])), (u + 0.5, v + 0.5)) for u, v in zip(us, vs)]
        seen |= region
    return sorted(out)


def depth(free):
    """Each square's distance to the nearest square outside `free`, the tile's edge counting as outside."""
    return ndimage.distance_transform_edt(np.pad(free, 1))[1:-1, 1:-1]


def south(v):
    return max(0.0, v - SOUTH) * 0.8


def stands(layout, rot, S=160, shape=None):
    """{'towns': [p], 'roads': [p], 'fields': [p], 'priory': p | None} for one turn of a layout."""
    key = (layout, rot, S)
    if key in _CACHE:
        return _CACHE[key]
    shape = shape or shapes()[layout]
    lab = labels(layout, rot)
    hidden = covered(layout, rot, S, shape)
    t = tiles()[layout]
    wanted = []  # (key, candidates)
    for i in range(len(t["towns"])):
        score = lambda u, v, d: min(d, 40) - south(v)
        wanted.append((("towns", i), candidates(lab == f"town{i}", hidden, 1, 5, score)))
    for i in range(len(t["roads"])):
        seg = lab == f"road{i}"
        vs, us = np.nonzero(seg & ~hidden) if (seg & ~hidden).any() else np.nonzero(seg)
        mid = (us.mean() + 0.5, vs.mean() + 0.5)

        def road(u, v, d, mid=mid):
            edge = min(u, v, 100 - u, 100 - v)
            away = math.dist((u, v), (50, 50)) * 0.4 if t["priory"] else 0.0
            return -math.dist((u, v), mid) * 0.3 - max(0.0, 7 - edge) - south(v) + away

        wanted.append((("roads", i), candidates(seg, hidden, 1, 0, road)))
    for i in range(len(t["fields"])):

        def field(u, v, d):
            edge = min(u, v, 100 - u, 100 - v)
            return min(d, 14) + min(edge, 14) * 0.25 - south(v)

        wanted.append((("fields", i), candidates(lab == f"field{i}", hidden, 3, 3, field)))
    if t["priory"]:
        wanted.append((("priory", 0), [(0, -b, p) for p, b in MONK]))

    chosen, apart = pick(layout, wanted)
    if t["priory"]:
        # the monk where it is plainest apart from the rest: farthest from the nearest other spot
        rest = [p for k, p in chosen.items() if k[0] != "priory"]
        best = max(
            (p for p, _ in MONK if all(math.dist(p, q) >= apart for q in rest)),
            key=lambda p: min((math.dist(p, q) for q in rest), default=99) + dict(MONK)[p],
        )
        chosen["priory", 0] = best
    out = {
        "towns": [chosen["towns", i] for i in range(len(t["towns"]))],
        "roads": [chosen["roads", i] for i in range(len(t["roads"]))],
        "fields": [chosen["fields", i] for i in range(len(t["fields"]))],
        "priory": chosen["priory", 0] if t["priory"] else None,
    }
    _CACHE[key] = out
    return out


def pick(layout, wanted):
    """(spots, apart): each segment's best candidate, the spots at least `apart` from each other. Spots
    on clear ground `APART` apart are wanted; then closer (`CLOSE`, still a wide target at the zoom
    followers are sent at); only then ground something standing hides."""
    for tiers, apart in ((1, APART), (1, CLOSE), (3, APART), (3, CLOSE)):
        chosen = place([(k, [p for t, _, p in c if t < tiers]) for k, c in wanted], apart)
        if chosen is not None:
            return chosen, apart
    raise AssertionError(f"{layout}: spots don't fit {CLOSE} apart")


def place(wanted, apart):
    """Greedy, hardest (fewest candidates) first; a segment that finds no room is tried first next time."""
    order = sorted(range(len(wanted)), key=lambda k: len(wanted[k][1]))
    for _ in range(40):
        chosen, failed = {}, None
        for k in order:
            key, cands = wanted[k]
            p = next((p for p in cands if all(math.dist(p, q) >= apart for q in chosen.values())), None)
            if p is None:
                failed = k
                break
            chosen[key] = p
        if failed is None:
            return chosen
        order.remove(failed)
        order.insert(0, failed)
    return None
