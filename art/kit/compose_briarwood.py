"""Briarwood's painted parts for the web. The board re-lays itself to the screen's shape
(`board/shape.ts`), so nothing is prebuilt per map: the table places these parts at runtime.

Reads the cleaned kit (`art/kit/clean/briarwood/<skin>/`, from `briarwood.py clean`) and writes
`web/static/art/briarwood/<skin>/`:

- `ground.webp`, `ground-winter.webp`, `path.webp`, `water.webp`: seamless tiles (SVG patterns);
- `clearing-<slots>.webp` (and `@2x`): a glade's painted clearing, its pads where `px-layout.json`
  stands buildings, `ART` px per art pixel;
- `<tree>.webp` (and `@2x`): woodland scenery placed in the forests;
- `<piece>.seat-N.webp` (and `@2x`): a grey piece tinted whole to seat N with a dark outline;
- `kit.json`: sizes and foot points, in pixels at 1x;
- `pilot.webp` (with `--pilot`): the standard map drawn from these parts, for the look sign-off.

    python3 compose_briarwood.py [--skin storybook] [--pilot]
"""

from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
import guides_glade  # noqa: E402
import kit  # noqa: E402
from compose_emberholm import outlined, save  # noqa: E402
from followers_marchwall import seat_colours  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MAPS = ROOT / "web/src/lib/games/briarwood/maps"
ART = 2  # web pixels per art pixel at 1x (a glade's ring is `rPx` art pixels)
TILES = {"ground": 512, "ground-winter": 512, "path": 256, "water": 256, "ground-mountain": 512, "path-stone": 256}
# Each part's height in art px. The board's pieces follow the pilot's scale (a unit is the cat's
# width, about 27 art px); the small icons, portraits and cards keep the size the old sprites took
# in their layouts (their old sprite sheet), so nothing moves.
SCENERY = {"oak": 96, "maple": 104, "birch": 100, "firs": 104, "bush": 44, "boulder": 36,
           "willow": 104, "pine": 112, "crag": 84}
PIECES = {"cat": 46, "eagle": 48, "hedgehog": 43, "otter": 46, "sawmill": 40, "workshop": 40,
          "lodge": 43, "roost": 57, "garden": 29, "plot": 14, "mark-flag": 46, "mark-count": 24,
          "lizard": 48, "trader": 46, "mole": 43, "crow": 48, "den": 40, "citadel": 52, "market": 46, "trade": 44,
          "dam": 34, "unrest": 26, "tunnel": 20}  # tinted to the seat
PLAIN = {"ferry": 24, "rubble": 42, "burrow": 110, **{f"head-{n}": 26 for n in ("crow", "lizard", "mole", "trader")},
         "mark-plate": 18, "mark-timber": 17, "timber": 16, "ruin": 36, "tower": 54, "plaque-fox": 28, "plaque-mouse": 28, "plaque-rabbit": 28,
         "card-fox": 32, "card-mouse": 32, "card-rabbit": 32, "card-bird": 32,
         **{f"head-{n}": 26 for n in ("cat", "eagle", "hedgehog", "otter")},
         **{f"suit-{n}": 16 for n in ("fox", "mouse", "rabbit", "bird")},
         **{f"item-{n}": 16 for n in ("bag", "boots", "coins", "crossbow", "hammer", "kettle", "sword", "torch")},
         **{f"emblem-{n}": 16 for n in ("ambush", "dominance", "keep", "wrath")}}
SEAT_PIECES = tuple(PIECES)


