"""Colossi's art set from its sheets (`src/colossi/<set>/`, prompts in `prompts/colossi.md`): the buildings,
the monuments by day and by night with the drawing of what isn't raised, the goods and marks, the
backs and the ground. A sheet not painted yet comes from its stand-in (`standins_colossi.py`).

    python3 art/kit/compose_colossi.py [--skin <set>]
"""

from __future__ import annotations

from concurrent.futures import ProcessPoolExecutor

import numpy as np

import colossi as C
from colossi import kit

PATHS = kit.paths("colossi")
OUT = PATHS.web
PAPER = np.array([0.93, 0.87, 0.74], np.float32)
INK = np.array([0.35, 0.24, 0.16], np.float32)
CARD, BACK, MONUMENT = (300, 400), (300, 420), (720, 960)


def paintings(sheet: C.Sheet) -> list:
    return sorted(PATHS.src.glob(f"sheet-{sheet.name.split('-')[1]}-*"))


def home(name: str) -> C.Sheet:
    """The sheet a building is cut from. One painted again is on two: the later wins once it is painted."""
    on = [s for s in C.SHEETS if s.kind == "buildings" and name in s.items]
    return ([s for s in on if paintings(s)] or on)[-1]


def source(sheet: C.Sheet) -> tuple[np.ndarray, bool]:
    found = paintings(sheet)
    path = found[0] if found else C.HERE / "standin" / "colossi" / f"{sheet.name}.png"
    if not path.exists():
        raise SystemExit(f"{sheet.name}: neither painted nor drawn (standins_colossi.py)")
    return kit.load(path), bool(found)


def save(rgb: np.ndarray, name: str, w: int, h: int, twice: bool = False) -> None:
    kit.save(kit.resize(rgb, w, h)[..., :3], OUT / f"{name}.webp", quality=84)
    if twice:
        kit.save(kit.resize(rgb, 2 * w, 2 * h)[..., :3], OUT / f"{name}@2x.webp", quality=82)


def ground(img: np.ndarray) -> None:
    tex = kit.seamless(img, 1024)
    light = tex.mean((0, 1)) + (tex - tex.mean((0, 1))) * 0.7
    kit.save(light, OUT / "ground-light.webp", quality=80)
    lum = light.mean(-1, keepdims=True) / light.mean()
    kit.save(np.array([0.115, 0.10, 0.085], np.float32) * lum**2, OUT / "ground-dark.webp", quality=80)


def cover(day: np.ndarray, night: np.ndarray) -> None:
    """The game's box art: the Tidegate, half by day and half by night."""
    h, w = min(day.shape[:2], night.shape[:2])
    day, night = kit.resize(day, w, h), kit.resize(night, w, h)
    top = round(h * 0.045)
    both = np.concatenate([day[:, : w // 2], night[:, w // 2 :]], axis=1)
    out = C.HERE.parents[1] / "web/static/art/covers/colossi.webp"
    kit.save(kit.resize(both[top : top + round(w * 10 / 16)], 1000, 625)[..., :3], out, quality=84)


def build(sheet: C.Sheet) -> bool:
    img, painted = source(sheet)
    if sheet.kind == "ground":
        ground(img)
    elif sheet.kind in ("goods", "marks"):
        for name, cell in zip(sheet.items, C.cells(img, len(sheet.items), 7 if sheet.kind == "goods" else 4)):
            kit.save(kit.resize(C.mark(cell), 128, 128), OUT / f"mark-{name}.webp", quality=90)
    elif sheet.kind == "backs":
        for name, cell in zip(sheet.items, C.cells(img, 3, 3)):
            save(C.picture(cell, 5 / 7, f"back {name}"), f"back-{name}", *BACK, twice=True)
    elif sheet.kind == "monument":
        name = sheet.items[0]
        sides = [C.picture(c, 3 / 4, f"{name} {s}") for s, c in zip(("day", "night"), C.cells(img, 2, 2))]
        if name == "tidegate":
            cover(*sides)
        for side, whole in zip(("day", "night"), sides):
            art = kit.resize(whole, *MONUMENT)[..., :3]
            save(art, f"monument-{name}-{side}", *MONUMENT)
            if side == "day":
                save(C.sketch(art, PAPER, INK), f"monument-{name}-sketch", *MONUMENT)
    else:
        for name, cell in zip(sheet.items, C.cells(img, len(sheet.items), 4), strict=True):
            if home(name) == sheet:
                save(C.picture(cell, 3 / 4, name), f"card-{C.slug(name)}", *CARD, twice=True)
    return painted


if __name__ == "__main__":
    kit.skin()
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(min(4, kit.workers(len(C.SHEETS)))) as pool:
        painted = list(pool.map(build, C.SHEETS))
    print("colossi:", len(list(OUT.glob("*.webp"))), "files;", painted.count(False), "of", len(painted), "sheets are stand-ins")
