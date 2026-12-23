"""Briarwood's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/briarwood.py clean [--skin S]` cuts every sheet in `art/kit/src/briarwood/<skin>/`
into `art/kit/clean/briarwood/<skin>/<id>.png` plus `kit.json`. The clearings are cut where their
guide (`guides_glade.py`) drew them and fitted to the guide's disc, with anything outside it
removed; trees and pieces are found on their sheets like Marchwall's items; the ground, path and
water textures are made to tile.

The board re-lays itself to the screen, so nothing is composed per map: the table places these
parts at runtime (`board/PaintedWoods.svelte`).
"""

from __future__ import annotations

import json
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import guides_glade  # noqa: E402
import kit  # noqa: E402

PATHS = kit.paths("briarwood")
SRC, CLEAN = PATHS.src, PATHS.clean

# Clearings, left to right on their guide sheet, by slot count.
CLEARINGS = {"sheet-05-clearings": [f"clearing-{n}" for n in guides_glade.SLOTS]}
SUITS = ("fox", "mouse", "rabbit", "bird")
ITEMS = {
    "sheet-06-trees": ["oak", "maple", "birch", "firs", "bush", "boulder"],
    "sheet-07-pieces": ["cat", "sawmill"],
    "sheet-08-warriors": ["eagle", "hedgehog", "otter"],
    "sheet-09-buildings": ["workshop", "lodge", "roost", "garden"],
    "sheet-10-tokens": ["timber", "plot", "ruin", "tower"],
    "sheet-11-items": [f"item-{n}" for n in ("bag", "boots", "coins", "crossbow", "hammer", "kettle", "sword", "torch")],
    "sheet-12-suits-plaques": [f"suit-{n}" for n in SUITS] + [f"plaque-{n}" for n in SUITS[:3]],
    "sheet-16-board-marks": ["mark-flag", "mark-count", "mark-plate", "mark-timber"],
    "sheet-18-warriors-expansions": ["lizard", "trader", "mole", "crow"],
    "sheet-19-buildings-expansions": ["den", "citadel", "market", "trade"],
    "sheet-20-tokens-expansions": ["dam", "unrest", "tunnel", "ferry", "rubble", "burrow"],
    "sheet-21-heads-expansions": ["head-crow", "head-lizard", "head-mole", "head-trader"],
    "sheet-24-trees-expansions": ["willow", "pine", "crag"],
    "sheet-17-mouse": ["suit-mouse"],  # repainted on a yellow field: replaces the mouse badge of sheet 12
    "sheet-13-heads": [f"head-{n}" for n in ("cat", "eagle", "hedgehog", "otter")],
    "sheet-14-card-views": [f"card-{n}" for n in SUITS],
    "sheet-15-emblems": [f"emblem-{n}" for n in ("ambush", "dominance", "keep", "wrath")],
}
PAIRS = {"sheet-11-items": (1,)}  # the boots: two of them, with a gap between
TEXTURES = {
    "sheet-01-tex-ground": ("ground", 1024),
    "sheet-02-tex-ground-winter": ("ground-winter", 1024),
    "sheet-03-tex-path": ("path", 512),
    "sheet-04-tex-water": ("water", 512),
    "sheet-22-tex-ground-mountain": ("ground-mountain", 1024),
    "sheet-23-tex-path-stone": ("path-stone", 512),
}
TOLERANCE = 0.08  # a clearing painted more than this off its guide is reported


def source(sheet: str) -> pathlib.Path | None:
    found = sorted(SRC.glob(f"{sheet}.*"))
    return found[0] if found else None


def disc_mask(d: int) -> np.ndarray:
    img = Image.new("L", (d * 4, d * 4), 0)
    ImageDraw.Draw(img).ellipse((0, 0, d * 4 - 1, d * 4 - 1), fill=255)
    return np.asarray(img.resize((d, d), Image.Resampling.LANCZOS), np.float32) / 255


def clean_clearings(sheet: str) -> dict:
    """Each clearing cut at its guide's disc. The painting is placed back where the guide drew it
    (not refitted to what was painted), so the pads stay where buildings stand."""
    src = kit.load(source(sheet))
    gw, gh = Image.open(HERE / "guides" / "briarwood-clearings.png").size
    rgba = kit.key(kit.resize(src, gw, gh) if src.shape[:2] != (gh, gw) else src, **kit.key_args())
    r = guides_glade.radius()
    d = round(2 * r)
    out = {}
    for id_, (cx, cy) in zip(CLEARINGS[sheet], guides_glade.centres()):
        x0, y0 = round(cx - r), round(cy - r)
        crop = rgba[y0 : y0 + d, x0 : x0 + d].copy()
        ys, xs = np.nonzero(crop[..., 3] > 0.5)
        sx, sy = (xs.max() - xs.min() + 1) / d, (ys.max() - ys.min() + 1) / d
        crop[..., 3] = disc_mask(d)  # the disc is opaque: grass painted to its edge
        kit.save(crop, CLEAN / f"{id_}.png")
        out[id_] = {"w": d, "h": d, "sheet": sheet, "art_px": guides_glade.K}
        flag = "  REGENERATE: too far off its guide" if max(abs(sx - 1), abs(sy - 1)) > TOLERANCE else ""
        print(f"{id_:16} painted {sx:.3f} x {sy:.3f} of its disc{flag}", flush=True)
    return out


def clean_items(sheet: str) -> dict:
    names = ITEMS[sheet]
    pieces = kit.cut(kit.key(kit.load(source(sheet)), **kit.key_args()), len(names), pairs=PAIRS.get(sheet, ()))
    out = {}
    for id_, piece in zip(names, pieces):
        img = piece["img"]
        kit.save(img, CLEAN / f"{id_}.png")
        out[id_] = {"w": img.shape[1], "h": img.shape[0], "foot": piece["foot"], "sheet": sheet}
        print(f"{id_:16} {img.shape[1]} x {img.shape[0]}", flush=True)
    return out


def clean_texture(sheet: str) -> dict:
    id_, size = TEXTURES[sheet]
    tile = kit.seamless(kit.load(source(sheet)), size)
    kit.save(np.dstack([tile, np.ones(tile.shape[:2], np.float32)]), CLEAN / f"{id_}.png")
    print(f"{id_:16} tile {size}", flush=True)
    return {id_: {"w": size, "h": size, "sheet": sheet, "tile": True}}


def clean() -> dict:
    index: dict = {}
    for fn, sheets in ((clean_clearings, CLEARINGS), (clean_items, ITEMS), (clean_texture, TEXTURES)):
        for sheet in sheets:
            if source(sheet):
                index.update(fn(sheet))
    CLEAN.mkdir(parents=True, exist_ok=True)
    for old in CLEAN.glob("*.png"):  # an asset no longer named
        if old.stem not in index:
            old.unlink()
    (CLEAN / "kit.json").write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
    return index


if __name__ == "__main__":
    cmd = kit.args(sys.argv[1:])
    {"clean": clean}[cmd[0] if cmd else "clean"]()
