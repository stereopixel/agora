"""Mainline's art set from its painted sheets (`src/mainline/<set>/`, prompts in `prompts/mainline.md`).

The carriage and the pieces are painted in plain grey and dyed here: the carriage in the eight card
colours (`--ml-*`), the train and the station in the eight seat colours (`--seat-*`), both read from
`web/src/app.css`. The map is one whole painting traced over `guides/mainline-map-guide.png`; until
there is one, the guide itself stands in.

    python3 art/kit/compose_mainline.py [--skin <set>]
"""

from __future__ import annotations

import pathlib
import re
import sys

import numpy as np
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("mainline")
OUT = PATHS.web
SRC = HERE / "src" / "mainline" / kit.skin()
COLOURS = ("purple", "blue", "orange", "white", "green", "yellow", "black", "red")
CARD = (480, 320)
MAP = (2048, 1536)


def token(name: str) -> np.ndarray:
    css = (ROOT / "web/src/app.css").read_text()
    hexa = re.search(rf"--{name}:\s*#([0-9a-fA-F]{{6}})", css)
    if not hexa:
        raise SystemExit(f"no --{name} in app.css")
    return np.array([int(hexa[1][j : j + 2], 16) for j in (0, 2, 4)], np.float32) / 255


def sheet(n: str) -> np.ndarray | None:
    found = sorted(SRC.glob(f"sheet-{n}-*"))
    return kit.load(found[0]) if found else None


def paint_grey(rgb: np.ndarray, lo: float, hi: float) -> np.ndarray:
    """How much each pixel is the plain grey paint (0..1): hardly any colour, not near black or white."""
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-3)
    m = np.clip((0.15 - sat) / 0.06, 0, 1) * np.clip((mx - lo) / 0.08, 0, 1) * np.clip((hi - mx) / 0.05, 0, 1)
    return ndimage.gaussian_filter(ndimage.median_filter(m, 5), 1)


def dye(rgb: np.ndarray, m: np.ndarray, colour: np.ndarray, usual: float, by: np.ndarray | None = None) -> np.ndarray:
    """`colour` where the grey (of `by`, else of the picture) is as light as it `usual`ly is, its light and shade kept."""
    light = (rgb if by is None else by).mean(-1, keepdims=True) / usual
    col = np.where(light < 1, colour * light, 1 - (1 - colour) / np.maximum(light, 1) ** 1.6)
    return rgb * (1 - m[..., None]) + np.clip(col, 0, 1) * m[..., None]


def carriage_mask(rgb: np.ndarray) -> np.ndarray:
    """The carriage's body: the big grey thing, not the grey in the sky."""
    m = paint_grey(rgb, 0.30, 0.86)
    lab, n = ndimage.label(ndimage.binary_opening(m > 0.5, iterations=2))
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.flatnonzero(sizes > sizes.max() * 0.004))
    h, w = keep.shape
    box = np.zeros_like(keep)
    box[int(h * 0.31) : int(h * 0.76), int(w * 0.10) : int(w * 0.94)] = True
    return m * ndimage.gaussian_filter((ndimage.binary_dilation(keep, iterations=3) & box).astype(np.float32), 1.5)


def cards() -> None:
    car, loco = sheet("02"), sheet("03")
    if car is None or loco is None:
        raise SystemExit("needs sheet-02 and sheet-03")
    for scale, tail in ((1, ""), (2, "@2x")):
        w, h = CARD[0] * scale, CARD[1] * scale
        c = kit.resize(car, w, h)[..., :3]
        body = carriage_mask(c)
        # windows and doors keep their own light
        full = ndimage.binary_erosion(ndimage.binary_fill_holes(body > 0.4), iterations=2 * scale)
        inside = ndimage.gaussian_filter(full.astype(np.float32), scale)[..., None]
        for name in COLOURS:
            col = token(f"ml-{name}")
            # the sky and the ground take a breath of the colour, so a card reads from across the table
            wash = 1 - (1 - col) * (0.62 if name not in ("white",) else 0.25)
            ground = c * (wash if name != "black" else np.array([0.62, 0.65, 0.70], np.float32))
            out = np.clip(dye(c * inside + ground * (1 - inside), body, col, 0.66, c), 0, 1)
            kit.save(np.dstack([out, np.ones((h, w), np.float32)]), OUT / f"card-{name}{tail}.webp", quality=86)
        kit.save(kit.resize(loco, w, h), OUT / f"card-locomotive{tail}.webp", quality=86)


