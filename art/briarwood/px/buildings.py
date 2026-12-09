"""Briarwood buildings at full resolution (about 48-52 px), built from lit faces plus hand details.

Seen at the board's 3/4 slant: front face toward the viewer, side face turned right into shadow, roofs lit from the
upper left. Roofs and pennants use the seat `cloth` ramp so ownership reads at a glance.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))

import numpy as np

from build import FRONT, ROOF_L, ROOF_R, SIDE, courses, face, planks, shingles
from canvas import Canvas
from color import ramp
from figure import part
from nature import moss_on, stone
from publish import render_seated

RAMPS = {
    "leather": ramp("#6a4428", 7, lo=0.14, hi=0.75, shift=0.3),
    "timber": ramp("#5a3a24", 7, lo=0.12, hi=0.62, shift=0.3),
    "ivy": ramp("#3f7a30", 7, lo=0.16, hi=0.86, shift=0.32),
}


def canvas(w, h):
    return Canvas(w, h, RAMPS)


def beam(cv, pts, r=0.8):
    m = cv.line_mask(pts, r)
    cv.fill(m, "timber", light=cv.plane(m, FRONT), lo=1.2, hi=4.2, new_obj=False)
    lit = m & ~np.roll(m, 1, 0)
    cv.shift(lit, 0.8)
    return m


def window(cv, x, y, w=5, h=5):
    frame = cv.rect(x - 1, y - 1, x + w + 1, y + h + 1)
    cv.fill(frame, "timber", tone=1.5, new_obj=False)
    glass = cv.rect(x, y, x + w, y + h)
    glow = np.clip(1 - np.hypot(cv.xx - x - w * 0.4, cv.yy - y - h * 0.6) / (w * 0.9), 0, 1)
    cv.fill(glass, "gold", light=glow, lo=2.0, hi=5.6, dither=0.6, new_obj=False)
    cv.fill(cv.rect(x + w // 2, y, x + w // 2 + 1, y + h), "timber", tone=1, new_obj=False)
    cv.fill(cv.rect(x, y + h // 2, x + w, y + h // 2 + 1), "timber", tone=1, new_obj=False)
    cv.fill(cv.rect(x - 1, y + h + 1, x + w + 1, y + h + 2), "wood", tone=5, new_obj=False)


def log_end(cv, x, y, r):
    m = cv.circle(x, y, r)
    part(cv, m, "bark", lo=1.0, hi=4.0, radius=r * 0.6)
    inner = cv.circle(x - 0.2, y - 0.2, r - 0.9)
    cv.fill(inner, "wood", light=cv.dome(inner, radius=r), lo=4.2, hi=6.6, new_obj=False)
    ring = inner & (np.abs(np.hypot(cv.xx - x, cv.yy - y) - r * 0.5) < 0.5)
    cv.shift(ring, -1.2)
    cv.put(int(x), int(y), "wood", 3)


def sawmill():
    cv = canvas(56, 52)
    # stone footing
    foot_f = cv.rect(6, 41, 37, 46)
    foot_s = cv.poly([(37, 41), (47, 36), (47, 41), (37, 46)])
    face(cv, foot_f, "stone", FRONT, lo=2.2, hi=5.8, seed=1)
    courses(cv, foot_f, bw=5, bh=3, seed=2)
    face(cv, foot_s, "stone", SIDE, lo=1.0, hi=3.4, seed=3)
    courses(cv, foot_s, bw=4, bh=3, seed=4)
    # walls
    front = cv.rect(7, 24, 37, 41)
    side = cv.poly([(37, 24), (47, 19), (47, 36), (37, 41)])
    face(cv, front, "wood", FRONT, lo=2.6, hi=5.6, seed=5)
    planks(cv, front, every=3, seed=6)
    face(cv, side, "wood", SIDE, lo=1.2, hi=3.6, seed=7)
    planks(cv, side, every=3, horizontal=False, seed=8)
    for pts in ([(7, 24), (7, 41)], [(36.5, 24), (36.5, 41)], [(7, 24.5), (37, 24.5)], [(7, 32), (37, 32)], [(8, 40), (17, 33)], [(27, 33), (36, 40)]):
        beam(cv, pts)
    beam(cv, [(47, 19), (47, 36)], 0.7)
    # doorway (open, lamplit) and window
    door = cv.poly([(17, 41), (17, 33), (19, 31), (23, 31), (25, 33), (25, 41)])
    cv.fill(door, "timber", tone=0.3, new_obj=False)
    inside = cv.poly([(18, 41), (18, 34), (19.5, 32.5), (22.5, 32.5), (24, 34), (24, 41)])
    cv.fill(inside, "gold", light=np.clip(1 - (cv.yy - 34) / 9, 0, 1) * 0.4 + 0.1, lo=0.8, hi=3.2, dither=0.8, new_obj=False)
    window(cv, 28, 26, 5, 4)
    window(cv, 10, 26, 5, 4)
    # roof
    gable = cv.poly([(7, 24.5), (22, 8.5), (37, 24.5)])
    face(cv, gable, "wood", FRONT, lo=2.4, hi=5.2, seed=9)
    planks(cv, gable, every=3, horizontal=False, seed=10)
    roof_s = cv.poly([(22, 6), (32, 0.5), (52, 20.5), (40, 26)])
    face(cv, roof_s, "cloth", ROOF_R, lo=2.4, hi=5.6, seed=11, noise=0.3)
    shingles(cv, roof_s, w=4, h=3, seed=12)
    eave = cv.line_mask([(3, 26.5), (22, 6), (40, 26)], 1.3)
    face(cv, eave, "cloth", ROOF_L, lo=2.0, hi=5.0, seed=13, noise=0.2)
    cv.shift(eave & cv.line_mask([(3, 27.5), (22, 7.5), (40, 27.5)], 0.5), -1.6)
    beam(cv, [(22, 6), (32, 0.5)], 0.8)
    # gable vent
    cv.fill(cv.poly([(19, 19), (21, 16), (23, 19)]), "timber", tone=0.4, new_obj=False)
    # chimney with smoke
    ch = cv.rect(38, 4, 42, 13)
    face(cv, ch, "stone", FRONT, lo=2.0, hi=5.0, seed=13)
    courses(cv, ch, bw=3, bh=2, seed=14)
    for k, (x, y) in enumerate([(40, 2), (41, 0), (39, 1)]):
        cv.put(x, y, "stone", 6 - k * 0.5)
    # the big saw biting a log on a sawhorse, at the side
    for x in (44, 52):
        beam(cv, [(x, 42), (x + 2, 49)], 0.6)
        beam(cv, [(x + 2, 42), (x, 49)], 0.6)
    log = cv.capsule(41, 41, 55, 40, 2.4)
    part(cv, log, "bark", lo=1.0, hi=4.6, radius=2)
    blade = cv.circle(49, 36.5, 5.2)
    part(cv, blade, "iron", lo=2.0, hi=6.2, radius=4)
    yy, xx = cv.yy, cv.xx
    ang = np.arctan2(yy - 36.5, xx - 49)
    teeth = blade & (np.hypot(xx - 49, yy - 36.5) > 4.2) & ((np.floor(ang / (math.pi / 8)) % 2) == 0)
    cv.shift(teeth, -1.6)
    part(cv, cv.circle(49, 36.5, 1.2), "timber", lo=1, hi=3)
    shine = cv.line_mask([(46, 34), (48, 33)], 0.4) & blade
    cv.shift(shine, 1.4)
    # sawdust and a log stack in front
    for k in range(18):
        r = np.random.default_rng(k)
        cv.put(int(44 + r.integers(0, 10)), int(49 + r.integers(0, 3)), "thatch", 4 + r.random() * 2)
    for x, y, r in ((5, 47.5, 2.6), (10.4, 47.5, 2.6), (15.8, 47.5, 2.6), (7.7, 43.2, 2.6), (13.1, 43.2, 2.6)):
        log_end(cv, x, y, r)
    return cv


def roost():
    cv = canvas(50, 56)
    # four stilts with cross bracing
    for x in (12, 21, 30, 38):
        post = cv.rect(x, 26, x + 3, 53)
        part(cv, post, "wood", lo=1.2, hi=4.8, light=cv.cylinder(post, x + 1.5, 1.6))
    for pts in ([(14, 50), (31, 30)], [(31, 50), (14, 30)], [(23, 50), (40, 30)]):
        beam(cv, pts, 0.7)
    # ladder
    for x in (6, 10):
        beam(cv, [(x, 53), (x + 4, 29)], 0.6)
    for k in range(6):
        y = 50 - k * 4
        beam(cv, [(6 + (53 - y) / 6, y), (10 + (53 - y) / 6, y)], 0.5)
    # deck
    deck = cv.poly([(4, 24), (46, 24), (43, 30), (7, 30)])
    face(cv, deck, "wood", FRONT, lo=2.6, hi=5.6, seed=21)
    planks(cv, deck, every=3, horizontal=False, seed=22)
    lip = cv.rect(5, 29, 45, 31)
    cv.fill(lip & deck | lip & cv.poly([(5, 29), (45, 29), (44, 31), (6, 31)]), "timber", tone=1.4, new_obj=False)
    # woven nest
    nest = cv.ellipse(25, 20, 18, 7.5)
    part(cv, nest, "thatch", lo=1.0, hi=6.0, radius=6)
    yy, xx = cv.yy.astype(int), cv.xx.astype(int)
    cv.shift(nest & (((xx + yy * 3) % 5) == 0), -1.5)
    cv.shift(nest & (((xx - yy * 3) % 6) == 0), 0.9)
    twigs = [(8, 18, 3, 15), (42, 19, 47, 16), (12, 25, 7, 27), (38, 25, 44, 27), (20, 13, 18, 10)]
    for x0, y0, x1, y1 in twigs:
        cv.fill(cv.line_mask([(x0, y0), (x1, y1)], 0.45), "thatch", tone=2, new_obj=False)
    hollow = cv.ellipse(25, 17.5, 12, 3.6)
    cv.fill(hollow, "thatch", light=np.clip((cv.yy - 14) / 7, 0, 1), lo=0.6, hi=2.6, dither=0.6, new_obj=False)
    # feathers resting in the nest
    for (x, y) in ((20, 17), (29, 18)):
        cv.fill(cv.capsule(x, y, x + 4, y - 1, 0.9), "feather", tone=5, new_obj=False)
        cv.put(x + 4, y - 1, "feather", 6)
    # pennant pole with seat cloth
    pole = cv.rect(40, 0, 42, 20)
    part(cv, pole, "wood", lo=1.5, hi=5, light=cv.cylinder(pole, 41, 1.2))
    flag = cv.poly([(42, 1), (50, 3.5), (47, 5.5), (50, 8), (42, 9)])
    face(cv, flag, "cloth", FRONT, lo=2.6, hi=5.8, seed=23)
    cv.shift(cv.line_mask([(43, 4), (47, 4.5)], 0.4) & flag, 1.0)
    return cv


def ruin():
    cv = canvas(56, 46)
    left = cv.poly([(6, 43), (6, 14), (9, 9), (15, 7), (16, 43)])
    right = cv.poly([(34, 43), (34, 19), (37, 15), (43, 16), (44, 43)])
    arch = cv.poly([(14, 12), (19, 6), (27, 4), (33, 7), (36, 12), (36, 18), (31, 14), (25, 12), (19, 14), (16, 18)])
    stub = cv.poly([(44, 43), (44, 30), (48, 28), (52, 30), (52, 43)])
    for k, m in enumerate([left, right, stub]):
        face(cv, m, "stone", FRONT, lo=2.2, hi=6.4, seed=30 + k, noise=0.5)
        courses(cv, m, bw=5, bh=4, seed=31 + k)
        cv.shift(m & (cv.xx > cv.xx[m].max() - 2) if m.any() else m, -1.2)
    face(cv, arch & ~left & ~right, "stone", ROOF_L, lo=2.6, hi=6.6, seed=34)
    courses(cv, arch & ~left & ~right, bw=4, bh=4, seed=35)
    dark = cv.poly([(16, 43), (16, 18), (19, 14), (25, 12), (31, 14), (34, 18), (34, 43)])
    cv.fill(dark & ~left & ~right, "stone", light=np.clip((cv.yy - 14) / 40, 0, 1), lo=0.3, hi=1.6, dither=0.7, new_obj=False)
    rr = np.random.default_rng(5)
    for k, (x, y, r) in enumerate([(22, 42, 3.4), (28, 43, 2.6), (47, 42, 2.2), (3, 43, 2.4), (12, 44, 2.0), (39, 44, 2.8)]):
        stone(cv, cv.ellipse(x, y, r * 1.25, r), 40 + k, radius=r, crack=0.3)
    moss_on(cv, left | right | arch | stub, 33, amount=0.9)
    # ivy trailing down the left pillar and over the arch
    for pts in ([(9, 10), (8, 18), (10, 25), (8, 32), (9, 40)], [(27, 5), (29, 9), (28, 13)], [(38, 16), (40, 22), (39, 28)]):
        cv.fill(cv.line_mask(pts, 0.4), "ivy", tone=1.5, new_obj=False)
        for x, y in pts:
            for dx, dy in ((-1, 0), (1, 1), (0, -1)):
                leaf = cv.circle(x + dx * 1.5, y + dy * 1.5, 1.2)
                cv.fill(leaf, "ivy", light=cv.dome(leaf, radius=1.2), lo=2.5, hi=5.8, new_obj=False)
    return cv


def workshop():
    """The Marquise's workshop: an open-fronted shed with a forge glowing at its side, an anvil on a
    stump in front and tools hung on the back wall; its lean-to roof in seat cloth."""
    cv = canvas(52, 48)
    # stone footing and floor
    foot = cv.rect(4, 40, 38, 45)
    face(cv, foot, "stone", FRONT, lo=2.2, hi=5.6, seed=51)
    courses(cv, foot, bw=5, bh=3, seed=52)
    side_foot = cv.poly([(38, 40), (46, 35), (46, 40), (38, 45)])
    face(cv, side_foot, "stone", SIDE, lo=1.0, hi=3.2, seed=53)
    # back wall (seen through the open front), in shade, with tools hung on it
    back = cv.rect(6, 18, 38, 40)
    face(cv, back, "wood", FRONT, lo=1.0, hi=2.8, seed=54)
    planks(cv, back, every=3, horizontal=False, seed=55)
    for x, h in ((11, 9), (15, 7), (31, 8)):
        cv.fill(cv.rect(x, 22, x + 1, 22 + h), "timber", tone=2.5, new_obj=False)
    cv.fill(cv.rect(9, 21, 14, 23), "iron", tone=3.5, new_obj=False)  # hammer head
    cv.fill(cv.poly([(29, 22), (35, 22), (35, 25), (29, 23)]), "iron", tone=4.2, new_obj=False)  # saw
    cv.fill(cv.line_mask([(29.5, 24.5), (34.5, 24.5)], 0.3), "iron", tone=1.5, new_obj=False)
    # workbench
    bench = cv.rect(20, 31, 36, 34)
    face(cv, bench, "wood", FRONT, lo=2.4, hi=5.4, seed=56)
    for x in (21, 34):
        beam(cv, [(x, 34), (x, 40)], 0.6)
    cv.fill(cv.rect(23, 29, 28, 31), "iron", tone=3.0, new_obj=False)
    # side wall into shade
    side = cv.poly([(38, 18), (46, 13), (46, 35), (38, 40)])
    face(cv, side, "wood", SIDE, lo=1.2, hi=3.4, seed=57)
    planks(cv, side, every=3, horizontal=False, seed=58)
    # posts at the open front
    for x in (5, 37):
        post = cv.rect(x, 17, x + 2, 41)
        part(cv, post, "wood", lo=1.6, hi=5.0, light=cv.cylinder(post, x + 1, 1.2))
    # lean-to roof in seat cloth, sloping back
    roof = cv.poly([(1, 19), (6, 9), (42, 3), (50, 12), (40, 19)])
    face(cv, roof, "cloth", ROOF_L, lo=2.4, hi=5.6, seed=59, noise=0.3)
    shingles(cv, roof, w=4, h=3, seed=60)
    eave = cv.line_mask([(1, 19.5), (40, 19.5)], 0.9)
    cv.fill(eave, "timber", tone=1.6, new_obj=False)
    cv.shift(cv.line_mask([(6, 9.5), (42, 3.5)], 0.5) & roof, 1.0)
    # forge at the side: a stone hearth with coals and a chimney
    hearth = cv.rect(40, 30, 50, 42)
    face(cv, hearth, "stone", FRONT, lo=1.8, hi=5.0, seed=61)
    courses(cv, hearth, bw=4, bh=3, seed=62)
    mouth = cv.rect(42, 34, 48, 39)
    glow = np.clip(1 - np.hypot(cv.xx - 45, cv.yy - 38) / 5, 0, 1)
    cv.fill(mouth, "gold", light=glow, lo=2.5, hi=6.4, dither=0.7, new_obj=False)
    for x in (43, 45, 47):
        cv.put(x, 38, "flower_red", 3)
    flue = cv.rect(43, 18, 47, 30)
    face(cv, flue, "stone", FRONT, lo=1.8, hi=4.6, seed=63)
    courses(cv, flue, bw=3, bh=3, seed=64)
    for k, (x, y) in enumerate([(45, 16), (46, 14), (44, 13), (45, 11)]):
        cv.put(x, y, "stone", 6.3 - k * 0.5)
    # anvil on a stump in front
    stump = cv.rect(12, 40, 19, 46)
    part(cv, stump, "bark", lo=1.0, hi=4.4, light=cv.cylinder(stump, 15.5, 3.5))
    cv.fill(cv.ellipse(15.5, 40, 3.5, 1.2), "wood", tone=5, new_obj=False)
    anvil = cv.poly([(9, 35), (22, 35), (20, 37), (17, 37), (17, 39), (14, 39), (14, 37), (11, 37)])
    part(cv, anvil, "iron", lo=1.4, hi=5.8, radius=2)
    cv.shift(cv.line_mask([(10, 35), (21, 35)], 0.4) & anvil, 1.5)
    return cv


def lodge():
    """The Marquise's lodge, where warriors are recruited: a longhouse of round logs with a seat-cloth
    roof, a banner over its door and a rack of spears beside it."""
    cv = canvas(52, 50)
    # log walls: front (gable end) lit, long side into shade
    front = cv.rect(6, 24, 26, 46)
    side = cv.poly([(26, 24), (46, 17), (46, 39), (26, 46)])
    yy = cv.yy.astype(int)
    for m, normal, lo, hi, every in ((front, FRONT, 2.0, 5.6, 3), (side, SIDE, 0.9, 3.4, 3)):
        face(cv, m, "bark", normal, lo=lo, hi=hi, seed=71)
        seam = m & ((yy % every) == 0)
        cv.shift(seam, -1.3)
        cv.shift(m & ((yy % every) == 1), 0.5)
    # log ends at the corners
    for y in range(25, 46, 3):
        log_end(cv, 5.5, y + 0.5, 1.6)
        log_end(cv, 26.5, y + 0.5, 1.6)
    # gable and roof in seat cloth
    gable = cv.poly([(6, 24.5), (16, 12), (26, 24.5)])
    face(cv, gable, "wood", FRONT, lo=2.2, hi=5.0, seed=72)
    planks(cv, gable, every=3, horizontal=False, seed=73)
    roof = cv.poly([(16, 9.5), (37, 3), (50, 19), (27, 26)])
    face(cv, roof, "cloth", ROOF_R, lo=2.2, hi=5.6, seed=74, noise=0.3)
    shingles(cv, roof, w=4, h=3, seed=75)
    eave = cv.line_mask([(3, 26.5), (16, 9.5), (28, 26.5)], 1.3)
    face(cv, eave, "cloth", ROOF_L, lo=2.0, hi=5.0, seed=76, noise=0.2)
    cv.shift(eave & cv.line_mask([(3, 27.5), (16, 11), (28, 27.5)], 0.5), -1.6)
    beam(cv, [(16, 9.5), (37, 3)], 0.8)
    # door with a cloth banner over it
    door = cv.poly([(12, 46), (12, 35), (14, 33), (18, 33), (20, 35), (20, 46)])
    face(cv, door, "timber", FRONT, lo=1.0, hi=2.6, seed=77)
    cv.fill(cv.rect(15.5, 34, 16.5, 46), "timber", tone=0.5, new_obj=False)
    cv.put(18, 40, "iron", 5)
    banner = cv.poly([(11, 26), (21, 26), (21, 31), (16, 33), (11, 31)])
    face(cv, banner, "cloth", FRONT, lo=2.8, hi=5.8, seed=78)
    cv.fill(cv.line_mask([(11, 26), (21, 26)], 0.5), "timber", tone=1.8, new_obj=False)
    cv.fill(cv.circle(16, 29, 1.2), "cream", tone=5, new_obj=False)
    # a small window on the long side
    window(cv, 35, 27, 4, 4)
    # spear rack in front of the long side
    for x in (29, 33, 37, 41):
        spear_tip = cv.poly([(x, 31), (x + 1, 28), (x + 2, 31)])
        cv.fill(spear_tip, "iron", tone=5, new_obj=False)
        beam(cv, [(x + 1, 31), (x + 1, 47)], 0.45)
    rack = cv.rect(28, 42, 44, 44)
    face(cv, rack, "wood", FRONT, lo=2.0, hi=5.0, seed=79)
    return cv


def den():
    """The Alliance's den: an earth mound grown over with grass, a round door with a lamp, and a
    banner on a pole in seat cloth. (Its suit is shown beside it on the board.)"""
    cv = canvas(48, 40)
    mound = cv.ellipse(23, 30, 21, 13) & (cv.yy < 38)
    part(cv, mound, "earth", lo=1.4, hi=5.2, radius=11)
    top = mound & (cv.yy < 30 - 6 + (np.abs(cv.xx - 23) / 3)) & (cv.yy < 27)
    cv.fill(top, "grass", light=cv.dome(mound, radius=11), lo=2.0, hi=6.2, dither=0.5, new_obj=False)
    rr = np.random.default_rng(81)
    edge = top & ~np.roll(top, -1, 0)
    ys, xs = np.nonzero(edge)
    for y, x in zip(ys, xs):
        if rr.random() < 0.5:
            cv.put(x, y + 1, "grass", 3 + rr.random() * 2)
    for k in range(10):
        stone(cv, cv.ellipse(6 + k * 3.8 + rr.uniform(-1, 1), 36 + rr.uniform(-1, 1), 1.8, 1.2), 82 + k, radius=1.5)
    # round door in a timber frame
    frame = cv.circle(23, 30, 7.4) & (cv.yy < 38)
    cv.fill(frame, "timber", tone=1.6, new_obj=False)
    door = cv.circle(23, 30, 6) & (cv.yy < 38)
    face(cv, door, "wood", FRONT, lo=1.6, hi=4.4, seed=83)
    planks(cv, door, every=3, horizontal=False, seed=84)
    cv.put(26, 31, "gold", 5.5)
    # lamp on a hook
    cv.fill(cv.line_mask([(32, 22), (34, 22), (34, 24)], 0.35), "iron", tone=2, new_obj=False)
    lamp = cv.rect(33, 24, 36, 28)
    cv.fill(lamp, "gold", light=np.clip(1 - np.hypot(cv.xx - 34.5, cv.yy - 26) / 2.5, 0, 1), lo=3.5, hi=6.4, new_obj=False)
    # banner pole
    pole = cv.rect(6, 4, 8, 32)
    part(cv, pole, "wood", lo=1.5, hi=5.0, light=cv.cylinder(pole, 7, 1.2))
    flag = cv.poly([(8, 5), (18, 5), (15, 9), (18, 13), (8, 13)])
    face(cv, flag, "cloth", FRONT, lo=2.6, hi=5.8, seed=85)
    cv.shift(cv.line_mask([(9, 7), (14, 7)], 0.4) & flag, 1.0)
    return cv


SPRITES = {"sawmill": sawmill, "workshop": workshop, "lodge": lodge, "roost": roost, "den": den, "ruin": ruin}


def render(name, seat=None):
    return render_seated(SPRITES, name, seat)


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render("sawmill", "#d55e00"), render("roost", "#2f8fcc"), render("ruin")], zoom=7, bg="#3d5a2e"))
