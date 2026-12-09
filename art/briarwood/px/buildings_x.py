"""The expansion factions' buildings and tokens, drawn like `buildings.py` (seat cloth shows the owner):
the Lizard Cult's garden, the Riverfolk Company's trade post, the Underground Duchy's citadel, market and
tunnel, the Corvid Conspiracy's plot (always shown face down: its kind is never in the art).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from build import FRONT, ROOF_L, ROOF_R, SIDE, courses, face, planks, shingles
from buildings import RAMPS, beam, canvas, window
from canvas import Canvas
from color import ramp
from figure import part
from nature import canopy, moss_on, stone
from publish import render_seated

X_RAMPS = {
    **RAMPS,
    "sand": ramp("#c8b080", 7, lo=0.3, hi=0.95, shift=0.25),
    "lily": ramp("#e8a0c0", 5, lo=0.45, hi=0.95, shift=0.2),
}


def xcanvas(w, h):
    return Canvas(w, h, X_RAMPS)


def garden():
    """A Cult garden: a raised stone ring of raked sand, a standing stone carved with a sun, ferns and
    blossoms round it, a cloth prayer banner."""
    cv = xcanvas(50, 40)
    ring = cv.ellipse(25, 28, 22, 10)
    inner = cv.ellipse(25, 27.5, 18, 7.5)
    face(cv, ring & ~inner, "stone", FRONT, lo=2.0, hi=5.6, seed=101, noise=0.5)
    courses(cv, ring & ~inner, bw=4, bh=3, seed=102)
    cv.fill(inner, "sand", light=np.clip(0.8 - (cv.yy - 22) / 14, 0.2, 0.9), lo=2.6, hi=5.6, dither=0.4, new_obj=False)
    yy = cv.yy.astype(int)
    cv.shift(inner & ((yy % 2) == 0) & (np.abs(cv.xx - 25) > 5), -0.8)  # raked lines
    # standing stone with a carved sun
    st = cv.poly([(20, 28), (20, 9), (23, 5), (28, 6), (30, 10), (30, 28)])
    face(cv, st, "stone", FRONT, lo=2.2, hi=6.4, seed=103, noise=0.4)
    cv.shift(st & (cv.xx > 28), -1.4)
    sun = cv.circle(25, 14, 2.2)
    cv.fill(sun, "gold", tone=4.6, new_obj=False)
    for dx, dy in ((0, -4), (0, 4), (-4, 0), (4, 0), (-3, -3), (3, 3), (3, -3), (-3, 3)):
        cv.put(25 + dx, 14 + dy, "gold", 3.6)
    moss_on(cv, st, 104, amount=0.6)
    # ferns and blossoms at the rim
    for k, (x, y) in enumerate(((6, 26), (44, 27), (12, 33), (38, 34))):
        canopy(cv, x, y, 4.2, 3.2, 105 + k, ramp="leaf", leaf=1.6, sparkle=0.5)
        cv.put(x - 1, y - 1, "lily", 4)
        cv.put(x + 1, y, "lily", 3)
    # prayer banner on a pole
    pole = cv.rect(36, 2, 38, 24)
    part(cv, pole, "wood", lo=1.5, hi=5.0, light=cv.cylinder(pole, 37, 1.2))
    flag = cv.poly([(38, 3), (46, 3), (46, 12), (42, 10), (38, 12)])
    face(cv, flag, "cloth", FRONT, lo=2.6, hi=5.8, seed=106)
    return cv


def trade_post():
    """A Company trade post: a riverside stall on a jetty, crates and a barrel, an awning in seat cloth."""
    cv = canvas(48, 44)
    deck = cv.poly([(2, 36), (40, 36), (46, 32), (46, 36), (40, 41), (2, 41)])
    face(cv, deck, "wood", FRONT, lo=2.2, hi=5.2, seed=111)
    planks(cv, deck, every=3, horizontal=False, seed=112)
    for x in (5, 20, 36):
        beam(cv, [(x, 41), (x, 44)], 0.8)
    # the stall: a counter and a back wall
    back = cv.rect(8, 18, 38, 30)
    face(cv, back, "wood", FRONT, lo=1.2, hi=3.0, seed=113)
    planks(cv, back, every=3, horizontal=False, seed=114)
    counter = cv.rect(7, 29, 39, 36)
    face(cv, counter, "wood", FRONT, lo=2.4, hi=5.4, seed=115)
    planks(cv, counter, every=3, seed=116)
    for x in (7, 38):
        post = cv.rect(x, 12, x + 2, 36)
        part(cv, post, "wood", lo=1.6, hi=5.0, light=cv.cylinder(post, x + 1, 1.2))
    # goods on the counter: coins, a jar, a bolt of cloth
    for x in (12, 14, 13):
        cv.put(x, 28, "gold", 5.5)
    cv.put(13, 27, "gold", 6.4)
    jar = cv.ellipse(20, 26, 2.4, 3)
    part(cv, jar, "roof", lo=1.4, hi=5.0, radius=2)
    bolt = cv.capsule(27, 27, 34, 27, 1.8)
    part(cv, bolt, "cream", lo=2.0, hi=5.6, radius=1.6)
    # striped awning in seat cloth
    awning = cv.poly([(3, 18), (8, 10), (40, 10), (45, 18)])
    face(cv, awning, "cloth", ROOF_L, lo=2.4, hi=5.8, seed=117, noise=0.2)
    xx = cv.xx.astype(int)
    cv.shift(awning & (((xx // 4) % 2) == 0), -1.2)
    for x in range(4, 45, 4):
        cv.fill(cv.poly([(x, 18), (x + 4, 18), (x + 2, 20)]), "cloth", tone=3 if (x // 4) % 2 else 1.8, new_obj=False)
    # a crate and a barrel on the jetty
    crate = cv.rect(38, 28, 46, 36)
    face(cv, crate, "wood", FRONT, lo=2.0, hi=5.0, seed=118)
    beam(cv, [(38, 28), (46, 36)], 0.4)
    beam(cv, [(46, 28), (38, 36)], 0.4)
    barrel = cv.rect(1, 27, 7, 36)
    part(cv, barrel, "wood", lo=1.4, hi=5.0, light=cv.cylinder(barrel, 4, 3))
    for y in (29, 34):
        cv.fill(cv.rect(1, y, 7, y + 1), "iron", tone=2.4, new_obj=False)
    return cv


def citadel():
    """A Duchy citadel: a squat stone keep coming up out of the earth, a crenellated top, a heavy door,
    a cloth banner on its tower."""
    cv = canvas(48, 52)
    mound = cv.ellipse(24, 47, 22, 6)
    part(cv, mound, "earth", lo=1.2, hi=4.6, radius=10)
    front = cv.rect(8, 20, 34, 47)
    side = cv.poly([(34, 20), (42, 16), (42, 43), (34, 47)])
    face(cv, front, "stone", FRONT, lo=2.2, hi=5.8, seed=121)
    courses(cv, front, bw=6, bh=4, seed=122)
    face(cv, side, "stone", SIDE, lo=1.0, hi=3.4, seed=123)
    courses(cv, side, bw=4, bh=4, seed=124)
    # crenellations
    for x in range(8, 34, 6):
        m = cv.rect(x, 15, x + 4, 20)
        face(cv, m, "stone", FRONT, lo=2.6, hi=6.2, seed=125 + x)
    for k, x in enumerate((35, 39)):
        m = cv.poly([(x, 16 - k * 2 + 1), (x + 3, 15 - k * 2), (x + 3, 19 - k * 2), (x, 20 - k * 2)])
        face(cv, m, "stone", SIDE, lo=1.4, hi=3.6, seed=130 + k)
    # a tower at the left
    tower = cv.rect(10, 4, 20, 20)
    face(cv, tower, "stone", FRONT, lo=2.4, hi=6.2, seed=131)
    courses(cv, tower, bw=4, bh=4, seed=132)
    roof = cv.poly([(8, 5), (15, -3), (22, 5)])
    face(cv, roof, "cloth", ROOF_L, lo=2.4, hi=5.8, seed=133)
    shingles(cv, roof, w=3, h=2, seed=134)
    # door and slit windows
    door = cv.poly([(17, 47), (17, 37), (21, 33), (25, 37), (25, 47)])
    face(cv, door, "wood", FRONT, lo=1.4, hi=3.8, seed=135)
    planks(cv, door, every=2, horizontal=False, seed=136)
    for x in (21,):
        cv.put(x + 2, 41, "iron", 5)
    for x, y in ((12, 26), (29, 26), (14, 10)):
        cv.fill(cv.rect(x, y, x + 2, y + 5), "ink", tone=1, new_obj=False)
    moss_on(cv, front | side, 137, amount=0.5)
    return cv


def market():
    """A Duchy market: a timber hall with a wide arch of stone, a bell, sacks and a signboard in seat cloth."""
    cv = canvas(50, 46)
    front = cv.rect(6, 20, 36, 42)
    side = cv.poly([(36, 20), (44, 16), (44, 38), (36, 42)])
    face(cv, front, "wood", FRONT, lo=2.4, hi=5.6, seed=141)
    planks(cv, front, every=3, seed=142)
    face(cv, side, "wood", SIDE, lo=1.0, hi=3.4, seed=143)
    planks(cv, side, every=3, horizontal=False, seed=144)
    arch = cv.poly([(13, 42), (13, 30), (16, 26), (26, 26), (29, 30), (29, 42)])
    face(cv, arch, "stone", FRONT, lo=2.6, hi=6.0, seed=145)
    hole = cv.poly([(15, 42), (15, 31), (17, 28), (25, 28), (27, 31), (27, 42)])
    cv.fill(hole, "gold", light=np.clip(1 - (cv.yy - 30) / 14, 0, 1) * 0.5, lo=0.8, hi=3.2, dither=0.7, new_obj=False)
    for k, x in enumerate((17, 22)):
        sack = cv.ellipse(x + 1, 39, 2.8, 3)
        part(cv, sack, "thatch", lo=1.6, hi=5.4, radius=2.6)
    roof = cv.poly([(2, 21), (14, 8), (38, 8), (48, 18), (38, 23)])
    face(cv, roof, "cloth", ROOF_R, lo=2.4, hi=5.6, seed=146, noise=0.3)
    shingles(cv, roof, w=4, h=3, seed=147)
    # bell cote
    cote = cv.rect(22, 0, 28, 8)
    face(cv, cote, "wood", FRONT, lo=2.2, hi=5.2, seed=148)
    bell = cv.ellipse(25, 5, 2, 2.4) & (cv.yy > 3)
    part(cv, bell, "gold", lo=2.4, hi=6.4, radius=2)
    # signboard hanging off the side
    beam(cv, [(36, 24), (47, 22)], 0.5)
    sign = cv.rect(41, 24, 48, 30)
    face(cv, sign, "cloth", FRONT, lo=2.8, hi=5.8, seed=149)
    cv.put(44, 27, "gold", 6)
    return cv


def tunnel():
    """A Duchy tunnel: a dark burrow mouth framed in timber, spoil heaped round it."""
    cv = xcanvas(28, 22)
    spoil = cv.ellipse(14, 15, 13, 6.5)
    part(cv, spoil, "earth", lo=1.4, hi=5.0, radius=8)
    for k in range(6):
        r = np.random.default_rng(150 + k)
        stone(cv, cv.ellipse(3 + k * 4.5 + r.uniform(-1, 1), 18 + r.uniform(-1, 1), 1.6, 1.1), 151 + k, radius=1.4)
    mouth = cv.ellipse(14, 12, 6.5, 5.5) & (cv.yy < 16)
    cv.fill(mouth, "ink", light=np.clip((cv.yy - 7) / 10, 0, 1), lo=0, hi=1.6, dither=0.4, new_obj=False)
    for pts in ([(7, 16), (7.5, 8)], [(21, 16), (20.5, 8)], [(6.5, 8), (21.5, 8)]):
        beam(cv, pts, 0.9)
    return cv


def plot():
    """A Corvid plot, face down: a sealed black-wax envelope with a feather, the crows' mark in seat cloth."""
    cv = xcanvas(24, 18)
    env = cv.rect(2, 3, 22, 16)
    part(cv, env, "cream", lo=2.6, hi=5.8, radius=8, flat=0.5)
    flap = cv.poly([(2, 3), (12, 10), (22, 3)])
    part(cv, flap, "cream", lo=2.0, hi=5.2, radius=5)
    seal = cv.circle(12, 10, 3.4)
    part(cv, seal, "cloth", lo=1.4, hi=5.4, radius=3)
    cv.put(11, 9, "cream", 5)
    feather = cv.capsule(15, 15, 23, 1, 1.4, 0.6)
    part(cv, feather, "ink", lo=0.6, hi=2.6, radius=1.2)
    cv.fill(cv.line_mask([(16, 14), (22, 2)], 0.3), "iron", tone=4, new_obj=False)
    return cv


SPRITES = {"garden": garden, "trade": trade_post, "citadel": citadel, "market": market, "tunnel": tunnel, "plot": plot}


def render(name, seat=None):
    return render_seated(SPRITES, name, seat)


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render(n, "#d55e00") for n in SPRITES] + [render(n, "#cc79a7") for n in SPRITES], zoom=6, bg="#4a7a34"))
