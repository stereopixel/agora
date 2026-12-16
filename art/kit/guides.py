"""Layout guides for the generated wall sheets (28-33): each tile's whole town wall, already bent,
as flat grey blocks on magenta for the image generator to paint over. Every wall runs along the
engine's own wall line (`shapes.json`, turned as the tiles turn), at the size the composer pastes
it, so a painted wall fits its tile with almost no rescaling.

Also `sheet-22-corner-tower`: the one tower the composer stamps on every corner where a wall ends.

Over all layouts and turns there are 12 walls, from three curves: the shallow cap (one side, bowing
21 into the tile), the deep cap (one side, bowing 39, with a gate where its road ends) and the
diagonal (corner to opposite corner, bowing 8.5 either way). Rules the guides draw:
- no tower on its ends: each end is a tile corner, where the next tile's wall ends too, and two
  paintings of one tower never match, so the wall runs to the corner and stops square, and the
  composer stamps the one corner tower (sheet 22) there over both;
- a tower in the middle, unless a gate stands there;
- a gate only where a road crosses the wall.

The ground is seen straight from above, as on the tiles; height is drawn straight up, as the kit's
other sprites stand. Besides the sheets it writes `guides/walls.json` (each wall's sheet, place on
it, key and box in tile units) and `guides/<wall>-depth.npy` (the ground y under each guide pixel,
for depth-sorting what stands near the wall).

    python3 guides.py
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from compose_marchwall import FRAME, SHAPES, crossings, densify, turn, wall_key as key

K = 10  # guide pixels per tile unit (the 2x tiles use 10.24)
W, H = 2720, 1530
MAGENTA = (255, 0, 255)
INK = (56, 41, 31)
LIGHT = np.array([-0.8, 0.6])

WALL_H, WALL_T = 12.0, 4.5
MERLON_L, MERLON_GAP, MERLON_D, MERLON_H = 2.6, 1.5, 1.1, 2.2
TOWER_R, TOWER_H = 5.5, 18.0
GATE_ARCH = 10.0  # arch width; the road is 15 wide
GATE_R, GATE_TOWER_H = 6.5, 20.0
GATE_T, GATE_H = 9.0, 14.0  # the gate block between its towers

OUT = Path(__file__).parent / "guides"

SHEETS = {
    "sheet-28-walls-cap-across": ["wall-cap-n", "wall-cap-s"],
    "sheet-29-walls-cap-upright": ["wall-cap-w", "wall-cap-e"],
    "sheet-30-walls-diagonal-rising": ["wall-diag-nw", "wall-diag-se"],
    "sheet-31-walls-diagonal-falling": ["wall-diag-ne", "wall-diag-sw"],
    "sheet-32-walls-deep-gate-across": ["wall-deep-n", "wall-deep-s"],
    "sheet-33-walls-deep-gate-upright": ["wall-deep-w", "wall-deep-e"],
}


def name(line, gated) -> str:
    """The wall's id: its curve and where it lies on the tile."""
    (x0, y0), (x1, y1) = line[0], line[-1]
    mx, my = line[len(line) // 2]
    if (x0 in (0, FRAME)) and (x1 in (0, FRAME)) and x0 != x1 and y0 != y1:  # corner to corner
        ns = "n" if my < 50 else "s"
        ew = "w" if mx < 50 else "e"
        return f"wall-diag-{ns}{ew}"
    side = "n" if y0 == y1 == 0 else "s" if y0 == y1 == FRAME else "w" if x0 == x1 == 0 else "e"
    return f"wall-{'deep' if gated else 'cap'}-{side}"


def walls():
    """Every distinct wall over all layouts and turns: {id: (wall line, gate points, key)}."""
    out = {}
    for shape in SHAPES.values():
        for w in shape["walls"]:
            for rot in range(4):
                line = [turn(p, rot) for p in w]
                roads = [[turn(p, rot) for p in r] for r in shape["roads"]]
                gates = {tuple(np.round(c, 1)) for _, c, _, _ in crossings(densify(line, 0.5), roads)}
                wid = name(line, bool(gates))
                k = key(line)
                assert out.get(wid, (None, None, k))[2] == k, f"two walls named {wid}"
                out[wid] = (line, sorted(gates), k)
    return out


def shade(normal):
    n = np.asarray(normal, float)
    lit = max(0.0, float(n @ LIGHT) / (np.hypot(*n) or 1))
    return int(112 + 60 * lit)


def at_arc(P, arc, s):
    i = int(np.clip(np.searchsorted(arc, s) - 1, 0, len(P) - 2))
    t = (s - arc[i]) / max(arc[i + 1] - arc[i], 1e-9)
    d = P[i + 1] - P[i]
    return P[i] + d * t, d / np.hypot(*d)


class Sheet:
    def __init__(self):
        self.im = Image.new("RGB", (W, H), MAGENTA)
        self.depth = Image.new("F", (W, H), -1e9)
        self.d, self.dd = ImageDraw.Draw(self.im), ImageDraw.Draw(self.depth)
        self.items = []  # (depth, points, grey, ink, kind)

    @staticmethod
    def p(g, z, o):
        return (g[0] * K + o[0], (g[1] - z) * K + o[1])

    def add(self, depth, pts, grey, ink=True, kind="poly"):
        self.items.append((depth, pts, grey, ink, kind))

    def box(self, a, b, t, z0, z1, o, bias=0.0):
        """A box along a-b (ground), `t` thick, from z0 to z1: its visible faces and top."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = (b - a) / np.hypot(*(b - a))
        n = np.array([-d[1], d[0]]) * t / 2
        c = [a + n, b + n, b - n, a - n]
        mid = (a + b) / 2
        for i in range(4):
            g0, g1 = c[i], c[(i + 1) % 4]
            e = g1 - g0
            nrm = np.array([e[1], -e[0]])
            if nrm @ (mid - g0) > 0:
                nrm = -nrm
            if nrm[1] > 0:  # faces down the page, toward the viewer
                self.add(mid[1] + bias, [self.p(g0, z0, o), self.p(g1, z0, o), self.p(g1, z1, o), self.p(g0, z1, o)], shade(nrm))
        self.add(mid[1] + bias + 0.01, [self.p(g, z1, o) for g in c], 196)

    def wall(self, P, o):
        """A wall along the dense line `P`, bending with it: its faces and walkway are drawn in
        strips with no seams, outlined only along its own edges, and merlons on both sides."""
        P = np.asarray(P, float)
        d = np.gradient(P, axis=0)
        d /= np.hypot(*d.T)[:, None]
        n = np.stack([-d[:, 1], d[:, 0]], axis=1) * WALL_T / 2
        sides = (P + n, P - n)
        for i in range(len(P) - 1):
            mid = (P[i] + P[i + 1]) / 2
            for s in sides:
                e = s[i + 1] - s[i]
                nrm = np.array([e[1], -e[0]])
                if nrm @ (mid - s[i]) > 0:
                    nrm = -nrm
                if nrm[1] > 0:
                    q = [self.p(s[i], 0, o), self.p(s[i + 1], 0, o), self.p(s[i + 1], WALL_H, o), self.p(s[i], WALL_H, o)]
                    self.add(mid[1], q, shade(nrm), False)
                    self.add(mid[1] + 0.005, q[:2], 0, True, "line")  # the foot
            top = [self.p(sides[0][i], WALL_H, o), self.p(sides[0][i + 1], WALL_H, o), self.p(sides[1][i + 1], WALL_H, o), self.p(sides[1][i], WALL_H, o)]
            self.add(mid[1] + 0.01, top, 196, False)
            self.add(mid[1] + 0.011, top[:2], 0, True, "line")
            self.add(mid[1] + 0.011, top[2:], 0, True, "line")
        arc = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        s = MERLON_GAP
        while s + MERLON_L <= arc[-1] - MERLON_GAP:
            a, _ = at_arc(P, arc, s)
            b, _ = at_arc(P, arc, s + MERLON_L)
            for side in (-1, 1):
                _, t = at_arc(P, arc, s + MERLON_L / 2)
                off = np.array([-t[1], t[0]]) * side * (WALL_T / 2 - MERLON_D / 2)
                self.box(a + off, b + off, MERLON_D, WALL_H, WALL_H + MERLON_H, o, 0.02)
            s += MERLON_L + MERLON_GAP

    def tower(self, c, r, h, o):
        c = np.asarray(c, float)
        depth = c[1] + r
        top = self.p(c, h, o)[1]
        lower = [self.p(c + r * np.array([math.cos(f), math.sin(f)]), 0, o) for f in np.linspace(0, math.pi, 37)]
        self.add(depth, [(lower[0][0], top)] + lower + [(lower[-1][0], top)], 120)
        for i, grey in enumerate((168, 156, 144, 132)):  # lit on the left, as the light comes
            x0, x1 = -1 + i * 0.25, -0.75 + i * 0.25
            band = [self.p(c + r * np.array([math.cos(f), math.sin(f)]), 0, o) for f in np.linspace(math.acos(x1), math.acos(x0), 9)]
            self.add(depth + 0.001, [(band[0][0], top)] + band + [(band[-1][0], top)], grey, False)
        rim = [self.p(c + r * np.array([math.cos(f), math.sin(f)]), h, o) for f in np.linspace(0, 2 * math.pi, 73)]
        self.add(depth + 0.01, rim, 196)
        for i in range(10):  # merlons round the rim
            f = 2 * math.pi * (i + 0.25) / 10
            u = np.array([math.cos(f), math.sin(f)])
            tng = np.array([-u[1], u[0]])
            m = c + u * (r - MERLON_D / 2)
            self.box(m - tng * 1.1, m + tng * 1.1, MERLON_D, h, h + MERLON_H + 0.4, o, r + 0.02)

    def gate(self, c, d, o):
        """A gatehouse at `c` on a wall running along `d`: two towers either side of a gate block,
        with its arch on the face toward the viewer when the wall runs across the page."""
        c, d = np.asarray(c, float), np.asarray(d, float)
        off = GATE_ARCH / 2 + GATE_R
        left, right = c - d * off, c + d * off
        self.box(left, right, GATE_T, 0, GATE_H, o)
        if abs(d[0]) > abs(d[1]):
            face = np.array([0.0, GATE_T / 2])
            a, b = c - d * GATE_ARCH / 2 + face, c + d * GATE_ARCH / 2 + face
            rise = GATE_H - 2.5 - GATE_ARCH / 2
            pts = [self.p(a, 0, o)]
            for f in np.linspace(math.pi, 0, 24):
                g = (a + b) / 2 + (b - a) / 2 * math.cos(f)
                pts.append(self.p(g, rise + GATE_ARCH / 2 * math.sin(f), o))
            pts.append(self.p(b, 0, o))
            self.add(c[1] + GATE_T, pts, 44)
        for t in (left, right):
            self.tower(t, GATE_R, GATE_TOWER_H, o)

    def flush(self):
        for depth, pts, grey, ink, kind in sorted(self.items, key=lambda t: t[0]):
            if kind == "line":
                self.d.line(pts, fill=INK, width=3)
                continue
            self.d.polygon(pts, fill=(grey, grey, grey), outline=INK if ink else None, width=3 if ink else 1)
            self.dd.polygon(pts, fill=float(depth))
        self.items = []

    def bounds(self, fn):
        """Screen bounds of what `fn(o)` draws at o=(0,0), for laying items out."""
        fn((0, 0))
        xs = [x for _, pts, *_ in self.items for x, _ in pts]
        ys = [y for _, pts, *_ in self.items for _, y in pts]
        self.items = []
        return min(xs), min(ys), max(xs), max(ys)


def draw_wall(line, gates):
    """Draws one whole wall: the line (with gaps at its gates), towers and gatehouses."""

    def draw(sh, o):
        P = densify(line, 0.5)
        arc = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        cut = GATE_ARCH / 2 + GATE_R
        keep = np.ones(len(P), bool)
        gs = []
        for g in gates:
            s = arc[np.argmin(np.hypot(*(P - np.asarray(g)).T))]
            keep &= np.abs(arc - s) > cut
            gs.append(at_arc(P, arc, s))
        # no towers on the ends (the composer stamps the corner tower there)
        towers = [] if gates else [at_arc(P, arc, arc[-1] / 2)[0]]
        for t in towers:  # the wall ends inside each tower, never drawn across it
            keep &= np.hypot(*(P - t).T) > TOWER_R * 0.8
        runs, cur = [], []
        for pt, k in zip(P, keep):
            if k:
                cur.append(pt)
            elif cur:
                runs.append(cur)
                cur = []
        runs.append(cur)
        for r in runs:
            if len(r) > 1:
                sh.wall(r, o)
        for t in towers:
            sh.tower(t, TOWER_R, TOWER_H, o)
        for c, d in gs:
            sh.gate(c, d, o)

    return draw


TOWER_SHEET = "sheet-22-corner-tower"
TOWER_K = 40  # drawn large, so the generator paints it with detail; the composer scales it


def corner_tower():
    """The corner tower's guide: one round tower, alone, at `TOWER_K` px a unit."""
    global K
    sh, k0 = Sheet(), K
    K = TOWER_K
    try:
        fn = lambda o: sh.tower((0, 0), TOWER_R, TOWER_H, o)  # noqa: E731
        b = sh.bounds(fn)
        fn((round((W - (b[2] - b[0])) / 2 - b[0]), round((H - (b[3] - b[1])) / 2 - b[1])))
        sh.flush()
    finally:
        K = k0
    sh.im.save(OUT / f"{TOWER_SHEET}-guide.png")
    print(TOWER_SHEET)


def main():
    found = walls()
    assert sorted(found) == sorted(w for ws in SHEETS.values() for w in ws), sorted(found)
    OUT.mkdir(exist_ok=True)
    for old in [*OUT.glob("sheet-*-guide.png"), *OUT.glob("wall-*-depth.npy")]:
        old.unlink()
    corner_tower()
    index = {}
    for sheet, ids in SHEETS.items():
        sh = Sheet()
        fns = [lambda o, f=draw_wall(found[w][0], found[w][1]): f(sh, o) for w in ids]
        boxes = [sh.bounds(f) for f in fns]
        widths = [b[2] - b[0] for b in boxes]
        gap = (W - sum(widths)) / (len(fns) + 1)
        x, offsets = gap, {}
        for w, f, b, bw in zip(ids, fns, boxes, widths):
            o = offsets[w] = (round(x - b[0]), round((H - (b[3] - b[1])) / 2 - b[1]))
            f(o)
            sh.flush()
            box = [b[0] + o[0], b[1] + o[1], b[2] + o[0], b[3] + o[1]]  # on the sheet, px
            x += bw + gap
            line, gates, k = found[w]
            index[w] = {
                "sheet": sheet,
                "item": ids.index(w),
                "sheet_box": [round(v) for v in box],
                "key": k,
                "gates": [list(g) for g in gates],
                # the box in tile units, from the tile's top-left corner (y up is negative)
                "box": [(box[0] - o[0]) / K, (box[1] - o[1]) / K, (box[2] - o[0]) / K, (box[3] - o[1]) / K],
            }
        for w in ids:  # depth per guide pixel, cropped to the wall's box, in tile units
            bx, o = index[w]["box"], offsets[w]
            crop = np.asarray(sh.depth, np.float32)[
                round(bx[1] * K + o[1]) : round(bx[3] * K + o[1]) + 1, round(bx[0] * K + o[0]) : round(bx[2] * K + o[0]) + 1
            ]
            np.save(OUT / f"{w}-depth.npy", crop)
        sh.im.save(OUT / f"{sheet}-guide.png")
        print(sheet, ", ".join(ids))
    (OUT / "walls.json").write_text(json.dumps(index, indent=1) + "\n")
    print(len(index), "walls")


if __name__ == "__main__":
    main()
