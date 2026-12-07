"""Marchwall's made things: roads, towns and their timber houses, stone walls, towers and gates, the
village, the priory shrine and the banner. Loaded by build.py."""


def along(line, step, start):
    """(point, unit tangent, distance run) every `step` along a polyline, from `start`."""
    out, run, nxt = [], 0.0, start
    for a, b in zip(line, line[1:]):
        seg = math.dist(a, b)
        while seg and nxt <= run + seg:
            t = (nxt - run) / seg
            out.append(((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), ((b[0] - a[0]) / seg, (b[1] - a[1]) / seg), nxt))
            nxt += step
        run += seg
    return out


def offset(line, off):
    """A polyline moved sideways by `off`."""
    out = []
    for i, q in enumerate(line):
        a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        n = math.hypot(tx, ty) or 1.0
        out.append((q[0] - ty / n * off, q[1] + tx / n * off))
    return out


def roads(coll, rng, s, G, grid, spots):
    half = G["ROAD"] / 2
    for line in s["roads"]:
        ribbon(coll, extend(line), G["ROAD"] + 3.4, 0.0, 0.25, patchy("verge", VERGE, 55.0))
    for line in s["roads"]:
        ribbon(coll, extend(line), G["ROAD"], 0.0, 0.5, patchy("dirt", DIRT, 38.0))
        for off in (-2.7, 2.7):  # wheel ruts, a hair above the road so the two never share a height
            ribbon(coll, extend(offset(line, off)), 1.8, 0.0, 0.54, mat("rut", RUT))
        for p, _, _ in along(line, 6.5, 3.0):  # flagstones laid in the road
            q = (p[0] + rng.uniform(-3.4, 3.4), p[1] + rng.uniform(-3.4, 3.4))
            if edge_dist(q) > G["MARGIN"] and G["to_path"](q, line) < half - 1.6:
                blob(coll, q, rng.uniform(1.4, 2.2), 0.5, mat("flag", FLAG), 0.3)
        for side in (-1, 1):
            for p, (tx, ty), _ in along(line, 3.4, 1.5):  # a kerb of stones, and a fringe of grass
                if edge_dist(p) <= G["MARGIN"]:
                    continue
                n = (-ty * side, tx * side)
                q = (p[0] + n[0] * (half + 0.9 + rng.uniform(-0.3, 0.3)), p[1] + n[1] * (half + 0.9 + rng.uniform(-0.3, 0.3)))
                if grid.get((int(q[0]), int(q[1]))) == "meadow":
                    rock(coll, q, rng.uniform(0.9, 1.5), rng)
                    if rng.random() < 0.5:
                        t = (q[0] + n[0] * 2.2, q[1] + n[1] * 2.2)
                        if grid.get((int(t[0]), int(t[1]))) == "meadow":
                            tuft(coll, t, rng)
        for i, (p, (tx, ty), _) in enumerate(along(line, 24.0, 12.0)):  # lanterns, side to side
            side = 1 if i % 2 else -1
            q = (p[0] - ty * side * (half + 3.4), p[1] + tx * side * (half + 3.4))
            if edge_dist(q) > G["MARGIN"] + 1 and grid.get((int(q[0]), int(q[1]))) == "meadow" and all(math.dist(q, c) > 9 for c in spots):
                torch(coll, q)


def house(coll, rng, at, turn, scale=1.0):
    """Stone footing, a plaster frame house with a timber frame, shutters and an awning over the
    door, a shingled roof with a ridge beam. Its front is its local +y face."""
    w, d = rng.uniform(8.0, 10.5) * scale, rng.uniform(6.5, 7.8) * scale
    h = rng.uniform(6.2, 7.6) * scale
    top = 3.1 + h
    foot = rubble("cottage", FOOTING, 40.0)
    plaster = rng.choice(PLASTER)
    roof = rng.choice(ROOFS)
    beam = mat("beam", BEAM, 0.9)
    inked(box(coll, at, (w + 0.8, d + 0.8, 1.6), 1.5, foot, turn))
    inked(box(coll, at, (w, d, h), 3.1, patchy(f"plaster{plaster}", (plaster, PLASTER[-1]), 26.0), turn))
    for sx in (-1, 1):  # corner posts
        for sy in (-1, 1):
            box(coll, local(at, turn, sx * w / 2, sy * d / 2), (0.9, 0.9, h), 3.1, beam, turn)
    for sy in (-1, 1):  # sill, mid and head beams, front and back
        for z in (3.1, 3.1 + h * 0.5, top - 0.7):
            box(coll, local(at, turn, 0, sy * (d / 2 + 0.05)), (w + 0.3, 0.5, 0.7), z, beam, turn)
    for x in (-0.4, 0.0, 0.4):  # studs on the front
        box(coll, local(at, turn, x * w, d / 2 + 0.05), (0.5, 0.5, h), 3.1, beam, turn)
    inked(gable(coll, at, w * 1.25, d * 1.35, top, 5.8 * scale, shingles(f"shingle{roof}", roof), turn))
    box(coll, at, (w * 1.25 + 0.4, 1.0, 0.8), top + 5.8 * scale - 0.3, beam, turn)  # ridge beam
    door = local(at, turn, -w * 0.22, d / 2 + 0.15)
    box(coll, door, (2.0, 0.4, 3.2 * scale), 3.1, mat("door", DOOR), turn)
    box(coll, local(at, turn, -w * 0.22, d / 2 + 0.9), (3.2, 1.8, 0.45), 3.1 + 3.4 * scale, mat(f"awning{roof}", roof, 0.8), turn)
    win = local(at, turn, w * 0.22, d / 2 + 0.15)
    box(coll, win, (1.8, 0.4, 1.8), 3.1 + h * 0.4, glow("window", LAMP, 2.5), turn)
    for sx in (-1, 1):  # shutters
        box(coll, local(at, turn, w * 0.22 + sx * 1.4, d / 2 + 0.2), (0.6, 0.35, 1.9), 3.1 + h * 0.4 - 0.05, mat("shutter", SHUTTER), turn)
    if rng.random() < 0.5:
        inked(box(coll, local(at, turn, w * 0.28, 0), (1.6, 1.6, 4.0), top, mat("chimney", FOOTING[0]), turn))


