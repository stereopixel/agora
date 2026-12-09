"""Map pieces the expansions put on the board at runtime: rubble on a closed path (the Mountain), the
tower on the Pass, the ferry (the Lake) and the Duchy's Burrow, the clearing under the map.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from build import FRONT, ROOF_L, SIDE, courses, face, planks, shingles
from buildings import RAMPS, beam, log_end
from canvas import Canvas
from figure import part
from nature import ground_shadow, moss_on, stone


def cv_(w, h):
    return Canvas(w, h, RAMPS)


def rubble():
    """A rockfall blocking a path: fresh pale boulders heaped high, dust and scree round them, a snapped
    trunk across the top. Unlike the mossy boulders in the woods, it is new, so it reads as blocking."""
    cv = cv_(66, 42)
    rr = np.random.default_rng(161)
    ground_shadow(cv, 36, 35, 30, 8, by=-2.2)
    dust = cv.ellipse(33, 35, 31, 6.5)
    cv.fill(dust, "thatch", light=np.clip(0.6 - np.abs(cv.yy - 35) / 10, 0.2, 0.7), lo=2.4, hi=5.0, dither=0.7)
    rocks = [(14, 30, 8.5), (31, 23, 11.5), (49, 29, 9), (23, 35, 6), (40, 36, 6), (58, 35, 4.5), (6, 35, 4.2), (33, 33, 5)]
    for k, (x, y, r) in enumerate(sorted(rocks, key=lambda t: t[1])):
        stone(cv, cv.ellipse(x, y, r * 1.15, r * 0.85), 162 + k, radius=r, crack=0.8, moss=0.0, lo=2.2, hi=6.4)
    for _ in range(40):
        x, y = rr.uniform(4, 62), rr.uniform(33, 40)
        cv.put(int(x), int(y), "stone", rr.uniform(3, 6))
    trunk = cv.capsule(6, 15, 44, 9, 2.4, 1.8)
    part(cv, trunk, "bark", lo=1.0, hi=4.8, radius=2)
    log_end(cv, 44, 9, 1.8)
    for x0, y0, x1, y1 in ((6, 15, 2, 12), (6, 15, 3, 18), (18, 13, 20, 7), (30, 11, 27, 5)):
        cv.fill(cv.line_mask([(x0, y0), (x1, y1)], 0.6), "bark", tone=2.6, new_obj=False)
    return cv


def tower():
    """The tower on the Pass: a round stone watchtower, a roof of seat-less slate, a lit slit."""
    cv = cv_(34, 58)
    ground_shadow(cv, 19, 54, 15, 4)
    body = cv.rect(7, 16, 27, 55)
    part(cv, body, "stone", lo=1.4, hi=6.0, light=cv.cylinder(body, 15, 10))
    courses(cv, body, bw=5, bh=4, seed=171)
    for x in range(6, 28, 5):
        m = cv.rect(x, 11, x + 3, 17)
        part(cv, m, "stone", lo=2.0, hi=6.2, light=cv.cylinder(m, x + 1.5, 2))
    roof = cv.poly([(4, 12), (17, -1), (30, 12)])
    face(cv, roof, "iron", ROOF_L, lo=1.6, hi=5.0, seed=172)
    shingles(cv, roof, w=3, h=2, seed=173)
    cv.fill(cv.rect(15, 24, 18, 31), "gold", light=np.clip(1 - np.hypot(cv.xx - 16.5, cv.yy - 27.5) / 4, 0, 1), lo=2.4, hi=6.2, new_obj=False)
    door = cv.poly([(12, 55), (12, 45), (16, 41), (20, 45), (20, 55)])
    face(cv, door, "wood", FRONT, lo=1.2, hi=3.6, seed=174)
    moss_on(cv, body, 175, amount=0.5)
    return cv


def ferry():
    """The Ferry: a raft of lashed logs with a pole and a lantern, moored."""
    cv = cv_(40, 24)
    water = cv.ellipse(20, 18, 19, 5)
    cv.fill(water, "water", light=np.clip(0.7 - np.abs(cv.yy - 18) / 6, 0.1, 0.9), lo=1.6, hi=5.0, dither=0.6)
    for k in range(5):
        y = 11 + k * 2.4
        log = cv.capsule(5, y, 34, y, 1.4)
        part(cv, log, "bark", lo=1.0, hi=4.8, radius=1.2)
        log_end(cv, 34, y, 1.4)
    for x in (10, 28):
        beam(cv, [(x, 10), (x, 22)], 0.45)
    pole = cv.line_mask([(26, 1), (14, 21)], 0.6)
    part(cv, pole, "wood", lo=1.5, hi=5.0, line=False, light=np.where(pole, 0.55, 0).astype(np.float32))
    lamp = cv.rect(7, 5, 10, 9)
    cv.fill(lamp, "gold", light=np.clip(1 - np.hypot(cv.xx - 8.5, cv.yy - 7) / 2.5, 0, 1), lo=3.4, hi=6.4)
    beam(cv, [(8.5, 9), (8.5, 12)], 0.4)
    return cv


def burrow():
    """The Burrow: a great dug-out hollow under a grassy lip, root-hung walls, timbered tunnel mouths,
    lanterns pooling warm light on a dark floor."""
    from nature import grass

    w, h = 150, 110
    cv = Canvas(w, h, {**RAMPS, **{}})
    outer = cv.ellipse(75, 58, 72, 50)
    lip = outer & ~cv.ellipse(75, 60, 66, 44)
    grass(cv, lip, 182, ramp="grass", tufts=0.2, flowers=0.0, base=np.clip(0.7 - (cv.yy - 8) / 140, 0.2, 0.8), patch=0.4)
    wall = cv.ellipse(75, 60, 66, 44) & ~cv.ellipse(75, 66, 56, 34)
    part(cv, wall, "earth", lo=0.8, hi=4.0, radius=30)
    cv.shift(wall & (cv.yy > 66), -1.0)
    floor = cv.ellipse(75, 66, 56, 34)
    depth = np.clip(1 - np.hypot((cv.xx - 75) / 56, (cv.yy - 66) / 34), 0, 1)
    cv.fill(floor, "earth", light=0.08 + depth * 0.22, lo=0.3, hi=2.6, dither=0.6, new_obj=False)
    rr = np.random.default_rng(181)
    for k in range(16):
        x = rr.uniform(22, 128)
        top = 60 - math.sqrt(max(0.0, 1 - ((x - 75) / 66) ** 2)) * 44 + 2
        pts = [(x, top)]
        for j in range(4):
            pts.append((pts[-1][0] + rr.uniform(-1.5, 1.5), pts[-1][1] + rr.uniform(2.5, 5)))
        cv.fill(cv.line_mask(pts, 0.5), "bark", tone=1.6 + (k % 3) * 0.6, new_obj=False)
    for a in (-2.3, -1.57, -0.85, 3.0, 0.15):
        x, y = 75 + math.cos(a) * 60, 62 + math.sin(a) * 38
        frame = cv.ellipse(x, y, 8.5, 7) & (cv.yy < y + 5)
        cv.fill(frame, "timber", tone=2.2, new_obj=False)
        mouth = cv.ellipse(x, y + 0.5, 6.5, 5.5) & (cv.yy < y + 5)
        cv.fill(mouth, "ink", light=np.clip((cv.yy - y + 5) / 10, 0, 1), lo=0, hi=1.4, new_obj=False)
    for x, y in ((40, 74), (110, 76), (75, 92), (75, 52)):
        pool = np.clip(1 - np.hypot((cv.xx - x) / 1.5, cv.yy - y - 3) / 16, 0, 1)
        cv.shift(floor & (pool > 0), pool * 2.6, dither=0.8)
        beam(cv, [(x, y + 2), (x, y - 8)], 0.6)
        lamp = cv.rect(x - 2, y - 13, x + 2, y - 8)
        cv.fill(lamp, "gold", light=np.clip(1 - np.hypot(cv.xx - x, cv.yy - y + 10.5) / 3, 0, 1), lo=3.4, hi=6.6, new_obj=False)
    for k in range(7):
        r = rr.uniform(2, 3.5)
        stone(cv, cv.ellipse(rr.uniform(30, 120), rr.uniform(70, 94), r * 1.2, r * 0.8), 190 + k, radius=r)
    return cv


SPRITES = {"rubble": rubble, "tower": tower, "ferry": ferry, "burrow": burrow}


def render(name):
    return SPRITES[name]().render(outline="outer")


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render(n) for n in SPRITES], zoom=4, bg="#3d5a2e"))
