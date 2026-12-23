"""The art kit: turns generated asset sheets into clean sprites and tileable textures.

A sheet is one image of several objects on flat magenta (#FF00FF), drawn as the brief asks
(`art/kit/brief/<game>-<skin>.md`). `cut` keys the magenta out with soft edges, removes the pink spill on the
edges, splits the sheet into its objects left to right and finds each one's foot point. `seamless`
makes a top-down texture tile. Pure functions over numpy arrays; `load`/`save` do the files.
"""

from __future__ import annotations

import os
import pathlib
import sys
from dataclasses import dataclass

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]

# A skin is one art set for a game: the same sheets painted in another style (`brief.py`).
DEFAULT_SKIN = "storybook"

# What a style needs changed in the clean step; anything not named keeps its default:
# `lo`/`hi` for `key`, `wall_tolerance` (how far a painted wall may be off its guide's size
# before it is reported) and `wall_thick` (how thick its walls are painted, in tile units: what
# stands keeps clear of half of it). Low poly paints its walls thick.
SKIN_TUNING: dict[str, dict[str, float]] = {
    "lowpoly": {"wall_thick": 12.0},
    # followers painted in paler cloth than the tint's default expects
    "storybook": {"cloth_light": 0.66},
    # tall steaming houses, a showy clockwork tree, and town floor tiles: six to a texture, so 50
    # units a texture puts a whole number of them (12) across a tile and towns join without a seam;
    # a laid tramway, so its edge is less ragged than a dirt road's
    "steampunk": {"house_gap": 1.3, "apple_tree_share": 0.35, "paving_span": 50, "road_rag": 6},
}

# While a skin's sheets are still being painted, the clean step fills every asset it lacks from
# another skin, colour-shifted by `tint` (an RGB multiplier) so it sits closer to the new style,
# and marks it `placeholder` in kit.json and in its output. A painted sheet replaces it on the
# next clean.
PLACEHOLDER: dict[str, tuple[str, tuple[float, float, float]]] = {
    "steampunk": ("storybook", (1.06, 0.84, 0.74)),  # grey stone warmed toward brick
}


def skin() -> str:
    """The skin being built: `--skin <id>` on the command line, else the default. The choice is
    kept in the environment so the worker processes of a parallel build see it too."""
    if "--skin" in sys.argv:
        os.environ["KIT_SKIN"] = sys.argv[sys.argv.index("--skin") + 1]
    return os.environ.get("KIT_SKIN", DEFAULT_SKIN)


@dataclass(frozen=True)
class Paths:
    src: pathlib.Path  # the generated sheets
    clean: pathlib.Path  # cut and keyed assets, `kit.json` (rebuilt, not in git)
    web: pathlib.Path  # what the game loads, `/art/<game>/<skin>/`


def paths(game: str, name: str | None = None) -> Paths:
    s = name or skin()
    return Paths(
        HERE / "src" / game / s,
        HERE / "clean" / game / s,
        ROOT / "web/static/art" / game / s,
    )


def args(argv: list[str], valued: tuple[str, ...] = ("--skin",)) -> list[str]:
    """The positional arguments: flags, and the values of `valued` flags, left out."""
    return [
        a
        for i, a in enumerate(argv)
        if not a.startswith("--") and (i == 0 or argv[i - 1] not in valued)
    ]


def tune(name: str, default: float) -> float:
    return SKIN_TUNING.get(skin(), {}).get(name, default)


# Colours changed after painting, per skin: the part's id or its prefix (the longest match wins) to
# steps applied in order. It moves a set away from the others at playing size without a repaint.
# ("to", rgb, keep): the whole part takes this mean colour, keeping its light and shade and `keep`
#   of its own colour variation (ground textures).
# ("hue", lo, hi, to, sat, light): only paint whose hue lies in lo..hi degrees (it may wrap 360)
#   turns to hue `to`, its saturation and lightness scaled (roofs, leaves).
GRADE: dict[str, dict[str, list[tuple]]] = {
    # harvest gold: wheat fields, brown roads, slate-blue roofs, oaks in autumn
    "lowpoly": {
        "tex-grass": [("to", (0.90, 0.78, 0.47), 0.5)],
        "tex-road": [("to", (0.60, 0.44, 0.36), 0.6)],
        "house": [("hue", 338, 16, 192, 0.85, 1.05)],
        "priory-church": [("hue", 338, 16, 192, 0.85, 1.05)],
        "tree-oak": [("hue", 55, 150, 24, 1.1, 1.2)],
    },
    # gaslit night: deep blue country under the ivory roads and warm towns
    "steampunk": {
        "tex-grass": [("to", (0.20, 0.285, 0.325), 0.5)],
        "tree-": [("hue", 50, 170, 178, 0.7, 1.1)],
        "bush": [("hue", 50, 170, 175, 0.6, 1.1)],
    },
}