def towns(coll, rng, tile, s, G, grid, spots):
    floor = patchy("floor", FLOOR, 50.0)
    clear = G["clearance"]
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
            cone(coll, p, rng.uniform(0.9, 1.6), 0.8, 1.45, 0.2, mat("cobble", COBBLE), 6)

        def room(p, out):
            if edge_dist(p) < G["MARGIN"] - 2 or depth[int(p[0]), int(p[1])] < 6:
                return False
            if any(math.dist(p, q) < 11.5 for q in spots):
                return False
            return all(math.dist(p, q) >= 9.4 for q in out)

        for p in scatter(rng, cells, 400, room):
            house(coll, rng, p, rng.choice((0, math.pi / 2)) + rng.uniform(-0.3, 0.3), 0.86 if edge_dist(p) > G["MARGIN"] else 0.7)


def walls(coll, s, G):
    stone = rubble("wall", WALL, 30.0)
    capstone = rubble("wallcap", WALLCAP, 40.0)
    plinth = rubble("plinth", PLINTH, 26.0)
    slit = mat("slitdark", SLIT)
    roof = shingles("shingle", ROOFS[0])
    for k, wall in enumerate(s["walls"]):
        top = 10.0 - 0.04 * k  # each a hair lower than the last: equal tops render black in a corner
        inked(ribbon(coll, wall, 4.6, 0.0, top, stone))
        ribbon(coll, wall, 5.6, 0.0, 2.6 - 0.02 * k, plinth)  # a darker plinth, wider than the wall
        total = sum(math.dist(a, b) for a, b in zip(wall, wall[1:]))
        for p, (tx, ty), run in along(wall, 18.0, 12.0):  # buttresses
            if edge_dist(p) > 6 and run < total - 6:
                inked(box(coll, p, (3.0, 6.8, top - 2.6), 0.0, stone, math.atan2(ty, tx)))
        for p, (tx, ty), run in along(wall, 9.0, 7.5):  # arrow slits, both faces
            if edge_dist(p) > 6 and run < total - 5:
                for side in (-1, 1):
                    q = (p[0] - ty * side * 2.35, p[1] + tx * side * 2.35)
                    box(coll, q, (0.9, 0.4, 2.8), top - 4.6, slit, math.atan2(ty, tx))
        for p, (tx, ty), run in along(wall, 6.0, 3.0):  # battlements
            if edge_dist(p) > 3 and run < total - 2.5:
                inked(box(coll, p, (3.0, 5.4, 2.6), top, capstone, math.atan2(ty, tx)))
        mid = wall[len(wall) // 2]
        if edge_dist(mid) > 12:
            inked(cone(coll, mid, 5.4, 5.4, 0, 19.0, stone, 10))
            inked(cone(coll, mid, 6.8, 0.2, 19.0, 9.0, roof, 10))
            box(coll, (mid[0], mid[1] + 5.3), (1.0, 0.5, 3.4), 11.0, glow("slit", LAMP, 3.0))


def gates(coll, s, G):
    """Where a road passes through a wall: two towers and a beam."""
    stone = rubble("wall", WALL, 30.0)
    roof = shingles("shingle", ROOFS[0])
    for line in s["roads"]:
        for wall in s["walls"]:
            hit = next((p for p in line if G["to_path"](p, wall) < 2.2), None)
            if hit is None:
                continue
            i = line.index(hit)
            a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            turn = math.atan2(b[1] - a[1], b[0] - a[0])
            n = (-math.sin(turn), math.cos(turn))
            inked(box(coll, hit, (4.6, 11.0, 1.6), 12.0, mat("gate", POST), turn))
            for side in (-1, 1):
                p = (hit[0] + n[0] * 5.6 * side, hit[1] + n[1] * 5.6 * side)
                inked(cone(coll, p, 3.6, 3.6, 0, 15.0, stone, 8))
                inked(cone(coll, p, 4.5, 0.2, 15.0, 7.0, roof, 8))


def village(coll, rng, G):
    cone(coll, (50, 50), G["VILLAGE_R"] + 1.2, G["VILLAGE_R"], 0.0, 0.8, mat("square", SQUARE), 20)
    house(coll, rng, (50, 49), 0.35, 1.2)
    inked(box(coll, (55.5, 56), (4.2, 3.6, 2.6), 0.8, rubble("cottage", FOOTING, 40.0), -0.4))
    inked(gable(coll, (55.5, 56), 5.0, 4.4, 3.4, 2.4, mat("roofshed", ROOFS[1], 0.8), -0.4))
    torch(coll, (44, 57))


def priory(coll, rng):
    """A stone shrine: a chapel, a tower crowned with a glowing crystal, and a ring of lit pillars."""
    stone = rubble("shrine", SHRINE, 28.0)
    slate = mat("slate", SLATE, 0.75)
    cone(coll, (50, 49), 17.5, 16.5, 0.0, 0.7, mat("yard", YARD), 28)
    for k in range(26):
        a = k / 26 * math.tau
        if 1.15 < a < 2.0:
            continue  # the gate, to the south
        p = (50 + 17.2 * math.cos(a), 49 + 17.2 * math.sin(a))
        inked(box(coll, p, (2.0, 2.0, 3.6), 0.4, stone, a))
        if k % 4 == 0:
            blob(coll, p, 1.1, 4.8, glow("pillar", GLOW, 5.0), 1.0)
    inked(box(coll, (53, 40.5), (19, 10.5, 9.0), 0.7, stone))
    inked(gable(coll, (53, 40.5), 20.5, 12.2, 9.7, 6.4, slate))
    inked(box(coll, (41, 40.5), (8.6, 8.6, 26.0), 0.7, stone))
    inked(cone(coll, (41, 40.5), 7.4, 0.2, 26.7, 10.0, slate, 4))
    cone(coll, (41, 40.5), 2.4, 0.05, 36.0, 11.0, glow("crystal", GLOW, 6.0), 4)
    box(coll, (53, 46.0), (4.0, 0.5, 4.2), 0.7, glow("shrinewindow", GLOW, 2.0))
    for p in ((38.5, 57), (62, 58), (64.5, 49)):
        plant(coll, p, 2.4, rng, rings=((0, 1, 1, 1, 1), (5, 1.3, 62, 35, 0.6), (6, 1.0, 40, 25, 0.65)))


def upright(coll, at, dir, pts, thick, material):
    """A flat shape standing up: `pts` are (along, height) pairs, `along` runs `dir` (+1 or -1) from
    `at` in the frame's x, and the shape is `thick` through in y. Closed, so it can carry an outline."""
    bm = bmesh.new()
    front = [bm.verts.new(P(at[0] + dir * u, at[1] - thick / 2, z)) for u, z in pts]
    back = [bm.verts.new(P(at[0] + dir * u, at[1] + thick / 2, z)) for u, z in pts]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(pts)
    for i in range(n):
        bm.faces.new((front[i], front[(i + 1) % n], back[(i + 1) % n], back[i]))
    return new_object(coll, bm, material)


def banner(coll, at):
    """The city banner that scores: a stone plinth with a pale ring, a tall pole, a violet swallow-tailed
    cloth with a deep border and an ivory crest, and a gem on top. Violet, because no seat colour may
    be a board colour and no seat is violet. It hangs toward the tile's middle."""
    x, y = at
    dir = 1 if x < 50 else -1
    trim = mat("trim", TRIM, 0.5)
    inked(cone(coll, (x, y), 4.4, 3.8, 1.5, 2.2, rubble("shrine", SHRINE, 28.0), 10))
    cone(coll, (x, y), 6.0, 6.0, 1.5, 0.3, glow("bannerring", RING, 3.5), 16)
    cone(coll, (x, y), 1.2, 0.9, 3.7, 34.0, mat("post", POST), 6)
    top = 36.0
    box(coll, (x + dir * 7.0, y), (15.0, 1.3, 1.3), top, trim)  # the cross-bar
    w, h = 14.0, 22.0
    cloth = [(0.0, top), (w, top), (w, top - h), (w / 2, top - h * 0.74), (0.0, top - h)]
    mid = (w / 2, top - h / 2)
    rim = [(mid[0] + (u - mid[0]) * 1.17, mid[1] + (z - mid[1]) * 1.17) for u, z in cloth]
    upright(coll, (x + dir * 0.3, y), dir, rim, 0.8, trim)
    inked(upright(coll, (x + dir * 0.3, y), dir, cloth, 1.4, mat("banner", BANNER, 0.7)))
    crest = [(mid[0], mid[1] + 6.2), (mid[0] + 4.6, mid[1] + 0.8), (mid[0], mid[1] - 4.6), (mid[0] - 4.6, mid[1] + 0.8)]
    upright(coll, (x + dir * 0.3, y), dir, crest, 1.9, mat("crest", CREST, 0.6))
    blob(coll, (x, y), 2.2, 38.0, glow("gem", GEM, 5.0), 1.0)
