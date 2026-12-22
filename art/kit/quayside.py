"""Quayside's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/quayside.py clean [--skin S]` cuts every sheet in `art/kit/src/quayside/<skin>/`
into `art/kit/clean/quayside/<skin>/<id>.png` plus `kit.json`:
- `town.png`: the whole guide-painted Dutch canal & harbour city (`sheet-18-town`);
- `water.png`: seamless harbour water continuation colour-matched to `town.png`'s bottom edge;
- `tile-<trade>.png` (12 Delft shop tiles), `stake.png` (claim post) and `plate.png` (number plate);
- `flag`/`marker` (owned-lot candidates), `tile` (the folded sealed paper: a shop tile in hand) and `shop`/`sign`/`stall` (shop candidates).
"""

from __future__ import annotations

import json
import pathlib
import sys

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("quayside")
SRC, CLEAN = PATHS.src, PATHS.clean

# The 12 trades in `TRADES` order (`#lib/engine/quayside.js`).
TRADES = ["chandler", "sailmaker", "lanterns", "fishmonger", "bakery", "cooper",
          "ropewalk", "smokehouse", "tavern", "shipyard", "warehouse", "brewery"]
ITEMS = {
    "sheet-05-shops": ["tile-bakery", "tile-shipyard", "tile-tavern"],
    "sheet-07-shops-b": ["tile-chandler", "tile-sailmaker", "tile-lanterns"],
    "sheet-08-shops-c": ["tile-fishmonger", "tile-cooper", "tile-ropewalk"],
    "sheet-09-shops-d": ["tile-smokehouse", "tile-warehouse", "tile-brewery"],
    "sheet-10-marks": ["stake", "plate"],
    # Round-3 symbol candidates; the picked one of each is composed for the web (`compose_quayside.SEAT_PROPS`).
    "sheet-11-lot-marks": ["flag", "tile", "marker"],
    "sheet-12-shop-marks": ["shop", "sign", "stall"],
}
TOWN_SHEET = "sheet-18-town"
PORTRAIT_TOWN_SHEET = "sheet-19-town-portrait"
WATER_SHEET = "sheet-02-tex-canal"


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


def clean_town(sheet: str = TOWN_SHEET, out_id: str = "town") -> tuple[dict, np.ndarray | None]:
    src = source(sheet)
    if not src:
        return {}, None
    im = Image.open(src).convert("RGB")
    CLEAN.mkdir(parents=True, exist_ok=True)
    im.save(CLEAN / f"{out_id}.png")
    arr = np.asarray(im, np.float32) / 255.0
    print(f"{out_id:16} {im.width} x {im.height}", flush=True)
    return {out_id: {"w": im.width, "h": im.height, "sheet": sheet, "scene": True}}, arr


def clean_water(town_rgb: np.ndarray | None) -> dict:
    src = source(WATER_SHEET)
    if not src:
        return {}
    tile = kit.seamless(kit.load(src), 1024)
    if town_rgb is not None:
        # Match the seamless harbour water tile's colour mean to the bottom open-water strip of town.
        strip = town_rgb[-36:, :, :]
        target_mean = strip.mean(axis=(0, 1))
        cur_mean = tile.mean(axis=(0, 1))
        tile = np.clip(tile + (target_mean - cur_mean), 0.0, 1.0)
    kit.save(np.dstack([tile, np.ones(tile.shape[:2], np.float32)]), CLEAN / "water.png")
    print(f"{'water':16} tile 1024", flush=True)
    return {"water": {"w": 1024, "h": 1024, "sheet": WATER_SHEET, "tile": True}}


def clean() -> dict:
    index: dict = {}
    for sheet in ITEMS:
        if source(sheet):
            index.update(clean_items(sheet))
    town_meta, town_rgb = clean_town(TOWN_SHEET, "town")
    index.update(town_meta)
    ptown_meta, _ = clean_town(PORTRAIT_TOWN_SHEET, "town-portrait")
    index.update(ptown_meta)
    index.update(clean_water(town_rgb))
    CLEAN.mkdir(parents=True, exist_ok=True)
    for old in CLEAN.glob("*.png"):  # remove retired collage assets
        if old.stem not in index:
            old.unlink()
    (CLEAN / "kit.json").write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
    return index


if __name__ == "__main__":
    cmd = kit.args(sys.argv[1:])
    {"clean": clean}[cmd[0] if cmd else "clean"]()
