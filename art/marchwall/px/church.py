"""The priory at a tile's centre, seen in 3/4: a cruciform stone church facing south (buttressed
gable front, rose window, arched door on steps), its bell tower and spire over the crossing, a walled
cloister garth with beds and a well to the east, and a small churchyard to the west."""
import numpy as np

from build import FRONT, ROOF_L, SIDE, courses, face, shingles
from canvas import hash01
from figure import part


def _courses(cv, m, k, seed):
    courses(cv, m, bw=max(4, int(3.4 * k)), bh=max(3, int(2.4 * k)), seed=seed)


def churchyard(cv, T, seed):
    """West of the church: a low stone wall round a patch of grass, headstones and a wooden cross."""
    k = T.k
    x0, y0 = T.P((14, 47))
    x1, y1 = T.P((33, 66))
    ground = cv.rect(x0, y0, x1, y1)
    cv.fill(ground, "meadow", light=0.6 + 0.1 * np.sin(cv.xx * 0.9) * np.cos(cv.yy * 0.7), lo=3.6, hi=5.6, dither=0.4)
    rng = np.random.default_rng(seed)
    for gx in np.arange(x0 + 7 * k, x1 - 2 * k, 6.5 * k):
        for gy in np.arange(y0 + 8 * k, y1 - 1 * k, 7.5 * k):
            gx2 = gx + rng.uniform(-0.8, 0.8) * k
            st = cv.rect(gx2, gy - 2.6 * k, gx2 + 1.8 * k, gy) | cv.circle(gx2 + 0.9 * k, gy - 2.6 * k, 0.9 * k)
            part(cv, st, "wall", lo=3.0, hi=6.8, radius=1.0 * k)
            cv.shift(cv.rect(gx2 + 1.8 * k, gy - 1.5 * k, gx2 + 3 * k, gy + 0.5) & ground & ~st, -1.2)
    for (ax, ay), (bx, by) in (((x0, y1), (x1, y1)), ((x0, y0), (x0, y1))):
        wall = cv.line_mask([(ax, ay), (bx, by)], 0.8) | cv.poly([(ax, ay), (bx, by), (bx, by - 3 * k), (ax, ay - 3 * k)])
        face(cv, wall, "wall", FRONT, lo=2.4, hi=6.0, seed=seed + 1)
        cv.fill(cv.line_mask([(ax, ay - 3 * k), (bx, by - 3 * k)], 0.7), "wall", tone=7, new_obj=False)
    cx, cy = T.P((19, 54))
    cv.fill(cv.rect(cx - 0.6, cy - 8 * k, cx + 0.7, cy), "wood", tone=2.4, new_obj=False)
    cv.fill(cv.rect(cx - 2.6 * k, cy - 6.4 * k, cx + 2.6 * k, cy - 5.4 * k), "wood", tone=3.2, new_obj=False)


def cloister(cv, T, seed):
    """East of the church: a low-walled garth with four beds, a path cross and a small well."""
    k = T.k
    x0, y0 = T.P((66, 40))
    x1, y1 = T.P((88, 62))
    garth = cv.rect(x0, y0, x1, y1)
    cv.fill(garth, "meadow", tone=4.2, dither=0.3)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    paths = cv.rect(mx - 1.4 * k, y0, mx + 1.4 * k, y1) | cv.rect(x0, my - 1.4 * k, x1, my + 1.4 * k)
    cv.fill(paths, "road", tone=5.0, dither=0.3, new_obj=False)
    for bx0, by0, bx1, by1 in ((x0 + 2 * k, y0 + 3 * k, mx - 2.5 * k, my - 2.5 * k), (mx + 2.5 * k, y0 + 3 * k, x1 - 2 * k, my - 2.5 * k),
                               (x0 + 2 * k, my + 2.5 * k, mx - 2.5 * k, y1 - 2 * k), (mx + 2.5 * k, my + 2.5 * k, x1 - 2 * k, y1 - 2 * k)):
        bed = cv.rect(bx0, by0, bx1, by1)
        cv.fill(bed, "earth", tone=2.6, new_obj=False)
        rows = bed & (cv.yy.astype(int) % 3 == 0)
        cv.fill(rows & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed) < 0.75), "leaf", tone=4.4, new_obj=False)
        cv.fill(bed & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed + 5) < 0.04), "flower_vio", tone=3, new_obj=False)
    well = cv.circle(mx, my, 2.4 * k)
    part(cv, well, "wall", lo=2.4, hi=6.4, radius=2 * k)
    cv.fill(cv.circle(mx, my - 0.6, 1.3 * k), "water", tone=2, new_obj=False)
    for (ax, ay), (bx, by) in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x0, y1), (x1, y1))):
        wall = cv.line_mask([(ax, ay), (bx, by)], 0.9) | cv.poly([(ax, ay), (bx, by), (bx, by - 3.6 * k), (ax, ay - 3.6 * k)])
        face(cv, wall, "wall", FRONT if ay == by else SIDE, lo=2.4 if ay == by else 1.4, hi=6.0 if ay == by else 3.6, seed=seed + 2)
        cv.fill(cv.line_mask([(ax, ay - 3.6 * k), (bx, by - 3.6 * k)], 0.8), "slate", tone=4.6, new_obj=False)


