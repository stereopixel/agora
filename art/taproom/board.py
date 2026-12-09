"""Taproom's tavern board, composed from the sprites: one 724 x 452 picture laid out like Board.svelte's art canvas
(the tile rectangles below are the same ones the component uses), so each tile has its own corner of the tavern."""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np

import items
from paint import Canvas, RAMPS, hx, png, tones

AW, AH = 724, 452
RAMPS["rock"] = ["#26222c", "#423c48", "#625a62", "#827874", "#a69a8a", "#c8baa6"]
RAMPS["tile"] = ["#1c1814", "#342c26", "#52463c", "#72624e", "#957f62", "#b89c78"]
RAMPS["teal_t"] = ["#0e2428", "#18403e", "#285c58", "#3a7a72", "#58a090", "#86c8b0"]

TILES = {  # x, y, w, h as in Board.svelte
    "server": (0, 0, 117, 138), "cashbox": (122, 135, 100, 112), "monk": (258, 135, 108, 112), "storage": (604, 0, 120, 215),
    "dishwasher": (0, 285, 117, 167), "safe": (119, 285, 128, 167), "bartender": (252, 290, 215, 150), "barrel": (487, 290, 110, 150),
    "brewer": (604, 225, 120, 227),
}


def planks(canvas, x, y, w, h, ramp="dark_wood", seed=1, ph=13, lift=0):
    R = np.array(tones(ramp), np.uint8)
    rng = np.random.RandomState(seed)
    yy = y
    while yy < y + h:
        xx = x - int(rng.randint(0, 60))
        while xx < x + w:
            L = int(rng.randint(48, 90))
            b = int(np.clip(int(rng.choice([1, 2, 2, 3])) + lift, 0, 4))
            x0, x1, y1 = max(x, xx), min(x + w, xx + L), min(y + h, yy + ph)
            if x1 > x0:
                canvas.rgb[yy:y1, x0:x1] = R[b]
                canvas.rgb[yy, x0:x1] = R[min(b + 1, 5)]
                canvas.rgb[y1 - 1, x0:x1] = R[0]
                if xx >= x:
                    canvas.rgb[yy:y1, xx] = R[0]
                for _ in range(2):
                    gx = int(rng.randint(x0, max(x0 + 1, x1 - 12)))
                    gy = int(rng.randint(yy + 2, max(yy + 3, y1 - 2)))
                    canvas.rgb[gy, gx : min(x1, gx + int(rng.randint(5, 14)))] = R[max(b - 1, 0)]
            xx += L
        yy += ph
    canvas.cov[y : y + h, x : x + w] = True


