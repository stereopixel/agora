"""Taproom's cast in a clean cartoon pixel style: big heads, simple bold faces (tall eyes with a glint, small brows, an open
smile), flat three-tone shading, trims in a second colour and a dark outline."""
import os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import *

W, H = 72, 104
F = dict(hot=False, deep=False)  # flat shading: base, one shadow band, one rim


def tankard(c, x, y, k=1.0, raised=True):
    """A wooden tankard with iron bands, a foam head and an iron handle; (x, y) is its top left."""
    c.paint(c.ellipse(x + 20 * k, y + 14 * k, 4.2 * k, 6.4 * k) & ~c.ellipse(x + 19.6 * k, y + 14 * k, 2.0 * k, 4.0 * k), "iron", **F)
    c.paint(c.rect(x, y + 3 * k, x + 18 * k, y + 24 * k), "wood2", **F)
    for dx in (4.5, 9, 13.5):
        c.stroke([(x + dx * k, y + 5 * k), (x + dx * k, y + 22 * k)], tones("wood2")[1])
    c.paint(c.rect(x - 1 * k, y + 3 * k, x + 19 * k, y + 6 * k), "iron", **F)
    c.paint(c.rect(x - 1 * k, y + 20.6 * k, x + 19 * k, y + 24.6 * k), "iron", **F)
    for dx, dy, r in ((3, 2, 3.4), (9, 0, 3.8), (15, 2, 3.2), (6, -1.6, 2.4), (12, -2, 2.2)):
        c.paint(c.ellipse(x + dx * k, y + dy * k, r * k, r * 0.9 * k), "cream", **F)


def eyes(c, cx, cy, mood="open", gap=7.2, look=0.6, brow="hair_d", size=1.0):
    INK, CR = tones("ink"), tones("cream")
    for sx in (-1, 1):
        x = cx + sx * gap
        c.paint(c.ellipse(x, cy, 2.7 * size, 3.5 * size), "cream", line=False, **F)
        c.paint(c.ellipse(x + look * sx * 0.2 + look, cy + 0.4, 1.5 * size, 2.7 * size), "ink", line=False, **F)
        c.put(int(x + look - 1), int(cy - 1), CR[5])
        c.stroke([(x - 2.6, cy - 3.2), (x + 2.6, cy - 3.2)], INK[0])
        B = tones(brow)
        if mood == "angry":
            c.stroke([(x - sx * 3.4, cy - 6.4 + (1 if sx < 0 else 0)), (x + sx * 2.6, cy - 4.8 + (0 if sx < 0 else 1))] if False else
                     [(x - 3, cy - 5.4 - sx * -0.0), (x + 3, cy - 6.6 + (1.6 if sx < 0 else -1.6) * 0)], B[1])
        c.stroke([(x - 3, cy - 6.2), (x + 3, cy - 6.0 - (0.6 if mood == "angry" else 0))], B[1])
        c.stroke([(x - 3, cy - 6.9), (x + 3, cy - 6.7 - (0.6 if mood == "angry" else 0))], B[1])


def mouth(c, cx, cy, kind="open"):
    RD, CR, INK = tones("red"), tones("cream"), tones("ink")
    if kind == "open":
        c.paint(c.ellipse(cx, cy, 4.8, 3.0) & (c.yy >= cy - 1), "red", line=False, **F)
        c.rgb[(c.yy > cy - 1.2) & (c.yy < cy + 0.6) & (np.abs(c.xx - cx) < 3.6) & (c.cov)] = CR[5]
        c.stroke([(cx - 4.8, cy - 0.8), (cx + 4.8, cy - 0.8)], INK[1])
        c.stroke([(cx - 4, cy + 1.8), (cx, cy + 3.0), (cx + 4, cy + 1.8)], INK[1])
    elif kind == "grin":
        c.paint(c.rect(cx - 4, cy - 1, cx + 4, cy + 2.4), "cream", line=False, **F)
        c.stroke([(cx - 4.4, cy - 1.2), (cx + 4.4, cy - 1.2)], INK[1]); c.stroke([(cx - 4.4, cy + 2.6), (cx + 4.4, cy + 2.6)], INK[1])
        c.stroke([(cx, cy - 1), (cx, cy + 2.4)], CR[1])
    else:
        c.stroke([(cx - 3, cy), (cx - 1, cy + 1.4), (cx + 1, cy + 1.4), (cx + 3, cy)], INK[0])


