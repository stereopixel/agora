"""Marchwall's kit: which sheet holds which assets, and the clean step.

`python3 art/kit/marchwall.py clean [--skin S]` cuts every sheet in `art/kit/src/marchwall/<skin>/`
into `art/kit/clean/marchwall/<skin>/<id>.png` plus `kit.json` (each asset's size and foot point), cuts the
whole walls where their guides drew them, and makes the ground textures tile. Sheets clean in
parallel; files left over from assets no longer named are removed. Run it through
`just art-marchwall`.
"""

from __future__ import annotations

import json
import pathlib
import sys
from multiprocessing import Pool

import numpy as np
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("marchwall")  # this skin's sheets and clean assets (`--skin <id>`)
SRC, CLEAN = PATHS.src, PATHS.clean

# Each sheet's assets, left to right (`brief/marchwall-<skin>.md`); None for an item painted but not used.
SHEETS = {
    "sheet-01-town-houses": [
        "house-town-a",
        "house-town-b",
        "house-town-c",
        "house-town-d",
    ],
    "sheet-02-cottages": ["cottage-a", "cottage-b", "cottage-c", "inn"],
    "sheet-03-priory": ["priory-church", None, "priory-garden"],
    "sheet-07-village": ["well", "market-stall", None],
    "sheet-08-trees": [
        "tree-oak",
        "tree-birch",
        "tree-pine-pair",
        "tree-apple",
        "tree-willow",
    ],
    "sheet-09-small-nature": [
        "bush-a",
        "bush-b",
        "flowers",
        "rock",
        "standing-stone",
        "log",
    ],
    "sheet-10-fields": [None, None, None, "haystack", "sheep-a", "sheep-b"],
    "sheet-11-props": ["cart", "hay-cart", "signpost", "barrels", None],
    # the traveller stands for all four jobs in a set without poses (`followers_marchwall.py`)
    "sheet-12-followers": ["follower", "farmer", "monk", "knight"],
    "sheet-21-banner-tower": ["banner-tower"],
    # the tower on every wall end, one painting stamped on each corner (`compose_marchwall.py`)
    "sheet-22-corner-tower": ["corner-tower"],
}
# The whole walls (sheets 28-33) are cut where their guides put them (`guides.py`), not found.
GUIDES = HERE / "guides" / "walls.json"
WALL_TOLERANCE = (
    0.08  # a painted wall this far off its guide's size is reported (`kit.SKIN_TUNING`)
)
# Ground textures: id -> axes it must tile along (a road only runs along its length).
TEXTURES = {
    "sheet-14-tex-grass": ("tex-grass", "xy"),
    "sheet-15-tex-road": ("tex-road", "y"),
    "sheet-16-tex-cobble": ("tex-cobble", "xy"),
    "sheet-17-tex-paving": ("tex-paving", "xy"),
}
TEX_SIZE = 1024


def source(stem: str) -> pathlib.Path | None:
    for ext in (".png", ".jpeg", ".jpg", ".webp"):
        p = SRC / f"{stem}{ext}"
        if p.exists():
            return p
    return None


def clean_items(stem: str) -> dict:
    """A sheet of objects in a row: each cut out with its foot point."""
    ids = SHEETS[stem]
    out = {}
    for id_, part in zip(
        ids, kit.cut(kit.key(kit.load(source(stem)), **kit.key_args()), len(ids))
    ):
        if id_ is None:
            continue
        kit.save(part["img"], CLEAN / f"{id_}.png")
        h, w = part["img"].shape[:2]
        out[id_] = {
            "w": w,
            "h": h,
            "foot": [round(v, 1) for v in part["foot"]],
            "sheet": stem,
        }
        print(f"{id_:18} {w}x{h} foot {part['foot']}", flush=True)
    return out


def clean_texture(stem: str) -> dict:
    id_, axes = TEXTURES[stem]
    tex = kit.seamless(kit.load(source(stem)), TEX_SIZE, axes)
    if (gain := kit.tune(f"{id_}_gain", 1.0)) != 1:  # a skin may lighten a dark ground
        tex = np.clip(tex * gain, 0, 1)
    kit.save(np.dstack([tex, np.ones(tex.shape[:2], np.float32)]), CLEAN / f"{id_}.png")
    print(f"{id_:18} texture ({axes})", flush=True)
    return {id_: {"w": TEX_SIZE, "h": TEX_SIZE, "texture": axes, "sheet": stem}}