def tower(cv, T, seed):
    """The bell tower over the crossing: square stone, a belfry with its bell, a slate spire and a cross."""
    k = T.k
    cx, base = T.P((47, 46))
    w, h = 11 * k, 30 * k
    x0 = cx - w / 2
    body = cv.rect(x0, base - h, x0 + w, base)
    face(cv, body, "wall", FRONT, lo=2.2, hi=6.4, seed=seed, noise=0.45)
    _courses(cv, body, k, seed)
    side = cv.poly([(x0 + w, base), (x0 + w, base - h), (x0 + w + 3.5 * k, base - h - 2.4 * k), (x0 + w + 3.5 * k, base - 2.4 * k)])
    face(cv, side, "wall", SIDE, lo=1.0, hi=3.2, seed=seed + 1)
    _courses(cv, side, k, seed + 1)
    # belfry opening with the bell
    bf = cv.rect(cx - 2.8 * k, base - h + 4 * k, cx + 2.8 * k, base - h + 11 * k) | cv.ellipse(cx, base - h + 4 * k, 2.8 * k, 2.4 * k)
    cv.fill(bf, "ink", tone=1.2, new_obj=False)
    bell = cv.poly([(cx - 2 * k, base - h + 9.5 * k), (cx + 2 * k, base - h + 9.5 * k), (cx + 1.2 * k, base - h + 6 * k), (cx, base - h + 5.4 * k), (cx - 1.2 * k, base - h + 6 * k)])
    cv.fill(bell, "gold", light=cv.dome(bell), lo=2.4, hi=6.0, new_obj=False)
    cv.fill(cv.rect(x0, base - h + 12 * k, x0 + w, base - h + 13 * k), "wall", tone=6.8, new_obj=False)
    cv.fill(cv.rect(cx - 0.8 * k, base - h * 0.45, cx + 0.8 * k, base - h * 0.45 + 4 * k), "ink", tone=1, new_obj=False)
    # spire: two lit faces meeting at a ridge
    tip = (cx + 1.4 * k, base - h - 17 * k)
    left = cv.poly([(x0 - 1, base - h + 0.5), tip, (cx + 1.4 * k, base - h + 0.5)])
    right = cv.poly([(cx + 1.4 * k, base - h + 0.5), tip, (x0 + w + 3.5 * k + 1, base - h - 2.4 * k)])
    face(cv, left, "slate", ROOF_L, lo=2.6, hi=6.4, seed=seed + 2)
    face(cv, right, "slate", SIDE, lo=1.0, hi=3.4, seed=seed + 3)
    shingles(cv, left | right, w=3, h=2, seed=seed)
    cv.fill(cv.rect(tip[0] - 0.5, tip[1] - 4.5 * k, tip[0] + 0.6, tip[1]), "gold", tone=5, new_obj=False)
    cv.fill(cv.rect(tip[0] - 1.6 * k, tip[1] - 3.4 * k, tip[0] + 1.6 * k, tip[1] - 2.6 * k), "gold", tone=5.6, new_obj=False)


def transept(cv, T, seed):
    """The transept arms behind the front: a lower cross-roof with a gable end at each side."""
    k = T.k
    _, base = T.P((47, 53))
    x0, _ = T.P((30, 0))
    x1, _ = T.P((64, 0))
    fh = 13 * k
    wallm = cv.rect(x0, base - fh, x1, base)
    face(cv, wallm, "wall", FRONT, lo=1.8, hi=5.2, seed=seed, noise=0.45)
    _courses(cv, wallm, k, seed)
    roof = cv.poly([(x0 - 1.5, base - fh + 1), (x1 + 1.5, base - fh + 1), (x1 + 1, base - fh - 8 * k), (x0 - 1, base - fh - 8 * k)])
    face(cv, roof, "slate", FRONT, lo=2.0, hi=5.0, seed=seed + 1)
    shingles(cv, roof, w=3, h=2, seed=seed + 1)
    for gx in (x0 + 1.5 * k, x1 - 4.5 * k):
        win = cv.rect(gx, base - fh + 3 * k, gx + 3 * k, base - 3 * k) | cv.ellipse(gx + 1.5 * k, base - fh + 3 * k, 1.5 * k, 1.5 * k)
        cv.fill(win, "banner", light=cv.plane(win, FRONT), lo=1.6, hi=3.6, new_obj=False)
        cv.fill(win & (cv.xx.astype(int) == int(gx + 1.5 * k)), "timber", tone=1.4, new_obj=False)


