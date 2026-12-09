"""Briarwood warriors at full resolution (about 40 px tall), built with the figure kit.

One function per figure, drawn back to front: tail, legs, body, arms, head, face, gear. Seat colour is the `cloth`
ramp (tunic, scarf, cloak), recoloured per seat at render time.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))

import numpy as np

from canvas import Canvas, value_noise
from color import ramp
from figure import eye, part, rim, spear, spines, stripes, sword
from publish import render_seated

RAMPS = {
    "spine": ramp("#5a4030", 8, lo=0.12, hi=0.86, shift=0.3),
    "otter": ramp("#8a6040", 8, lo=0.15, hi=0.9, shift=0.3),
    "leather": ramp("#6a4428", 7, lo=0.14, hi=0.75, shift=0.3),
    "beak": ramp("#e0a83a", 6, lo=0.35, hi=0.95, shift=0.25),
    "pink": ramp("#d88a8a", 5, lo=0.45, hi=0.9, shift=0.2),
    "tan": ramp("#e2c49a", 7, lo=0.42, hi=0.97, shift=0.22),
    "white": ramp("#e6e6ea", 6, lo=0.45, hi=0.98, shift=0.25),
}


def canvas(w=44, h=48):
    return Canvas(w, h, RAMPS)


def boots(cv, xs, y, rx=3.4, ry=1.9, ramp="leather"):
    for x in xs:
        part(cv, cv.ellipse(x, y, rx, ry), ramp, lo=0.8, hi=4.6)


def tunic(cv, cx, top, bottom, half_top, half_bot, belt=None):
    """A cloth tunic: shoulders to a flared hem, folds, an optional belt with a buckle."""
    m = cv.poly([(cx - half_top, top + 2), (cx - half_top + 2, top), (cx + half_top - 2, top), (cx + half_top, top + 2),
                 (cx + half_bot, bottom), (cx - half_bot, bottom)])
    part(cv, m, "cloth", lo=1.0, hi=5.6, radius=half_top * 0.9)
    for dx in (-half_bot * 0.45, half_bot * 0.15, half_bot * 0.6):
        stripes(cv, m, [[(cx + dx * 0.5, top + (bottom - top) * 0.6), (cx + dx, bottom - 1)]], by=-0.7, r=0.45)
    if belt is not None:
        b = m & cv.rect(0, belt, cv.w, belt + 2)
        part(cv, b, "leather", lo=1.0, hi=4.0, line=False, light=np.where(b, 0.5, 0).astype(np.float32))
        part(cv, cv.rect(cx - 1, belt, cx + 2, belt + 2), "gold", lo=2.5, hi=5.5, radius=1)
    return m


def cat():
    cv = canvas()
    fur = "ginger"
    # tail, curling up behind on the left
    for (x0, y0, x1, y1, r0, r1) in [(15, 37, 8, 33, 2.4, 2.2), (8, 33, 5, 26, 2.2, 2.0), (5, 26, 7, 19, 2.0, 1.7)]:
        part(cv, cv.capsule(x0, y0, x1, y1, r0, r1), fur, lo=1.0, hi=5.6)
    stripes(cv, cv.rect(0, 0, 16, 40), [[(4, 22), (8, 22.5)], [(4, 28), (8.5, 27)], [(7, 33), (10, 35.5)]], by=-1.4, r=0.5)
    # legs and boots
    for x in (17, 25):
        part(cv, cv.capsule(x, 36, x, 42, 2.5), fur, lo=1.0, hi=5.0)
    boots(cv, (16.5, 25.5), 43.5)
    # body
    tunic(cv, 21, 24, 39, 8.5, 10.5, belt=33)
    neck = cv.poly([(17, 24), (25, 24), (21, 29)])
    part(cv, neck, "tan", lo=2.0, hi=5.2, line=False)
    # far arm (viewer's left), hanging
    part(cv, cv.capsule(12.5, 25.5, 10, 33, 2.6, 2.4), fur, lo=1.2, hi=5.6)
    part(cv, cv.circle(9.8, 34.2, 2.3), fur, lo=2.4, hi=6.4)
    # spear, then the near arm gripping it
    spear(cv, 37.5, 3, 35.5, 45)
    part(cv, cv.capsule(29.5, 25.5, 34.5, 29.5, 2.6, 2.4), fur, lo=1.2, hi=5.8)
    part(cv, cv.circle(36, 29.8, 2.3), fur, lo=2.4, hi=6.6)
    # head: ears, skull, cheek fluff, muzzle
    for ear, inner in (([(10, 11), (12, 1), (19, 7)], [(12, 9), (13, 4), (17, 7.5)]),
                       ([(23, 7), (30, 1), (32, 11)], [(25, 7.5), (29.5, 4), (30, 9)])):
        part(cv, cv.poly(ear), fur, lo=1.5, hi=5.8, radius=3)
        part(cv, cv.poly(inner), "pink", lo=0.5, hi=2.5, line=False, radius=2)
    head = cv.ellipse(21, 15, 10.5, 8.8) | cv.circle(11.3, 18.5, 2.6) | cv.circle(30.7, 18.5, 2.6)
    part(cv, head, fur, lo=1.2, hi=6.4, radius=8)
    rim(cv, cv.ellipse(21, 15, 10.5, 8.8), 0.8)
    stripes(cv, head, [[(19, 7), (19.5, 10.5)], [(21.5, 6.5), (21.5, 10)], [(24, 7), (23.5, 10.5)],
                       [(11, 15), (13.5, 16)], [(11.5, 17.5), (13.5, 18)], [(31, 15), (28.5, 16)], [(30.5, 17.5), (28.5, 18)]], by=-1.6, r=0.45)
    muzzle = cv.ellipse(21, 19.6, 5.2, 3.4)
    part(cv, muzzle, "tan", lo=2.4, hi=5.6, line=False, radius=3)
    # face
    eye(cv, 15, 13, h=3)
    eye(cv, 25, 13, h=3)
    cv.put(16, 15, "gold", 4)
    cv.put(26, 15, "gold", 4)
    cv.put(20, 18, "pink", 3)
    cv.put(21, 18, "pink", 3)
    cv.put(20, 19, "pink", 1)
    cv.put(21, 19, "pink", 1)
    cv.put(19, 21, "ginger", 1)
    cv.put(22, 21, "ginger", 1)
    cv.put(20, 20, "ginger", 1)
    cv.put(21, 20, "ginger", 1)
    return cv


def eagle():
    cv = canvas()
    fe = "feather"
    # tail fan behind, low on the left
    for a in (-0.5, -0.2, 0.1):
        import math as _m
        x1, y1 = 12 - 8 * _m.cos(a), 38 + 6 * _m.sin(a)
        part(cv, cv.capsule(15, 35, x1, y1, 2.2, 1.2), fe, lo=0.8, hi=4.2)
    # legs and talons
    for x in (17, 25):
        part(cv, cv.capsule(x, 37, x, 42.5, 1.3), "beak", lo=0.8, hi=3.6)
        for t in (-2, 0, 2):
            part(cv, cv.capsule(x, 43, x + t, 44.4, 0.7), "beak", lo=0.6, hi=3.0, line=False)
    tunic(cv, 21, 24, 38.5, 8.5, 10, belt=32)
    # far wing, hanging, with primary feather tips
    wing = cv.capsule(12.5, 25, 10.5, 35, 3.2, 2.2)
    part(cv, wing, fe, lo=0.8, hi=5.0)
    stripes(cv, wing, [[(9, 31), (11, 36)], [(11, 31), (12.5, 35)]], by=-1.2, r=0.4)
    # sword raised in the near wing
    sword(cv, 34.5, 29, length=15, ang=-1.42)
    near = cv.capsule(29.5, 25, 34, 29.5, 3.0, 2.4)
    part(cv, near, fe, lo=1.0, hi=5.4)
    part(cv, cv.circle(34.6, 29.6, 1.8), "beak", lo=1.5, hi=4.0)
    # crest
    for pts in ([(13, 10), (6, 3), (15, 6)], [(15, 8), (10, 0), (19, 5)], [(18, 7), (16, 1), (22, 5)]):
        part(cv, cv.poly(pts), fe, lo=1.5, hi=6.2, radius=2)
    head = cv.ellipse(21, 14.5, 9.5, 8.5)
    part(cv, head, fe, lo=1.2, hi=6.4, radius=7)
    rim(cv, head, 0.8)
    face = cv.ellipse(24, 15.5, 6, 5)
    part(cv, face, "white", lo=1.5, hi=4.8, line=False, radius=4)
    # hooked beak to the right
    beak = cv.poly([(26, 13.5), (33, 14), (36, 16.5), (35, 19.5), (33.5, 18), (27, 19)])
    part(cv, beak, "beak", lo=1.2, hi=5.4, radius=2.5)
    for x, y in ((35, 19), (34, 19), (35, 18)):
        cv.put(x, y, "beak", 0.6)
    cv.put(29, 15, "beak", 1)
    lower = cv.line_mask([(27, 18), (32, 18)], 0.4) & beak
    cv.shift(lower, -1.5)
    eye(cv, 22, 12, h=3)
    cv.put(24, 13, "gold", 5)
    brow = cv.line_mask([(20, 10.5), (25, 11)], 0.5)
    cv.fill(brow, fe, tone=1.0, new_obj=False)
    return cv


def hedgehog():
    cv = canvas()
    # feet and short legs
    for x in (16, 25):
        part(cv, cv.capsule(x, 38, x, 42, 2.2), "otter", lo=1.2, hi=4.6)
    boots(cv, (15.5, 25.5), 43.4, rx=3.0)
    # spiny back, then the cream face and belly
    back = cv.ellipse(20.5, 25, 13.5, 14.5) | cv.ellipse(18, 12, 9, 6)
    import math as _m
    for k in range(26):
        a = _m.pi * (0.55 + 1.45 * k / 25)
        for cx0, cy0, rx, ry in ((20.5, 25, 13.5, 14.5),):
            bx, by = cx0 + _m.cos(a) * rx * 0.92, cy0 + _m.sin(a) * ry * 0.92
            tx, ty = cx0 + _m.cos(a) * (rx + 3.2), cy0 + _m.sin(a) * (ry + 3.2)
            px, py = -_m.sin(a) * 1.4, _m.cos(a) * 1.4
            if ty < 40:
                back |= cv.poly([(bx + px, by + py), (tx + (k % 2) * px * 0.5, ty), (bx - px, by - py)])
    part(cv, back, "spine", lo=0.6, hi=6.4, radius=9)
    tips = back & ~np.roll(back, 1, 0) | back & ~np.roll(back, 1, 1)
    cv.shift(tips, 1.6)
    spines(cv, back, 22, 30, seed=4, length=4, density=0.28)
    rim(cv, back, 0.6)
    belly = cv.ellipse(22, 33, 7.5, 6.5)
    part(cv, belly, "tan", lo=1.8, hi=5.4, radius=5)
    # scarf in seat cloth, its tail hanging
    scarf = cv.capsule(13, 27.5, 31, 27.5, 2.3) & cv.ellipse(21.5, 27, 11, 6)
    part(cv, scarf, "cloth", lo=1.2, hi=5.6, radius=2.5)
    part(cv, cv.capsule(26, 29, 28.5, 36, 2.0, 1.6), "cloth", lo=1.0, hi=5.0, radius=2)
    # arms; torch in the near paw
    part(cv, cv.capsule(12, 30, 10.5, 35, 2.2), "otter", lo=1.5, hi=5.0)
    torch = cv.line_mask([(35, 20), (33.5, 37)], 0.75)
    part(cv, torch, "wood", lo=1.5, hi=5.0, line=False, light=np.where(torch, 0.5, 0).astype(np.float32))
    part(cv, cv.capsule(29.5, 30, 33.5, 31, 2.2), "otter", lo=1.5, hi=5.2)
    flame = cv.poly([(35.2, 9), (38, 15), (37, 19.5), (35, 20.5), (33, 19.5), (32.4, 15.5)])
    cv.fill(flame, "flower_red", light=np.clip(1 - np.hypot(cv.xx - 35, cv.yy - 18) / 6, 0, 1), lo=1.5, hi=4.2)
    core = cv.poly([(35.2, 13), (36.6, 17), (35.4, 19.5), (34, 17.5)])
    cv.fill(core, "flower_yel", tone=4, new_obj=False)
    cv.put(35, 18, "cream", 6)
    # face: cream mask with a pointed snout, small ears, bright eyes
    for x in (14, 26):
        part(cv, cv.circle(x, 13.5, 2.0), "otter", lo=1.5, hi=4.8)
    face = cv.ellipse(20.5, 19.5, 8, 6.5) | cv.poly([(22, 17), (30, 21.5), (22, 24)])
    part(cv, face, "tan", lo=1.6, hi=5.6, radius=5)
    cv.put(29, 21, "ink", 0)
    cv.put(30, 21, "ink", 0)
    cv.put(29, 20, "cream", 6)
    eye(cv, 17, 17, h=2)
    eye(cv, 23, 17, h=2)
    cv.put(25, 23, "ink", 1)
    cv.put(26, 23, "ink", 1)
    for x, y in ((16, 21), (24, 21)):
        cv.put(x, y, "pink", 2)
    return cv


def otter():
    cv = canvas(46, 50)
    fur = "otter"
    # thick tail behind on the left
    part(cv, cv.capsule(14, 40, 4, 44, 3.2, 1.6), fur, lo=0.8, hi=4.6)
    # backpack with a bedroll, behind the far shoulder
    pack = cv.rect(6, 24, 15, 37)
    part(cv, pack, "leather", lo=1.0, hi=5.0, radius=3, flat=0.4)
    roll = cv.capsule(6, 23, 16, 23, 2.4)
    part(cv, roll, "cream", lo=1.6, hi=4.6, radius=2)
    stripes(cv, roll, [[(9, 21), (9, 25)], [(13, 21), (13, 25)]], by=-1.8, r=0.5)
    for x in (19, 27):
        part(cv, cv.capsule(x, 39, x, 45, 2.5), fur, lo=1.0, hi=4.6)
    boots(cv, (18.5, 27.5), 46.5)
    # cloak in seat cloth, tunic in leather under it
    tun = tunic(cv, 23, 26, 41, 8.5, 10, belt=35)
    cloak = cv.poly([(14, 27), (17, 25), (29, 25), (32, 27), (30, 33), (16, 33)])
    part(cv, cloak, "cloth", lo=1.2, hi=5.4, radius=4)
    part(cv, cv.circle(23, 27.5, 1.4), "gold", lo=2.5, hi=5.5)
    # far arm, then staff in the near paw
    part(cv, cv.capsule(15, 28, 13.5, 36, 2.6, 2.3), fur, lo=1.0, hi=5.2)
    staff = cv.line_mask([(37, 12), (35, 48)], 0.8)
    part(cv, staff, "wood", lo=1.5, hi=5.2, line=False, light=np.where(staff, 0.55, 0).astype(np.float32))
    part(cv, cv.circle(37.2, 11.5, 1.6), "wood", lo=3, hi=6)
    part(cv, cv.capsule(31, 28, 35, 31.5, 2.6, 2.3), fur, lo=1.2, hi=5.4)
    part(cv, cv.circle(36, 31.8, 2.2), fur, lo=2.4, hi=6.0)
    # head: round ears, sleek skull, wide cream muzzle
    for x in (15.5, 30.5):
        part(cv, cv.circle(x, 13, 2.4), fur, lo=1.2, hi=4.6)
        cv.put(int(x), 13, "pink", 1)
    head = cv.ellipse(23, 17.5, 9.5, 8.2)
    part(cv, head, fur, lo=1.2, hi=6.2, radius=7)
    rim(cv, head, 0.8)
    muzzle = cv.ellipse(23, 21.5, 6.5, 4.2)
    part(cv, muzzle, "tan", lo=2.0, hi=5.6, line=False, radius=4)
    eye(cv, 18, 16, h=3)
    eye(cv, 26, 16, h=3)
    cv.put(22, 20, "ink", 1)
    cv.put(23, 20, "ink", 1)
    cv.put(22, 19, "cream", 6)
    for x, y in ((18, 22), (19, 23), (27, 22), (28, 23)):
        cv.put(x, y, "otter", 3)
    # wide-brimmed hat
    brim = cv.ellipse(23, 11, 13, 3)
    part(cv, brim, "thatch", lo=1.2, hi=5.0, radius=2.5)
    crown = cv.poly([(16, 10), (17, 4), (20, 2), (27, 2), (30, 4), (30.5, 10)])
    part(cv, crown, "thatch", lo=1.6, hi=5.8, radius=5)
    band = crown & cv.rect(0, 7.5, cv.w, 9.5)
    part(cv, band, "cloth", lo=1.5, hi=4.5, line=False, light=np.where(band, 0.6, 0).astype(np.float32))
    stripes(cv, crown, [[(20, 3), (19, 7)], [(25, 3), (25.5, 7)]], by=-0.8, r=0.4)
    return cv


SPRITES = {"cat": cat, "eagle": eagle, "hedgehog": hedgehog, "otter": otter}


def render(name, seat=None):
    return render_seated(SPRITES, name, seat)


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render(n, "#d55e00") for n in SPRITES] + [render(n, "#2f8fcc") for n in SPRITES], zoom=8, bg="#3d5a2e"))
