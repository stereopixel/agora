"""The expansion factions' warriors, drawn like `folk.py`'s (about 40 px tall, cloth = seat colour):
the Lizard Cult's lizard, the Riverfolk Company's otter trader, the Underground Duchy's mole and the
Corvid Conspiracy's crow.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from color import ramp
from figure import eye, part, rim, spear, stripes, sword
from canvas import Canvas
from folk import RAMPS as FOLK, boots, tunic
from publish import render_seated

RAMPS = {
    **FOLK,
    "scale": ramp("#5e9a4a", 8, lo=0.14, hi=0.92, shift=0.32),
    "mole": ramp("#4a4048", 8, lo=0.1, hi=0.8, shift=0.3, chroma=1.2),
    "crow": ramp("#2e3040", 8, lo=0.08, hi=0.7, shift=0.3, chroma=1.3),
}


def canvas(w=44, h=48):
    return Canvas(w, h, RAMPS)


def lizard():
    """A lizard acolyte: long tail, scaled hide with a lighter belly, a hooded robe, a curved dagger."""
    cv = canvas()
    sc = "scale"
    # long tail sweeping out behind on the left, tapering
    for (x0, y0, x1, y1, r0, r1) in ((16, 38, 9, 41, 2.6, 2.2), (9, 41, 3, 39, 2.2, 1.5), (3, 39, 1.5, 34, 1.5, 0.9)):
        part(cv, cv.capsule(x0, y0, x1, y1, r0, r1), sc, lo=1.0, hi=5.2)
    for x in (17, 25):
        part(cv, cv.capsule(x, 36, x, 42, 2.3), sc, lo=1.0, hi=4.8)
        for t in (-2, 0, 2):
            part(cv, cv.capsule(x, 43, x + t, 44.5, 0.8), sc, lo=0.8, hi=3.6, line=False)
    # a robe in seat cloth to the shins, a rope belt
    tunic(cv, 21, 23, 40, 8, 11.5, belt=31)
    # far arm; near arm holding a hooked dagger up
    part(cv, cv.capsule(12.5, 25, 10.5, 33, 2.4, 2.1), sc, lo=1.2, hi=5.2)
    sword(cv, 35, 29, length=9, ang=-1.2)
    part(cv, cv.capsule(29.5, 25, 34, 29, 2.4, 2.1), sc, lo=1.2, hi=5.6)
    part(cv, cv.circle(34.8, 29.4, 1.9), sc, lo=2.2, hi=6.0)
    # head: a long wedge snout to the right, a hood framing it
    hood = cv.ellipse(19, 15, 10, 9.5) & (cv.yy < 22)
    part(cv, hood, "cloth", lo=1.0, hi=5.4, radius=8)
    head = cv.ellipse(22, 16.5, 7.5, 6) | cv.poly([(24, 12.5), (33.5, 15.5), (34, 18.5), (24, 21)])
    part(cv, head, sc, lo=1.4, hi=6.2, radius=6)
    rim(cv, head, 0.8)
    jaw = cv.poly([(24, 19), (33, 18.5), (24, 21)])
    part(cv, jaw, "tan", lo=2.4, hi=5.2, line=False, radius=2)
    cv.fill(cv.line_mask([(25, 18.6), (33, 18.2)], 0.35), sc, tone=0.6, new_obj=False)
    # scale texture: a sparse grid of darker pips on the hide
    hide = head & ~jaw
    cv.shift(hide & (((cv.xx.astype(int) + cv.yy.astype(int) * 2) % 4) == 0), -0.8)
    # a yellow slit eye and a nostril
    eye(cv, 24, 14, h=2)
    cv.put(25, 14, "gold", 5)
    cv.put(32, 16, "ink", 1)
    # the hood's peak
    part(cv, cv.poly([(11, 13), (15, 4), (20, 7)]), "cloth", lo=1.2, hi=5.0, radius=3)
    return cv


def trader():
    """A Riverfolk Company otter: sleeves rolled, a coin purse on the belt, a paddle over the shoulder."""
    cv = canvas()
    fur = "otter"
    part(cv, cv.capsule(14, 39, 4, 43, 3.2, 1.6), fur, lo=0.8, hi=4.6)
    # paddle behind, over the far shoulder
    # a paddle stood upright behind the far side, its blade up
    shaft = cv.line_mask([(8.5, 10), (9.5, 45)], 0.75)
    part(cv, shaft, "wood", lo=1.5, hi=5.0, line=False, light=np.where(shaft, 0.55, 0).astype(np.float32))
    blade = cv.ellipse(8.5, 6, 3, 5.5)
    part(cv, blade, "wood", lo=1.6, hi=5.6, radius=3)
    cv.fill(cv.line_mask([(8.5, 2), (8.5, 10)], 0.3) & blade, "wood", tone=2.4, new_obj=False)
    for x in (18, 26):
        part(cv, cv.capsule(x, 37, x, 43, 2.5), fur, lo=1.0, hi=4.6)
    boots(cv, (17.5, 26.5), 44.5)
    # a vest in seat cloth over a cream shirt
    shirt = cv.poly([(13, 26), (31, 26), (32, 39), (12, 39)])
    part(cv, shirt, "cream", lo=1.8, hi=5.0, radius=6)
    vest_l = cv.poly([(13, 25), (20, 25), (21, 39), (12, 39)])
    vest_r = cv.poly([(24, 25), (31, 25), (32, 39), (23, 39)])
    for m in (vest_l, vest_r):
        part(cv, m, "cloth", lo=1.0, hi=5.4, radius=5)
    belt = cv.rect(12, 34, 33, 36)
    part(cv, belt, "leather", lo=1.0, hi=4.0, line=False, light=np.where(belt, 0.5, 0).astype(np.float32))
    purse = cv.ellipse(27.5, 38.5, 3.2, 3)
    part(cv, purse, "leather", lo=1.4, hi=5.0, radius=3)
    cv.put(27, 36, "gold", 6)
    cv.put(28, 36, "gold", 5)
    # far arm; near arm holding up a coin
    part(cv, cv.capsule(13.5, 27, 12, 35, 2.6, 2.3), fur, lo=1.0, hi=5.2)
    part(cv, cv.capsule(31, 27, 35, 23, 2.6, 2.3), fur, lo=1.2, hi=5.6)
    part(cv, cv.circle(35.6, 21.8, 2.2), fur, lo=2.4, hi=6.0)
    coin = cv.circle(37.6, 18.4, 2.2)
    part(cv, coin, "gold", lo=3.0, hi=6.6, radius=2)
    cv.put(37, 17, "cream", 6)
    # head like the Vagabond's but bare, with whiskers and a cap
    for x in (15.5, 28.5):
        part(cv, cv.circle(x, 11.5, 2.3), fur, lo=1.2, hi=4.6)
        cv.put(int(x), 11, "pink", 1)
    head = cv.ellipse(22, 16, 9.2, 8)
    part(cv, head, fur, lo=1.2, hi=6.2, radius=7)
    rim(cv, head, 0.8)
    muzzle = cv.ellipse(22, 20, 6.2, 4)
    part(cv, muzzle, "tan", lo=2.0, hi=5.6, line=False, radius=4)
    eye(cv, 18, 15, h=3)
    eye(cv, 26, 15, h=3)
    cv.put(21, 18, "ink", 1)
    cv.put(22, 18, "ink", 1)
    for x, y in ((14, 20), (15, 21), (29, 20), (30, 21)):
        cv.put(x, y, "white", 5)
    cap = cv.ellipse(21, 9, 8, 3.6) & (cv.yy < 10.5)
    part(cv, cap, "cloth", lo=1.4, hi=5.6, radius=4)
    return cv


def mole():
    """A Duchy mole: velvet-dark, broad digging claws, a miner's lamp on a hard cap, a pick."""
    cv = canvas()
    fur = "mole"
    for x in (16, 26):
        part(cv, cv.capsule(x, 38, x, 42.5, 2.6), fur, lo=0.8, hi=4.2)
    boots(cv, (15.5, 26.5), 44)
    # stout body: tunic in seat cloth, a leather apron
    tunic(cv, 21, 23, 40, 10, 12, belt=32)
    apron = cv.poly([(16, 32), (26, 32), (27, 40), (15, 40)])
    part(cv, apron, "leather", lo=1.2, hi=4.6, radius=4)
    # a pick over the near shoulder
    handle = cv.line_mask([(33, 41), (36, 13)], 0.8)
    part(cv, handle, "wood", lo=1.5, hi=5.2, line=False, light=np.where(handle, 0.55, 0).astype(np.float32))
    head_p = cv.line_mask([(29, 12), (36, 11), (42, 15)], 1.0)
    part(cv, head_p, "iron", lo=2.0, hi=6.4, radius=1.5)
    # big pink digging claws
    for (x0, y0, x1, y1) in ((12, 25, 9.5, 33), (30, 25, 33.5, 30)):
        part(cv, cv.capsule(x0, y0, x1, y1, 2.8, 2.4), fur, lo=1.0, hi=4.8)
        hand = cv.ellipse(x1, y1 + 2, 3.2, 2.4)
        part(cv, hand, "pink", lo=2.0, hi=5.0, radius=3)
        for t in (-2, 0, 2):
            cv.put(int(x1 + t), int(y1 + 4), "white", 4)
    # head: round, no visible ears, a long pink snout, tiny eyes
    head = cv.ellipse(21, 15.5, 10.5, 9)
    part(cv, head, fur, lo=1.0, hi=5.4, radius=8)
    rim(cv, head, 1.0)
    cv.shift(head & (((cv.xx.astype(int) * 3 + cv.yy.astype(int)) % 5) == 0), 0.5)
    snout = cv.capsule(25, 19, 31, 21, 2.2, 1.6)
    part(cv, snout, "pink", lo=2.0, hi=5.4, radius=2)
    cv.put(31, 21, "flower_red", 2)
    cv.put(32, 20, "flower_red", 2)
    cv.put(18, 15, "ink", 0)
    cv.put(24, 15, "ink", 0)
    cv.put(18, 14, "white", 5)
    # hard cap with a lamp
    cap = cv.ellipse(20, 8.5, 9, 4.2) & (cv.yy < 10)
    part(cv, cap, "cloth", lo=1.4, hi=5.6, radius=5)
    cv.fill(cv.rect(11, 9, 30, 11), "leather", tone=2, new_obj=False)
    lamp = cv.circle(24, 6, 2.1)
    cv.fill(lamp, "gold", light=np.clip(1 - np.hypot(cv.xx - 23.5, cv.yy - 5.5) / 2.5, 0, 1), lo=3.6, hi=6.6)
    cv.put(23, 5, "cream", 6)
    return cv


