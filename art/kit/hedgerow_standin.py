"""Drawn stand-ins for Hedgerow's unpainted sheets, laid out as the prompts ask, so the cutting and
the table can be tried before any painting: a plain bird in roughly its own colours, read from its
field marks, in its habitat."""

from __future__ import annotations

import math
import pathlib
import random
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hedgerow as kit_of  # noqa: E402

MAGENTA = (255, 0, 255)
INK = (58, 44, 34)
COLOURS = {
    "white": (246, 244, 236), "black": (40, 40, 46), "grey": (142, 150, 158), "slate": (86, 100, 116),
    "brown": (138, 102, 70), "chestnut": (150, 74, 44), "rusty": (184, 88, 48), "red": (196, 48, 40),
    "crimson": (188, 34, 52), "orange": (226, 122, 44), "yellow": (240, 204, 64), "gold": (222, 172, 60),
    "golden": (206, 160, 84), "green": (92, 130, 74), "olive": (124, 126, 74), "blue": (74, 122, 178),
    "pink": (232, 158, 150), "buff": (216, 184, 134), "sandy": (206, 178, 130), "tawny": (184, 134, 80),
    "cream": (240, 226, 190), "creamy": (240, 226, 190), "pinkish": (222, 170, 150), "purple": (112, 76, 120),
    "silver": (190, 200, 208), "brick": (178, 74, 50), "copper": (180, 98, 52), "chocolate": (92, 62, 46),
    "sooty": (60, 56, 56), "dark": (74, 66, 62), "pale": (222, 216, 200), "lemon": (242, 220, 80),
    "tortoiseshell": (150, 90, 54), "dead": (150, 116, 78), "plain": (150, 124, 94), "rose": (222, 96, 96),
}  # fmt: skip
PARTS = {
    "head": r"head|hood|cap|crown|face|nape",
    "breast": r"breast|underside|belly|below|flanks",
    "back": r"back|body|wings?|swan|goose|bird|heron|wader|gull|hawk|falcon|eagle|crow|owl|finch|above|grouse|pigeon|dove",
    "bill": r"bill",
}
SKY = {"C": ((214, 226, 196), (120, 150, 96)), "M": ((226, 230, 206), (212, 184, 106)), "R": ((210, 226, 230), (122, 164, 178))}


def facts() -> dict[str, tuple[str, str]]:
    """Family and first habitat, by the game's own list."""
    text = (kit_of.kit.ROOT / "crates/games/hedgerow/data/birds.txt").read_text()
    rows = [r.split(";") for r in text.splitlines() if r and r[0] != "#"]
    return {r[1]: (r[2], r[3][0]) for r in rows}


