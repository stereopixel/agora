"""Taproom's props, hand-painted: dice, coin, mug, tokens, tavern equipment, floorboards, portrait backdrops."""
import itertools, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *


def barrel_shapes(c, cx, cy, s=1.0, spec="wood", tap=True):
    """An upright barrel seen from slightly above: bulging staves, four hoops, a lid."""
    rx, hh = 22 * s, 26 * s
    body = (c.ellipse(cx, cy, rx + 2 * s, hh + 4 * s) & c.rect(cx - rx - 3 * s, cy - hh, cx + rx + 3 * s, cy + hh + 2 * s))
    m = c.paint(body, spec)
    c.hatch(m, spec, vertical=True)
    I = tones("iron")
    for k, f in enumerate((-0.74, -0.27, 0.27, 0.74)):
        hy = cy + f * hh
        sag = 3.2 * s
        band = np.abs(c.yy - (hy + sag * (1 - ((c.xx - cx) / (rx + 2 * s)) ** 2))) < 1.9 * s
        c.paint(band & body, "iron", hot=False)
    top = c.ellipse(cx, cy - hh + 1 * s, rx - 0.5 * s, 6.5 * s)
    c.paint(top, "wood2")
    c.stroke([(cx - 12 * s, cy - hh + 1 * s), (cx + 12 * s, cy - hh + 1 * s)], tones("wood2")[2])
    c.paint(c.ellipse(cx + 8 * s, cy - hh + 0 * s, 2.2 * s, 1.2 * s), "dark_wood", line=False)
    if tap:
        c.paint(c.capsule(cx, cy + 9 * s, cx, cy + 15 * s, 2.2 * s), "gold")
        c.paint(c.rect(cx - 3.5 * s, cy + 14 * s, cx + 3.5 * s, cy + 17 * s), "gold")


def barrel():
    c = Canvas(64, 68)
    barrel_shapes(c, 32, 36)
    return c.finish()


def kegs():
    c = Canvas(72, 64)
    barrel_shapes(c, 36, 20, 0.52, "wood", tap=False)
    barrel_shapes(c, 19, 44, 0.52, "wood2", tap=False)
    barrel_shapes(c, 53, 44, 0.52, "wood", tap=False)
    return c.finish()


def cashbox():
    c = Canvas(64, 56)
    c.paint(c.ellipse(32, 52, 28, 3.2), "ink", line=False)  # contact shadow
    c.paint(c.rect(6, 26, 58, 50), "wood")
    c.hatch(c.rect(6, 26, 58, 50), "wood", vertical=True)
    lid = c.ellipse(32, 26, 27, 14) & (c.yy < 28)
    m = c.paint(lid | c.rect(5, 24, 59, 28), "wood2")
    c.hatch(m, "wood2")
    for x in (14, 46):
        c.paint(c.rect(x - 3, 14 if x else 14, x + 3, 50) & (lid | c.rect(5, 24, 59, 50)), "iron", hot=False)
    c.paint(c.rect(28, 25, 36, 36), "iron")
    c.paint(c.rect(29.5, 28, 34.5, 34), "gold")
    c.put(32, 31, tones("ink")[1])
    for x, y in ((9, 31), (55, 31), (9, 44), (55, 44)):
        c.put(x, y, tones("iron")[5])
    for x, y in ((22, 12), (30, 10), (38, 13), (45, 10)):
        c.paint(c.ellipse(x, y, 3.4, 1.9), "gold", hot=False)
    return c.finish()


def safe():
    c = Canvas(56, 64)
    c.paint(c.ellipse(28, 61, 24, 2.6), "ink", line=False)
    for x in (10, 46):
        c.paint(c.rect(x - 4, 55, x + 4, 60), "iron")
    c.paint(c.rect(5, 5, 51, 57), "iron")
    c.paint(c.rect(9, 9, 47, 53), "steel")
    c.paint(c.rect(12, 12, 44, 50), "iron", hot=False)
    c.paint(c.ellipse(28, 28, 10, 10), "steel")
    c.paint(c.ellipse(28, 28, 7, 7), "iron")
    c.paint(c.ellipse(28, 28, 3.2, 3.2), "gold")
    c.pix(27, 17, ["g", "g"], {"g": tones("gold")[4]})
    for a in range(0, 360, 45):
        import math
        c.put(int(28 + 8.6 * math.cos(math.radians(a))), int(28 + 8.6 * math.sin(math.radians(a))), tones("steel")[5])
    c.paint(c.rect(33, 41, 41, 44), "gold")
    c.paint(c.rect(32, 38, 35, 44), "gold")
    for x, y in ((8, 8), (48, 8), (8, 51), (48, 51)):
        c.paint(c.ellipse(x, y, 1.6, 1.6), "steel", hot=False)
    return c.finish()