def grade(img: np.ndarray, id_: str) -> np.ndarray:
    """`img` in this skin's colours (`GRADE`); unchanged if the skin names no part like it."""
    table = GRADE.get(skin(), {})
    hit = max((k for k in table if id_.startswith(k)), key=len, default=None)
    if hit is None:
        return img
    out = img.copy()
    rgb = out[..., :3]
    for step in table[hit]:
        if step[0] == "to":
            _, target, keep = step
            lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
            shade = (lum / max(float(lum.mean()), 1e-3))[..., None]
            tint = np.array(target, np.float32)
            own = rgb - rgb.mean((0, 1)) * shade
            rgb = np.clip(tint * shade + own * keep, 0, 1)
        else:
            _, lo, hi, to, sat, light = step
            hsv = np.asarray(
                Image.fromarray((rgb * 255 + 0.5).astype(np.uint8)).convert("HSV"), np.float32
            ) / 255.0
            h = hsv[..., 0] * 360
            inside = (h - lo) % 360 / max((hi - lo) % 360, 1e-3)
            # soft at both ends of the band and near grey, so no hard edge shows in the paint
            w = np.clip(np.minimum(inside, 1 - inside) * 6, 0, 1) * (inside <= 1)
            w = (w * np.clip((hsv[..., 1] - 0.22) / 0.18, 0, 1))[..., None]
            new = np.stack(
                [
                    np.full_like(h, to / 360),
                    np.clip(hsv[..., 1] * sat, 0, 1),
                    np.clip(hsv[..., 2] * light, 0, 1),
                ],
                -1,
            )
            turned = Image.fromarray((new * 255 + 0.5).astype(np.uint8), "HSV").convert("RGB")
            rgb = rgb * (1 - w) + np.asarray(turned, np.float32) / 255.0 * w
    out[..., :3] = rgb
    return out


def key_args() -> dict[str, float]:
    """This skin's `key` thresholds, if it changes them."""
    return {k: v for k, v in SKIN_TUNING.get(skin(), {}).items() if k in ("lo", "hi")}


def workers(jobs: int) -> int:
    """How many processes a parallel build uses: one per job, at most 16 (`ART_JOBS` sets another
    limit), and no more than free memory holds. Each grows to about 1 GB; builds that filled the
    memory once made the system kill the desktop, so 4 GB stays free. Build one set at a time."""
    most = min(jobs, int(os.environ.get("ART_JOBS", 16)), os.cpu_count() or 1)
    try:
        info = pathlib.Path("/proc/meminfo").read_text()
        free = int(info.split("MemAvailable:")[1].split()[0]) / 1024**2
        most = min(most, int(free - 4))
    except (OSError, IndexError):  # not Linux: the limit alone
        pass
    return max(1, most)


def load(path: pathlib.Path) -> np.ndarray:
    """An image as float RGB(A) in 0..1."""
    return np.asarray(Image.open(path).convert("RGBA"), dtype=np.float32) / 255.0


def save(img: np.ndarray, path: pathlib.Path, quality: int | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    out = Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8))
    if path.suffix == ".webp":
        out.save(path, "WEBP", quality=quality or 88, method=6, exact=True)
    else:
        out.save(path, optimize=True)


# How magenta a pixel is: 0 for anything with as much green as red or blue, 1 for #FF00FF.
def _magenta(rgb: np.ndarray) -> np.ndarray:
    return np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, 1)


def key(img: np.ndarray, lo: float = 0.42, hi: float = 0.82) -> np.ndarray:
    """RGBA with the magenta background made transparent and the spill on edges removed.

    A pixel at least `hi` magenta is background; at most `lo` is solid; between is an edge, whose
    colour is unmixed from the magenta so no pink fringe is left."""
    rgb = img[..., :3]
    m = _magenta(rgb)
    a = np.clip((hi - m) / (hi - lo), 0, 1)
    # a cast shadow painted on the background is darkened magenta (red and blue well over green): background too, since the board draws its own shadows (its core can lean purple)
    lo_rb = np.minimum(rgb[..., 0], rgb[..., 2])
    shade = (m > 0.15) & (rgb[..., 1] < 0.7 * lo_rb)
    # ...but only where it touches the background itself: deep purple paint inside an object (a
    # purple die face, a bolt of cloth) is art, not shadow
    lab, _ = ndimage.label(shade | (m >= hi))
    on_bg = np.unique(lab[m >= hi])
    shade &= np.isin(lab, on_bg[on_bg > 0])
    a = np.where(shade, 0, a)
    # anything not joined to solid art (JPEG specks in the background) goes
    solid = a > 0.5
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        keep = np.isin(lab, 1 + np.flatnonzero(sizes >= 40))
        near = ndimage.binary_dilation(keep, iterations=3)
        a = np.where(near, a, 0)
    # unmix: observed = a * colour + (1 - a) * magenta
    bg = np.array([1.0, 0.0, 1.0], np.float32)
    safe = np.maximum(a, 1e-3)[..., None]
    col = np.clip((rgb - (1 - a)[..., None] * bg) / safe, 0, 1)
    # and on the outer rim of solid art, pull any pink cast back to neutral
    rim = ndimage.binary_dilation(a < 0.98, iterations=3) & (a > 0)
    pink = np.clip(np.minimum(col[..., 0], col[..., 2]) - col[..., 1] - 0.02, 0, 1)
    col[..., 0] -= np.where(rim, pink, 0)
    col[..., 2] -= np.where(rim, pink, 0)
    return np.dstack([col, a])


