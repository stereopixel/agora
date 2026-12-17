"""Quayside's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/quayside.py clean [--skin S]` cuts every sheet in `art/kit/src/quayside/<skin>/`
into `art/kit/clean/quayside/<skin>/<id>.png` plus `kit.json`. The town re-lays itself to the
screen's shape (`svgTown.ts`), so nothing is composed per layout: ground textures tile as patterns
and the table places the shop tiles and props at runtime.
"""

from __future__ import annotations

import json
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("quayside")
SRC, CLEAN = PATHS.src, PATHS.clean

# The 12 trades in `TRADES` order (`#lib/engine/quayside.js`); a sheet may hold only some of them.
TRADES = ["chandler", "sailmaker", "lanterns", "fishmonger", "bakery", "cooper",
          "ropewalk", "smokehouse", "tavern", "shipyard", "warehouse", "brewery"]
ITEMS = {
    "sheet-05-shops": ["tile-bakery", "tile-shipyard", "tile-tavern"],
    "sheet-06-props": ["linden", "barge", "lamp"],
    "sheet-07-shops-b": ["tile-chandler", "tile-sailmaker", "tile-lanterns"],
    "sheet-08-shops-c": ["tile-fishmonger", "tile-cooper", "tile-ropewalk"],
    "sheet-09-shops-d": ["tile-smokehouse", "tile-warehouse", "tile-brewery"],
    "sheet-10-marks": ["stake", "plate"],
    "sheet-11-trees": ["blossom", "poplar", "pollard", "bush", "tulips"],
    "sheet-12-street": ["bench", "stall-red", "stall-blue", "crates", "barrels", "handcart", "bicycle", "bollard"],
    "sheet-13-plaza": ["fountain", "crane"],
    "sheet-14-boats": ["barge-red", "rowboat", "barge-blue"],
}
TEXTURES = {
    "sheet-01-tex-cobble": ("cobble", 1024),
    "sheet-02-tex-canal": ("canal", 1024),
    "sheet-03-tex-quay": ("quay", 1024),
    "sheet-04-tex-lot": ("lot", 1024),
    "sheet-15-tex-lawn": ("lawn", 1024),
    "sheet-16-tex-brickwall": ("brickwall", 1024),
    "sheet-17-tex-quaywall": ("quaywall", 1024),
}


def source(sheet: str) -> pathlib.Path | None:
    found = sorted(SRC.glob(f"{sheet}.*"))
    return found[0] if found else None


def clean_items(sheet: str) -> dict:
    names = ITEMS[sheet]
    pieces = kit.cut(kit.key(kit.load(source(sheet)), **kit.key_args()), len(names))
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
    for fn, sheets in ((clean_items, ITEMS), (clean_texture, TEXTURES)):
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
