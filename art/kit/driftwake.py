"""Driftwake's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/driftwake.py clean [--skin S]` cuts every sheet present in
`art/kit/src/driftwake/<skin>/` into `art/kit/clean/driftwake/<skin>/<id>.png` plus `kit.json`.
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

PATHS = kit.paths("driftwake")
SRC, CLEAN = PATHS.src, PATHS.clean

ITEMS = {
    # Pilot item sheets (03–05)
    "sheet-03-pilot-actions": ["card-reactor", "card-thruster", "card-shield", "card-back"],
    "sheet-04-pilot-contracts": [
        "contract-rescue",
        "contract-haul",
        "contract-bounty",
        "contract-survey",
    ],
    "sheet-05-pilot-tokens": [
        "ship-pawn",
        "badge-leader",
        "tok-prestige",
        "tok-credits",
        "tok-bonus",
    ],
    # Full kit sheets (06–11)
    "sheet-06-actions-b": ["card-damage1", "card-damage2", "card-damage3", "card-miss"],
    "sheet-07-makers": [
        "maker-halcyon",
        "maker-kestrel",
        "maker-veil",
        "maker-marrow",
        "maker-hollins",
    ],
    "sheet-08-crew-a": ["crew-0", "crew-1", "crew-2", "crew-3", "crew-4"],
    "sheet-09-crew-b": ["crew-5", "crew-6", "crew-7", "crew-8", "crew-9"],
    "sheet-10-crew-c": ["crew-10", "crew-11", "crew-12", "crew-13", "crew-14"],
    "sheet-11-crew-d": ["crew-15", "crew-16", "crew-17", "crew-18", "crew-19"],
    "sheet-13-objective-token": ["tok-objective"],
}

TEXTURES = {
    "sheet-01-tex-surround": ("surround", 1024),
    "sheet-02-tex-deck": ("deck", 1024),
}

BOARDS = {
    "sheet-12-ship-bay": ("ship-bay", 1600),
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
        im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).resize(
            (max_w, nh), Image.Resampling.LANCZOS
        )
        arr = np.asarray(im, np.float32) / 255.0
    if arr.shape[2] == 3:
        arr = np.dstack([arr, np.ones(arr.shape[:2], np.float32)])
    kit.save(arr, CLEAN / f"{id_}.png")
    print(f"{id_:22} board {arr.shape[1]} x {arr.shape[0]}", flush=True)
    return {id_: {"w": arr.shape[1], "h": arr.shape[0], "sheet": sheet, "board": True}}


def main() -> None:
    CLEAN.mkdir(parents=True, exist_ok=True)
    index: dict = {}
    for sheet in TEXTURES:
        if source(sheet):
            index.update(clean_texture(sheet))
    for sheet in BOARDS:
        if source(sheet):
            index.update(clean_board(sheet))
    for sheet in ITEMS:
        if source(sheet):
            index.update(clean_items(sheet))
    for stale in sorted(CLEAN.glob("*.png")):
        if stale.stem not in index:
            stale.unlink()
    (CLEAN / "kit.json").write_text(json.dumps(index, indent=2, sort_keys=True) + "\n")
    print(f"cleaned {len(index)} assets into {CLEAN}")


if __name__ == "__main__":
    main()