def cut(rgba: np.ndarray, count: int, pad: int = 6, pairs: tuple[int, ...] = ()) -> list[dict]:
    """The sheet's `count` objects, left to right: each `{img, foot: (x, y)}` trimmed to itself.

    The biggest `count` pieces of art are the objects; a smaller piece (a loose leaf, a sign on
    a bracket) joins the object whose span it falls in. The foot is the middle of the lowest
    solid row, where the object meets the ground. An object painted in two parts with a gap
    between them (a pair of boots) is named by its place in `pairs`."""
    a = rgba[..., 3]
    lab, n = ndimage.label(ndimage.binary_dilation(a > 0.05, iterations=2))
    parts = count + len(pairs)
    if n < parts:
        raise ValueError(f"found {n} pieces of art, expected {parts}")
    sizes = ndimage.sum(np.ones_like(a), lab, range(1, n + 1))
    main = list(1 + np.argsort(sizes)[::-1][:parts])
    boxes = ndimage.find_objects(lab)
    main.sort(key=lambda i: boxes[i - 1][1].start)
    place = [k for k in range(count) for _ in range(2 if k in pairs else 1)]
    owner = {i: k for i, k in zip(main, place)}
    for i in range(1, n + 1):
        if i in owner:
            continue
        cx = (boxes[i - 1][1].start + boxes[i - 1][1].stop) / 2
        spans = [
            (abs((boxes[m - 1][1].start + boxes[m - 1][1].stop) / 2 - cx), owner[m])
            for m in main
        ]
        owner[i] = min(spans)[1]
    out = []
    for k in range(count):
        mask = np.isin(lab, [i for i, o in owner.items() if o == k])
        part = rgba.copy()
        part[..., 3] = np.where(mask, part[..., 3], 0)
        ys, xs = np.nonzero(part[..., 3] > 0.02)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        img = np.zeros((y1 - y0 + 2 * pad, x1 - x0 + 2 * pad, 4), np.float32)
        img[pad:-pad, pad:-pad] = part[y0:y1, x0:x1]
        solid = img[..., 3] > 0.5
        rows = np.flatnonzero(solid.any(axis=1))
        foot_y = rows[-1]
        # x: the middle of the art in its lowest eighth (a building's base, a tree's roots)
        band = solid[max(0, foot_y - len(rows) // 8) : foot_y + 1]
        xs = np.nonzero(band)[1]
        out.append({"img": img, "foot": (float(round(xs.mean(), 1)), float(foot_y))})
    return out


def resize(img: np.ndarray, w: int, h: int) -> np.ndarray:
    """Premultiplied, so transparent edges don't darken."""
    rgba = (
        img
        if img.shape[2] == 4
        else np.dstack([img, np.ones(img.shape[:2], np.float32)])
    )
    pre = np.dstack([rgba[..., :3] * rgba[..., 3:4], rgba[..., 3:4]])
    chans = [
        np.asarray(
            Image.fromarray(pre[..., c]).resize((w, h), Image.Resampling.LANCZOS)
        )
        for c in range(4)
    ]
    out = np.clip(np.dstack(chans), 0, 1)
    a = out[..., 3:4]
    out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return np.clip(out, 0, 1)


def seamless(tex: np.ndarray, size: int, axes: str = "xy") -> np.ndarray:
    """A top-down texture made to tile along `axes`, at `size` square.

    Along each axis it is blended with itself shifted by half: the weight is 0 at its own edges
    (where the copy, whose middle that is, shows) and 1 at the copy's seam in the middle, so no
    seam is left either way."""
    rgb = tex[..., :3]
    h, w = rgb.shape[:2]
    s = min(h, w)
    rgb = rgb[(h - s) // 2 : (h - s) // 2 + s, (w - s) // 2 : (w - s) // 2 + s]
    i = np.arange(s, dtype=np.float32) + 0.5
    to_edge = np.minimum(i, s - i)
    to_mid = np.abs(i - s / 2)
    wgt = to_edge / (to_edge + to_mid)
    wgt = wgt * wgt * (3 - 2 * wgt)
    for ax in (0, 1):
        if "yx"[ax] not in axes:
            continue
        shifted = np.roll(rgb, s // 2, axis=ax)
        w1 = wgt[:, None, None] if ax == 0 else wgt[None, :, None]
        rgb = rgb * w1 + shifted * (1 - w1)
    return resize(rgb, size, size)[..., :3]