def tub():
    c = Canvas(64, 56)
    c.paint(c.ellipse(32, 52, 29, 3.4), "ink", line=False)
    body = c.rect(6, 20, 58, 44) | c.ellipse(32, 44, 26, 8)
    m = c.paint(body, "wood2")
    c.hatch(m, "wood2", vertical=True)
    for y in (28, 38):
        c.paint(np.abs(c.yy - (y + 2.6 * (1 - ((c.xx - 32) / 27) ** 2))) < 1.7, "iron", hot=False) if False else None
        c.paint((np.abs(c.yy - (y + 2.6 * (1 - ((c.xx - 32) / 27) ** 2))) < 1.7) & body, "iron", hot=False)
    c.paint(c.ellipse(32, 20, 29, 11.5), "wood")
    c.paint(c.ellipse(32, 20, 25.5, 9), "water")
    for x, y, r in ((20, 19, 5.2), (31, 15, 4.4), (41, 19, 5.6), (27, 23, 3.4), (47, 16, 2.8), (14, 22, 2.8)):
        c.paint(c.ellipse(x, y, r, r * 0.8), "cream")
    c.paint(c.ellipse(32, 11, 6, 2.6), "cream")  # a plate sticking up
    c.paint(c.capsule(10, 14, 22, 18, 1.5), "wood")
    return c.finish()


def kettle():
    c = Canvas(60, 72)
    c.paint(c.ellipse(30, 69, 22, 3), "ink", line=False)
    for x in (16, 44):
        c.paint(c.rect(x - 2.5, 58, x + 2.5, 67), "iron")
    c.paint(c.capsule(48, 40, 58, 26, 3.8, 2.4), "copper")
    c.paint(c.ellipse(30, 42, 23, 19), "copper")
    c.paint(c.rect(9, 40, 51, 44), "iron", hot=False)
    c.paint(c.ellipse(30, 25, 13, 5.5), "copper")
    c.paint(c.ellipse(30, 21.5, 9.5, 5), "copper")
    c.paint(c.ellipse(30, 17, 2.8, 2.8), "gold")
    for x, y, r in ((29, 9, 3), (33, 4, 2.4), (27, 1, 1.8)):
        c.paint(c.ellipse(x, y, r, r), "cream", line=False)
    c.stroke([(14, 32), (17, 27), (24, 24)], tones("copper")[5])
    return c.finish()


def crate():
    c = Canvas(64, 60)
    c.paint(c.ellipse(32, 57, 28, 3), "ink", line=False)
    for x, spec, top in ((16, "green", 14), (28, "orange", 10), (41, "blue", 14), (52, "green", 11)):
        c.paint(c.capsule(x, top + 8, x, 30, 4.2, 4.2) | c.capsule(x, top, x, top + 10, 1.8, 3.2), spec)
        c.paint(c.rect(x - 1.8, top - 2, x + 1.8, top + 1), "wood2", hot=False)
    m = c.paint(c.rect(5, 28, 59, 54), "wood2")
    c.hatch(m, "wood2")
    for y in (36, 45):
        c.stroke([(5, y), (58, y)], tones("wood2")[1])
    for x, y in ((9, 32), (54, 32), (9, 50), (54, 50)):
        c.put(x, y, tones("iron")[3]); c.put(x + 1, y, tones("iron")[1])
    c.paint(c.rect(5, 26, 59, 29.5), "wood")
    return c.finish()