def sprite(clean: Path, name: str, h_art: float, colour: np.ndarray | None) -> tuple[list[Image.Image], dict]:
    """A sprite at 1x and 2x, tinted whole to `colour` and outlined when it is a seat's piece."""
    meta = json.loads((clean / "kit.json").read_text())[name]
    src = kit.load(clean / f"{name}.png")
    if colour is not None:
        lum = src[..., :3].mean(-1, keepdims=True)
        src = np.dstack([np.clip(colour * (0.45 + lum), 0, 1), src[..., 3:]])
    a = Image.fromarray((np.clip(src, 0, 1) * 255).astype(np.uint8), "RGBA")
    out, info = [], {}
    for k in (1, 2):
        h = round(h_art * ART * k)
        s = h / a.height
        im = a.resize((max(1, round(a.width * s)), h), Image.Resampling.LANCZOS)
        pad = 0
        if colour is not None:
            im, pad = outlined(im, k)
        fx, fy = meta.get("foot", (a.width / 2, a.height))
        info = {"w": im.width // k, "h": im.height // k, "fx": round((fx * s + pad) / k, 1), "fy": round((fy * s + pad) / k, 1)}
        out.append(im)
    return out, info


def write(web: Path, name: str, ims: list[Image.Image]) -> None:
    for im, suffix in zip(ims, ("", "@2x")):
        save(im, web / f"{name}{suffix}.webp")


def build(clean: Path, web: Path) -> dict:
    have = {p.stem for p in clean.glob("*.png")}
    sizes: dict = {}
    for name, px in TILES.items():
        if name in have:
            save(Image.open(clean / f"{name}.png").convert("RGB").resize((px, px), Image.Resampling.LANCZOS), web / f"{name}.webp", 84)
    d_art = 2 * guides_glade.radius() / guides_glade.K
    for slots in guides_glade.SLOTS:
        name = f"clearing-{slots}"
        if name in have:
            a = Image.open(clean / f"{name}.png").convert("RGBA")
            ims = [a.resize((round(d_art * ART * k),) * 2, Image.Resampling.LANCZOS) for k in (1, 2)]
            write(web, name, ims)
            sizes[name] = {"w": ims[0].width, "h": ims[0].height, "fx": ims[0].width / 2, "fy": ims[0].height / 2}
    for name, h in {**SCENERY, **PLAIN}.items():
        if name in have:
            ims, sizes[name] = sprite(clean, name, h, None)
            write(web, name, ims)
    # Full-resolution suit paintings for the big card faces (`cardart-<suit>`); the small
    # `card-<suit>` icons above stay tiny for the panels that use them as glyphs.
    for suit in ("fox", "mouse", "rabbit", "bird"):
        name = f"card-{suit}"
        if name in have:
            a = Image.open(clean / f"{name}.png").convert("RGB")
            ims = [a.resize((round(a.width * 184 * k / a.height), 184 * k), Image.Resampling.LANCZOS) for k in (1, 2)]
            write(web, f"cardart-{suit}", ims)
    for s, colour in enumerate(seat_colours()):
        for name in SEAT_PIECES:
            if name in have:
                ims, sizes[name] = sprite(clean, name, PIECES[name], colour)
                sizes[name]["seats"] = True
                write(web, f"{name}.seat-{s}", ims)
    return sizes


# ---- the pilot: the standard map drawn from the parts, for sign-off ----

SPREAD, R, R_PX = 1.48, 110, 70  # `board/shape.ts`, `board.logic.ts`, `px-layout.json`


def pilot(web: Path, sizes: dict, map_id: str = "standard") -> None:
    m = json.loads((MAPS / f"{map_id}.json").read_text())
    s = R_PX * ART / R  # web px per board unit
    xs, ys = [g["x"] for g in m["glades"]], [g["y"] for g in m["glades"]]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    margin = (R + 40) * s
    pos = [((g["x"] - cx) * SPREAD * s, (g["y"] - cy) * SPREAD * s) for g in m["glades"]]
    x0, y0 = min(p[0] for p in pos) - margin, min(p[1] for p in pos) - margin
    pos = [(x - x0, y - y0) for x, y in pos]
    W, H = round(max(p[0] for p in pos) + margin), round(max(p[1] for p in pos) + margin)

    def tiled(name: str) -> Image.Image:
        t = Image.open(web / f"{name}.webp").convert("RGBA")
        out = Image.new("RGBA", (W, H))
        for ty in range(0, H, t.height):
            for tx in range(0, W, t.width):
                out.paste(t, (tx, ty))
        return out

    def ribbon(a: tuple, b: tuple, width: float, bend: float, mask: ImageDraw.ImageDraw) -> list[tuple]:
        (ax, ay), (bx, by) = a, b
        dx, dy = bx - ax, by - ay
        n = math.hypot(dx, dy) or 1
        mx, my = (ax + bx) / 2 - dy / n * bend, (ay + by) / 2 + dx / n * bend
        pts = [((1 - t) ** 2 * ax + 2 * (1 - t) * t * mx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * my + t * t * by) for t in (i / 24 for i in range(25))]
        mask.line(pts, fill=255, width=round(width), joint="curve")
        for p in (pts[0], pts[-1]):
            mask.ellipse((p[0] - width / 2, p[1] - width / 2, p[0] + width / 2, p[1] + width / 2), fill=255)
        return pts

    out = tiled("ground")
    path_mask, water_mask = Image.new("L", (W, H)), Image.new("L", (W, H))
    for a, b in m["paths"]:
        ribbon(pos[a], pos[b], 0.3 * R * s, 0, ImageDraw.Draw(path_mask))
    for a, b in m["rivers"]:
        ribbon(pos[a], pos[b], 0.36 * R * s, 0.35 * R * s, ImageDraw.Draw(water_mask))
    for name, mask, edge in (("path", path_mask, (92, 66, 40)), ("water", water_mask, (40, 70, 60))):
        soft = mask.filter(ImageFilter.GaussianBlur(2))
        rim = Image.new("RGBA", (W, H), edge + (150,))
        rim.putalpha(mask.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(2)).point(lambda v: v * 0.55))
        out.alpha_composite(rim)
        layer = tiled(name)
        layer.putalpha(soft)
        out.alpha_composite(layer)
    for g, (x, y) in zip(m["glades"], pos):
        c = Image.open(web / f"clearing-{g['slots']}@2x.webp").convert("RGBA")
        c = c.resize((sizes[f"clearing-{g['slots']}"]["w"],) * 2, Image.Resampling.LANCZOS)
        out.alpha_composite(c, (round(x - c.width / 2), round(y - c.height / 2)))
    # scenery: scattered clear of glades and the paths and rivers, drawn back to front
    rnd = random.Random(7)
    taken = np.asarray(path_mask.filter(ImageFilter.MaxFilter(31))) | np.asarray(water_mask.filter(ImageFilter.MaxFilter(31)))
    stamps = []
    names = [n for n in SCENERY if n in sizes]
    def clear(x: float, y: float, h: float) -> bool:
        """Whether a sprite standing at (x, y), `h` tall, keeps its whole height off the clearings,
        paths and water: tested from its foot up its middle."""
        for t in (0, 0.25, 0.5, 0.75):
            px, py = x, y - t * h
            if 0 <= py < H and 0 <= px < W and taken[int(py), int(px)]:
                return False
            if any(math.hypot(px - gx, py - gy) < 1.12 * R * s for gx, gy in pos):
                return False
        return True

    for _ in range(4000):
        name = rnd.choice(names)
        x, y = rnd.uniform(0, W), rnd.uniform(0, H + 0.5 * R * s)
        if not clear(x, y, sizes[name]["h"]) or any(math.hypot(x - sx, y - sy) < 0.5 * R * s for _, sx, sy in stamps):
            continue
        stamps.append((name, x, y))
    for name, x, y in sorted(stamps, key=lambda t: t[2]):
        put(out, web, sizes, name, x, y)
    # a few pieces, to judge their scale against the clearings
    lay = json.loads((ROOT / "web/src/lib/games/briarwood/board/px-layout.json").read_text())
    for gi in (0, 2, 5):
        x, y = pos[gi]
        k = ART
        for sx, sy in lay["slots"][str(m["glades"][gi]["slots"])][:1]:
            put(out, web, sizes, "sawmill.seat-0", x + sx * k, y + (sy + lay["buildingFoot"]) * k)
        for i in range(3):
            put(out, web, sizes, f"cat.seat-{i % 2}", x + (i - 1) * lay["warriors"]["step"] * k, y + lay["warriors"]["y"] * k)
    save(out.convert("RGB"), web / "pilot.webp", 88)
    print("wrote", web / "pilot.webp", f"{W}x{H}")


def put(out: Image.Image, web: Path, sizes: dict, name: str, x: float, y: float) -> None:
    path = web / f"{name}.webp"
    if not path.exists():
        return
    im = Image.open(path).convert("RGBA")
    m = sizes[name.split(".")[0]]
    out.alpha_composite(im, (round(x - m["fx"]), round(y - m["fy"])))


def main() -> None:
    kit.args(sys.argv[1:])
    p = kit.paths("briarwood")
    sizes = build(p.clean, p.web)
    (p.web / "kit.json").write_text(json.dumps({"art": ART, "pieces": sizes}, indent=1, sort_keys=True) + "\n")
    if "--pilot" in sys.argv:
        pilot(p.web, sizes)
    print("wrote", p.web)


if __name__ == "__main__":
    main()