def nave(cv, T, seed):
    """The church front: a tall gable between buttresses, a rose window over an arched, studded door,
    steps, and the slate roof running back to the crossing."""
    k = T.k
    cx, base = T.P((47, 64))
    w, fh = 22 * k, 17 * k
    x0 = cx - w / 2
    peak = base - fh - 12 * k
    left = cv.poly([(x0 - 1.5, base - fh + 1), (cx, peak), (cx, peak - 9 * k), (x0 - 1.5, base - fh - 9 * k)])
    right = cv.poly([(x0 + w + 1.5, base - fh + 1), (cx, peak), (cx, peak - 9 * k), (x0 + w + 1.5, base - fh - 9 * k)])
    face(cv, left, "slate", ROOF_L, lo=2.6, hi=6.2, seed=seed + 1)
    face(cv, right, "slate", SIDE, lo=1.0, hi=3.6, seed=seed + 2)
    for m in (left, right):
        shingles(cv, m, w=3, h=2, seed=seed)
    cv.fill(cv.line_mask([(cx, peak), (cx, peak - 9 * k)], 0.7), "slate", tone=6.4, new_obj=False)
    front = cv.poly([(x0, base), (x0, base - fh), (cx, peak + 1.5), (x0 + w, base - fh), (x0 + w, base)])
    face(cv, front, "wall", FRONT, lo=2.6, hi=6.8, seed=seed + 3, noise=0.45)
    _courses(cv, front, k, seed + 3)
    cv.fill(cv.line_mask([(x0 - 0.5, base - fh), (cx, peak + 1), (x0 + w + 0.5, base - fh)], 0.8), "wall", tone=7.2, new_obj=False)
    # buttresses stepping out at the corners
    for bx in (x0 - 2.2 * k, x0 + w - 0.4 * k):
        b = cv.poly([(bx, base), (bx, base - fh * 0.75), (bx + 1.3 * k, base - fh * 0.95), (bx + 2.6 * k, base - fh * 0.75), (bx + 2.6 * k, base)])
        face(cv, b, "wall", FRONT, lo=2.8, hi=6.8, seed=seed + 4)
        cv.shift(b & (cv.xx > bx + 1.6 * k), -1.4)
        cv.fill(cv.rect(bx, base - fh * 0.42, bx + 2.6 * k, base - fh * 0.42 + 1), "wall", tone=7, new_obj=False)
    # rose window
    ry = base - fh - 2 * k
    rose = cv.circle(cx, ry, 3.6 * k)
    cv.fill(rose, "wall", tone=7.2, new_obj=False)
    glass = cv.circle(cx, ry, 2.8 * k)
    cv.fill(glass, "banner", light=cv.dome(glass), lo=1.6, hi=4.6, new_obj=False)
    for a in np.linspace(0, np.pi, 4, endpoint=False):
        spoke = cv.line_mask([(cx - np.cos(a) * 2.8 * k, ry - np.sin(a) * 2.8 * k), (cx + np.cos(a) * 2.8 * k, ry + np.sin(a) * 2.8 * k)], 0.4)
        cv.fill(spoke & glass, "gold", tone=4.6, new_obj=False)
    cv.fill(cv.circle(cx, ry, 0.9 * k), "gold", tone=6, new_obj=False)
    # arched door, studded, with a carved surround
    dw = 6.4 * k
    arch = cv.rect(cx - dw / 2 - k, base - 9.4 * k, cx + dw / 2 + k, base) | cv.ellipse(cx, base - 9.4 * k, dw / 2 + k, dw / 2 + k)
    cv.fill(arch, "wall", tone=7.0, new_obj=False)
    door = cv.rect(cx - dw / 2, base - 9.4 * k, cx + dw / 2, base) | cv.ellipse(cx, base - 9.4 * k, dw / 2, dw / 2)
    cv.fill(door, "wood", light=cv.plane(door, FRONT), lo=1.2, hi=3.0, new_obj=False)
    cv.shift(door & (cv.xx.astype(int) % 2 == 0), -0.6)
    cv.fill(cv.rect(cx - 0.4, base - 12.6 * k, cx + 0.5, base), "timber", tone=0.8, new_obj=False)
    for sy in np.arange(base - 7 * k, base - k, 2.4 * k):
        for sx in (cx - dw * 0.3, cx + dw * 0.3):
            cv.put(int(sx), int(sy), "iron", 5)
    # steps
    for i in range(2):
        st = cv.rect(cx - dw / 2 - (2 + i * 1.5) * k, base + i * 1.4 * k, cx + dw / 2 + (2 + i * 1.5) * k, base + (i + 1) * 1.4 * k)
        cv.fill(st, "wall", tone=6.0 - i * 1.2, new_obj=False)
        cv.fill(st & cv.rect(0, base + i * 1.4 * k, cv.w, base + i * 1.4 * k + 1), "wall", tone=7.2, new_obj=False)


def priory(T, scene, seed):
    """Put the priory's parts in the scene, each sorted by its own base."""
    scene.add(T.P((0, 46))[1], lambda cv: tower(cv, T, seed))
    scene.add(T.P((0, 53))[1], lambda cv: transept(cv, T, seed + 10))
    scene.add(T.P((0, 62))[1], lambda cv: cloister(cv, T, seed + 20))
    scene.add(T.P((0, 66))[1], lambda cv: churchyard(cv, T, seed + 30))
    scene.add(T.P((0, 64))[1], lambda cv: nave(cv, T, seed + 40))
