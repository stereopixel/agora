"""Marchwall's ground and growth: mossy meadow, the big rust-leaved rosettes with glowing veins,
boulders with crystals, tufts and caps. Loaded by build.py."""

# a leaf's colours from its base through its middle to its tip
def meadow(coll, seed):
    """The ground: mottled moss that fades to one flat colour at the edges."""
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
    cols = [srgb(c) for c in GROUND]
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
    new_object(coll, bm, mat("meadow", GROUND[0], vertex=True), "meadow")


def rock(coll, at, r, rng, crystal=False):
    """A faceted boulder, flat underneath; some carry a cluster of glowing crystals."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    for v in bm.verts:
        v.co *= rng.uniform(0.78, 1.18)
        v.co.z = max(v.co.z * 0.78, -0.15)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(rng.uniform(0, math.tau), 3, "Z"))
    sx, sy = rng.uniform(0.9, 1.3), rng.uniform(0.8, 1.1)
    bmesh.ops.scale(bm, verts=bm.verts, vec=(r / 100 * sx, r / 100 * sy, r / 100))
    bmesh.ops.translate(bm, verts=bm.verts, vec=P(at[0], at[1], r * 0.12))
    tone = rng.choice(ROCKS)
    inked(new_object(coll, bm, mat(f"rock{tone}", tone, 0.95), "rock"))
    if crystal:
        for k in range(rng.randint(2, 4)):
            a = rng.uniform(0, math.tau)
            p = (at[0] + math.cos(a) * r * 0.7, at[1] + math.sin(a) * r * 0.7)
            h = r * rng.uniform(0.8, 1.5)
            cone(coll, p, r * 0.22, 0.05, r * 0.1, h, glow("crystal", GLOW, 2.5), 5)


def leaf(bm, layer, at, ang, length, width, el0, curl, cols, z0=0.3):
    """One leaf: a pointed strip, cupped across, rising at `el0` degrees and curling over by `curl`."""
    rows = 7
    ca, sa = math.cos(ang), math.sin(ang)
    lat = (-sa, ca)
    radial, height = 0.0, z0
    ring = []
    for k in range(rows + 1):
        t = k / rows
        if k:
            e = math.radians(el0 - curl * t)
            radial += length / rows * math.cos(e)
            height += length / rows * math.sin(e)
        w = width * (0.9 * math.sin(math.pi * t**0.8) + 0.1 * (1 - t)) / 2
        cx, cy = at[0] + ca * radial, at[1] + sa * radial
        a, b, u = (cols[0], cols[1], t * 2) if t < 0.5 else (cols[1], cols[2], t * 2 - 1)
        mid = [a[i] + (b[i] - a[i]) * u for i in range(3)]
        vs = []
        for side in (-1, 0, 1):
            v = bm.verts.new(P(cx + lat[0] * w * side, cy + lat[1] * w * side, height + (0.3 * w if side else 0.0)))
            k_ = 0.74 if side else 1.0  # darker rims
            v[layer] = (*[c * k_ for c in mid], 1.0)
            vs.append(v)
        ring.append(vs)
    for a, b in zip(ring, ring[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0]))
        bm.faces.new((a[1], a[2], b[2], b[1]))


def plant(coll, at, r, rng, rings=None):
    """A rosette of broad leaves, tall and tight at the heart, low and open outside, with a glow
    where the leaves meet. `r` is about its reach in frame units."""
    cols = [srgb(c) for c in rng.choice(PLANTS)]
    rings = rings or ((5, 1.5, 80, 35, 0.5), (7, 1.35, 62, 35, 0.6), (8, 1.1, 40, 25, 0.65))
    bm = bmesh.new()
    layer = bm.verts.layers.float_color.new("col")
    for count, lf, el0, curl, wf in rings:
        off = rng.uniform(0, math.tau)
        for i in range(count):
            ang = off + i / count * math.tau + rng.uniform(-0.15, 0.15)
            leaf(bm, layer, at, ang, r * lf * rng.uniform(0.9, 1.1), r * wf * 1.2, el0 + rng.uniform(-6, 6), curl, cols)
    new_object(coll, bm, mat("leaf", "#ffffff", 0.8, vertex=True), "plant")
    for _ in range(rng.randint(2, 3)):
        a = rng.uniform(0, math.tau)
        p = (at[0] + math.cos(a) * r * 0.32, at[1] + math.sin(a) * r * 0.32)
        cone(coll, p, 0.5, 0.05, r * 0.2, r * 0.5, glow("vein", GLOW, 3.0), 5)


def tuft(coll, at, rng):
    """A few spiky blades."""
    tone = rng.choice(BLADES)
    for _ in range(rng.randint(3, 5)):
        p = (at[0] + rng.uniform(-1.0, 1.0), at[1] + rng.uniform(-1.0, 1.0))
        cone(coll, p, 0.55, 0.04, 0.0, rng.uniform(2.0, 3.6), mat(f"blade{tone}", tone, 0.9), 4)


def cap(coll, at, rng):
    """A little glowing mushroom."""
    cone(coll, at, 0.35, 0.3, 0.0, 1.6, mat("stalk", STALK), 5)
    blob(coll, (at[0], at[1]), rng.uniform(0.9, 1.3), 1.7, glow("capglow", GLOW, 2.0), 0.55)


def torch(coll, at):
    """A lantern on a post."""
    cone(coll, at, 0.5, 0.35, 0.0, 6.0, mat("post", POST), 6)
    blob(coll, at, 1.0, 6.6, glow("lantern", LAMP, 3.5), 1.0)


def wilds(coll, rng, G, grid, spots):
    """Plants, boulders, tufts and caps on the open ground, clear of roads, towns and follower spots."""
    open_cells = [c for c, label in grid.items() if label == "meadow"]
    depth = G["clearance"](set(open_cells))

    def space(gap, margin, spot_gap):
        def ok(p, out):
            if edge_dist(p) < margin or depth.get((int(p[0]), int(p[1])), 0) < gap:
                return False
            if any(math.dist(p, q) < spot_gap for q in spots):
                return False
            return all(math.dist(p, q) >= gap * 1.7 for q in out)

        return ok

    big = scatter(rng, open_cells, 260, space(5.0, G["MARGIN"] + 5, 18.0))[:5]
    for p in big:  # a rosette reaches about its `r`: keep it off roads, walls and the shrine yard
        plant(coll, p, min(rng.uniform(6.0, 9.0), depth[int(p[0]), int(p[1])] * 0.95), rng)
    for p in scatter(rng, open_cells, 200, space(3.0, G["MARGIN"] + 1, 11.0))[:6]:
        if all(math.dist(p, q) > 13 for q in big):
            rock(coll, p, rng.uniform(3.0, 5.2), rng, crystal=rng.random() < 0.3)
    for p in scatter(rng, open_cells, 150, space(2.0, G["MARGIN"] - 2, 8.0))[:16]:
        if all(math.dist(p, q) > 11 for q in big):
            tuft(coll, p, rng)
    for p in scatter(rng, open_cells, 60, space(2.0, G["MARGIN"], 9.0))[:2]:
        if all(math.dist(p, q) > 12 for q in big):
            cap(coll, p, rng)
