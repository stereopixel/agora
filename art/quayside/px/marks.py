"""The mark on a lot someone owns and hasn't built on, flat and 1970s: corner brackets painted on the
lot in the owner's colour (seat cloth), and an estate agent's board on a post at the front with a
house glyph on it, so an owned lot reads as "taken, not built" at a glance. One lot square, laid like
a shop tile (tiles.py).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(HERE, "..", "..", "pixel"), HERE]

from build import FRONT
from canvas import Canvas, hash01
from figure import part

from ground import RAMPS


def stake(L=96):
    k = L / 96
    cv = Canvas(L, L, RAMPS)
    g = round(8 * k)
    arm, wd = 22 * k, 4 * k
    for cx, cy, sx, sy in ((g, g, 1, 1), (L - g, g, -1, 1), (g, L - g, 1, -1), (L - g, L - g, -1, -1)):
        xa, xb = sorted((cx, cx + sx * arm))
        ya, yb = sorted((cy, cy + sy * wd))
        h = cv.rect(xa, ya, xb, yb)
        xa, xb = sorted((cx, cx + sx * wd))
        ya, yb = sorted((cy, cy + sy * arm))
        v = cv.rect(xa, ya, xb, yb)
        m = h | v
        cv.fill(m, "cloth", tone=4.2, noise=hash01(cv.xx.astype(int), cv.yy.astype(int), 3) - 0.5, gain=1.0, dither=0.5)
    # the board: a post, a panel in the owner's colour, a cream house glyph
    px, py = L * 0.5, L * 0.72
    cv.shift(cv.rect(px - 18 * k, py - 2 * k, px + 26 * k, py + 4 * k), -1.4, dither=0.5)
    for dx in (-14, 13):
        post = cv.rect(px + dx * k, py - 30 * k, px + (dx + 2.4) * k, py)
        part(cv, post, "cream", light=cv.cylinder(post, px + (dx + 1.2) * k, 1.2 * k), lo=2.4)
    panel = cv.rect(px - 18 * k, py - 38 * k, px + 20 * k, py - 14 * k)
    part(cv, panel, "cloth", light=cv.plane(panel, FRONT), lo=2.4, hi=5)
    cv.fill(cv.rect(px - 18 * k, py - 38 * k, px + 20 * k, py - 36.6 * k), "cloth", tone=6, new_obj=False)
    house = cv.poly([(px - 7 * k, py - 26 * k), (px + 1 * k, py - 34 * k), (px + 9 * k, py - 26 * k)]) | cv.rect(px - 5 * k, py - 26 * k, px + 7 * k, py - 18 * k)
    cv.fill(house, "cream", tone=5.6, new_obj=False)
    cv.fill(cv.rect(px - 0.6 * k, py - 23 * k, px + 2.6 * k, py - 18 * k), "cloth", tone=2.4, new_obj=False)
    return cv


SPRITES = {"stake": stake}