def pieces() -> None:
    img = sheet("04")
    if img is None:
        raise SystemExit("needs sheet-04")
    got = kit.cut(kit.key(img), 2)
    own = sheet("05")
    if own is not None:
        got[1] = kit.cut(kit.key(own), 1)[0]
    for name, item, w in (("train", got[0], 240), ("station", got[1], 200)):
        art = item["img"]
        art = kit.resize(art, w, round(art.shape[0] * w / art.shape[1]))
        # the painted station is grey all over, its shadows too, and small on the map: dyed brighter
        lo, usual = (0.2, 0.6) if name == "station" and own is not None else (0.34, 0.72)
        m = paint_grey(art[..., :3], lo, 0.95) * (art[..., 3] > 0.5)
        for i in range(8):
            out = art.copy()
            seat = token(f"seat-{i}")
            out[..., :3] = dye(art[..., :3], m, seat, usual)
            if name == "station" and own is None:
                # the first station has a grey roof and nothing else to dye: its walls take a wash
                rgb = out[..., :3]
                wall = np.clip((art[..., :3].min(-1) - 0.62) / 0.1, 0, 1) * (1 - m)
                rgb[:] = rgb * (1 - wall[..., None]) + rgb * (0.78 + 0.22 * seat) * wall[..., None]
            kit.save(out, OUT / f"{name}.seat-{i}.webp", quality=92)


def duotone(rgb: np.ndarray, dark: str, light: str) -> np.ndarray:
    v = rgb.mean(-1, keepdims=True)
    lo, hi = np.percentile(v, (2, 98))
    v = np.clip((v - lo) / (hi - lo), 0, 1)
    return token(dark) * (1 - v) + token(light) * v


def framed(rgb: np.ndarray, line: np.ndarray) -> np.ndarray:
    """Two printed lines round a card back."""
    h, w = rgb.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(x, w - 1 - x), np.minimum(y, h - 1 - y)) / h
    on = ((edge > 0.055) & (edge < 0.078)) | ((edge > 0.098) & (edge < 0.106))
    return np.where(on[..., None], line, np.where((edge <= 0.055)[..., None], rgb * 0.75, rgb))


def backs() -> None:
    """The backs of the train cards and of the tickets (`sheet-06`); until it is painted, the
    locomotive and the map in two inks."""
    img = sheet("06")
    if img is not None:
        got = []
        for i in kit.cut(kit.key(img), 2):
            art = i["img"]
            solid = art[..., 3] > 0.98
            rows, cols = np.flatnonzero(solid.mean(1) > 0.9), np.flatnonzero(solid.mean(0) > 0.9)
            got.append(art[rows[0] + 6 : rows[-1] - 5, cols[0] + 6 : cols[-1] - 5].copy())
    else:
        print("backs: no painting yet, the locomotive and the map stand in")
        paper = token("ml-paper")
        loco = kit.resize(sheet("03"), 960, 640)[..., :3]
        chart = sheet("01")
        if chart is None:
            chart = kit.load(HERE / "guides" / "mainline-map-guide.png")
        chart = kit.resize(chart, *MAP)[620:1100, 640:1360, :3]
        chart = kit.resize(np.dstack([chart, np.ones(chart.shape[:2], np.float32)]), 960, 640)[..., :3]
        got = [
            framed(duotone(loco, "game-mainline-2", "game-mainline") * 0.55 + 0.45 * duotone(loco, "game-mainline-2", "ml-paper"), paper),
            framed(duotone(chart, "ml-red-ink", "ml-red") * 0.6 + 0.4 * duotone(chart, "ml-red-ink", "ml-paper"), paper),
        ]
    for name, art in zip(("card-back", "ticket-back"), got):
        minis(name, art)
        for scale, tail in ((1, ""), (2, "@2x")):
            w, h = CARD[0] * scale, CARD[1] * scale
            c = kit.resize(np.dstack([art[..., :3], np.ones(art.shape[:2], np.float32)]).astype(np.float32), w, h)[..., :3]
            kit.save(np.dstack([np.clip(c, 0, 1), np.ones((h, w), np.float32)]), OUT / f"{name}{tail}.webp", quality=86)


def minis(name: str, art: np.ndarray) -> None:
    """A back as it stands beside a number: its emblem alone, brighter, in a paper edge."""
    h, w = art.shape[:2]
    ch = int(h * 0.66)
    cw = min(w, int(ch * 1.5))
    c = art[(h - ch) // 2 : (h + ch) // 2, (w - cw) // 2 : (w + cw) // 2, :3]
    c = kit.resize(np.dstack([c, np.ones(c.shape[:2], np.float32)]).astype(np.float32), 96, 64)[..., :3]
    c = np.clip(c * 1.45 + 0.03, 0, 1)
    out = np.ones((64, 96, 4), np.float32)
    out[..., :3] = token("ml-ink")
    out[3:-3, 3:-3, :3] = token("ml-paper")
    out[8:-8, 8:-8, :3] = c[8:-8, 8:-8]
    kit.save(out, OUT / f"{name}-mini.webp", quality=92)


def board() -> None:
    img = sheet("01")
    if img is None:
        img = kit.load(HERE / "guides" / "mainline-map-guide.png")
        print("map: no painting yet, the guide stands in")
    kit.save(kit.resize(img, *MAP), OUT / "map.webp", quality=88)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    cards()
    pieces()
    backs()
    board()
    print("mainline:", len(list(OUT.glob("*.webp"))), "files")
