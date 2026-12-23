"""Colossi's sheets: what is on each, read from the prompts (`prompts/colossi.md`), and how they are cut.

Every sheet but the ground is a grid of things on flat magenta, read left to right, top row first. The
names in a sheet's prompt ("Card 3: Water Stair, …") are what its cells are saved as, so the prompts
stay the one list.
"""

from __future__ import annotations

import pathlib
import re
import sys
from dataclasses import dataclass

import numpy as np
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

GOODS = ("cedar", "granite", "copper", "salt", "dye", "faience", "incense")
FAMILIES = ("raw", "craft", "civic", "trade", "war", "learning", "guild")
MONUMENTS = ("tidegate", "sunstair", "pillars", "bull", "mountain", "skywheel", "bridge")
# How far a painted card may be off its upright shape before it is reported.
TOLERANCE = 0.08


@dataclass(frozen=True)
class Sheet:
    name: str
    kind: str
    items: tuple[str, ...]


def _sheet(block: str) -> Sheet:
    name, text = block.split("\n", 1)
    name = name.strip()
    what = name.split("-", 2)[2]
    if what in ("ground", "goods", "backs", "marks"):
        items = {
            "ground": ("ground",),
            "goods": GOODS,
            "backs": ("1", "2", "3"),
            "marks": tuple(re.findall(r"Item \d+: (\w+),", text)),
        }[what]
        return Sheet(name, what, items)
    if what in MONUMENTS:
        return Sheet(name, "monument", (what,))
    return Sheet(name, "buildings", tuple(re.findall(r"Card \d+: ([^,]+),", text)))


SHEETS = [_sheet(b) for b in re.split(r"(?m)^(?=sheet-\d)", (HERE / "prompts/colossi.md").read_text()) if b.strip()]


def slug(name: str) -> str:
    """As `slug` in the web's `data.ts`."""
    return re.sub(r"[^a-z]+", "-", name.lower().replace("'", ""))


def cells(img: np.ndarray, count: int, cols: int) -> list[np.ndarray]:
    """The `count` things of a grid sheet, each keyed and trimmed: the biggest pieces of art, in reading order."""
    rgba = kit.key(img, **kit.key_args())
    lab, n = ndimage.label(ndimage.binary_dilation(rgba[..., 3] > 0.05, iterations=2))
    if n < count:
        raise SystemExit(f"found {n} pictures, expected {count}")
    boxes = ndimage.find_objects(lab)
    area = [(b[0].stop - b[0].start) * (b[1].stop - b[1].start) for b in boxes]
    big = sorted(np.argsort(area)[::-1][:count], key=lambda i: boxes[i][0].start + boxes[i][0].stop)
    out = []
    for row in range(0, count, cols):
        for i in sorted(big[row : row + cols], key=lambda i: boxes[i][1].start):
            part = rgba[boxes[i]].copy()
            part[..., 3] *= lab[boxes[i]] == i + 1
            out.append(part)
    return out


def picture(cell: np.ndarray, shape: float, what: str) -> np.ndarray:
    """A painted rectangle without its soft edge, cropped to `shape` (width by height)."""
    solid = cell[..., 3] > 0.98
    rows, cols = np.flatnonzero(solid.mean(1) > 0.9), np.flatnonzero(solid.mean(0) > 0.9)
    if len(rows) < 40 or len(cols) < 40:
        raise SystemExit(f"{what}: not a whole rectangle")
    art = cell[rows[0] + 4 : rows[-1] - 3, cols[0] + 4 : cols[-1] - 3, :3]
    h, w = art.shape[:2]
    off = w / h / shape - 1
    if abs(off) > TOLERANCE:
        print(f"  {what}: {off:+.0%} off its shape, cropped")
    cw, ch = min(w, round(h * shape)), min(h, round(w / shape))
    x, y = (w - cw) // 2, (h - ch) // 2
    return art[y : y + ch, x : x + cw]


def mark(cell: np.ndarray) -> np.ndarray:
    """A medallion or a mark centred in a square."""
    ys, xs = np.nonzero(cell[..., 3] > 0.5)
    art = cell[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    h, w = art.shape[:2]
    s = max(h, w)
    out = np.zeros((s, s, 4), np.float32)
    out[(s - h) // 2 : (s - h) // 2 + h, (s - w) // 2 : (s - w) // 2 + w] = art
    return out


def sketch(rgb: np.ndarray, paper: np.ndarray, ink: np.ndarray) -> np.ndarray:
    """What isn't built yet: the painting as a pen drawing on paper."""
    lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
    soft = ndimage.gaussian_filter(lum, 7)
    line = np.clip((soft - ndimage.gaussian_filter(lum, 1)) * 5, 0, 0.75)
    shade = np.clip(0.5 - soft, 0, 0.5) * 0.35
    a = np.clip(line + shade, 0, 1)[..., None]
    return paper * (1 - a) + ink * a
