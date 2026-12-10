"""Towns on a Marchwall tile: tall stone walls with merlons, towers and gates; timber-framed houses
under one red-tile roof colour (so a city reads as one place); and the banner tower of a town that
carries a shield. Everything is placed in a `Scene` by the y of its base, so it sorts back to front.
"""
import math

import numpy as np
from scipy import ndimage

from build import FRONT, ROOF_L, SIDE, courses, face, shingles
from canvas import hash01
from figure import part

# heights in tile units (a tile is 100 across): walls stand well over a house front
HOUSE_FRONT = 9.0
STOREY = 5.5
WALL = 17.0
WALL_THICK = 3.2


def dense_line(pts):
    """`pts` resampled to about one point per pixel, with the distance along it."""
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0)))
        out += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    out.append(pts[-1])
    along = np.concatenate([[0], np.cumsum([math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(out, out[1:])])])
    return out, along


def wall_run(T, scene, line, seed, gates=()):
    """A town wall along `line` (tile units). Its south face, a walkway, merlons with dark gaps, slits;
    split into short pieces placed by their own base so houses sort round them. Round towers stand on
    long runs (never at an end: the next tile's wall meets it there); `gates` are points on the line
    where a road passes through, drawn as an arch between two towers."""
    k = T.k
    WH, TH = WALL * k, WALL_THICK * k
    dense, along = dense_line(T.line(line))
    gate_px = [T.P(g) for g in gates]
    step = max(3, int(3 * k))
    for i in range(0, len(dense) - 1, step):
        seg = dense[i : i + step + 1]
        y = max(p[1] for p in seg)
        if any(math.hypot(seg[0][0] - gx, seg[0][1] - gy) < 8 * k for gx, gy in gate_px):
            continue
        a0 = along[i]

        def draw(cv, seg=seg, a0=a0):
            body = np.zeros((cv.h, cv.w), bool)
            for (x0, y0), (x1, y1) in zip(seg, seg[1:]):
                body |= cv.poly([(x0, y0 + TH * 0.5), (x1, y1 + TH * 0.5), (x1, y1 - WH), (x0, y0 - WH)])
            body |= cv.line_mask(seg, TH * 0.5)
            face(cv, body, "wall", FRONT, lo=2.0, hi=6.2, seed=seed, noise=0.55)
            courses(cv, body, bw=max(4, int(3.4 * k)), bh=max(3, int(2.4 * k)), seed=seed)
            # the walkway on top, lit, with a dark inner lip
            top = [(x, y - WH) for x, y in seg]
            walk = cv.line_mask(top, TH * 0.6)
            cv.fill(walk, "wall", tone=7.0, new_obj=False)
            cv.shift(cv.line_mask([(x, y + TH * 0.45) for x, y in top], 0.5) & walk, -2.0)
            # merlons: blocks over the face's top edge, with dark crenel gaps between them
            for j, (x, y) in enumerate(top):
                d = (a0 + j) / (2.6 * k)
                if int(d) % 2 == 0:
                    m = cv.rect(x - 0.5, y - 2.8 * k, x + 0.5, y + TH * 0.3)
                    cv.fill(m, "wall", tone=5.6 if (d % 1) > 0.5 else 6.6, new_obj=False)
                    cv.put(int(x), int(y - 2.8 * k), "wall", 7.6)
            # arrow slits now and then, and a dark plinth line where the wall meets the ground
            for j, (x, y) in enumerate(seg):
                if int(a0 + j) % int(14 * k) == int(7 * k):
                    cv.fill(cv.rect(x - 0.5, y - WH * 0.62, x + 0.5, y - WH * 0.62 + 3 * k), "ink", tone=1, new_obj=False)
            base = cv.line_mask([(x, y + TH * 0.5) for x, y in seg], 0.7)
            cv.shift(base & body, -1.6)
            moss = body & (cv.yy > np.max([p[1] for p in seg]) - 3 * k) & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed + 9) < 0.18)
            cv.fill(moss, "moss", tone=3, new_obj=False)

        scene.add(y, draw)
    total = along[-1]
    for g in gate_px:
        j = int(np.argmin([math.hypot(x - g[0], y - g[1]) for x, y in dense]))
        scene.add(dense[j][1] + 1, lambda cv, g=g, j=j: gatehouse(cv, T, g[0], g[1], dense, j, seed))
    if total > 44 * k:
        n = int(total // (38 * k))
        for t in range(1, n + 1):
            j = int(np.searchsorted(along, total * t / (n + 1)))
            x, y = dense[min(j, len(dense) - 1)]
            if not (8 * k < x < T.S - 8 * k) or any(math.hypot(x - gx, y - gy) < 16 * k for gx, gy in gate_px):
                continue
            scene.add(y + 0.5, lambda cv, x=x, y=y, t=t: tower(cv, T, x, y, seed + t))


def tower(cv, T, x, y, seed, r=5.4, h=WALL + 8):
    """A round tower: courses wrapped round a lit cylinder, a crenellated cap, slits."""
    k = T.k
    r, h = r * k, h * k
    body = cv.rect(x - r, y - h, x + r, y + 1) | cv.ellipse(x, y, r, r * 0.42)
    part(cv, body, "wall", lo=1.4, hi=6.6, light=cv.cylinder(body, x, r), dither=0.3)
    courses(cv, body, bw=max(4, int(3.4 * k)), bh=max(3, int(2.4 * k)), seed=seed)
    cap = cv.ellipse(x, y - h, r + 1, r * 0.5)
    cv.fill(cap, "wall", tone=7.1, new_obj=False)
    cv.fill(cv.ellipse(x, y - h + 0.6, r - 1.4, r * 0.3), "wall", tone=3.2, new_obj=False)
    for dx in np.linspace(-r * 0.8, r * 0.8, 4):
        m = cv.rect(x + dx - 0.9 * k, y - h - 3 * k, x + dx + 0.9 * k, y - h + r * 0.15)
        cv.fill(m, "wall", tone=6.2 if dx < 0 else 4.6, new_obj=False)
    for sy in (0.4, 0.68):
        cv.fill(cv.rect(x - 0.6, y - h * sy, x + 0.7, y - h * sy + 3.4 * k), "ink", tone=1, new_obj=False)
    base = cv.ellipse(x, y, r, r * 0.42) & ~cv.ellipse(x, y - 1.2, r, r * 0.42)
    cv.shift(base, -1.5)


def gatehouse(cv, T, x, y, dense, j, seed):
    """Where a road runs into a town: an arched gate in the wall between two squat towers."""
    k = T.k
    w = 7 * k
    h = WALL * k + 3 * k
    block = cv.rect(x - w, y - h, x + w, y + 1)
    face(cv, block, "wall", FRONT, lo=2.2, hi=6.4, seed=seed + 31, noise=0.5)
    courses(cv, block, bw=max(4, int(3.4 * k)), bh=max(3, int(2.4 * k)), seed=seed + 31)
    arch = cv.rect(x - 3.6 * k, y - 9 * k, x + 3.6 * k, y + 1) | cv.ellipse(x, y - 9 * k, 3.6 * k, 3.6 * k)
    cv.fill(arch, "ink", tone=1.2, new_obj=False)
    grate = arch & ((cv.xx.astype(int) % 3 == 0) | (cv.yy.astype(int) % 3 == 0)) & (cv.yy < y - 4 * k)
    cv.fill(grate, "iron", tone=2.6, new_obj=False)
    cv.fill(arch & ~cv.rect(0, 0, cv.w, y - 4 * k), "road", tone=2.2, new_obj=False)
    ring = cv.ellipse(x, y - 9 * k, 4.6 * k, 4.6 * k) & ~cv.ellipse(x, y - 9 * k, 3.6 * k, 3.6 * k) & (cv.yy < y - 9 * k)
    cv.fill(ring, "wall", tone=6.8, new_obj=False)
    for dx in (-w, w):
        tower(cv, T, x + dx, y + 0.5, seed + 33 + int(dx), r=4.0, h=WALL + 9)


def house(cv, T, x, y, w, d, seed, storeys=1, gable=False):
    """A town house whose south front stands on (x..x+w, y): plaster between dark timbers, a jetty on
    two-storey houses, a planked door on a step, windows with shutters and sills, and a red-tile roof
    running back by `d` with a ridge, eaves shadow and a chimney trailing smoke."""
    k = T.k
    fh = (HOUSE_FRONT + STOREY * (storeys - 1)) * k
    rh = d
    hsh = hash01(int(x), int(y), seed)
    front = cv.rect(x, y - fh, x + w, y)
    face(cv, front, "plaster", FRONT, lo=2.4, hi=5.6, seed=seed, noise=0.35)
    # stone footing
    foot = cv.rect(x, y - 2 * k, x + w, y)
    face(cv, foot, "wall", FRONT, lo=2.0, hi=5.0, seed=seed + 1)
    courses(cv, foot, bw=4, bh=2, seed=seed)
    # timbers: posts, rails, braces
    for px in (x, x + w - 1.2):
        cv.fill(cv.rect(px, y - fh, px + 1.2, y - 2 * k), "timber", tone=2.2, new_obj=False)
    cv.fill(cv.rect(x, y - fh, x + w, y - fh + 1.2), "timber", tone=2.0, new_obj=False)
    if storeys > 1:
        jy = y - HOUSE_FRONT * k + 1
        cv.fill(cv.rect(x - 0.8, jy, x + w + 0.8, jy + 1.4), "timber", tone=2.6, new_obj=False)
        cv.shift(cv.rect(x, jy + 1.4, x + w, jy + 2.4), -1.2)
        for bx in np.arange(x + 4 * k, x + w - 3 * k, 6 * k):
            cv.fill(cv.line_mask([(bx, jy - 0.5), (bx + 2.6 * k, y - fh + 1.5)], 0.55), "timber", tone=2.2, new_obj=False)
    # door: planks, lintel, a step and a handle
    dw = max(4, round(3.4 * k))
    dx = int(x + 3 + (w - dw - 6) * (0.15 + 0.7 * hsh))
    dh = 6.2 * k
    door = cv.rect(dx, y - dh, dx + dw, y)
    cv.fill(door, "wood", light=cv.plane(door, FRONT), lo=1.2, hi=2.8, new_obj=False)
    cv.shift(door & ((cv.xx.astype(int) - dx) % 2 == 1), -0.7)
    cv.fill(cv.rect(dx - 1, y - dh - 1.2, dx + dw + 1, y - dh), "timber", tone=2.6, new_obj=False)
    cv.put(dx + dw - 2, int(y - dh * 0.45), "gold", 5)
    cv.fill(cv.rect(dx - 1, y - 0.5, dx + dw + 1, y + 1.2), "wall", tone=5.4, new_obj=False)
    # windows: dark or lamplit glass, wooden shutters folded open, a sill, sometimes a flower box
    ww, wh = round(2.6 * k), round(3 * k)
    rows = [y - 6.2 * k] if storeys == 1 else [y - 6.2 * k, y - (HOUSE_FRONT + 4.2) * k]
    for r, wy in enumerate(rows):
        for wx in np.arange(x + 3.2 * k, x + w - ww - 2.6 * k, 6.4 * k):
            if r == 0 and abs(wx + ww / 2 - (dx + dw / 2)) < dw / 2 + ww / 2 + 2.5 * k:
                continue
            hh = hash01(int(wx), int(wy), seed + 2)
            win = cv.rect(wx, wy, wx + ww, wy + wh)
            if hh < 0.45:
                glow = np.clip(1 - np.hypot(cv.xx - wx - ww * 0.3, cv.yy - wy - wh * 0.7) / (ww * 1.3), 0, 1)
                cv.fill(win, "gold", light=glow, lo=2.6, hi=5.8, dither=0.5, new_obj=False)
            else:
                cv.fill(win, "slate", light=cv.plane(win, FRONT), lo=0.8, hi=2.0, new_obj=False)
                cv.put(int(wx), int(wy), "sky", 5)
            cv.fill(cv.rect(wx + ww / 2 - 0.4, wy, wx + ww / 2 + 0.4, wy + wh), "timber", tone=1.6, new_obj=False)
            for sx in (wx - 1.6 * k, wx + ww):
                sh_m = cv.rect(sx, wy - 0.3, sx + 1.6 * k, wy + wh + 0.3)
                cv.fill(sh_m, "shutter", light=cv.plane(sh_m, FRONT), lo=1.8, hi=4.6, new_obj=False)
                cv.shift(sh_m & (cv.yy.astype(int) % 2 == 0), -0.5)
            cv.fill(cv.rect(wx - 0.8, wy + wh, wx + ww + 0.8, wy + wh + 1.2), "timber", tone=3.2, new_obj=False)
            if hh > 0.72:
                for fx in range(int(wx - 0.5), int(wx + ww + 1)):
                    cv.put(fx, int(wy + wh + 1.4), "flower_red" if (fx * 7 + int(wy)) % 3 else "leaf", 3 + (fx % 2))
    # roof: red tile, all houses of the town alike
    top = y - fh
    if gable:
        peak = top - rh * 0.6
        left = cv.poly([(x - 1.5, top + 1), (x + w / 2, peak), (x + w / 2, peak - rh * 0.42), (x - 1.5, top - rh * 0.42)])
        right = cv.poly([(x + w + 1.5, top + 1), (x + w / 2, peak), (x + w / 2, peak - rh * 0.42), (x + w + 1.5, top - rh * 0.42)])
        face(cv, left, "roof", ROOF_L, lo=2.6, hi=6.0, seed=seed + 3)
        face(cv, right, "roof", SIDE, lo=1.4, hi=3.8, seed=seed + 4)
        for m in (left, right):
            shingles(cv, m, w=max(3, int(2.4 * k)), h=max(2, int(1.8 * k)), seed=seed)
        tri = cv.poly([(x, top + 0.5), (x + w / 2, peak + 1.5), (x + w, top + 0.5)])
        face(cv, tri, "plaster", FRONT, lo=2.8, hi=5.8, seed=seed + 5)
        cv.fill(cv.line_mask([(x, top), (x + w / 2, peak + 1.5), (x + w, top)], 0.7), "timber", tone=2, new_obj=False)
        cv.fill(cv.line_mask([(x + w / 2, peak + 2), (x + w / 2, top)], 0.55), "timber", tone=2.2, new_obj=False)
        hw = round(2 * k)
        cv.fill(cv.rect(x + w / 2 - hw / 2, top - 4.5 * k, x + w / 2 + hw / 2, top - 4.5 * k + 2.4 * k), "slate", tone=1.2, new_obj=False)
    else:
        mid = top - rh * 0.6
        near = cv.poly([(x - 1.5, top + 1), (x + w + 1.5, top + 1), (x + w + 0.8, mid), (x - 0.8, mid)])
        far = cv.poly([(x - 0.8, mid), (x + w + 0.8, mid), (x + w, top - rh), (x, top - rh)])
        face(cv, near, "roof", FRONT, lo=2.0, hi=5.0, seed=seed + 3)
        face(cv, far, "roof", ROOF_L, lo=3.6, hi=5.8, seed=seed + 4)
        shingles(cv, near, w=max(3, int(2.4 * k)), h=max(2, int(1.8 * k)), seed=seed)
        shingles(cv, far, w=max(3, int(2.4 * k)), h=max(2, int(1.4 * k)), seed=seed + 1)
        cv.fill(cv.line_mask([(x - 0.5, mid), (x + w + 0.5, mid)], 0.8), "roof", tone=6.4, new_obj=False)
        cv.shift(cv.line_mask([(x - 1.5, top + 1.2), (x + w + 1.5, top + 1.2)], 0.6), -1.6)
        if storeys == 1 and w > 20 * k and hsh > 0.4:
            # a dormer window on the near slope
            ox = x + w * (0.55 if hsh > 0.7 else 0.3)
            dm = cv.rect(ox, top - rh * 0.48, ox + 4.6 * k, top - 0.5)
            face(cv, dm, "plaster", FRONT, lo=2.8, hi=5.6, seed=seed + 7)
            cv.fill(cv.rect(ox + 1.3 * k, top - rh * 0.36, ox + 3.3 * k, top - 1.5), "slate", tone=1.2, new_obj=False)
            cap = cv.poly([(ox - 1, top - rh * 0.46), (ox + 2.3 * k, top - rh * 0.68), (ox + 4.6 * k + 1, top - rh * 0.46)])
            face(cv, cap, "roof", ROOF_L, lo=3, hi=5.6, seed=seed + 8)
    if hsh > 0.35:
        smoke = hsh > 0.78
        cx = x + w * (0.2 + 0.6 * hash01(int(x), 7, seed))
        cyb = top - rh * (0.62 if not gable else 0.5)
        ch = cv.rect(cx, cyb - 4.4 * k, cx + 2.4 * k, cyb + 1.5 * k)
        face(cv, ch, "wall", FRONT, lo=2.0, hi=5.6, seed=seed + 6)
        cv.fill(cv.rect(cx - 0.6, cyb - 4.4 * k, cx + 2.4 * k + 0.6, cyb - 3.4 * k), "wall", tone=6.4, new_obj=False)
        for i, (sx, sy, rr) in enumerate([(1.2, -6, 1.3), (2.6, -8.6, 1.7), (1.8, -11.6, 2.0)] if smoke else []):
            puff = cv.circle(cx + sx * k, cyb + sy * k, rr * k)
            cv.fill(puff, "smoke", light=cv.dome(puff), lo=3.0 - i * 0.3, hi=5.6, dither=0.6, new_obj=False)


def town_houses(T, scene, town, wall_px, seed, avoid=()):
    """Fill a town with houses in rows behind lanes: big ones first, smaller ones into the gaps, the odd
    yard left open, all kept inside the walls, off the tile's side edges and out of the `avoid` boxes
    (x0, y0, x1, y1 in pixels: the banner tower, and a lane where a knight stands)."""
    k = T.k
    S = T.S
    rng = np.random.default_rng(seed)
    dist = ndimage.distance_transform_edt(town)
    away = ndimage.distance_transform_edt(~wall_px) if wall_px.any() else np.full(town.shape, 1e9)
    taken = np.zeros_like(town)
    for x0, y0, x1, y1 in avoid:  # boxes no house may stand in
        taken[max(0, int(y0)) : int(y1) + 1, max(0, int(x0)) : int(x1) + 1] = True
    row_h = 15.5 * k
    y = T.HEAD + row_h * 0.85
    row = 0
    widths = [round(v * k) for v in (24, 21, 18, 15, 12)]
    while y < T.HEAD + S + row_h:
        x = (rng.uniform(0, 4) + (row % 2) * 6) * k
        yb = int(min(y, T.HEAD + S - 1))
        while x < S:
            w = widths[int(rng.integers(0, 3))]
            d = rng.uniform(10.5, 13) * k
            x0 = int(x)
            placed = False
            if rng.random() > 0.12:
                for w2 in widths[widths.index(w) :]:
                    if x0 < 2 or x0 + w2 > S - 2:
                        continue
                    foot = np.zeros_like(town)
                    foot[int(yb - d * 0.55) : yb + 1, x0 : x0 + w2] = True
                    if town[foot].all() and dist[foot].min() > 1 and away[foot].min() > 3.4 * k and not (taken & foot).any():
                        w, placed = w2, True
                        break
            if placed:
                taken |= foot
                storeys = 2 if rng.random() < 0.4 else 1
                gable = rng.random() < 0.3
                s = int(rng.integers(0, 1 << 20))
                scene.add(yb, lambda cv, x0=x0, yb=yb, w=w, d=d, s=s, storeys=storeys, gable=gable: house(cv, T, x0, yb, w, d, s, storeys, gable))
                x += w + rng.uniform(1, 3) * k
            else:
                x += 3 * k
        y += row_h
        row += 1


def banner_tower(cv, T, x, y, seed):
    """A town's banner: a square stone tower over the roofs, a big blue shield with a gold chevron on its
    face, and a long pennant streaming from its top."""
    k = T.k
    w, h = 12 * k, 40 * k
    x0 = x - w / 2
    body = cv.rect(x0, y - h, x0 + w, y)
    face(cv, body, "wall", FRONT, lo=2.2, hi=6.4, seed=seed, noise=0.5)
    courses(cv, body, bw=max(4, int(3.4 * k)), bh=max(3, int(2.4 * k)), seed=seed)
    side = cv.poly([(x0 + w, y), (x0 + w, y - h), (x0 + w + 3 * k, y - h - 2 * k), (x0 + w + 3 * k, y - 2 * k)])
    face(cv, side, "wall", SIDE, lo=1.0, hi=3.2, seed=seed + 1)
    for dx in np.arange(x0, x0 + w + 3 * k, 2.6 * k):
        if int((dx - x0) / (2.6 * k)) % 2 == 0:
            cv.fill(cv.rect(dx, y - h - 3 * k, dx + 1.8 * k, y - h), "wall", tone=6.4, new_obj=False)
    cv.fill(cv.rect(x0, y - h, x0 + w + 3 * k, y - h + 1), "wall", tone=7, new_obj=False)
    # the shield on the face
    sw, sh = 10 * k, 12.5 * k
    top = y - h + 6 * k
    shield = cv.poly([(x - sw / 2, top), (x + sw / 2, top), (x + sw / 2, top + sh * 0.55), (x, top + sh), (x - sw / 2, top + sh * 0.55)])
    part(cv, shield, "banner", lo=1.6, hi=5.8, radius=sw * 0.5)
    chev = cv.line_mask([(x - sw / 2 + 0.8, top + sh * 0.66), (x, top + sh * 0.3), (x + sw / 2 - 0.8, top + sh * 0.66)], 0.9 * k) & shield
    cv.fill(chev, "gold", light=cv.plane(chev, FRONT), lo=3.4, hi=6.0, new_obj=False)
    rimm = shield & ~cv.poly([(x - sw / 2 + 1, top + 1), (x + sw / 2 - 1, top + 1), (x + sw / 2 - 1, top + sh * 0.55), (x, top + sh - 1.5), (x - sw / 2 + 1, top + sh * 0.55)])
    cv.fill(rimm, "gold", tone=3.4, new_obj=False)
    # pole and pennant
    px = x0 + w * 0.5
    cv.fill(cv.rect(px - 0.5, y - h - 16 * k, px + 0.6, y - h - 2 * k), "wood", tone=2.2, new_obj=False)
    cv.put(int(px), int(y - h - 16 * k - 1), "gold", 6)
    fy = y - h - 15.5 * k
    flag = cv.poly([(px + 0.6, fy), (px + 13 * k, fy + 2 * k), (px + 10 * k, fy + 3.4 * k), (px + 14 * k, fy + 5 * k), (px + 0.6, fy + 5.6 * k)])
    part(cv, flag, "banner", lo=1.8, hi=5.8, radius=2 * k, line=False)
    cv.fill(flag & cv.rect(0, fy + 2.4 * k, cv.w, fy + 3.2 * k), "gold", tone=4.8, new_obj=False)
