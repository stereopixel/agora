"""The shape of every Marchwall tile, from the engine's layouts (`tiles.json`), in plain Python.

    python3 art/marchwall/geometry.py        # checks every layout, writes shapes.json

One source for both sides: `build.py` models the tiles from these shapes, and the web draws its
fallback art, feature highlights and follower spots from `shapes.json`. The check at the end proves
the drawing says what the data says: each field of a layout is one patch of meadow reaching exactly
its edge thirds and touching exactly its towns.

A tile is a 100 x 100 square, y down, sides clockwise from north.

The join contract, which is why any two matching edges meet:
- a town side is town along the whole edge, corner to corner; its wall starts at the corners;
- a road meets its edge in the middle, square to it, `ROAD` wide;
- everything else on an edge is meadow; nothing else stands within `MARGIN` of an edge.
"""

import json
import math
import pathlib
from collections import deque

HERE = pathlib.Path(__file__).resolve().parent
GAME = HERE.parent.parent / "web" / "src" / "lib" / "games" / "marchwall"

ROAD = 12.0
MARGIN = 9.0
# a town on one side only: how far along and how far in its curve is pulled
CAP_ALONG, CAP_IN = 32.0, 28.0
# a wall pushed this far in on a side where a road leaves through its gate, so the road shows
GATE_IN = 52.0
VILLAGE_R = 9.0
PRIORY_R = 15.0
# follower spots stay this far apart, so each is its own 44px target on a zoomed tile
APART = 24.0

CORNERS = [(0.0, 0.0), (100.0, 0.0), (100.0, 100.0), (0.0, 100.0)]
MIDS = [(50.0, 0.0), (100.0, 50.0), (50.0, 100.0), (0.0, 50.0)]
CENTRE = (50.0, 50.0)


def cubic(p0, p1, p2, p3, n=24):
    out = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        out.append(tuple(u**3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t**3 * p3[k]
                         for k in range(2)))
    return out


def at_side(d, along, depth):
    """The point `along` side d (clockwise from its first corner) and `depth` in from it."""
    return [(along, depth), (100 - depth, along), (100 - along, 100 - depth), (depth, 100 - along)][d]


def cap(d, deep=CAP_IN):
    """The curve closing off side d, from its first corner to its second."""
    return cubic(CORNERS[d], at_side(d, CAP_ALONG, deep), at_side(d, 100 - CAP_ALONG, deep),
                 CORNERS[(d + 1) % 4])


def town_outline(mask, gates=()):
    """A town segment as (polygon, walls): the walls are the curved parts of its outline."""
    inside = [mask >> d & 1 == 1 for d in range(4)]
    n = sum(inside)
    if n == 4:
        return list(CORNERS), []
    if n == 1:
        d = inside.index(True)
        wall = cap(d)
        return wall, [wall]
    poly, walls = [], []
    # start at a member side that follows a non-member, then walk clockwise
    start = next(d for d in range(4) if inside[d] and not inside[(d - 1) % 4])
    k = 0
    while k < 4:
        d = (start + k) % 4
        if inside[d]:
            poly.append(CORNERS[d])
            k += 1
            continue
        run = 1
        while not inside[(d + run) % 4]:
            run += 1
        a, b = CORNERS[d], CORNERS[(d + run) % 4]
        if run == 1:
            # the same curve as a cap on this side, pushed into the town (further where a road
            # leaves, so the road has room to be seen)
            wall = cap(d, GATE_IN if d in gates else CAP_IN)
        else:
            corner = CORNERS[(d + 1) % 4]
            pull = tuple(CENTRE[i] + (CENTRE[i] - corner[i]) * 0.16 for i in range(2))
            wall = cubic(a, pull, pull, b)
        walls.append(wall)
        poly.extend(wall[:-1])
        assert math.dist(wall[-1], b) < 1e-6
        k += run
    return poly, walls


def road_path(mask):
    sides = [d for d in range(4) if mask >> d & 1]
    if len(sides) == 1:
        a = MIDS[sides[0]]
        return [(a[0] + (50 - a[0]) * i / 16, a[1] + (50 - a[1]) * i / 16) for i in range(17)]
    a, b = (MIDS[d] for d in sides)
    pull = lambda p: tuple(p[i] + (CENTRE[i] - p[i]) * 0.62 for i in range(2))
    return cubic(a, pull(a), pull(b), b, 32)


def in_polygon(p, poly):
    x, y = p
    inside = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def to_path(p, line):
    best = 1e9
    for a, b in zip(line, line[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = dx * dx + dy * dy
        t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length)) if length else 0
        best = min(best, math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy))
    return best


