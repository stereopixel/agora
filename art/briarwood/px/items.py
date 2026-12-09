"""The Vagabond's items (and crafted ones) as 16 px icons: boots, sword, crossbow, hammer, kettle, coins, bag,
torch. Lit from the upper left like everything else, outlined so they read on parchment and on dark wood.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from buildings import RAMPS
from canvas import Canvas
from figure import part

S = 16


def cv():
    return Canvas(S, S, RAMPS)


def boots():
    c = cv()
    for dx in (0, 6):
        shaft = c.rect(2 + dx, 2, 6 + dx, 11)
        part(c, shaft, "leather", lo=1.4, hi=5.2, radius=2.4)
        foot = c.poly([(2 + dx, 10), (6 + dx, 10), (9 + dx, 12), (9 + dx, 14), (2 + dx, 14)])
        part(c, foot, "leather", lo=1.4, hi=5.0, radius=2.4)
        c.fill(c.rect(2 + dx, 14, 9 + dx, 15), "timber", tone=0.8, new_obj=False)
        c.fill(c.rect(2 + dx, 3, 6 + dx, 4), "leather", tone=5.6, new_obj=False)
    return c


def sword():
    c = cv()
    blade = c.line_mask([(13.5, 1.5), (5, 10)], 1.0)
    part(c, blade, "iron", lo=2.4, hi=6.6, radius=1.5)
    c.fill(c.line_mask([(13, 2), (6, 9)], 0.3), "iron", tone=6.6, new_obj=False)
    guard = c.line_mask([(3, 8), (8, 13)], 0.8)
    part(c, guard, "gold", lo=1.8, hi=5.6, radius=1.2)
    grip = c.line_mask([(5, 11), (2, 14)], 0.8)
    part(c, grip, "leather", lo=1.2, hi=4.0, radius=1.0)
    c.fill(c.circle(1.6, 14.4, 1.1), "gold", tone=4.5, new_obj=False)
    return c


def crossbow():
    c = cv()
    stock = c.rect(7, 3, 9, 15)
    part(c, stock, "wood", lo=1.4, hi=5.2, light=c.cylinder(stock, 8, 1.2))
    bow = c.line_mask([(1, 9), (3, 5), (8, 3.5), (13, 5), (15, 9)], 0.8)
    part(c, bow, "wood", lo=1.6, hi=5.4, radius=1.0)
    c.fill(c.line_mask([(1.5, 9), (14.5, 9)], 0.3), "cream", tone=5, new_obj=False)
    bolt = c.line_mask([(8, 1), (8, 9)], 0.4)
    c.fill(bolt, "iron", tone=5.4, new_obj=False)
    c.put(8, 0, "iron", 6.4)
    c.fill(c.rect(6, 11, 10, 12), "iron", tone=3.4, new_obj=False)
    return c


def hammer():
    c = cv()
    handle = c.rect(7, 6, 9, 16)
    part(c, handle, "wood", lo=1.4, hi=5.2, light=c.cylinder(handle, 8, 1.2))
    head = c.rect(2, 1, 14, 6)
    part(c, head, "iron", lo=1.8, hi=6.0, radius=4)
    c.fill(c.rect(2, 1, 14, 2), "iron", tone=6.4, new_obj=False)
    c.fill(c.rect(1, 2, 3, 5), "iron", tone=3.6, new_obj=False)
    c.fill(c.rect(7, 5, 9, 7), "leather", tone=2.2, new_obj=False)
    return c


def kettle():
    c = cv()
    body = c.ellipse(7.5, 10, 6, 4.6) & (c.yy < 15)
    part(c, body, "iron", lo=1.4, hi=5.6, radius=5)
    lid = c.rect(4, 5, 11, 6)
    part(c, lid, "iron", lo=2.4, hi=5.6, radius=2)
    c.fill(c.rect(6.5, 3.5, 8.5, 5), "gold", tone=4.6, new_obj=False)
    spout = c.line_mask([(12, 10), (15, 6.5)], 0.8)
    part(c, spout, "iron", lo=1.6, hi=5.2, radius=1)
    handle = c.line_mask([(3, 8), (1.5, 10), (3, 12.5)], 0.45)
    c.fill(handle, "iron", tone=2.4, new_obj=False)
    c.fill(c.circle(5.5, 9, 1.1), "iron", tone=6.6, new_obj=False)
    return c


def coins():
    c = cv()
    for x, y in ((5, 12), (11, 12), (8, 8.5), (8, 5)):
        coin = c.ellipse(x, y, 4, 2.2)
        part(c, coin, "gold", lo=2.0, hi=6.2, radius=3)
        c.fill(c.ellipse(x, y + 1.6, 4, 0.7) & ~c.ellipse(x, y, 4, 2.2), "gold", tone=1.4, new_obj=False)
        c.put(int(x - 1), int(y - 1), "gold", 6.6)
    return c


def bag():
    c = cv()
    sack = c.poly([(6, 5), (10, 5), (14, 10), (14, 13), (11, 15), (5, 15), (2, 13), (2, 10)])
    part(c, sack, "thatch", lo=1.2, hi=5.6, radius=6)
    neck = c.poly([(5, 1), (11, 1), (10, 5), (6, 5)])
    part(c, neck, "thatch", lo=1.6, hi=5.2, radius=3)
    tie = c.rect(5, 4, 11, 6)
    part(c, tie, "leather", lo=1.2, hi=4.6, radius=2)
    c.shift(sack & (((c.xx + c.yy) .astype(int) % 4) == 0), -0.7)
    return c


def torch():
    c = cv()
    handle = c.rect(7, 8, 9, 16)
    part(c, handle, "wood", lo=1.4, hi=5.0, light=c.cylinder(handle, 8, 1.2))
    wrap = c.rect(6, 7, 10, 10)
    part(c, wrap, "leather", lo=1.4, hi=4.4, radius=2)
    flame = c.poly([(8, 0), (11, 3), (11.5, 5.5), (10, 7.5), (6, 7.5), (4.5, 5.5), (5, 3), (6.5, 3.5)])
    glow = np.clip(1 - np.hypot(c.xx - 8, c.yy - 6) / 5, 0, 1)
    c.fill(flame, "gold", light=glow, lo=2.2, hi=6.4, dither=0.3)
    c.fill(c.poly([(8, 3), (9.5, 5.5), (8, 7), (6.5, 5.5)]), "cream", tone=6, new_obj=False)
    return c


SPRITES = {f.__name__: f for f in (boots, sword, crossbow, hammer, kettle, coins, bag, torch)}


def render(name):
    return SPRITES[name]().render(outline="outer")


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render(n) for n in SPRITES], zoom=10, bg="#efe3c6"))
