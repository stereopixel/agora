"""Marchwall's followers, in seat cloth: a hooded wayfarer standing with a staff, and the herder who
lies in the meadow with a hat over his eyes (a follower on a field, Farmers option). Drawn for a
tile of S art pixels, so they sit at the board's own pixel size.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))

import numpy as np

np.seterr(over="ignore")

from canvas import Canvas
from color import ramp
from figure import eye, part, rim, stripes

RAMPS = {
    "skin": ramp("#e0a982", 7, lo=0.25, hi=0.95, shift=0.25),
    "leather": ramp("#6a4428", 7, lo=0.14, hi=0.75, shift=0.3),
    "straw": ramp("#d8b45a", 7, lo=0.25, hi=0.96, shift=0.25),
}


def wayfarer(S=160):
    """Standing, about a quarter of a tile tall: peaked hood, a cloak with a lit hem and a gold clasp,
    a satchel on a strap, boots, and a knotted staff in the near hand."""
    f = S / 160 * 1.25
    w, h = round(30 * f) + 2, round(38 * f) + 2
    cv = Canvas(w, h, RAMPS)
    X = lambda v: v * f + 1
    cx = 14
    # staff, behind the near hand: a knotted head, a worn grip
    part(cv, cv.capsule(X(23.5), X(3.5), X(22.5), X(37), 1.0 * f + 0.2), "wood", lo=1.6, hi=5.4)
    part(cv, cv.circle(X(23.6), X(3.2), 1.7 * f), "wood", lo=1.8, hi=5.8)
    cv.fill(cv.rect(X(22.2), X(20), X(24.2), X(22)), "leather", tone=2.6, new_obj=False)
    # boots
    for x in (cx - 3.4, cx + 3.2):
        part(cv, cv.ellipse(X(x), X(35.8), 3.0 * f, 1.8 * f), "leather", lo=0.8, hi=4.2)
    # far arm under the cloak's edge, its hand showing
    part(cv, cv.circle(X(cx - 7.6), X(25), 1.8 * f), "skin", lo=2, hi=5.6)
    # cloak: a bell from the shoulders to just above the boots
    cloak = cv.poly([(X(cx - 5.5), X(14)), (X(cx + 5.5), X(14)), (X(cx + 10), X(33.5)), (X(cx + 7), X(35.4)), (X(cx - 7), X(35.4)), (X(cx - 10), X(33.5))])
    part(cv, cloak, "cloth", lo=1.2, hi=6.0, radius=8 * f)
    stripes(cv, cloak, [[(X(cx - 2.5), X(21)), (X(cx - 5), X(35))], [(X(cx + 3), X(22)), (X(cx + 4.6), X(35))], [(X(cx + 0.2), X(26)), (X(cx + 0.2), X(35))]], by=-1.1, r=0.5)
    hem = cloak & ~cv.rect(0, 0, w, X(33.2))
    cv.shift(hem, 1.2)
    # satchel strap across the chest, the bag at the hip
    cv.fill(cv.line_mask([(X(cx + 4.5), X(15)), (X(cx - 5.5), X(25))], 0.6 * f + 0.2) & cloak, "leather", tone=3.2, new_obj=False)
    part(cv, cv.rect(X(cx - 9.5), X(24), X(cx - 4.5), X(29.5)), "leather", lo=1.6, hi=4.8, radius=2 * f)
    cv.fill(cv.rect(X(cx - 9.5), X(24), X(cx - 4.5), X(25.4)), "leather", tone=4.4, new_obj=False)
    cv.put(int(X(cx - 7)), int(X(26)), "gold", 5)
    # near arm reaching to the staff
    part(cv, cv.capsule(X(cx + 4.5), X(16), X(21.8), X(21.5), 2.6 * f, 2.2 * f), "cloth", lo=1.4, hi=5.4)
    part(cv, cv.circle(X(22.4), X(21.4), 1.9 * f), "skin", lo=2, hi=5.8)
    # hood with a peak falling back, the face inside, a gold clasp under the chin
    hood = cv.ellipse(X(cx), X(9.5), 7.0 * f, 7.2 * f) | cv.poly([(X(cx - 5.5), X(4.5)), (X(cx - 2), X(0.6)), (X(cx + 3), X(3.2))])
    part(cv, hood, "cloth", lo=1.4, hi=6.2, radius=6 * f)
    rim(cv, hood, 0.9)
    face = cv.ellipse(X(cx + 0.8), X(10.6), 4.4 * f, 4.4 * f)
    part(cv, face, "skin", lo=2.4, hi=5.8, radius=3.4 * f, line=False)
    cv.shift(face & cv.rect(0, 0, w, X(8)), -1.8)
    for ex in (cx - 1.2, cx + 2.6):
        eye(cv, int(X(ex)), int(X(9.6)), h=max(2, round(2.2 * f)), glint=True)
    cv.put(int(X(cx - 2.4)), int(X(12.6)), "flower_red", 1)
    cv.put(int(X(cx + 4.0)), int(X(12.6)), "flower_red", 1)
    cv.put(int(X(cx + 1)), int(X(12.2)), "skin", 2)
    cv.put(int(X(cx + 0.5)), int(X(13.8)), "skin", 1)
    cv.put(int(X(cx + 1.5)), int(X(13.8)), "skin", 1)
    clasp = cv.circle(X(cx + 0.6), X(15.4), 1.2 * f)
    cv.fill(clasp, "gold", light=cv.dome(clasp), lo=3, hi=6, new_obj=False)
    return cv


def herder(S=160):
    """A follower on a field lies down in the meadow: the wayfarer, laid on his back with his head
    to the west, so it reads at once as the same piece in a different role."""
    src = wayfarer(S)
    cv = Canvas(src.h, src.w, RAMPS)
    for name in ("rid", "val", "dith", "obj"):
        setattr(cv, name, np.ascontiguousarray(np.rot90(getattr(src, name), 1)))
    cv.fixed = {}
    return cv


SPRITES = {"follower": wayfarer, "herder": herder}