def shape(tile):
    gates = {d for m in tile["roads"] for d in range(4) if m >> d & 1}
    towns = [town_outline(m, gates) for m in tile["towns"]]
    roads = [road_path(m) for m in tile["roads"]]
    village = len(tile["roads"]) >= 3
    return {"towns": [t[0] for t in towns], "walls": [w for t in towns for w in t[1]],
            "roads": roads, "village": village, "priory": tile["priory"]}


def raster(s):
    """What covers each unit square: ('town', i), ('road', i), 'built' or 'meadow'."""
    grid = {}
    for y in range(100):
        for x in range(100):
            p = (x + 0.5, y + 0.5)
            label = "meadow"
            for i, poly in enumerate(s["towns"]):
                if in_polygon(p, poly):
                    label = ("town", i)
                    break
            if label == "meadow":
                if s["priory"] and math.dist(p, CENTRE) < PRIORY_R:
                    label = "priory"
                elif s["village"] and math.dist(p, CENTRE) < VILLAGE_R:
                    label = "built"
                else:
                    for i, line in enumerate(s["roads"]):
                        if to_path(p, line) < ROAD / 2:
                            label = ("road", i)
                            break
            grid[x, y] = label
    return grid


def around(x, y):
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        yield x + dx, y + dy


def patches(grid):
    seen, out = set(), []
    for start, label in grid.items():
        if label != "meadow" or start in seen:
            continue
        patch, queue = set(), deque([start])
        seen.add(start)
        while queue:
            cell = queue.popleft()
            patch.add(cell)
            for n in around(*cell):
                if n not in seen and grid.get(n) == "meadow":
                    seen.add(n)
                    queue.append(n)
        out.append(patch)
    return out


def field_patches(tile, s, grid):
    """The patch of meadow for each of the layout's fields, checked against the data."""
    found = patches(grid)
    fields = []
    for f in tile["fields"]:
        hits = set()
        for slot in range(12):
            if not f["slots"] >> slot & 1:
                continue
            d, k = divmod(slot, 3)
            p = at_side(d, [14.0, 50.0, 86.0][k], 0.5)
            cell = (int(p[0]), int(p[1]))
            hits.add(next((i for i, patch in enumerate(found) if cell in patch), None))
        assert len(hits) == 1 and None not in hits, f"{tile['id']}: field {f['slots']:#x} is {hits}"
        fields.append(hits.pop())
    assert len(set(fields)) == len(fields), f"{tile['id']}: two fields share a patch {fields}"
    spare = [len(p) for i, p in enumerate(found) if i not in fields and len(p) > 12]
    assert not spare, f"{tile['id']}: meadow the data doesn't know, {spare}"
    for f, i in zip(tile["fields"], fields):
        for j in range(len(tile["towns"])):
            touches = any(grid.get(n) == ("town", j) for c in found[i] for n in around(*c))
            want = f["towns"] >> j & 1 == 1
            assert touches == want, f"{tile['id']}: field {f['slots']:#x} beside town {j}: {touches}"
    return [found[i] for i in fields]


def clearance(cells):
    """Each cell's steps to the nearest cell outside the set."""
    dist = {c: 1 for c in cells if any(n not in cells for n in around(*c))}
    queue = deque(dist)
    while queue:
        c = queue.popleft()
        for n in around(*c):
            if n in cells and n not in dist:
                dist[n] = dist[c] + 1
                queue.append(n)
    return dist