def table():
    c = Canvas(64, 60)
    c.paint(c.ellipse(32, 56, 22, 3.2), "ink", line=False)
    c.paint(c.ellipse(32, 52, 14, 3.6), "dark_wood")
    c.paint(c.capsule(32, 30, 32, 52, 4.6, 5.8), "dark_wood")
    c.paint(c.ellipse(32, 29, 30, 11.5), "wood")
    top = c.ellipse(32, 26, 30, 11.5)
    m = c.paint(top, "wood2")
    c.hatch(m, "wood2")
    for x in (14, 24, 40, 50):
        c.stroke([(x, 20 + abs(x - 32) // 6), (x, 31 - abs(x - 32) // 6)], tones("wood2")[1])
    c.paint(c.capsule(32, 14, 32, 22, 1.9), "cream")
    c.paint(c.ellipse(32, 11.5, 1.8, 3), "gold", hot=False)
    c.put(32, 10, tones("gold")[5])
    for x, y in ((16, 25), (48, 26)):
        c.paint(c.rect(x - 4, y - 7, x + 4, y + 1), "cream")
        c.paint(c.ellipse(x, y - 7, 4, 1.8), "beer", line=False)
        c.paint(c.ellipse(x, y - 7.6, 3.6, 1.5), "cream", line=False)
    c.paint(c.ellipse(34, 33, 7, 2.4), "cream")
    return c.finish()


def mug():
    c = Canvas(48, 48)
    c.paint(c.ellipse(22, 44, 15, 2.8), "ink", line=False)
    c.paint(c.capsule(36, 20, 40, 27, 2.6) | c.capsule(40, 27, 35, 34, 2.6), "iron")
    c.paint(c.ellipse(38.5, 27, 4, 7) & ~c.ellipse(36.5, 27, 2, 4.2), "wood2")
    m = c.paint(c.rect(9, 14, 35, 42) | c.ellipse(22, 41, 13, 3.5), "wood")
    c.hatch(m, "wood", vertical=True)
    for y in (20, 35):
        c.paint((np.abs(c.yy - (y + 1.6 * (1 - ((c.xx - 22) / 14) ** 2))) < 1.6) & c.rect(9, 10, 35, 44), "iron", hot=False)
    c.paint(c.ellipse(22, 14, 13.5, 4.4), "wood2")
    c.paint(c.ellipse(22, 14, 11.2, 3.2), "beer")
    for x, y, r in ((15, 12, 5), (23, 10, 5.6), (30, 12.5, 4.2), (20, 7, 3.8), (27, 6.4, 3.2)):
        c.paint(c.ellipse(x, y, r, r * 0.85), "cream")
    return c.finish()


def coin():
    c = Canvas(36, 36)
    c.paint(c.ellipse(18, 31, 13, 2.6), "ink", line=False)
    c.paint(c.ellipse(18, 19, 15, 14), "gold")
    c.paint(c.ellipse(18, 18, 11.5, 10.6), "gold", hot=False, soft=1)
    G = tones("gold")
    c.pix(14, 12, ["..a.a.a..", "..aaaaa..", "...aaa...", "...aaa...", "..aaaaa.."], {"a": G[1]})
    c.pix(16, 22, ["aaa"], {"a": G[1]})
    c.stroke([(8, 12), (11, 8)], G[5])
    return c.finish()


def pawn(robe, hat=None, tonsure=False):
    c = Canvas(36, 42)
    c.paint(c.ellipse(18, 39, 12, 2.6), "ink", line=False)
    c.paint(c.ellipse(18, 36, 12, 4.4), "dark_wood")
    c.paint(c.poly([(10, 36), (26, 36), (22, 22), (14, 22)]) | c.ellipse(18, 24, 8, 4), robe)
    c.paint(c.ellipse(18, 14, 8.8, 9), "skin_l")
    if tonsure:
        c.paint(c.ellipse(18, 10.5, 9.2, 7) & (c.yy < 15), "hair_d")
        c.paint(c.ellipse(18, 8, 4.6, 3), "skin_l")
    if hat:
        c.paint(c.ellipse(18, 8.4, 12, 3), hat)
        c.paint(c.ellipse(18, 5.2, 6.4, 4.6) & (c.yy < 8.5), hat)
        c.paint(c.rect(11.8, 7, 24.2, 8.8), "red", hot=False, line=False)
    c.pix(13, 13, ["k", "k"], {"k": tones("ink")[0]}); c.pix(22, 13, ["k", "k"], {"k": tones("ink")[0]})
    c.put(12, 16, tones("red")[3], 0.5); c.put(23, 16, tones("red")[3], 0.5)
    c.pix(16, 18, ["rrr"], {"r": tones("red")[1]})
    return c.finish()


def moon():
    c = Canvas(44, 44)
    c.paint(c.ellipse(22, 22, 19, 19), "silver")
    for x, y, rx, ry in ((15, 15, 4.4, 3.8), (28, 23, 5.6, 5), (17, 29, 3.2, 2.8), (28, 11, 2.4, 2.2)):
        c.paint(c.ellipse(x, y, rx, ry), "silver", hot=False, soft=2)
    return c.finish()


def die_rotations():
    out = []
    for perm in itertools.permutations(range(3)):
        for sg in itertools.product((1, -1), repeat=3):
            M = np.zeros((3, 3))
            for i, p in enumerate(perm):
                M[i, p] = sg[i]
            if round(np.linalg.det(M)) == 1:
                out.append(M)
    return out


FACES = {1: ((0, 0, 1), (1, 0, 0), (0, 1, 0)), 6: ((0, 0, -1), (1, 0, 0), (0, -1, 0)), 2: ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
         5: ((0, 1, 0), (-1, 0, 0), (0, 0, 1)), 3: ((1, 0, 0), (0, 1, 0), (0, 0, 1)), 4: ((-1, 0, 0), (0, -1, 0), (0, 0, 1))}
PIPS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, -1), (1, -1), (-1, 1), (1, 1)],
        5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)], 6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}