def head(c, cx, cy, skin, hair=None, style="short", mood="open", mouthk="open", brow=None, cheeks=True, hood=None, beard=None,
         look=0.6, size=1.0):
    S = tones(skin)
    if style == "long":
        for sx in (-1, 1):
            c.paint(c.capsule(cx + sx * 14.4, cy + 2, cx + sx * 16.4, cy + 23, 4.6, 3.6), hair, **F)
        c.paint(c.ellipse(cx, cy - 1, 17.2, 15.6), hair, **F)
    if hood:
        c.paint(c.ellipse(cx, cy - 1, 19.5, 18), hood, **F)
    c.paint(c.ellipse(cx - 15.3, cy + 2.4, 2.6, 3.4), skin, **F)
    c.paint(c.ellipse(cx + 15.3, cy + 2.4, 2.6, 3.4), skin, **F)
    face = c.ellipse(cx, cy, 15.4, 14.6) | c.ellipse(cx, cy + 4, 13.4, 11.4)
    c.paint(face, skin, **F)
    if hair and style in ("short", "long", "bangs"):
        cap = c.ellipse(cx, cy - 3, 16.6, 14.0) & ~c.ellipse(cx, cy + 6.4, 12.8, 11.6) & (c.yy < cy + 5)
        c.paint(cap, hair, **F)
        c.paint(c.ellipse(cx - 6, cy - 7.6, 5.6, 3.4) & ~c.ellipse(cx, cy + 5, 12.4, 11.6), hair, line=False, **F)
    if style == "tonsure":
        cap = c.ellipse(cx, cy - 2.4, 16.4, 13.8) & ~c.ellipse(cx, cy + 6.4, 12.8, 11.6) & (c.yy < cy + 4)
        c.paint(cap, hair, **F)
        c.paint(c.ellipse(cx, cy - 9.4, 8.4, 4.4) & face, skin, **F)
    eyes(c, cx, cy + 1.6, mood, brow=brow or hair or "hair_d", look=look, size=size)
    c.put(int(cx), int(cy + 7), S[2]); c.put(int(cx + 1), int(cy + 7), S[2])
    if beard:
        bm = (c.ellipse(cx, cy + 9, 14.6, 11.6) | c.ellipse(cx, cy + 14, 10.4, 8)) & (c.yy > cy + 6.6) & ~c.ellipse(cx, cy + 10.4, 5.4, 3.4)
        c.paint(bm, beard, **F)
        c.paint(c.ellipse(cx, cy + 7.6, 8.4, 2.2), beard, line=False, **F)
        mouth(c, cx, cy + 11.6, "open")
    else:
        mouth(c, cx, cy + 10.4, mouthk)
    if cheeks:
        for sx in (-1, 1):
            for dx in (0, 1, 2):
                c.put(int(cx + sx * 10.5 + dx - 1), int(cy + 8), tones("red")[4], 0.35)


def body(c, spec):
    cx = W / 2
    k = spec.get("kind", "tunic")
    cloth, trim = spec["cloth"], spec.get("trim")
    pants, boots = spec.get("pants", "brown"), spec.get("boots", "boots")
    sleeve = spec.get("sleeve", cloth)
    pose = spec.get("pose", "stand")
    skin = spec["skin"]
    arm_up = {"cheer": (1,), "both": (1, -1), "stand": ()}[pose]
    # legs and boots
    if k in ("tunic", "armor"):
        for x in (cx - 8, cx + 8):
            c.paint(c.capsule(x, 74, x, 94, 5.2), pants, **F)
            c.paint(c.ellipse(x + (-1 if x < cx else 1), 98.4, 7.2, 4.4), boots, **F)
            c.paint(c.rect(x - 5.4, 90, x + 5.4, 95), boots, **F)
    # torso / robe
    if k == "robe":
        c.paint(c.poly([(cx - 13, 50), (cx + 13, 50), (cx + 24, 98), (cx - 24, 98)]) | c.ellipse(cx, 52, 15, 7), cloth, **F)
        if trim:
            T = tones(trim)
            c.stroke([(cx - 24, 97), (cx + 24, 97)], T[3]); c.stroke([(cx - 24, 96), (cx + 24, 96)], T[3])
            for x in (cx - 2, cx + 2):
                c.stroke([(x, 54), (x, 96)], T[3])
            for x in (cx - 12, cx + 12):
                c.stroke([(x, 52), (x + (x - cx) * 0.55, 96)], T[3])
        for x in (cx - 8, cx + 8):
            c.paint(c.ellipse(x + (-1 if x < cx else 1), 99, 6, 3.2), boots, **F)
    else:
        c.paint(c.ellipse(cx, 62, 14.4, 15) | c.rect(cx - 13, 56, cx + 13, 75) | c.ellipse(cx, 52, 15, 7), cloth, **F)
    c.paint(c.rect(cx - 14, 66, cx + 14, 70.6), spec.get("belt", "boots"), **F)
    c.paint(c.ellipse(cx, 68.4, 3.0, 3.0), "gold", line=True, **F)
    c.paint(c.ellipse(cx, 68.4, 1.3, 1.3), spec.get("belt", "boots"), line=False, **F)
    # arms
    for sx in (-1, 1):
        shx, shy = cx + sx * 15, 54
        if sx in arm_up:
            hx, hy = cx + sx * 27, 36
            c.paint(c.capsule(shx, shy, hx, hy, 4.6), sleeve, **F)
            c.paint(c.ellipse(hx, hy - 2, 4.2, 4.0), skin if spec.get("kind") != "armor" else "iron", **F)
        else:
            hx, hy = cx + sx * 19, 76
            c.paint(c.capsule(shx, shy, hx, hy - 2, 4.8), sleeve, **F)
            if trim and k == "robe":
                c.paint(c.poly([(hx - 6, hy - 8), (hx + 6, hy - 8), (hx + 9 * sx, hy + 6), (hx - 9 * sx, hy + 6)]), cloth, **F)
            c.paint(c.ellipse(hx, hy + 2, 3.8, 3.8), skin if k != "armor" else "iron", **F)
    return arm_up


