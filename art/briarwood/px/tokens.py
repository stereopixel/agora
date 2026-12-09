"""Briarwood's tokens, small and readable at the board's size: timber, the Marquise's dam, the Alliance's
unrest. Seat cloth where ownership must show; timber belongs to nobody."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from build import FRONT, face
from buildings import RAMPS, beam, log_end
from canvas import Canvas
from figure import part
from publish import render_seated


def timber():
    """Three logs stacked two and one, their cut ends toward us."""
    cv = Canvas(22, 17, RAMPS)
    for x0, y, x1 in ((3, 12, 19), (3, 7.5, 19)):
        pass
    for (x, y) in ((6, 12), (14, 12), (10, 6.5)):
        body = cv.capsule(x, y, x + 5, y - 1.2, 3.4)
        part(cv, body, "bark", lo=1.0, hi=4.6, radius=2.6)
        cv.shift(body & (((cv.xx + cv.yy * 2).astype(int) % 4) == 0), -0.8)
        log_end(cv, x, y, 3.4)
    return cv


def dam():
    """The dam: sticks and logs piled in an arc across a little pool, a seat-cloth flag on it."""
    cv = Canvas(30, 24, RAMPS)
    pool = cv.ellipse(15, 9, 13, 5)
    cv.fill(pool, "water", light=np.clip(0.7 - np.abs(cv.yy - 9) / 8, 0.1, 0.9), lo=1.6, hi=5.2, dither=0.6)
    for x in (8, 13, 20):
        cv.put(x, 8, "water", 6.5)
    rr = np.random.default_rng(91)
    for k in range(9):
        x0 = 2 + k * 2.6 + rr.uniform(-1, 1)
        y0 = 18 + rr.uniform(-1, 1)
        x1 = x0 + rr.uniform(4, 8)
        y1 = y0 - rr.uniform(4, 8)
        stick = cv.capsule(x0, y0, x1, y1, 1.1 + rr.random() * 0.4)
        part(cv, stick, "bark", lo=1.0, hi=4.6, radius=1.0)
    for (x, y) in ((6, 20), (13, 21), (21, 20)):
        log_end(cv, x, y, 2.4)
    pole = cv.rect(22, 0, 24, 16)
    part(cv, pole, "wood", lo=1.5, hi=5.0, light=cv.cylinder(pole, 23, 1.2))
    flag = cv.poly([(24, 1), (30, 3), (27, 5), (30, 7), (24, 8)])
    face(cv, flag, "cloth", FRONT, lo=2.6, hi=5.8, seed=92)
    return cv


def unrest():
    """Unrest: a torch planted in the ground, burning, with a seat-cloth ribbon tied round it."""
    cv = Canvas(14, 26, RAMPS)
    handle = cv.rect(6, 9, 8, 25)
    part(cv, handle, "wood", lo=1.4, hi=4.8, light=cv.cylinder(handle, 7, 1.2))
    wrap = cv.rect(5, 8, 9, 11)
    part(cv, wrap, "leather", lo=1.4, hi=4.6, radius=2)
    flame = cv.poly([(7, 0), (10, 4), (10, 7), (8, 9), (6, 9), (4, 7), (4, 4)])
    glow = np.clip(1 - np.hypot(cv.xx - 7, cv.yy - 6.5) / 4.5, 0, 1)
    cv.fill(flame, "gold", light=glow, lo=2.4, hi=6.4, dither=0.5)
    cv.fill(cv.poly([(7, 3), (8.5, 6), (7, 8), (5.5, 6)]), "cream", tone=6, new_obj=False)
    ribbon = cv.poly([(5, 13), (9, 13), (12, 18), (10, 19), (8, 15), (6, 15), (4, 19), (2, 18)])
    face(cv, ribbon, "cloth", FRONT, lo=2.6, hi=5.8, seed=93)
    return cv


SPRITES = {"timber": timber, "dam": dam, "unrest": unrest}


def render(name, seat=None):
    return render_seated(SPRITES, name, seat)


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([render(n, "#d55e00") for n in SPRITES], zoom=8, bg="#3d5a2e"))