def clean_walls(sheet: str) -> dict:
    """One sheet's whole walls, each cut where its guide drew it and fitted to the guide's box, so
    the composer can paste it straight onto the tile. A wall painted noticeably larger or smaller
    than its guide is reported, not silently stretched past the tolerance."""
    rgba = kit.key(kit.load(source(sheet)), **kit.key_args())
    out = {}
    for wid, g in json.loads(GUIDES.read_text()).items():
        if g["sheet"] != sheet:
            continue
        x0, y0, x1, y1 = g["sheet_box"]
        # look well past the box (a painted wall may overrun its guide: cut short there, it would
        # lose its end tower); the other wall on the sheet is told apart by where its pieces lie
        pad, near = 300, 30
        cx0, cy0 = max(0, x0 - pad), max(0, y0 - pad)
        crop = rgba[cy0 : y1 + pad, cx0 : x1 + pad].copy()
        # the wall is every piece of art whose middle lies in its guide's box (the other wall on
        # the sheet is well clear)
        lab, n = ndimage.label(
            ndimage.binary_dilation(crop[..., 3] > 0.05, iterations=2)
        )
        keep = np.zeros(n + 1, bool)
        for i, sl in enumerate(ndimage.find_objects(lab), 1):
            my, mx = (
                (sl[0].start + sl[0].stop) / 2 + cy0,
                (sl[1].start + sl[1].stop) / 2 + cx0,
            )
            keep[i] = x0 - near <= mx <= x1 + near and y0 - near <= my <= y1 + near
        crop[..., 3] *= keep[lab]
        ys, xs = np.nonzero(crop[..., 3] > 0.5)
        py0, py1, px0, px1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        gw, gh = x1 - x0, y1 - y0
        sx, sy = gw / (px1 - px0), gh / (py1 - py0)
        off = (px0 + cx0 - x0, py0 + cy0 - y0)
        kit.save(kit.resize(crop[py0:py1, px0:px1], gw, gh), CLEAN / f"{wid}.png")
        out[wid] = {"w": gw, "h": gh, "box": g["box"], "sheet": sheet}
        flag = (
            "  REGENERATE: too far off its guide"
            if max(abs(sx - 1), abs(sy - 1))
            > kit.tune("wall_tolerance", WALL_TOLERANCE)
            else ""
        )
        print(
            f"{wid:18} scale {sx:.3f} x {sy:.3f}, moved {off[0]:+d},{off[1]:+d} px{flag}",
            flush=True,
        )
    return out


def _run(task):
    fn, arg = task
    return fn(arg)


def placeholders(index: dict) -> dict:
    """Every asset this skin lacks, taken from its `kit.PLACEHOLDER` skin and tinted."""
    if kit.skin() not in kit.PLACEHOLDER:
        return {}
    other, tint = kit.PLACEHOLDER[kit.skin()]
    src = kit.paths("marchwall", other).clean
    out = {}
    for id_, meta in json.loads((src / "kit.json").read_text()).items():
        if id_ in index:
            continue
        img = kit.load(src / f"{id_}.png")
        img[..., :3] = np.clip(img[..., :3] * np.array(tint, np.float32), 0, 1)
        kit.save(img, CLEAN / f"{id_}.png")
        out[id_] = {**meta, "placeholder": other}
        print(f"{id_:18} PLACEHOLDER from {other}", flush=True)
    return out


def clean() -> dict:
    wall_sheets = sorted({g["sheet"] for g in json.loads(GUIDES.read_text()).values()})
    tasks = (
        [(clean_items, s) for s in SHEETS if source(s)]
        + [(clean_walls, s) for s in wall_sheets if source(s)]
        + [(clean_texture, s) for s in TEXTURES if source(s)]
    )
    index: dict = {}
    with Pool(kit.workers(len(tasks))) as pool:
        for part in pool.imap_unordered(_run, tasks):
            index.update(part)
    index.update(placeholders(index))
    for old in CLEAN.glob("*.png"):  # an asset no longer named
        if old.stem not in index:
            old.unlink()
    (CLEAN / "kit.json").write_text(json.dumps(index, indent=1, sort_keys=True) + "\n")
    return index


if __name__ == "__main__":
    cmd = kit.args(sys.argv[1:])
    {"clean": clean}[cmd[0] if cmd else "clean"]()