def bricks(canvas, x, y, w, h, ramp="rock", seed=2, bh=14, bw=26):
    R = np.array(tones(ramp), np.uint8)
    rng = np.random.RandomState(seed)
    row = 0
    yy = y
    while yy < y + h:
        off = (row % 2) * (bw // 2)
        xx = x - off
        while xx < x + w:
            x0, x1, y1 = max(x, xx), min(x + w, xx + bw), min(y + h, yy + bh)
            b = int(rng.choice([2, 3, 3, 4]))
            if x1 > x0:
                canvas.rgb[yy:y1, x0:x1] = R[b]
                canvas.rgb[yy, x0:x1] = R[min(b + 1, 5)]
                canvas.rgb[yy:y1, x0] = R[min(b + 1, 5)] if xx >= x else R[b]
                canvas.rgb[y1 - 1, x0:x1] = R[1]
                canvas.rgb[yy:y1, x1 - 1] = R[1]
                canvas.rgb[yy + 3 : yy + 5, x0 + 4 : x0 + 8] = R[max(b - 1, 0)] if x1 - x0 > 12 else canvas.rgb[yy + 3 : yy + 5, x0 + 4 : x0 + 8]
            xx += bw
        yy += bh
        row += 1
    canvas.cov[y : y + h, x : x + w] = True


def slabs(canvas, x, y, w, h, ramp="tile", seed=3, s=18):
    R = np.array(tones(ramp), np.uint8)
    rng = np.random.RandomState(seed)
    for yy in range(y, y + h, s):
        for xx in range(x, x + w, s):
            b = int(rng.choice([2, 3, 3, 4]))
            y1, x1 = min(y + h, yy + s), min(x + w, xx + s)
            canvas.rgb[yy:y1, xx:x1] = R[b]
            canvas.rgb[yy, xx:x1] = R[min(b + 1, 5)]
            canvas.rgb[yy:y1, xx] = R[min(b + 1, 5)]
            canvas.rgb[y1 - 1, xx:x1] = R[1]
            canvas.rgb[yy:y1, x1 - 1] = R[1]
    canvas.cov[y : y + h, x : x + w] = True


def paste(canvas, sprite, x, y):
    m = sprite[:, :, 3] > 0
    H, W = sprite.shape[:2]
    y0, x0 = max(y, 0), max(x, 0)
    y1, x1 = min(y + H, canvas.h), min(x + W, canvas.w)
    sub = m[y0 - y : y1 - y, x0 - x : x1 - x]
    canvas.rgb[y0:y1, x0:x1][sub] = sprite[y0 - y : y1 - y, x0 - x : x1 - x, :3][sub]
    canvas.cov[y0:y1, x0:x1] |= sub


def frame(canvas, x, y, w, h, color=None):
    """A dark rim round a tile so the corners read as separate stations."""
    c = color or tones("ink")[0]
    canvas.rgb[y : y + 2, x : x + w] = c
    canvas.rgb[y + h - 2 : y + h, x : x + w] = c
    canvas.rgb[y : y + h, x : x + 2] = c
    canvas.rgb[y : y + h, x + w - 2 : x + w] = c


def build():
    import chibi

    c = Canvas(AW, AH)
    S = {n: None for n in ()}
    spr = dict(items.render_items())
    spr["mug"] = chibi.tankard_sprite()
    for role in ("bartender", "farmer", "monk", "merchant"):
        spr["figure-" + role] = chibi.figure(chibi.SPECS[role])
    # ground: dark boards everywhere, lighter boards in the middle floor
    planks(c, 0, 0, AW, AH, "dark_wood", seed=4)
    planks(c, 117, 0, 487, 215, "wood", seed=6, lift=-1)
    # tile floors
    planks(c, *TILES["server"], ramp="wood", seed=7, lift=-1)
    slabs(c, *TILES["cashbox"], ramp="tile", seed=1)
    slabs(c, *TILES["monk"], ramp="tile", seed=2)
    bricks(c, *TILES["storage"], ramp="rock", seed=9)
    bricks(c, *TILES["dishwasher"], ramp="rock", seed=3)
    bricks(c, *TILES["safe"], ramp="rock", seed=5)
    planks(c, *TILES["bartender"], ramp="dark_wood", seed=11, lift=0)
    bricks(c, *TILES["barrel"], ramp="rock", seed=13)
    slabs(c, *TILES["brewer"], ramp="teal_t", seed=4, s=16)
    # the bar counter along the middle: top, front face, brass rail
    c.paint(c.rect(117, 215, 604, 238), "wood2")
    c.paint(c.rect(117, 238, 604, 253), "wood")
    for x in range(130, 600, 24):
        c.stroke([(x, 239), (x, 252)], tones("wood")[1])
    c.stroke([(117, 216), (604, 216)], tones("wood2")[5])
    c.paint(c.rect(117, 250, 604, 253), "gold", line=False)
    # the rug and stools in the middle floor
    paste(c, spr["rug"], 295, 100)
    for x, y in ((140, 60), (520, 40), (470, 110), (200, 110)):
        paste(c, spr["stool"], x, y)
    paste(c, spr["basket"], 548, 150)
    paste(c, spr["lantern"], 150, 4)
    paste(c, spr["lantern"], 480, 4)
    # stations
    paste(c, spr["figure-farmer"], 40, 38)  # the Server
    paste(c, spr["cashbox"], 148, 192)
    paste(c, spr["monk-pawn"], 300, 190)  # the Monk marker on the counter
    for i in range(3):
        paste(c, spr["stool"], 382 + i * 38, 152)
        paste(c, spr["counter-guest"], 380 + i * 38, 124)
    paste(c, spr["kegs"], 640, 130)
    paste(c, spr["barrel"], 628, 20)
    paste(c, spr["tub"], 28, 350)
    paste(c, spr["safe"], 155, 360)
    paste(c, spr["bottles"], 270, 300)
    paste(c, spr["bottles"], 350, 300)
    paste(c, spr["bottles"], 398, 300)
    paste(c, spr["figure-bartender"], 330, 330)
    paste(c, spr["glass-mug"], 270, 392)
    paste(c, spr["mug"], 408, 392)
    paste(c, spr["barrel"], 510, 352)
    paste(c, spr["kettle"], 636, 330)
    paste(c, spr["fire"], 634, 392)
    # mugs and bottles along the counter
    for x in (382, 430, 540, 572):
        paste(c, spr["mug"], x, 196)
    paste(c, spr["decanter"], 490, 188)
    for tile in TILES.values():
        frame(c, *tile)
    out = np.zeros((AH, AW, 4), np.uint8)
    out[:, :, :3] = c.rgb
    out[:, :, 3] = 255
    return out


if __name__ == "__main__":
    dst = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out", "board.png")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    open(dst, "wb").write(png(build()))
    print("wrote", dst)
