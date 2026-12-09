"""Briarwood map look test: a corner of the woods seen from above at a 3/4 slant.

Forest floor in deep shade, crowns from above casting shadows down-right, a glade (open grass clearing) and a dirt
path leaving it. This is the board's own setting, so the same painters fill the space round the map.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))

import numpy as np
from scipy import ndimage

from canvas import Canvas, value_noise
from color import ramp
from nature import canopy, dirt, fern, grass, ground_shadow, stone

RAMPS = {
    "floor": ramp("#3e5e2c", 8, lo=0.14, hi=0.8, shift=0.34),
    "glade": ramp("#7aa848", 8, lo=0.22, hi=0.93, shift=0.3),
    "oak": ramp("#4a8a30", 9, lo=0.13, hi=0.9, shift=0.34),
    "birch": ramp("#7a9e3a", 8, lo=0.18, hi=0.94, shift=0.3),
    "autumn": ramp("#b8742a", 9, lo=0.16, hi=0.92, shift=0.3),
    "gold_leaf": ramp("#a89a2e", 8, lo=0.16, hi=0.93, shift=0.3),
    "dark_leaf": ramp("#2f6a32", 8, lo=0.1, hi=0.8, shift=0.3),
}


def wobbly(cv, cx, cy, r, seed, amt=0.12):
    th = np.arctan2(cv.yy - cy, cv.xx - cx)
    rr = np.random.default_rng(seed)
    e = sum(rr.uniform(-1, 1) * np.sin(k * th + rr.uniform(0, 6.28)) / k for k in (2, 3, 5, 8))
    return np.hypot(cv.xx - cx, cv.yy - cy) <= r * (1 + amt * e)


def path_mask(cv, pts, width, seed):
    m = np.zeros((cv.h, cv.w), bool)
    wob = value_noise(cv.w, cv.h, 6, seed=seed, octaves=2)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        m |= cv.capsule(x0, y0, x1, y1, width)
    d = ndimage.distance_transform_edt(m)
    return m & (d > (0.6 + wob * 1.6))


def log(cv, x0, y0, x1, y1, r, seed):
    m = cv.capsule(x0, y0, x1, y1, r)
    cv.shift(cv.capsule(x0 + 2, y0 + 2, x1 + 2, y1 + 2, r) & ~m, -1.6, dither=0.6)
    L = cv.dome(m, radius=r)
    from canvas import value_noise as vn
    cv.fill(m, "bark", light=L, lo=1.0, hi=6.2, noise=vn(cv.w, cv.h, 1.5, seed=seed, octaves=1), gain=0.6, dither=0.3)
    end = cv.ellipse(x1, y1, r * 0.8, r)
    cv.fill(end & m | end, "wood", light=cv.dome(end, radius=r * 0.6), lo=2.5, hi=6, new_obj=False)
    cv.put(int(x1), int(y1), "wood", 2)
    from nature import moss_on
    moss_on(cv, m, seed, amount=0.8)


def mushroom(cv, x, y):
    cv.put(x, y + 1, "cream", 2)
    cv.put(x, y, "cream", 4)
    cv.put(x - 1, y - 1, "roof", 5)
    cv.put(x, y - 1, "roof", 4)
    cv.put(x + 1, y - 1, "roof", 3)
    cv.put(x, y - 2, "roof", 5)
    cv.put(x - 1, y - 1, "cream", 6)


def sunlight(cv, gx, gy, gr, seed):
    """Golden light pooled on the clearing, cool shade under the trees, faint shafts from the upper left."""
    d = np.hypot(cv.xx - gx + gr * 0.2, cv.yy - gy + gr * 0.25) / (gr * 1.4)
    cv.shift(np.ones((cv.h, cv.w), bool), np.clip(0.55 - d * 0.75, -0.55, 0.55), dither=0.9)
    band = ((cv.xx * 0.8 + cv.yy) % 105) < 11
    soft = ((cv.xx * 0.8 + cv.yy) % 105) < 16
    wob = value_noise(cv.w, cv.h, 14, seed=seed + 50, octaves=2)
    cv.shift(soft & (wob > -0.3), 0.35, dither=1.0)
    cv.shift(band & (wob > -0.1), 0.4, dither=1.0)


def path_dist(x, y, pts):
    best = 1e9
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        dx, dy = x1 - x0, y1 - y0
        t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(x - x0 - t * dx, y - y0 - t * dy))
    return best


def stream(cv, pts, width, seed):
    """A woodland stream: dark banks, layered water with ripples and glints, stepping stones, reeds."""
    m = path_mask(cv, pts, width, seed)
    bank = ndimage.binary_dilation(m, iterations=2) & ~m
    cv.fill(bank, "earth", light=np.full((cv.h, cv.w), 0.25, np.float32), lo=1.0, hi=3.5, noise=value_noise(cv.w, cv.h, 3, seed=seed), gain=0.6, dither=0.6)
    depth = ndimage.distance_transform_edt(m)
    L = np.clip(0.75 - depth / (width * 1.3), 0.1, 0.9)
    flow = value_noise(cv.w, cv.h * 3, 4.0, seed=seed + 1, octaves=2)[::3][: cv.h]
    cv.fill(m, "water", light=L, lo=1.2, hi=5.0, noise=flow, gain=0.5, dither=0.6)
    rr = np.random.default_rng(seed)
    ys, xs = np.nonzero(m & (depth > 1.5))
    for i in rr.choice(len(ys), size=len(ys) // 40, replace=False):
        x, y = int(xs[i]), int(ys[i])
        for k in range(int(rr.integers(2, 5))):
            if 0 <= x + k < cv.w and m[y, x + k]:
                cv.put(x + k, y, "water", 6 if k == 0 else 5)
    return m


def slot_pad(cv, x, y, r, seed):
    """Where a building may stand: a worn earth circle ringed with small stones."""
    pad = cv.ellipse(x, y, r, r * 0.62)
    dirt(cv, pad, seed, pebbles=0.006)
    cv.shift(pad & ~cv.ellipse(x - 1, y - 1, r - 2, r * 0.62 - 1.5), -0.8)
    for k in range(14):
        a = 2 * math.pi * k / 14
        sx, sy = x + math.cos(a) * r, y + math.sin(a) * r * 0.62
        st = cv.ellipse(sx, sy, 1.9, 1.4)
        stone(cv, st, seed + k, radius=1.4, crack=0)
    return pad


def draw(w=384, h=264, seed=11, canvas=False):
    S = 1.5
    cv = Canvas(w, h, RAMPS)
    allm = cv.rect(0, 0, w, h)
    grass(cv, allm, seed, ramp="floor", tufts=0.05, flowers=0.0005, base=np.full((h, w), 0.35, np.float32), patch=0.8)
    gx, gy, gr = 222, 140, 70
    glade = wobbly(cv, gx, gy, gr, seed)
    route = [(gx - 45, gy + 18), (105, 182), (35, 228), (-10, 255)]
    path = path_mask(cv, route, 8, seed + 1)
    water_route = [(-10, 40), (60, 62), (120, 50), (175, 30), (240, -10)]
    base = np.clip(0.52 - (cv.xx - gx) / gr * 0.12 - (cv.yy - gy) / gr * 0.16, 0.25, 0.75)
    grass(cv, glade, seed + 2, ramp="glade", tufts=0.09, flowers=0.006, base=base)
    ring = ndimage.binary_dilation(glade, iterations=4) & ~glade
    cv.shift(ring, 0.5, dither=1.0)
    inner = glade & ~ndimage.binary_erosion(glade, iterations=3)
    cv.shift(inner, -0.5, dither=1.0)
    dirt(cv, path & ~glade | (path & glade & (np.hypot(cv.xx - gx, cv.yy - gy) > gr * 0.55)), seed + 3)
    pe = ndimage.binary_dilation(path, iterations=1) & ~path
    cv.shift(pe, -0.8)
    water = stream(cv, water_route, 9, seed + 4)
    slots = [(gx - 36, gy - 30), (gx + 32, gy - 36), (gx + 42, gy + 26)]
    for k, (x, y) in enumerate(slots):
        slot_pad(cv, x, y, 15, seed + 70 + k)
    rr = np.random.default_rng(seed)
    for k in range(9):
        a = rr.uniform(0, 2 * math.pi)
        x, y = gx + math.cos(a) * gr * 1.02, gy + math.sin(a) * gr * 0.98
        r = rr.uniform(4.5, 8)
        m = cv.ellipse(x, y, r * 1.3, r)
        ground_shadow(cv, x + 3, y + 3, r * 1.4, r * 0.8)
        stone(cv, m, seed + 20 + k, moss=0.6)
    for k, (x, y) in enumerate([(70, 58), (78, 56), (150, 44)]):
        st = cv.ellipse(x, y, 3.2, 2.4)
        stone(cv, st, seed + 40 + k, radius=2.4, crack=0, moss=0.3)
    trees = []
    for k in range(80):
        x, y = rr.uniform(-30, w + 30), rr.uniform(-30, h + 30)
        if math.hypot(x - gx, y - gy) < gr + 34:
            continue
        if path_dist(x, y, route) < 32 or path_dist(x, y, water_route) < 24:
            continue
        trees.append((x, y, rr.uniform(21, 36), rr.choice(["oak", "oak", "oak", "dark_leaf", "dark_leaf", "birch", "autumn", "gold_leaf"], p=[0.22, 0.2, 0.14, 0.14, 0.1, 0.08, 0.06, 0.06])))
    trees.sort(key=lambda t: t[1])
    open_floor = ~ndimage.binary_dilation(glade | path | water, iterations=5)
    for k in range(110):
        x, y = rr.uniform(0, w), rr.uniform(0, h)
        if not open_floor[min(h - 1, int(y)), min(w - 1, int(x))]:
            continue
        t = rr.random()
        if t < 0.5:
            r = rr.uniform(5, 10)
            ground_shadow(cv, x + r * 0.5, y + r * 0.5, r * 1.1, r * 0.7, by=-1.4)
            canopy(cv, x, y, r, r * 0.85, seed + 500 + k, ramp=rr.choice(["dark_leaf", "oak", "pine"]), leaf=2.0, sparkle=0.4, clump=r * 0.6, tone=rr.uniform(-0.3, 0.6))
        elif t < 0.85:
            fern(cv, x, y, rr.uniform(9, 13), seed + 600 + k, ramp=rr.choice(["oak", "birch"]))
        else:
            r = rr.uniform(3, 5)
            ground_shadow(cv, x + 2, y + 2, r * 1.3, r * 0.7)
            stone(cv, cv.ellipse(x, y, r * 1.3, r), seed + 700 + k, moss=0.8)
    log(cv, 300, 232, 360, 214, 4.6, seed + 7)
    for k in range(12):
        x, y = int(rr.uniform(0, w)), int(rr.uniform(0, h))
        if open_floor[min(h - 1, y), min(w - 1, x)]:
            mushroom(cv, x, y)
    for i, (x, y, r, kind) in enumerate(trees):
        ground_shadow(cv, x + r * 0.45, y + r * 0.55, r * 1.05, r * 0.8, by=-2.2)
    for i, (x, y, r, kind) in enumerate(trees):
        canopy(cv, x, y - r * 0.2, r, r * 0.88, seed + 300 + i, ramp=kind, sparkle=0.6, leaf=2.6, tone=rr.uniform(-0.8, 0.3))
    for k in range(8):
        a = rr.uniform(0, 2 * math.pi)
        fern(cv, gx + math.cos(a) * gr * 0.97, gy + math.sin(a) * gr * 0.92, 11, seed + 90 + k)
    sunlight(cv, gx, gy, gr, seed)
    info = {"glade": (gx, gy, gr), "slots": slots, "path": route}
    return (cv, info) if canvas else cv.render()


if __name__ == "__main__":
    from canvas import save, up

    save(sys.argv[1] if len(sys.argv) > 1 else "/tmp/woods.png", up(draw(), 4))
