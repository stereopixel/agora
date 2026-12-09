"""Briarwood suit icons (fox, rabbit, mouse, bird) and the card frame, hand-placed.

Icons are 13x13 heads in the suit colours; the frame is a 9-slice border (corner 8 px) in carved wood with a leaf
inlay, plus a 72x48 portrait well. Card text is HTML on top, never baked into pixels.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from build import FRONT, face
from canvas import Canvas
from color import ramp

RAMPS = {
    "fox": ramp("#c8602a", 7, lo=0.2, hi=0.92, shift=0.3),
    "rabbit": ramp("#c9b48a", 7, lo=0.22, hi=0.96, shift=0.3),
    "mouse": ramp("#8a7e9a", 7, lo=0.2, hi=0.94, shift=0.3),
    "bird": ramp("#4a72b0", 7, lo=0.2, hi=0.94, shift=0.28),
    "frame": ramp("#7a5232", 8, lo=0.14, hi=0.88, shift=0.3),
    "parch": ramp("#e8dcbc", 6, lo=0.55, hi=0.97, shift=0.2),
}

KEY = {
    "1": ("fox", 1), "2": ("fox", 2), "3": ("fox", 3), "4": ("fox", 4), "5": ("fox", 5), "6": ("fox", 6),
    "q": ("rabbit", 1), "w": ("rabbit", 2), "e": ("rabbit", 3), "r": ("rabbit", 4), "t": ("rabbit", 5), "y": ("rabbit", 6),
    "a": ("mouse", 1), "s": ("mouse", 2), "d": ("mouse", 3), "f": ("mouse", 4), "g": ("mouse", 5), "h": ("mouse", 6),
    "z": ("bird", 1), "x": ("bird", 2), "c": ("bird", 3), "v": ("bird", 4), "b": ("bird", 5), "n": ("bird", 6),
    "W": ("cream", 6), "K": ("ink", 0), "P": ("flower_red", 3), "Y": ("gold", 5), "G": ("gold", 3),
}

FOX = [
    "2...........2",
    "32.........23",
    "3W2.......2W3",
    "34532222235 3",
    "3455555555543",
    "34K5555555K43",
    "345555555554.",
    ".3WW55555WW3.",
    "..3WWW1WWW3..",
    "...3WWWWW3...",
    "....3WWW3....",
    ".....333.....",
]

RABBIT = [
    "...ee...ee...",
    "..ePte.ePte..",
    "..ePte.ePte..",
    "..ePte.ePte..",
    "..ertewertee.",
    ".erttttttttre",
    ".rtKttttttKr.",
    ".rttttttttrr.",
    ".erttWPWttre.",
    "..errtWtrre..",
    "...eerrree...",
]

MOUSE = [
    ".sdfs...sfds.",
    "sdPPfd.dfPPds",
    "sdPPfd.dfPPds",
    ".sdffddffdds.",
    "..dgggggggd..",
    "..dgKgggKgd..",
    "..dgggggggd..",
    "...dggggggd..",
    "....dgggPg...",
    ".....dddd....",
]

BIRD = [
    ".....zz......",
    "...zxvvxz....",
    "..xvbbbbvx...",
    ".xvbnbbbbvx..",
    ".xvnKnbbbvxGG",
    ".xvbbbbbbvYYG",
    "..xvbbbbvxGG.",
    "...xvvvvvx...",
    "....xxxxz....",
]

ICONS = {"fox": FOX, "rabbit": RABBIT, "mouse": MOUSE, "bird": BIRD}


def icon(name):
    rows = ICONS[name]
    w = max(len(r) for r in rows) + 2
    cv = Canvas(w, len(rows) + 2, RAMPS)
    cv.stamp(1, 1, [r.ljust(w - 2, ".").replace(" ", ".") for r in rows], KEY)
    return cv.render(outline="outer")


def frame(w=64, h=90, suit="fox", portrait=None, well=30):
    """A card: carved wood border, parchment body, a portrait well and a suit plaque in the top-left corner."""
    cv = Canvas(w, h, RAMPS)
    outer = cv.rect(0, 0, w, h)
    inner = cv.rect(5, 5, w - 5, h - 5)
    border = outer & ~inner
    face(cv, border, "frame", FRONT, lo=2.2, hi=5.2, seed=3, noise=0.6)
    # bevel: lit top-left edges, dark bottom-right
    yy, xx = cv.yy.astype(int), cv.xx.astype(int)
    cv.shift(border & ((yy == 0) | (xx == 0)), 1.6)
    cv.shift(border & ((yy == h - 1) | (xx == w - 1)), -1.6)
    cv.shift(border & ((yy == 4) & (xx >= 4) & (xx < w - 4) | (xx == 4) & (yy >= 4) & (yy < h - 4)), -1.4)
    cv.shift(border & ((yy == h - 5) & (xx >= 4) & (xx < w - 4) | (xx == w - 5) & (yy >= 4) & (yy < h - 4)), 1.0)
    # grain along the frame
    grain = border & (((xx * 3 + yy * 7) % 11) == 0)
    cv.shift(grain, -0.7)
    # leaf inlay at the four corners
    for cx, cy in ((2, 2), (w - 3, 2), (2, h - 3), (w - 3, h - 3)):
        cv.put(cx, cy, "leaf", 6)
        cv.put(cx + (1 if cx < w / 2 else -1), cy, "leaf", 4)
        cv.put(cx, cy + (1 if cy < h / 2 else -1), "leaf", 3)
    body = inner
    face(cv, body, "parch", FRONT, lo=3.2, hi=4.4, seed=9, noise=0.25, dither=0.15)
    # portrait well
    top = 19
    well_m = cv.rect(9, top, w - 9, top + well)
    cv.fill(well_m, "frame", tone=1.0, new_obj=False)
    # suit plaque
    plaque = cv.circle(10.5, 10.5, 9)
    cv.fill(plaque, "frame", light=cv.dome(plaque, radius=4), lo=1.5, hi=5.5)
    cv.fill(cv.circle(10.5, 10.5, 6.6), "parch", tone=3.5, new_obj=False)
    img = cv.render()
    from canvas import paste

    if portrait is not None:
        ph, pw = well - 2, w - 20
        paste(img, np.ascontiguousarray(portrait[:ph, :pw]), 10, top + 1)
    ic = icon(suit)
    paste(img, ic, int(10.5 - ic.shape[1] / 2), int(10.5 - ic.shape[0] / 2))
    return img


if __name__ == "__main__":
    from canvas import save
    from sheet import sheet

    save(sys.argv[1], sheet([icon(n) for n in ICONS] + [frame(suit="fox"), frame(suit="bird")], zoom=6, bg="#2a2620"))
