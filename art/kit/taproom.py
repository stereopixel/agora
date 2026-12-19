"""Taproom's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/taproom.py clean [--skin S]` cuts every sheet present in
`art/kit/src/taproom/<skin>/` into `art/kit/clean/taproom/<skin>/<id>.png` plus `kit.json`.
Sheets not yet generated are skipped, so pilot runs work cleanly on sheets 01–05 alone.
"""

from __future__ import annotations

import json
import pathlib
import sys

import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("taproom")
SRC, CLEAN = PATHS.src, PATHS.clean

ITEMS = {
    # Pilot item sheets (03–05)
    "sheet-03-pilot-tiles": ["tile-cashbox", "tile-cashbox-up", "tile-brewer", "tile-brewer-up"],
    "sheet-04-pilot-cards": ["card-regular2", "card-guest-wealthy", "card-noble", "card-back"],
    "sheet-05-pieces": ["monk", "counter-guest", "moon", "mug"],
    # Full kit sheets (06–12)
    "sheet-06-tiles-a": ["tile-server", "tile-server-up", "tile-monk", "tile-monk-up"],
    "sheet-07-tiles-b": ["tile-dishwasher", "tile-dishwasher-up", "tile-safe", "tile-safe-up"],
    "sheet-08-tiles-c": [
        "tile-barrel",
        "tile-barrel-up",
        "tile-storage",
        "tile-storage-up",
        "tile-bartender",
    ],
    "sheet-09-tavern-cards": [
        "card-barback",
        "card-dishwasher",
        "card-server",
        "card-table",
        "card-brewer",
    ],
    "sheet-10-guest-cards-a": [
        "card-regular1",
        "card-guest-cheap",
        "card-guest-monk",
        "card-guest-barback",
        "card-guest-thaler",
    ],
    "sheet-11-guest-cards-b": [
        "card-guest-dishwasher",
        "card-guest-server",
        "card-guest-build",
        "card-guest-denied",
    ],
    "sheet-12-chips": [
        "coaster",
        "chip-thaler",
        "chip-beer",
        "chip-vp",
        "chip-denied",
        "table-empty",
    ],
}

TEXTURES = {
    "sheet-01-tex-floor": ("floor", 1024),
    "sheet-02-tex-surround": ("surround", 1024),
    "sheet-13-tex-monastery": ("monastery", 1024),
}

BOARDS = {
    "sheet-14-tavern-board": ("tavern-board", 1600),
    "sheet-15-monastery-board": ("monastery-board", 1600),
}


def source(sheet: str) -> pathlib.Path | None:
    found = sorted(SRC.glob(f"{sheet}.*"))
    return found[0] if found else None


def clean_items(sheet: str) -> dict:
    names = ITEMS[sheet]
    pieces = kit.cut(kit.key(kit.load(source(sheet)), **kit.key_args()), len(names))
    out = {}
    for id_, piece in zip(names, pieces):
        if id_ is None:
            continue
        img = piece["img"]
        kit.save(img, CLEAN / f"{id_}.png")
        out[id_] = {"w": img.shape[1], "h": img.shape[0], "foot": piece["foot"], "sheet": sheet}
        print(f"{id_:22} {img.shape[1]} x {img.shape[0]}", flush=True)
    return out


def clean_texture(sheet: str) -> dict:
    id_, size = TEXTURES[sheet]
    tile = kit.seamless(kit.load(source(sheet)), size)
    kit.save(np.dstack([tile, np.ones(tile.shape[:2], np.float32)]), CLEAN / f"{id_}.png")
    print(f"{id_:22} tile {size}", flush=True)
    return {id_: {"w": size, "h": size, "sheet": sheet, "tile": True}}


def clean_board(sheet: str) -> dict:
    id_, max_w = BOARDS[sheet]
    arr = kit.load(source(sheet))
    h, w = arr.shape[:2]
    if w > max_w:
        from PIL import Image
        nh = round(h * max_w / w)
        im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).resize((max_w, nh), Image.Resampling.LANCZOS)
        arr = np.asarray(im, np.float32) / 255.0
    if arr.shape[2] == 3:
        arr = np.dstack([arr, np.ones(arr.shape[:2], np.float32)])
    kit.save(arr, CLEAN / f"{id_}.png")
    print(f"{id_:22} board {arr.shape[1]} x {arr.shape[0]}", flush=True)
    return {id_: {"w": arr.shape[1], "h": arr.shape[0], "sheet": sheet, "board": True}}


def clean() -> dict:
    index: dict = {}
    for fn, sheets in ((clean_items, ITEMS), (clean_texture, TEXTURES), (clean_board, BOARDS)):
        for sheet in sheets:
            if source(sheet):
                index.update(fn(sheet))
    CLEAN.mkdir(parents=True, exist_ok=True)
    for old in CLEAN.glob("*.png"):
        if old.stem not in index:
            old.unlink()
    (CLEAN / "kit.json").write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
    return index


if __name__ == "__main__":
    cmd = kit.args(sys.argv[1:])
    {"clean": clean}[cmd[0] if cmd else "clean"]()