def figure(spec):
    c = Canvas(W, H)
    cx = W / 2
    c.paint(c.ellipse(cx, 100, 22, 3.4), "ink", line=False, **F)
    c.cov[:] = False
    body_spec = dict(spec)
    arm_up = body(c, body_spec)
    k = spec.get("kind", "tunic")
    for ex in spec.get("extras", ()):
        ex(c, cx, spec)
    hd = spec["head"]
    head(c, cx, 31, spec["skin"], **hd)
    for ex in spec.get("hats", ()):
        ex(c, cx, hd)
    if spec.get("hold") == "tankard":
        tankard(c, cx + 20, 8, 1.0)
    if spec.get("hold2") == "tankard":
        tankard(c, cx - 38, 8, 1.0)
    return c.finish()


# ---- trims and hats -------------------------------------------------------------------------------------------------
def apron(c, cx, spec):
    c.paint(c.rect(cx - 10, 70, cx + 10, 96), "cream", **F)
    c.paint(c.rect(cx - 6, 52, cx + 6, 71), "cream", **F)
    c.stroke([(cx - 6, 52), (cx - 12, 47)], tones("cream")[2]); c.stroke([(cx + 6, 52), (cx + 12, 47)], tones("cream")[2])


def cross(c, cx, spec):
    c.paint(c.rect(cx - 2, 55, cx + 2, 66), "gold", line=False, **F)
    c.paint(c.rect(cx - 5, 58, cx + 5, 62), "gold", line=False, **F)


def red_cross(c, cx, spec):
    c.paint(c.rect(cx - 3, 54, cx + 3, 70), "red", **F)
    c.paint(c.rect(cx - 8, 58, cx + 8, 65), "red", **F)


def pauldrons(c, cx, spec):
    for sx in (-1, 1):
        c.paint(c.ellipse(cx + sx * 16, 54, 8.4, 6.4), "steel", **F)
        c.paint(c.rect(cx + sx * 16 - 8, 56.5, cx + sx * 16 + 8, 58.4), "iron", line=False, **F)


def tabard(c, cx, spec):
    c.paint(c.rect(cx - 11, 70, cx + 11, 88), spec["cloth"], **F)


def pouch(c, cx, spec):
    c.paint(c.ellipse(cx + 21, 80, 5, 5.6), "straw", **F)
    c.paint(c.ellipse(cx + 21, 75.4, 2.4, 1.5), "boots", **F)


def kerchief(c, cx, spec):
    c.paint(c.ellipse(cx, 49, 10, 3.8), "red", **F)
    c.paint(c.poly([(cx - 3, 50), (cx + 3, 50), (cx + 4, 57), (cx - 4, 57)]), "red", **F)


def ruff(c, cx, spec):
    c.paint(c.ellipse(cx, 48.6, 12.6, 4.4), "cream", **F)


def cape(c, cx, spec):
    c.paint(c.poly([(cx - 17, 50), (cx + 17, 50), (cx + 24, 92), (cx - 24, 92)]), "red", **F)


def hat_wizard(c, cx, hd):
    c.paint(c.ellipse(cx, 21, 23, 6.2), "purple", **F)
    c.paint(c.poly([(cx - 15, 21), (cx + 15, 21), (cx + 6, 4), (cx + 14, -1)]), "purple", **F)
    c.paint(c.rect(cx - 15, 17, cx + 15, 21.5) & c.ellipse(cx, 21, 22, 6.2), "orange", line=False, **F)