def crow():
    """A Corvid conspirator: glossy black feathers with a blue sheen, a cloak, a hidden knife."""
    cv = canvas()
    fe = "crow"
    for a in (-0.4, -0.1, 0.2):
        x1, y1 = 11 - 8 * math.cos(a), 39 + 6 * math.sin(a)
        part(cv, cv.capsule(15, 36, x1, y1, 2.2, 1.1), fe, lo=0.8, hi=4.6)
    for x in (18, 24):
        part(cv, cv.capsule(x, 37, x, 42.5, 1.2), "iron", lo=0.8, hi=3.6)
        for t in (-2, 0, 2):
            part(cv, cv.capsule(x, 43, x + t, 44.4, 0.7), "iron", lo=0.6, hi=3.0, line=False)
    body = cv.ellipse(21, 30, 9, 9.5)
    part(cv, body, fe, lo=1.0, hi=5.6, radius=7)
    # a hooded cloak in seat cloth
    cloak = cv.poly([(11, 24), (15, 21), (27, 21), (31, 24), (33, 40), (9, 40)])
    part(cv, cloak, "cloth", lo=1.0, hi=5.2, radius=8)
    stripes(cv, cloak, [[(14, 30), (12, 39)], [(28, 30), (30, 39)]], by=-0.9, r=0.45)
    # near wing holding a knife low
    wing = cv.capsule(29, 26, 33.5, 33, 2.8, 2.0)
    part(cv, wing, fe, lo=1.0, hi=5.6)
    sword(cv, 34, 33, length=7, ang=0.5)
    # head: glossy, with a blue-white sheen; a thick straight beak
    head = cv.ellipse(21, 15, 8.8, 8)
    part(cv, head, fe, lo=1.0, hi=6.0, radius=7)
    sheen = head & (np.hypot(cv.xx - 17, cv.yy - 11) < 3.5)
    cv.shift(sheen, 1.4, dither=0.5)
    beak = cv.poly([(26, 13.5), (36, 16), (26, 19)])
    part(cv, beak, "iron", lo=1.4, hi=5.6, radius=2)
    cv.fill(cv.line_mask([(27, 16.4), (34.5, 16.2)], 0.35), "iron", tone=0.6, new_obj=False)
    eye(cv, 22, 13, h=2)
    cv.put(23, 12, "white", 6)
    # hood rim over the brow
    hood = cv.ellipse(19, 11, 9.5, 5) & ~cv.ellipse(21, 14.5, 8, 6.5)
    part(cv, hood, "cloth", lo=1.4, hi=5.4, radius=4)
    return cv


SPRITES = {"lizard": lizard, "trader": trader, "mole": mole, "crow": crow}


def render(name, seat=None):
    return render_seated(SPRITES, name, seat)


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render(n, "#d55e00") for n in SPRITES] + [render(n, "#2f8fcc") for n in SPRITES], zoom=8, bg="#3d5a2e"))