def colours(marks: str) -> dict[str, tuple[int, int, int]]:
    """The colour named nearest before each part of the bird."""
    words = re.findall(r"[a-z]+", marks.lower())
    found: dict[str, tuple[int, int, int]] = {}
    for part, names in PARTS.items():
        for i, w in enumerate(words):
            if part not in found and re.fullmatch(names, w):
                near = [c for c in reversed(words[max(0, i - 4) : i]) if c in COLOURS]
                if near:
                    found[part] = COLOURS[near[0]]
    first = next((COLOURS[w] for w in words if w in COLOURS), COLOURS["brown"])
    back = found.get("back", first)
    return {
        "back": back,
        "head": found.get("head", back),
        "breast": found.get("breast", tuple((c + 240) // 2 for c in back)),
        "bill": found.get("bill", (70, 62, 56)),
    }


def ground(w: int, h: int, home: str, r: random.Random) -> Image.Image:
    sky, land = SKY[home]
    ys = np.linspace(0, 1, h)[:, None, None]
    img = np.array(sky) * (1 - ys) + (np.array(sky) * 0.4 + np.array(land) * 0.6) * ys
    pic = Image.fromarray(np.broadcast_to(img, (h, w, 3)).astype(np.uint8))
    d = ImageDraw.Draw(pic)
    top = int(h * 0.62)
    d.rectangle([0, top, w, h], fill=land)
    for _ in range(w * h // 1600):
        x, y = r.randrange(w), r.randrange(top - 12, h)
        shade = tuple(max(0, min(255, c + r.randint(-22, 18))) for c in land)
        if home == "R":
            d.line([x, y, x + r.randint(12, 46), y], fill=shade, width=2)
        else:
            d.line([x, y, x + r.randint(-5, 5), y - r.randint(10, 34)], fill=shade, width=2)
    return pic.filter(ImageFilter.GaussianBlur(1.4))


def bird(w: int, h: int, name: str, marks: str, r: random.Random) -> Image.Image:
    family, home = facts()[name]
    pic = ground(w, h, home, r)
    c = colours(marks)
    d = ImageDraw.Draw(pic)
    u = w / 11.5
    swims = "swimming" in marks or (family == "wildfowl" and "Goose" not in name)
    tall = family == "waterbird" and not swims
    neck = 1.7 if re.search(r"Swan|Goose|Heron|Egret|Crane|Stork|Spoonbill|Bittern", name) else 0.6 if tall else 0.0
    leg = {"wader": 2.0, "waterbird": 2.6}.get(family, 0.9) if not swims else 0
    bill = {"wader": 2.0, "waterbird": 1.8, "wildfowl": 1.0, "seabird": 1.1}.get(family, 0.6)
    small = {"warbler": 0.8, "finch": 0.84, "thrush": 0.9}.get(family, 1.0)
    cx, cy = w * 0.47, h * (0.42 if leg < 2 else 0.38)
    bw, bh = 2.7 * u * small, 1.6 * u * small
    line = max(2, round(u / 9))
    if leg:
        foot = min(cy + bh + leg * u, h * 0.66)
        for dx in (-0.3, 0.5):
            d.line([cx + dx * u, cy + bh * 0.8, cx + dx * u, foot], fill=INK, width=line + 1)
        d.line([cx - 2.6 * u, foot, cx + 2.6 * u, foot], fill=INK, width=line * 2)
    d.polygon([(cx - bw * 0.7, cy - bh * 0.2), (cx - bw * 1.6, cy + bh * 0.1), (cx - bw * 1.5, cy + bh * 0.6), (cx - bw * 0.5, cy + bh * 0.6)], fill=c["back"], outline=INK, width=line)
    hx, hy = cx + bw * 0.95, cy - bh * 0.95 - neck * u
    if neck:
        d.line([(cx + bw * 0.6, cy), (hx, hy)], fill=INK, width=round(0.95 * u))
        d.line([(cx + bw * 0.6, cy), (hx, hy)], fill=c["head"], width=round(0.8 * u))
    d.ellipse([cx - bw, cy - bh, cx + bw, cy + bh], fill=c["breast"], outline=INK, width=line)
    d.chord([cx - bw + line, cy - bh + line, cx + bw - line, cy + bh - line], 150, 340, fill=c["back"])
    d.ellipse([cx - bw * 0.85, cy - bh * 0.5, cx + bw * 0.45, cy + bh * 0.42], fill=tuple(int(x * 0.86) for x in c["back"]), outline=INK, width=line)
    hr = 1.05 * u * small
    d.polygon([(hx + hr * 0.8, hy - hr * 0.3), (hx + hr + bill * u, hy + hr * (0.5 if family == "prey" else 0.15)), (hx + hr * 0.8, hy + hr * 0.4)], fill=c["bill"], outline=INK, width=line)
    d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=c["head"], outline=INK, width=line)
    d.ellipse([hx + hr * 0.2, hy - hr * 0.4, hx + hr * 0.55, hy - hr * 0.05], fill=(20, 18, 18), outline=(250, 246, 230), width=max(1, line // 2))
    return pic


def scene(w: int, h: int, id_: str, r: random.Random) -> Image.Image:
    """Anything else: a plain field in a colour of its own."""
    if id_.startswith("back") or id_ == "twitcher":
        base = {"back-bird": (76, 104, 66), "back-study": (126, 84, 54), "back-plan": (196, 152, 62)}.get(id_, (118, 132, 96))
        pic = Image.new("RGB", (w, h), base)
        d = ImageDraw.Draw(pic)
        for i in range(-h, w, max(8, w // 14)):
            d.line([i, 0, i + h, h], fill=tuple(x + 12 for x in base), width=3)
        d.ellipse([w * 0.22, h * 0.3, w * 0.78, h * 0.7], fill=(242, 232, 206), outline=INK, width=5)
        d.line([w * 0.38, h * 0.6, w * 0.62, h * 0.4], fill=INK, width=max(6, w // 26))
        return pic
    pic = ground(w, h, "CMR"[r.randrange(3)], r)
    d = ImageDraw.Draw(pic)
    for _ in range(4):
        x, y, s = r.uniform(0.25, 0.75) * w, r.uniform(0.25, 0.5) * h, r.uniform(0.06, 0.16) * w
        d.ellipse([x - s, y - s, x + s, y + s], fill=r.choice(list(COLOURS.values())), outline=INK, width=4)
    return pic


def tokens() -> Image.Image:
    img = Image.new("RGB", (2720, 1530), MAGENTA)
    d = ImageDraw.Draw(img)
    at = lambda i: (300 + i * 424, 765)
    o = {"outline": INK, "width": 12}
    x, y = at(0)
    for k in range(5):
        a = math.pi * (1.1 + k * 0.32)
        px, py = x + 95 * math.cos(a), y + 95 * math.sin(a) + 40
        d.ellipse([px - 62, py - 62, px + 62, py + 62], fill=(122, 176, 66), **o)
    x, y = at(1)
    d.line([x, y + 170, x, y - 60], fill=INK, width=16)
    for k in range(4):
        for s in (-1, 1):
            d.ellipse([x + s * 42 - 40, y - 150 + k * 60, x + s * 42 + 40, y - 60 + k * 60], fill=(232, 182, 58), **o)
    x, y = at(2)
    for dx, dy in ((-66, 40), (66, 40), (0, -60)):
        d.ellipse([x + dx - 74, y + dy - 74, x + dx + 74, y + dy + 74], fill=(206, 44, 44), **o)
    x, y = at(3)
    d.polygon([(x + 70, y), (x + 170, y - 80), (x + 170, y + 80)], fill=(92, 142, 184), **o)
    d.ellipse([x - 170, y - 85, x + 100, y + 85], fill=(126, 176, 212), **o)
    d.ellipse([x - 120, y - 30, x - 92, y - 2], fill=INK)
    x, y = at(4)
    d.arc([x - 40, y - 40, x + 180, y + 120], 280, 120, fill=INK, width=18)
    d.ellipse([x - 140, y - 60, x + 110, y + 120], fill=(158, 106, 66), **o)
    d.ellipse([x - 100, y - 110, x - 40, y - 40], fill=(180, 128, 86), **o)
    d.ellipse([x - 100, y + 5, x - 76, y + 29], fill=INK)
    x, y = at(5)
    d.ellipse([x - 105, y - 150, x + 105, y + 130], fill=(246, 236, 212), **o)
    for dx, dy in ((-40, -50), (30, -10), (-20, 50), (48, 60)):
        d.ellipse([x + dx - 12, y + dy - 12, x + dx + 12, y + dy + 12], fill=(150, 112, 78))
    return img


def nests() -> Image.Image:
    img = Image.new("RGB", (2720, 1530), MAGENTA)
    d = ImageDraw.Draw(img)
    o = {"outline": INK, "width": 12}
    at = lambda i: (300 + i * 424, 765)
    x, y = at(0)
    d.ellipse([x - 170, y - 20, x + 170, y + 110], fill=(208, 178, 128), **o)
    d.ellipse([x - 60, y - 40, x + 5, y + 50], fill=(246, 236, 212), **o)
    d.ellipse([x, y - 40, x + 65, y + 50], fill=(246, 236, 212), **o)
    x, y = at(1)
    for k in range(-3, 4):
        d.line([x + k * 44, y + 150, x + k * 58, y - 170], fill=(120, 146, 66), width=24)
    d.chord([x - 120, y - 110, x + 120, y + 130], 0, 180, fill=(206, 176, 92), **o)
    x, y = at(2)
    d.line([x, y + 170, x, y + 40], fill=(110, 78, 52), width=40)
    d.line([x - 10, y + 60, x - 160, y - 60], fill=(110, 78, 52), width=26)
    d.line([x + 10, y + 60, x + 160, y - 60], fill=(110, 78, 52), width=26)
    d.chord([x - 130, y - 150, x + 130, y + 80], 0, 180, fill=(150, 108, 70), **o)
    x, y = at(3)
    d.rectangle([x - 100, y - 170, x + 100, y + 150], fill=(140, 116, 88), **o)
    d.ellipse([x - 52, y - 80, x + 52, y + 24], fill=(44, 32, 26), **o)
    x, y = at(4)
    d.ellipse([x - 150, y - 150, x + 150, y + 140], fill=(116, 138, 92), **o)
    d.ellipse([x + 10, y - 50, x + 90, y + 30], fill=(44, 32, 26), **o)
    x, y = at(5)
    d.rectangle([x - 14, y + 60, x + 14, y + 170], fill=(120, 86, 56), **o)
    d.polygon([(x - 170, y - 40), (x, y - 160), (x + 170, y - 40)], fill=(168, 120, 74), **o)
    d.rectangle([x - 150, y + 30, x + 150, y + 74], fill=(150, 106, 66), **o)
    return img


def front(r: random.Random) -> Image.Image:
    """The home page's cover: three birds over a hedge."""
    pic = ground(1920, 1080, "M", r)
    marks = {n: m for _, some in kit_of.birds() for n, m in some}
    for i, name in enumerate(("Robin", "Wren", "Goldfinch")):
        one = bird(600, 600, name, marks[name], r)
        soft = Image.new("L", one.size, 0)
        ImageDraw.Draw(soft).ellipse([60, 60, 540, 480], fill=255)
        pic.paste(one, (60 + i * 600, 220 + (i % 2) * 120), soft.filter(ImageFilter.GaussianBlur(24)))
    return pic


def rough(img: Image.Image) -> np.ndarray:
    """As a generator hands it over: soft edges and JPEG noise."""
    a = np.asarray(img.filter(ImageFilter.GaussianBlur(0.9)), np.float32) / 255
    noise = np.random.default_rng(1).normal(0, 0.006, a.shape)
    return np.clip(a + noise, 0, 1).astype(np.float32)


def sheet(name: str) -> np.ndarray:
    r = random.Random(name)
    if name == "03-tokens":
        return rough(tokens())
    if name == "22-nests":
        return rough(nests())
    if name == "05-table":
        img = np.random.default_rng(5).normal(0, 0.012, (1024, 1024, 1)) + np.array([0.80, 0.83, 0.77])
        return np.clip(img, 0, 1).astype(np.float32)
    if name == "24-cover":
        return rough(front(r))
    ids, per_row = kit_of.sheets()[name]
    marks = {f"bird-{kit_of.slug(n)}": (n, m) for _, some in kit_of.birds() for n, m in some}
    rows = -(-len(ids) // per_row)
    square = ids[0].startswith("bird-")
    ratio = 6.0 if name == "01-reserve" else 1.0 if square else 2 / 3
    W, H = (2720, 2040) if square else (2720, 1530)
    cw = min((W - 40) / per_row - 30, ((H - 40) / rows - 30) * ratio)
    ch = cw / ratio
    out = Image.new("RGB", (W, H), MAGENTA)
    for i, id_ in enumerate(ids):
        w, h = round(cw + r.uniform(-8, 4)), round(ch + r.uniform(-8, 4))
        if id_ in kit_of.BANDS:
            pic = ground(w, h, "CMR"[kit_of.BANDS.index(id_)], r)
        elif id_ in marks:
            pic = bird(w, h, *marks[id_], r)
        else:
            pic = scene(w, h, id_, r)
        x = (i % per_row + 0.5) * W / per_row - cw / 2 + r.uniform(-5, 5)
        y = (i // per_row + 0.5) * H / rows - ch / 2 + r.uniform(-5, 5)
        out.paste(pic, (round(x), round(y)))
    return rough(out)