def hat_straw(c, cx, hd):
    c.paint(c.ellipse(cx, 20, 24, 6.4), "straw", **F)
    c.paint(c.ellipse(cx, 13, 12.6, 9.2) & (c.yy < 19), "straw", **F)
    c.paint(c.rect(cx - 12.4, 14, cx + 12.4, 19) & c.ellipse(cx, 13, 12.8, 9.6), "red", line=False, **F)


def hat_feather(c, cx, hd):
    c.paint(c.ellipse(cx, 18, 17, 9.4), "plum", **F)
    c.paint(c.ellipse(cx + 5, 23, 15, 3), "plum", **F)
    c.paint(c.capsule(cx + 11, 13, cx + 25, 3, 3.0, 1.2), "cream", **F)
    c.stroke([(cx + 12, 12), (cx + 22, 5)], tones("cream")[2])


def hat_crown(c, cx, hd):
    c.paint(c.rect(cx - 11, 14, cx + 11, 20), "gold", **F)
    for x0 in (cx - 11, cx - 3.6, cx + 3.8):
        c.paint(c.poly([(x0, 14), (x0 + 3.6, 7), (x0 + 7.2, 14)]), "gold", **F)
    c.put(int(cx - 5), 17, tones("red")[4]); c.put(int(cx), 17, tones("blue")[4]); c.put(int(cx + 5), 17, tones("red")[4])


def helm(c, cx, hd):
    c.paint(c.ellipse(cx, 24, 17.4, 14.6) & (c.yy < 31), "silver", **F)
    c.paint(c.rect(cx - 17, 29, cx + 17, 33), "silver", **F)
    for x in (cx - 6, cx, cx + 6):
        c.stroke([(x, 15), (x, 25)], tones("silver")[0])
    c.paint(c.capsule(cx + 2, 16, cx + 14, 4, 3.2, 1.6), "red", **F)
    c.paint(c.capsule(cx + 14, 4, cx + 16, 14, 2.2, 1.0), "red", **F)


def hood_rogue(c, cx, hd):
    pass


SPECS = {
    "bartender": dict(skin="skin_t", cloth="cream", sleeve="cream", pants="brown", pose="cheer", hold="tankard", extras=(apron,),
                      head=dict(hair="ginger", style="bald", beard="ginger", brow="ginger", look=0.6), belt="brown"),
    "farmer": dict(skin="skin_l", cloth="moss", pants="brown", extras=(kerchief,), hats=(hat_straw,),
                   head=dict(hair="hair_b", style="long", brow="hair_b")),
    "merchant": dict(skin="skin_l", cloth="plum", pants="moss", extras=(pouch,), hats=(hat_feather,),
                     head=dict(hair="hair_b", style="short", brow="hair_b"), belt="boots"),
    "noble": dict(skin="skin_l", cloth="blue", kind="robe", trim="gold", extras=(ruff,), hats=(hat_crown,),
                  head=dict(hair="hair_w", style="long", brow="hair_w", mouthk="smile")),
    "regular": dict(skin="skin_t", cloth="ink", sleeve="brown", pants="sky", extras=(),
                    head=dict(hair="hair_d", style="bald", hood="ink", brow="hair_d")),
    "monk": dict(skin="skin_l", cloth="cream", kind="robe", trim="gold", extras=(cross,),
                 head=dict(hair="ginger", style="short", brow="ginger"), belt="orange"),
    "wizard": dict(skin="skin_l", cloth="purple", kind="robe", trim="orange", hats=(hat_wizard,), belt="orange",
                   head=dict(hair="hair_d", style="bald", beard="brown", brow="brown", mood="angry", mouthk="open")),
    "knight": dict(skin="skin_l", cloth="silver", sleeve="iron", pants="iron", pose="both", hold="tankard", hold2="tankard",
                   extras=(pauldrons, red_cross), hats=(helm,), head=dict(hair=None, style="bald", cheeks=False, brow="hair_d")),
}


def tankard_sprite():
    c = Canvas(30, 34)
    tankard(c, 4, 6, 1.0)
    return c.finish()


def main():
    names = os.environ.get("ONLY", "").split(",") if os.environ.get("ONLY") else list(SPECS)
    imgs = [figure(SPECS[n]) for n in names]
    sheet = np.zeros((H + 8, len(imgs) * (W + 6) + 6, 4), np.uint8)
    sheet[:, :, :3] = (96, 66, 44)
    sheet[:, :, 3] = 255
    for i, im in enumerate(imgs):
        m = im[:, :, 3] > 0
        x0 = 6 + i * (W + 6)
        sheet[4 : 4 + H, x0 : x0 + W, :3][m] = im[:, :, :3][m]
    open(os.environ.get("OUT", "/tmp/chibi.png"), "wb").write(png(up(sheet, int(os.environ.get("K", "4")))))


if __name__ == "__main__":
    main()
