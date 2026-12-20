"""Emberholm's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/emberholm.py clean [--skin S]` cuts every sheet in `art/kit/src/emberholm/<skin>/`
into `art/kit/clean/emberholm/<skin>/<id>.png` plus `kit.json`. The land slabs are cut where
their hexagon guides (`guides_hex.py`) drew them and fitted to the guide's exact size, with
anything outside the hexagon removed; everything else is found on its sheet like Marchwall's
items, and the sea texture is made to tile.
"""

from __future__ import annotations

import json
import math
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import guides_hex  # noqa: E402
import kit  # noqa: E402

PATHS = kit.paths("emberholm")
SRC, CLEAN = PATHS.src, PATHS.clean

# Land slabs, left to right on their guide sheet; None for a slab painted but not used.
SLABS = {
    "sheet-01-land-slabs": ["slab-forest", "slab-mountain", "slab-fields"],
    "sheet-06-land-slabs-2": ["slab-hills", "slab-pasture", "slab-desert"],
    "sheet-07-land-slabs-3": ["slab-forest-2", "slab-mountain-2", "slab-fields-2"],
    "sheet-08-land-slabs-4": ["slab-hills-2", "slab-pasture-2", "slab-desert-2"],
    "sheet-24-tide-slabs": ["slab-vein", "slab-vein-2", "slab-mist"],
}
ITEMS = {
    "sheet-02-pieces": ["settlement", "city", "robber"],
    "sheet-03-roads-tokens": ["road", "token"],
    "sheet-09-harbours": ["pier", "badge"],
    "sheet-10-resource-cards": ["card-lumber", "card-brick", "card-wool", "card-grain", "card-ore"],
    "sheet-11-dev-cards": ["card-knight", "card-trailblazers", "card-harvest", "card-market", "card-relic", "card-back"],
    "sheet-28-resource-back": ["card-back-resource"],
    # Ashfleet (stage B)
    "sheet-13-guards": ["militia", "veteran", "champion", "militia-idle", "veteran-idle", "champion-idle"],
    "sheet-14-city-works": ["palisade", "metro-trade", "metro-politics", "metro-science"],
    "sheet-15-fleet-pieces": ["fleet", "factor", "shield"],
    "sheet-25-tide-pieces": ["ship", "corsair", "kin"],
    "sheet-26-goal-spots": ["loom", "keep", "keep-taken"],
    "sheet-27-great-works": ["works-1", "works-2", "works-3", "works-4", "works-5"],
    "sheet-16-event-die": ["event-ship", "event-trade", "event-politics", "event-science"],
    "sheet-17-commodity-cards": ["card-paper", "card-cloth", "card-coin", "card-back-trade", "card-back-politics", "card-back-science"],
    "sheet-18-trade-cards": ["card-wharf", "card-broker", "card-factor", "card-convoy", "card-hoard", "card-levy"],
    "sheet-19-politics-cards-1": ["card-tithe", "card-charter", "card-turncoat", "card-envoy", "card-plot"],
    "sheet-20-politics-cards-2": ["card-arsonist", "card-informer", "card-rally", "card-alliance"],
    "sheet-21-science-cards-1": ["card-augury", "card-hoist", "card-mason", "card-surveyor", "card-paddies"],
    "sheet-22-science-cards-2": ["card-kiln", "card-quarry", "card-press", "card-pathfinders", "card-armourer"],
}
TEXTURES = {"sheet-04-tex-sea": ("sea", 1024)}
STRIPS = {"sheet-05-shore": ("shore", 2048, 512), "sheet-12-rail": ("rail", 1024, 2048), "sheet-23-fleet-lane": ("fleet-lane", 2048, 256)}  # painted to repeat (shore across, rail down): kept as painted, only scaled
TOLERANCE = 0.08  # a slab painted more than this off its guide is reported


def source(sheet: str) -> pathlib.Path | None:
    found = sorted(SRC.glob(f"{sheet}.*"))
    return found[0] if found else None


def hex_mask(w: int, h: int) -> np.ndarray:
    img = Image.new("L", (w * 4, h * 4), 0)
    ImageDraw.Draw(img).polygon(
        [(x * 4, y * 4) for x, y in guides_hex.hexagon(w / 2, h / 2, h / 2)], fill=255
    )
    return np.asarray(img.resize((w, h), Image.Resampling.LANCZOS), np.float32) / 255


def clean_slabs(sheet: str) -> dict:
    rgba = kit.key(kit.load(source(sheet)), **kit.key_args())
    out = {}
    gw, gh = round(math.sqrt(3) * guides_hex.K), 2 * guides_hex.K
    for id_, (cx, cy) in zip(SLABS[sheet], guides_hex.centres(len(SLABS[sheet]))):
        if id_ is None:
            continue
        pad = 120
        x0, y0 = int(cx - gw / 2 - pad), int(cy - gh / 2 - pad)
        crop = rgba[y0 : y0 + gh + 2 * pad, x0 : x0 + gw + 2 * pad]
        ys, xs = np.nonzero(crop[..., 3] > 0.5)
        py0, py1, px0, px1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        sx, sy = gw / (px1 - px0), gh / (py1 - py0)
        slab = kit.resize(crop[py0:py1, px0:px1], gw, gh)
        slab[..., 3] *= hex_mask(gw, gh)
        kit.save(slab, CLEAN / f"{id_}.png")
        out[id_] = {"w": gw, "h": gh, "sheet": sheet}
        flag = "  REGENERATE: too far off its guide" if max(abs(sx - 1), abs(sy - 1)) > TOLERANCE else ""
        print(f"{id_:16} scale {sx:.3f} x {sy:.3f}, moved {px0 + x0 - (cx - gw / 2):+.0f},{py0 + y0 - (cy - gh / 2):+.0f} px{flag}", flush=True)
    return out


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
        print(f"{id_:16} {img.shape[1]} x {img.shape[0]}", flush=True)
    return out


def clean_texture(sheet: str) -> dict:
    id_, size = TEXTURES[sheet]
    tile = kit.seamless(kit.load(source(sheet)), size)
    kit.save(np.dstack([tile, np.ones(tile.shape[:2], np.float32)]), CLEAN / f"{id_}.png")
    print(f"{id_:16} tile {size}", flush=True)
    return {id_: {"w": size, "h": size, "sheet": sheet, "tile": True}}


def clean_strip(sheet: str) -> dict:
    id_, w, h = STRIPS[sheet]
    im = kit.resize(kit.load(source(sheet)), w, h)
    kit.save(np.dstack([im[..., :3], np.ones((h, w), np.float32)]), CLEAN / f"{id_}.png")
    print(f"{id_:16} strip {w}x{h}", flush=True)
    return {id_: {"w": w, "h": h, "sheet": sheet, "strip": True}}


def clean() -> dict:
    index: dict = {}
    for fn, sheets in ((clean_slabs, SLABS), (clean_items, ITEMS), (clean_texture, TEXTURES), (clean_strip, STRIPS)):
        for sheet in sheets:
            if source(sheet):
                index.update(fn(sheet))
    for old in CLEAN.glob("*.png"):  # an asset no longer named
        if old.stem not in index:
            old.unlink()
    (CLEAN / "kit.json").write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
    return index


if __name__ == "__main__":
    cmd = kit.args(sys.argv[1:])
    {"clean": clean}[cmd[0] if cmd else "clean"]()