def die(v):
    """A real right-handed die seen from a corner: the number v on top, the faces a real die would show beside it."""
    R = next(M for M in die_rotations() if (M @ np.array(FACES[v][0]))[2] > 0.99)
    c = Canvas(48, 48)
    K, cx, cy = 15.0, 24.0, 25.0

    def proj(p):
        x, y, z = p
        return cx + (x + y) * K * 0.7071, cy - z * K * 0.72 + (x - y) * K * 0.5

    def face_poly(n, u, w):
        n, u, w = map(np.array, (n, u, w))
        return [proj(n + a * u + b * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

    c.paint(c.ellipse(24, 42, 17, 3.2), "ink", line=False)
    shade = {(0, 0, 1): "cream", (0, -1, 0): "cream", (1, 0, 0): "cream"}
    tops = {(0, 0, 1): 0, (0, -1, 0): 2, (1, 0, 0): 1}
    for n in ((1, 0, 0), (0, -1, 0), (0, 0, 1)):
        u, w = {(0, 0, 1): ((1, 0, 0), (0, 1, 0)), (0, -1, 0): ((1, 0, 0), (0, 0, 1)), (1, 0, 0): ((0, 1, 0), (0, 0, 1))}[n]
        poly = c.poly(face_poly(n, u, w))
        soft = {0: 0, 1: 1, 2: 2}[tops[n]]
        # lit top, mid left, dark right
        c.paint(poly, "cream", soft={(0, 0, 1): 0, (0, -1, 0): 1, (1, 0, 0): 2}[n] if False else {(0, 0, 1): 0, (0, -1, 0): 1, (1, 0, 0): 1}[n], hot=(n == (0, 0, 1)))
        # which canonical face lies here?
        world = np.array(n, float)
        inv = R.T @ world
        val = next(k for k, (fn, _, _) in FACES.items() if np.allclose(fn, np.round(inv)))
        fn, fu, fw = (np.array(t) for t in FACES[val])
        for (pu, pw) in PIPS[val]:
            p = R @ (fn + fu * pu * 0.5 + fw * pw * 0.5)
            x, y = proj(p)
            rx, ry = (2.7, 1.7) if n == (0, 0, 1) else (1.9, 2.5)
            col = "red" if val == 1 else "ink"
            big = 1.7 if val == 1 else 1.0
            c.paint(c.ellipse(x, y, rx * big, ry * big), col, line=False, hot=False, soft=0)
    return c.finish()


def planks(w=128, h=96, ph=14, seed=5):
    rng = np.random.RandomState(seed)
    ramp = np.array(tones("dark_wood"), dtype=np.uint8)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, 3] = 255
    y = 0
    while y < h:
        x = -int(rng.randint(0, 50))
        while x < w:
            L = int(rng.randint(40, 78))
            b = int(rng.choice([1, 2, 2, 3]))
            x0, x1 = max(0, x), min(w, x + L)
            y1 = min(h, y + ph)
            if x1 > x0:
                out[y:y1, x0:x1, :3] = ramp[b]
                for yy in range(y + 1, y1 - 1):
                    xx = x0 + int(rng.randint(0, 6))
                    while xx < x1:
                        run = int(rng.randint(6, 26))
                        d = int(rng.choice([-1, 0, 0, 1]))
                        out[yy, xx : min(x1, xx + run), :3] = ramp[int(np.clip(b + d, 0, 5))]
                        xx += run + int(rng.randint(2, 14))
                out[y, x0:x1, :3] = ramp[min(b + 2, 5)]
                out[y1 - 1, x0:x1, :3] = ramp[0]
                if x >= 0:
                    out[y:y1, x, :3] = ramp[0]
                    for ny in (y + 2, y1 - 4):
                        if ny + 1 < h and x + 2 < w:
                            out[ny : ny + 2, x + 2 : x + 4, :3] = ramp[0]
                            out[ny, x + 2, :3] = ramp[min(b + 2, 5)]
                if rng.rand() < 0.4 and x1 - x0 > 20:
                    kx, ky = int(rng.randint(x0 + 6, x1 - 6)), int(rng.randint(y + 4, max(y + 5, y1 - 4)))
                    for dx in range(-3, 4):
                        for dy in range(-1, 2):
                            if 0 <= ky + dy < h and 0 <= kx + dx < w and (dx / 3.0) ** 2 + dy ** 2 <= 1.3:
                                out[ky + dy, kx + dx, :3] = ramp[max(b - 1, 0)]
                    out[ky, kx - 1 : kx + 2, :3] = ramp[0]
            x += L
        y += ph
    return out


def backdrop(w=96, h=128):
    """A tavern wall and floor with lantern glow, for the portrait cards."""
    rng = np.random.RandomState(3)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, 3] = 255
    ramp = np.array(tones("dark_wood"), dtype=np.uint8)
    horizon = int(h * 0.60)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    glow = np.exp(-(((xx - w * 0.78) / (w * 0.55)) ** 2 + ((yy - h * 0.2) / (h * 0.42)) ** 2))
    v = np.clip(0.2 + 0.7 * glow, 0, 1) * 5.0
    bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16.0
    t = np.tile(bayer, (h // 4 + 1, w // 4 + 1))[:h, :w]
    idx = np.clip(np.floor(v), 0, 5).astype(int)
    out[:horizon, :, :3] = ramp[idx[:horizon]]
    for x in range(0, w, 12):
        out[:horizon, x, :3] = ramp[0]
        out[:horizon, min(w - 1, x + 1), :3] = ramp[2]
    out[horizon - 3 : horizon, :, :3] = ramp[1]
    out[horizon - 1 : horizon, :, :3] = ramp[0]
    for y in range(horizon, h):
        k = (y - horizon) % 10
        band = 1 + ((y - horizon) // 10) % 3
        out[y, :, :3] = ramp[min(band + 1, 5)]
        if k == 0:
            out[y, :, :3] = ramp[0]
    for y in range(horizon + 3, h, 10):
        for x in range(int(rng.randint(0, 30)), w, int(rng.randint(34, 52))):
            out[y : y + 8, x, :3] = ramp[0]
    ink = (*hx(RAMPS["ink"][0]), 255)
    out[0, :], out[-1, :], out[:, 0], out[:, -1] = ink, ink, ink, ink
    return out


def glass_mug():
    c = Canvas(32, 34)
    c.paint(c.ellipse(15, 31, 12, 2.4), "ink", line=False)
    c.paint(c.ellipse(26, 18, 5, 7.4) & ~c.ellipse(25.4, 18, 2.6, 4.6), "sky", hot=False)
    c.paint(c.rect(4, 8, 24, 31), "sky")
    c.paint(c.rect(6, 15, 22, 29), "beer", line=False)
    c.paint(c.rect(5, 8, 23, 16), "cream", line=False)
    for x, y, r in ((8, 8, 3.4), (14, 6, 3.8), (20, 8, 3.2), (11, 4.6, 2.4), (17, 3.8, 2.2)):
        c.paint(c.ellipse(x, y, r, r * 0.9), "cream")
    B = tones("beer")
    for x in (9, 13, 18):
        c.stroke([(x, 18), (x, 27)], B[4])
    c.stroke([(6, 10), (6, 28)], tones("cream")[5])
    return c.finish()


def decanter():
    c = Canvas(34, 46)
    c.paint(c.ellipse(16, 43, 13, 2.4), "ink", line=False)
    c.paint(c.ellipse(28, 28, 4.6, 7) & ~c.ellipse(27.4, 28, 2.4, 4.6), "sky", hot=False)
    c.paint(c.rect(4, 16, 25, 42), "sky")
    c.paint(c.rect(6, 22, 23, 40), "beer", line=False)
    c.paint(c.rect(11, 8, 18, 17), "sky")
    c.paint(c.rect(9, 2, 20, 8), "sky")
    c.stroke([(6, 18), (6, 40)], tones("cream")[5])
    c.stroke([(10, 24), (10, 36)], tones("beer")[5])
    return c.finish()


def bottles():
    c = Canvas(64, 44)
    c.paint(c.ellipse(32, 41, 28, 2.4), "ink", line=False)
    for x, top, spec, label in ((8, 10, "green", None), (18, 6, "brown", "cream"), (28, 12, "orange", "cream"), (38, 8, "green", "cream"),
                                (48, 14, "sky", None), (57, 10, "brown", None)):
        c.paint(c.rect(x - 4.4, top + 12, x + 4.4, 40) | c.ellipse(x, top + 12, 4.4, 4), spec)
        c.paint(c.rect(x - 1.8, top, x + 1.8, top + 14), spec)
        c.paint(c.rect(x - 2.2, top - 2, x + 2.2, top + 1), "wood2", hot=False)
        if label:
            c.paint(c.rect(x - 3.2, top + 20, x + 3.2, top + 28), label, hot=False)
            c.put(int(x), top + 24, tones("red")[2])
        c.put(int(x - 2.4), top + 16, tones("cream")[5])
    return c.finish()


def lantern():
    c = Canvas(28, 50)
    c.stroke([(14, 0), (14, 9)], tones("iron")[3])
    c.stroke([(12, 0), (12, 9)], tones("iron")[1])
    c.paint(c.ellipse(14, 12, 6, 3), "iron")
    c.paint(c.poly([(6, 14), (22, 14), (24, 20), (4, 20)]), "iron")
    c.paint(c.rect(6, 20, 22, 42), "gold")
    c.paint(c.rect(8, 22, 20, 40), "gold", hot=False, soft=-1 if False else 0)
    c.paint(c.ellipse(14, 31, 5.4, 8), "gold", hot=True, soft=0)
    c.rgb[(c.yy > 24) & (c.yy < 38) & (np.abs(c.xx - 14) < 3.2) & c.cov] = tones("gold")[5]
    for x in (6.5, 14, 21.5):
        c.paint(c.rect(x - 1, 20, x + 1, 42), "iron", hot=False)
    c.paint(c.rect(4, 42, 24, 46), "iron")
    c.paint(c.ellipse(14, 46, 8, 2.2), "iron")
    return c.finish()


def stool():
    c = Canvas(32, 42)
    c.paint(c.ellipse(16, 39.5, 12, 2.2), "ink", line=False)
    for x0, x1 in ((7, 5), (25, 27), (16, 16)):
        c.paint(c.capsule(x0, 20, x1, 38, 1.9), "wood")
    c.paint(c.rect(7, 29, 26, 31.4), "wood", hot=False)
    c.paint(c.ellipse(16, 17, 14, 5.4), "wood2")
    c.paint(c.ellipse(16, 15.5, 11.6, 4), "red")
    c.put(10, 14, tones("red")[5])
    return c.finish()


def basket():
    c = Canvas(48, 40)
    c.paint(c.ellipse(24, 37, 20, 2.4), "ink", line=False)
    for x, y, rx, ry, spec in ((14, 14, 8, 4.4, "orange"), (25, 10, 8.6, 4.6, "straw"), (35, 15, 8, 4.4, "orange"), (22, 17, 8, 4, "straw")):
        m = c.paint(c.ellipse(x, y, rx, ry), spec)
        for k in (-4, 0, 4):
            c.stroke([(x + k - 1, y - 2), (x + k + 1, y + 2)], tones(spec)[2])
    body = c.ellipse(24, 28, 21, 9.4) & c.rect(2, 19, 46, 38) | c.rect(4, 19, 44, 28)
    m = c.paint(body, "straw")
    for y in range(int(19), 38, 3):
        for x in range(2, 46, 4):
            c.put(x + (y // 3 % 2) * 2, y, tones("straw")[1])
            c.put(x + (y // 3 % 2) * 2 + 1, y, tones("straw")[1])
    c.paint(c.rect(3, 18, 45, 21.4), "wood", hot=False)
    return c.finish()


def rug():
    c = Canvas(110, 56)
    outer = c.poly([(14, 2), (106, 2), (96, 54), (4, 54)])
    c.paint(outer, "red", hot=False)
    c.paint(c.poly([(19, 7), (101, 7), (92, 49), (9, 49)]), "gold", hot=False, soft=1)
    c.paint(c.poly([(23, 11), (97, 11), (88, 45), (13, 45)]), "blue", hot=False)
    c.paint(c.poly([(55, 14), (80, 28), (55, 42), (30, 28)]), "red", hot=False)
    c.paint(c.poly([(55, 20), (68, 28), (55, 36), (42, 28)]), "gold", hot=False)
    c.paint(c.ellipse(55, 28, 3.2, 3), "red", hot=False)
    for x in range(26, 90, 7):
        c.put(x, 13, tones("gold")[4]); c.put(x - 3, 43, tones("gold")[4])
    return c.finish()


def fire():
    c = Canvas(48, 40)
    c.paint(c.capsule(8, 34, 38, 28, 3.4), "wood")
    c.paint(c.capsule(10, 28, 40, 34, 3.4), "dark_wood")
    c.paint(c.poly([(6, 32), (10, 16), (16, 22), (20, 6), (26, 18), (31, 2), (35, 18), (40, 12), (42, 32)]), "orange")
    c.paint(c.poly([(12, 32), (16, 22), (21, 16), (26, 24), (31, 12), (34, 24), (38, 32)]), "gold")
    c.paint(c.poly([(19, 32), (24, 25), (28, 22), (31, 32)]), "gold", soft=-2 if False else 0, line=False)
    return c.finish()


def render_items():
    out = {f"die-{v}": die(v) for v in range(1, 7)}
    out.update({"coin": coin(), "mug": mug(), "counter-guest": pawn("blue", hat="brown"), "monk-pawn": pawn("brown", tonsure=True),
                "moon": moon(), "barrel": barrel(), "kegs": kegs(), "cashbox": cashbox(), "safe": safe(), "tub": tub(),
                "kettle": kettle(), "crate": crate(), "table": table(), "floor": planks(), "glass-mug": glass_mug(),
                "decanter": decanter(), "bottles": bottles(), "lantern": lantern(), "stool": stool(), "basket": basket(), "rug": rug(),
                "fire": fire()})
    return out


if __name__ == "__main__":
    items = render_items()
    names = ["glass-mug", "decanter", "bottles", "lantern", "stool", "basket", "rug", "fire", "mug", "barrel", "kegs", "cashbox"]
    W = sum(items[n].shape[1] + 6 for n in names) + 6
    H = max(items[n].shape[0] for n in names) + 12
    sheet = np.zeros((H, W, 4), np.uint8)
    sheet[:, :, :3] = (62, 46, 36)
    sheet[:, :, 3] = 255
    x = 6
    for n in names:
        im = items[n]
        m = im[:, :, 3] > 0
        y0 = H - 6 - im.shape[0]
        sheet[y0 : y0 + im.shape[0], x : x + im.shape[1], :3][m] = im[:, :, :3][m]
        x += im.shape[1] + 6
    open(os.environ.get("OUT", "/tmp/items.png"), "wb").write(png(up(sheet, int(os.environ.get("K", "3")))))