def spots(tile, s, grid, fields):
    """A follower spot for every segment, all at least `APART` from each other."""
    wanted = []  # (key, [(score, point)])

    def region(cells, edge=7.0):
        d = clearance(cells)
        out = []
        for (x, y), c in d.items():
            p = (x + 0.5, y + 0.5)
            e = min(p[0], p[1], 100 - p[0], 100 - p[1])
            if e >= edge:
                out.append((min(c, 11) + min(e, 16) * 0.25, p))
        return sorted(out, reverse=True)

    if tile["priory"]:
        wanted.append(("priory", [(1.0, CENTRE)]))
    for i, line in enumerate(s["roads"]):
        # on the road, in the open, as near the middle of its open stretch as may be
        open_ = [p for p in line if grid.get((min(99, int(p[0])), min(99, int(p[1])))) == ("road", i)
                 and min(p[0], p[1], 100 - p[0], 100 - p[1]) >= 9]
        stub = [p for p in line if grid.get((min(99, int(p[0])), min(99, int(p[1])))) == ("road", i)
                and min(p[0], p[1], 100 - p[0], 100 - p[1]) >= 3]
        if 0 < len(stub) <= 8:  # a road that ends at a town's gate: stand on the stub outside the wall
            open_ = [p for p in stub if min(p[0], p[1], 100 - p[0], 100 - p[1]) <= 8] or stub
        if not open_:  # a straight arm: sample it finely
            a, b = line[0], line[-1]
            fine = [(a[0] + (b[0] - a[0]) * t / 100, a[1] + (b[1] - a[1]) * t / 100) for t in range(101)]
            open_ = [p for p in fine if grid.get((min(99, int(p[0])), min(99, int(p[1])))) == ("road", i)]
        assert open_, f"{tile['id']}: road {i} has nowhere to stand"
        mid = open_[len(open_) // 2]
        wanted.append((("roads", i), sorted(((20 - math.dist(p, mid) * 0.3, p) for p in open_), reverse=True)))
    for i in range(len(s["towns"])):
        cells = {c for c, label in grid.items() if label == ("town", i)}
        wanted.append((("towns", i), region(cells, 6.0)))
    for i, cells in enumerate(fields):
        wanted.append((("fields", i), region(cells, 7.0) or region(cells, 3.0)))

    # Hardest first (fewest places to go); a segment that finds no room is moved to the front.
    order = sorted(range(len(wanted)), key=lambda k: len(wanted[k][1]))
    for _ in range(40):
        chosen, failed = {}, None
        for k in order:
            key, cands = wanted[k]
            p = next((p for _, p in cands if all(math.dist(p, q) >= APART for q in chosen.values())), None)
            if p is None:
                failed = k
                break
            chosen[key] = p
        if failed is None:
            return chosen
        order.remove(failed)
        order.insert(0, failed)
    raise AssertionError(f"{tile['id']}: spots don't fit {APART} apart")


def banner_spot(tile, grid, chosen):
    if not tile["banner"]:
        return None
    cells = {c for c, label in grid.items() if label == ("town", 0)}
    knight = chosen["towns", 0]
    d = clearance(cells)
    cands = []
    for (x, y), c in d.items():
        p = (x + 0.5, y + 0.5)
        e = min(p[0], p[1], 100 - p[0], 100 - p[1])
        if e >= 8 and math.dist(p, knight) >= 19:
            cands.append((min(c, 9) + min(e, 14) * 0.2 - math.dist(p, knight) * 0.05, p))
    assert cands, f"{tile['id']}: no room for the banner"
    return max(cands)[1]


def rings(cells, tol=0.9):
    """The outline of a set of unit squares as closed rings, simplified."""
    edges = {}
    for x, y in cells:
        for a, b, n in (((x, y), (x + 1, y), (x, y - 1)), ((x + 1, y), (x + 1, y + 1), (x + 1, y)),
                        ((x + 1, y + 1), (x, y + 1), (x, y + 1)), ((x, y + 1), (x, y), (x - 1, y))):
            if n not in cells:
                edges.setdefault(a, []).append(b)
    out = []
    while edges:
        start = min(edges)
        ring, at = [start], start
        while True:
            nxt = edges[at].pop()
            if not edges[at]:
                del edges[at]
            if nxt == start:
                break
            ring.append(nxt)
            at = nxt
        half = len(ring) // 2
        out.append(simplify(ring[: half + 1], tol)[:-1] + simplify(ring[half:] + [ring[0]], tol)[:-1])
    return [r for r in out if len(r) > 2]


def simplify(line, tol):
    if len(line) < 3:
        return line
    a, b = line[0], line[-1]
    far, at = 0.0, 0
    for i in range(1, len(line) - 1):
        d = to_path(line[i], [a, b])
        if d > far:
            far, at = d, i
    if far <= tol:
        return [a, b]
    return simplify(line[: at + 1], tol)[:-1] + simplify(line[at:], tol)


def rounded(points):
    return [[round(p[0], 1), round(p[1], 1)] for p in points]


def layout(tile):
    """Everything known about one layout's drawing."""
    s = shape(tile)
    grid = raster(s)
    fields = field_patches(tile, s, grid)
    chosen = spots(tile, s, grid, fields)
    s["fields"] = [rings(cells) for cells in fields]
    s["banner"] = banner_spot(tile, grid, chosen)
    s["spots"] = chosen
    s["grid"] = grid
    return s


def web(tile, s):
    spot = lambda kind, n: rounded([s["spots"][kind, i] for i in range(n)])
    return {
        "towns": [rounded(p) for p in s["towns"]],
        "walls": [rounded(w) for w in s["walls"]],
        "roads": [rounded(p) for p in s["roads"]],
        "fields": [[rounded(r) for r in f] for f in s["fields"]],
        "village": s["village"],
        "banner": rounded([s["banner"]])[0] if s["banner"] else None,
        "spots": {
            "towns": spot("towns", len(s["towns"])),
            "roads": spot("roads", len(s["roads"])),
            "fields": spot("fields", len(s["fields"])),
            "priory": rounded([s["spots"]["priory"]])[0] if tile["priory"] else None,
        },
    }


def main():
    tiles = json.loads((GAME / "tiles.json").read_text())
    out = {t["id"]: web(t, layout(t)) for t in tiles}
    (GAME / "shapes.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(f"{len(out)} layouts agree with the data; wrote shapes.json")


if __name__ == "__main__":
    main()
