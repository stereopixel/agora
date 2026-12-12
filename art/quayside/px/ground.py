"""Quayside's town in pixel art, in the 1970s: one painting of the streets, the raised lot platforms,
the ground-level gardens inside the blocks, the two squares beside the lower blocks (a civic plaza
with a central oak, split ring bench, flower beds, kiosk and café, and a fountain garden), and the
seaside promenade & harbour along the bottom.

Everything comes from the engine's map (`web/src/lib/games/quayside/map.json`), laid out the way the
table lays it out: blocks `PAD` round their lots, margins `MX`/`MY`, the quay one street below the
blocks, then the harbour. `L` is one lot in art pixels (96 at Briarwood's density).

Key 3/4-view geometry:
- Streets, block pavements, gardens, hedges, and garden tree roots sit on the ground (`z = 0`).
- Buildable lot cells rise UPWARD by `RAISE` art px (`z = +RAISE`), showing a deep running-bond
  brick/masonry south face and shaded east return down to their ground footprint.
- `Geo.transform()` returns the top-left of lot (0, 0)'s RAISED top surface so shop tiles and owner
  stakes land dead-center on the raised sandstone lots.
"""
from __future__ import annotations

import functools
import importlib
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
sys.path[:0] = [REPO_ROOT, os.path.join(HERE, "..", "..", "pixel"), HERE]

import numpy as np
from PIL import Image
from scipy import ndimage

from build import FRONT, ROOF_L, SIDE, face, planks
from canvas import BAYER, Canvas, hash01, value_noise
from color import ramp
from figure import part
from nature import grass, rng

MAP = os.path.join(REPO_ROOT, "web", "src", "lib", "games", "quayside", "map.json")

# The table's layout, in lot widths
PAD = 0.16
STREET = 1 - 2 * PAD
MX, MY, HARBOUR = 0.42, 0.55, 1.9
RAISE = 40  # how high the buildable lots stand above the ground, in art px at L = 96

RAMPS = {
    "asphalt": ramp("#4c4d52", 8, lo=0.12, hi=0.68, shift=0.2),
    "line": ramp("#ebe0b8", 5, lo=0.55, hi=0.98, shift=0.2),
    "yellow": ramp("#e4b338", 6, lo=0.35, hi=0.95, shift=0.3),
    "concrete": ramp("#b6afa2", 9, lo=0.2, hi=0.95, shift=0.25),
    "slab": ramp("#cac1b0", 8, lo=0.28, hi=0.96, shift=0.25),
    "lotstone": ramp("#d0b992", 8, lo=0.2, hi=0.95, shift=0.28),
    "gravel": ramp("#a89a84", 8, lo=0.24, hi=0.9, shift=0.26),
    "brick": ramp("#b66e4a", 8, lo=0.16, hi=0.88, shift=0.3),
    "sea": ramp("#286678", 9, lo=0.12, hi=0.92, shift=0.22),
    "mustard": ramp("#daa32c", 8, lo=0.2, hi=0.96, shift=0.3),
    "orange": ramp("#d26028", 8, lo=0.18, hi=0.94, shift=0.3),
    "avocado": ramp("#7c9534", 8, lo=0.16, hi=0.92, shift=0.3),
    "teal": ramp("#2c8282", 8, lo=0.14, hi=0.9, shift=0.25),
    "brown": ramp("#7a4c2c", 8, lo=0.12, hi=0.86, shift=0.3),
    "cream": ramp("#efe5cc", 7, lo=0.38, hi=0.99, shift=0.2),
    "steel": ramp("#808c98", 8, lo=0.14, hi=0.95, shift=0.22),
    "rust": ramp("#8a3a22", 8, lo=0.12, hi=0.85, shift=0.3),
    "glass": ramp("#7fb0c0", 6, lo=0.25, hi=0.95, shift=0.2),
    "red": ramp("#c23026", 8, lo=0.16, hi=0.92, shift=0.28),
    "hedge": ramp("#3b6d32", 8, lo=0.12, hi=0.86, shift=0.32),
    "lawn": ramp("#5c8c42", 8, lo=0.14, hi=0.88, shift=0.3),
}


def town_map():
    with open(MAP) as f:
        return json.load(f)


class Geo:
    """Map units to art pixels, as the table lays the board out."""

    def __init__(self, L, m=None):
        self.L = L
        self.k = L / 96.0
        self.m = m or town_map()
        self.raise_px = round(RAISE * self.k)
        self.width = 2 * MX + 2 * PAD + self.m["width"]
        bottom = MY + 2 * PAD + self.m["height"]
        self.quay = bottom + STREET * 0.7
        self.height = self.quay + HARBOUR
        self.W, self.H = round(self.width * L), round(self.height * L)

    def X(self, x):
        return (MX + PAD + x) * self.L

    def Y(self, y):
        return (MY + PAD + y) * self.L

    def lot_ground(self, i):
        """Top-left of lot `i`'s ground footprint (`z = 0`)."""
        lot = self.m["lots"][i]
        return self.X(lot["x"]), self.Y(lot["y"])

    def lot(self, i):
        """Top-left of lot `i`'s raised top surface (`z = +RAISE`)."""
        x, y = self.lot_ground(i)
        return x, y - self.raise_px

    def squares(self):
        """The open squares beside the lower blocks: the spans of the bottom row no block covers."""
        qs = self.m["quarters"]
        lower = [qs[i] for i in self.m["rows"][1]]
        top = min(q["y"] for q in lower)
        bottom = max(q["y"] + q["h"] for q in lower)
        spans, x = [], 0.0
        for q in sorted(lower, key=lambda q: q["x"]):
            if q["x"] - 1 - x >= 1:
                spans.append((x, q["x"] - 1))
            x = q["x"] + q["w"] + 1
        if self.m["width"] - x >= 1:
            spans.append((x, self.m["width"]))
        return [(a, top, b, bottom) for a, b in spans]

    def transform(self):
        """For the table: lot (x, y) in map units -> art px of its RAISED top surface."""
        return {
            "unit": self.L,
            "x": (MX + PAD) * self.L,
            "y": (MY + PAD) * self.L - self.raise_px,
            "raise": self.raise_px,
        }


class Big:
    """`G` with props drawn `f` times larger."""

    def __init__(self, G, f=1.0, mul=1.0):
        self.__dict__.update(G.__dict__)
        self.k = G.k * f
        self.mul = mul


# ---------------------------------------------------------------- RGBA & nature asset bridge


def trim_rgba(img: np.ndarray) -> np.ndarray:
    ys, xs = np.nonzero(img[..., 3] > 0)
    if len(ys) == 0:
        return img[:1, :1]
    return np.ascontiguousarray(img[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1])


def downsample_crisp(img: np.ndarray, new_w: int, new_h: int) -> np.ndarray:
    """Crisp pixel-art resize preserving hard alpha and dark silhouette outlines."""
    h, w = img.shape[:2]
    new_w, new_h = max(1, int(new_w)), max(1, int(new_h))
    if (w, h) == (new_w, new_h):
        return img
    if new_h >= h:
        return np.asarray(
            Image.fromarray(img).resize((new_w, new_h), Image.Resampling.NEAREST),
            dtype=np.uint8,
        )
    pil = Image.fromarray(img)
    rgb = np.asarray(pil.convert("RGB").resize((new_w, new_h), Image.Resampling.BOX), dtype=np.uint8)
    alpha = np.asarray(pil.getchannel("A").resize((new_w, new_h), Image.Resampling.BOX), dtype=np.uint8)
    out = np.zeros((new_h, new_w, 4), dtype=np.uint8)
    mask = alpha >= 115
    out[mask, :3] = rgb[mask]
    out[mask, 3] = 255
    return out


@functools.lru_cache(maxsize=256)
def get_nature_sprite(name: str, height: int, variant: int = 0, flip: bool = False) -> np.ndarray:
    """Load, render (`ground=False, shadow=False`), trim, and crisply scale a nature asset."""
    mod = importlib.import_module(f"art.assets.nature.{name}")
    seed = (variant % 3) * 19 + 7
    raw = mod.draw(size=None, seed=seed, ground=False, shadow=False)
    trimmed = trim_rgba(raw)
    th, tw = trimmed.shape[:2]
    if th != height:
        new_w = max(4, round(tw * (height / float(th))))
        trimmed = downsample_crisp(trimmed, new_w, height)
    if flip:
        trimmed = np.ascontiguousarray(trimmed[:, ::-1])
    return trimmed


def composite_rgba(
    dst: np.ndarray,
    src: np.ndarray,
    x: int,
    y: int,
    occluder: np.ndarray | None = None,
) -> None:
    """Alpha-composite `src` onto `dst` at `(x, y)`. Pixels where `occluder` is True are skipped."""
    dh, dw = dst.shape[:2]
    sh, sw = src.shape[:2]
    x0, y0 = max(0, int(x)), max(0, int(y))
    x1, y1 = min(dw, int(x) + sw), min(dh, int(y) + sh)
    if x1 <= x0 or y1 <= y0:
        return
    sx0, sy0 = x0 - int(x), y0 - int(y)
    patch = src[sy0 : sy0 + (y1 - y0), sx0 : sx0 + (x1 - x0)]
    a = patch[..., 3] > 0
    if occluder is not None:
        a = a & ~occluder[y0:y1, x0:x1]
    if not a.any():
        return
    sub = dst[y0:y1, x0:x1]
    alpha = patch[..., 3:4].astype(np.float32) / 255.0
    blended = patch[..., :3].astype(np.float32) * alpha + sub[..., :3].astype(np.float32) * (1.0 - alpha)
    sub[a, :3] = np.clip(blended[a] + 0.5, 0, 255).astype(np.uint8)
    sub[a, 3] = 255


def darken_ellipse(
    dst: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    factor: float = 0.68,
    occluder: np.ndarray | None = None,
) -> None:
    """Warm-tinted ground cast shadow ellipse, Bayer-dithered at the rim."""
    dh, dw = dst.shape[:2]
    x0 = max(0, int(math.floor(cx - rx - 1)))
    x1 = min(dw, int(math.ceil(cx + rx + 2)))
    y0 = max(0, int(math.floor(cy - ry - 1)))
    y1 = min(dh, int(math.ceil(cy + ry + 2)))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1]
    d = np.hypot((xx - cx) / max(1.0, rx), (yy - cy) / max(1.0, ry))
    b = BAYER[yy % 4, xx % 4]
    m = (d < 0.78) | ((d < 1.0) & (b > (d - 0.78) / 0.22))
    if occluder is not None:
        m = m & ~occluder[y0:y1, x0:x1]
    if not m.any():
        return
    sub = dst[y0:y1, x0:x1]
    # Cool-tinted shadow darkening
    rgb = sub[..., :3].astype(np.float32)
    rgb[m, 0] *= factor * 0.96
    rgb[m, 1] *= factor * 0.97
    rgb[m, 2] *= factor * 1.03
    sub[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)


def darken_rect(
    dst: np.ndarray,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    factor: float = 0.72,
    occluder: np.ndarray | None = None,
) -> None:
    dh, dw = dst.shape[:2]
    ix0, iy0 = max(0, int(round(x0))), max(0, int(round(y0)))
    ix1, iy1 = min(dw, int(round(x1))), min(dh, int(round(y1)))
    if ix1 <= ix0 or iy1 <= iy0:
        return
    sub = dst[iy0:iy1, ix0:ix1]
    if occluder is not None:
        m = ~occluder[iy0:iy1, ix0:ix1]
        if not m.any():
            return
        rgb = sub[..., :3].astype(np.float32)
        rgb[m] *= factor
        sub[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    else:
        sub[..., :3] = np.clip(sub[..., :3].astype(np.float32) * factor, 0, 255).astype(np.uint8)


def stamp_nature(
    img: np.ndarray,
    name: str,
    x_foot: float,
    y_foot: float,
    height: int,
    variant: int = 0,
    flip: bool = False,
    shadow: bool = True,
    occluder: np.ndarray | None = None,
) -> None:
    """Stamp a handcrafted `art/assets/nature/` sprite bottom-centered at `(x_foot, y_foot)`."""
    sp = get_nature_sprite(name, max(8, int(round(height))), variant=variant, flip=flip)
    sh, sw = sp.shape[:2]
    if shadow:
        darken_ellipse(
            img,
            x_foot + sw * 0.14,
            y_foot + max(1.5, sh * 0.03),
            sw * 0.42,
            max(2.5, sh * 0.14),
            factor=0.68,
            occluder=occluder,
        )
    ox = int(round(x_foot - sw / 2.0))
    oy = int(round(y_foot - sh + max(1, sh * 0.04)))
    composite_rgba(img, sp, ox, oy, occluder=occluder)


def render_local_prop(w: int, h: int, fn, outline: str | None = "outer") -> np.ndarray:
    """Render a small prop on its own local Canvas (orders of magnitude faster than full-map Canvas)."""
    cv = Canvas(max(2, int(w)), max(2, int(h)), RAMPS)
    fn(cv)
    return cv.render(outline=outline, cleanup=False)


# ---------------------------------------------------------------- base canvas helpers


def paving(cv, m, rmp, cw, ch, seed, lo=2.0, hi=6.0, stagger=True, rough=0.5, joint=-1.3):
    """Laid slabs over `m`: a grid of `cw` x `ch`, each lit from the upper left with dark joints."""
    cw, ch = max(2, int(cw)), max(2, int(ch))
    x = cv.xx.astype(int)
    y = cv.yy.astype(int)
    row = y // ch
    off = (row % 2) * (cw // 2) if stagger else 0
    col = (x + off) // cw
    u = ((x + off) % cw) / cw
    v = (y % ch) / ch
    own = hash01(col, row, seed)
    L = np.clip(0.55 + (own - 0.5) * rough + (0.5 - u) * 0.2 + (0.5 - v) * 0.25, 0, 1)
    grain = hash01(x, y, seed + 1) - 0.5
    cv.fill(m, rmp, light=L, lo=lo, hi=hi, noise=grain, gain=0.35, dither=0.3)
    joints = m & (((x + off) % cw == 0) | (y % ch == 0))
    cv.shift(joints, joint)
    cv.shift(m & (((x + off) % cw == 1) | (y % ch == 1)) & ~joints, 0.4)


# ---------------------------------------------------------------- streets, blocks, plinths, lots


def streets(cv, G, seed):
    """Asphalt everywhere north of the quay, dashed centre lines, double yellows, and zebra crossings."""
    L, k = G.L, G.k
    m = cv.rect(0, 0, cv.w, G.quay * L)
    n = value_noise(cv.w, cv.h, 30 * k, seed=seed, octaves=3)
    grain = hash01(cv.xx.astype(int), cv.yy.astype(int), seed) - 0.5
    cv.fill(m, "asphalt", light=0.5 + 0.0 * n, lo=2.2, hi=4.5, noise=n * 0.9 + grain * 0.9, gain=0.6, dither=0.5)
    # Tar-sealed cracks
    rr = rng(seed)
    for _ in range(int(cv.w * cv.h / (55000 * k * k))):
        x, y = rr.uniform(0, cv.w), rr.uniform(0, G.quay * L)
        pts = [(x, y)]
        for _ in range(5):
            x, y = x + rr.uniform(-6, 6) * k, y + rr.uniform(-6, 6) * k
            pts.append((x, y))
        cv.shift(cv.line_mask(pts, 0.5) & m, -1.0)
    qs = G.m["quarters"]
    cols = sorted({q["x"] for q in qs})
    rows = sorted({q["y"] for q in qs})
    # Intersection centre coordinates
    v_streets = [G.X(x - 0.5) for x in cols[1:]]
    h_streets = [G.Y(y - 0.5) for y in rows[1:]]
    # Clearance around each intersection so dashed centre lines NEVER cross an intersection or zebra crossing
    qy = G.quay * L
    inter_half = 0.55 * L

    # Vertical street dashed centre lines (stopped cleanly before intersections and quay)
    for sx in v_streets:
        lane = cv.rect(sx - 1.2 * k, 0, sx + 1.2 * k, qy - 14 * k)
        for sy in h_streets:
            lane &= ~cv.rect(0, sy - inter_half, cv.w, sy + inter_half)
        dash = lane & ((cv.yy // (14 * k)).astype(int) % 2 == 0)
        cv.fill(dash, "line", tone=3.4, noise=grain, gain=0.5, dither=0.4, new_obj=False)

    # Horizontal street dashed centre lines (stopped cleanly before vertical intersections)
    for sy in h_streets:
        lane = cv.rect(0, sy - 1.2 * k, cv.w, sy + 1.2 * k)
        for sx in v_streets:
            lane &= ~cv.rect(sx - inter_half, 0, sx + inter_half, cv.h)
        dash = lane & ((cv.xx // (14 * k)).astype(int) % 2 == 0)
        cv.fill(dash, "line", tone=3.4, noise=grain, gain=0.5, dither=0.4, new_obj=False)

    # Double yellow lines along the quay kerb
    for dy in (5, 9):
        cv.fill(
            cv.rect(0, qy - dy * k, cv.w, qy - dy * k + 1.6 * k),
            "yellow",
            tone=3.5,
            noise=grain,
            gain=0.45,
            dither=0.4,
            new_obj=False,
        )

    # Proper kerb-to-kerb zebra crossings on the approaches to each 4-way intersection:
    # - Across each vertical street: just north (and/or south) of the intersection, aligned with
    #   the block sidewalk kerbs, stripes running parallel to traffic (vertical bars kerb-to-kerb).
    # - Across the horizontal street: just west/east of the intersection, stripes horizontal kerb-to-kerb.
    sy = h_streets[0]
    half_st = (STREET * 0.5 - 0.04) * L  # kerb-to-kerb half-width of the street
    bar_len = 0.19 * L
    bar_w = 0.055 * L
    bar_step = 0.11 * L
    for idx, sx in enumerate(v_streets):
        # Crossing across the vertical street on the north approach (connecting Row-0 south sidewalks)
        cy_n = sy - 0.42 * L
        for offset in np.arange(-half_st + bar_w * 0.5, half_st - bar_w * 0.4, bar_step):
            bar = cv.rect(sx + offset - bar_w * 0.5, cy_n - bar_len * 0.5, sx + offset + bar_w * 0.5, cy_n + bar_len * 0.5)
            cv.fill(bar, "line", tone=3.8, noise=grain, gain=0.45, dither=0.4, new_obj=False)
        # Crossing across the horizontal street on the east approach (connecting east sidewalks across the cross-street)
        cx_e = sx + 0.42 * L
        for offset in np.arange(-half_st + bar_w * 0.5, half_st - bar_w * 0.4, bar_step):
            bar = cv.rect(cx_e - bar_len * 0.5, sy + offset - bar_w * 0.5, cx_e + bar_len * 0.5, sy + offset + bar_w * 0.5)
            cv.fill(bar, "line", tone=3.8, noise=grain, gain=0.45, dither=0.4, new_obj=False)


def block(cv, G, x0, y0, x1, y1, seed):
    """A ground-level pavement block with concrete kerbs and a cast shadow on the street."""
    k = G.k
    m = cv.rect(x0, y0, x1, y1)
    sh = cv.rect(x0 + 3 * k, y0 + 3 * k, x1 + 4 * k, y1 + 4 * k) & ~m
    cv.shift(sh, -1.4, dither=0.5)
    paving(cv, m, "slab", round(16 * k), round(16 * k), seed, lo=3.0, hi=5.8, stagger=False, rough=0.35)
    kw = max(2, round(3 * k))
    inner = cv.rect(x0 + kw, y0 + kw, x1 - kw, y1 - kw)
    cv.fill(m & ~inner, "concrete", tone=5.8, new_obj=False)
    cv.fill(
        (m & ~cv.rect(x0, y0, x1, y1 - kw)) | (m & ~cv.rect(x0, y0, x1 - kw, y1)),
        "concrete",
        tone=2.5,
        new_obj=False,
    )
    cv.fill(cv.rect(x0, y0, x1, y0 + 1) | cv.rect(x0, y0, x0 + 1, y1), "concrete", tone=7.5, new_obj=False)
    return m


def _shift_mask(m: np.ndarray, dy: int, dx: int) -> np.ndarray:
    """Zero-padded shift of boolean mask `m` by `(dy, dx)` without wrap-around."""
    h, w = m.shape
    out = np.zeros_like(m)
    sy0, sy1 = max(0, -dy), min(h, h - dy)
    sx0, sx1 = max(0, -dx), min(w, w - dx)
    if sy1 > sy0 and sx1 > sx0:
        out[sy0 + dy : sy1 + dy, sx0 + dx : sx1 + dx] = m[sy0:sy1, sx0:sx1]
    return out


def plinths(cv, G, seed):
    """Buildable lot platforms raised UPWARD by `G.raise_px` above the ground (`z = 0`).

    - Ground footprint of each lot is `(G.X(x), G.Y(y))` .. `(G.X(x)+L, G.Y(y)+L)`.
    - Raised top surface sits at `y_top = G.Y(y) - T`, `y_bot = G.Y(y) + L - T`.
    - South brick terrace wall rises from `G.Y(y) + L` up to `y_bot` (height `T`), never spilling
      outside the lot's ground footprint into streets or south gardens.
    - East return face steps right by `S` px in 3/4 view.
    - Gardens are excluded from `top` and stay strictly on the ground (`z = 0`).

    Returns `(top_mask, plinth_mask, lot_ground_y_max)` for accurate 3/4 tree occlusion.
    """
    L, k = G.L, G.k
    T = G.raise_px
    S = max(4, round(8 * k))
    feats = {(int(f[0]), int(f[1])) for q in G.m["quarters"] for f in q["features"]}

    ground_fp = np.zeros((cv.h, cv.w), bool)
    top = np.zeros((cv.h, cv.w), bool)
    for lot in G.m["lots"]:
        if (int(lot["x"]), int(lot["y"])) in feats:
            continue
        gx, gy = G.X(lot["x"]), G.Y(lot["y"])
        ground_fp |= cv.rect(gx, gy, gx + L, gy + L)
        top |= cv.rect(gx, gy - T, gx + L, gy + L - T)

    # Fast vectorized south wall: vertical sweep of `top` downward by T pixels
    front = np.zeros_like(top)
    if T > 0:
        cs = np.cumsum(top.astype(np.int32), axis=0)
        shifted_cs = np.zeros_like(cs)
        shifted_cs[T:] = cs[:-T]
        front = (cs - shifted_cs) > 0
        front &= ~top

    # Clean orthogonal 3/4 east return face: sweeps exposed right edges straight right by 1..S
    # (flush with the flat horizontal base — zero downward-jutting teeth, stays clear of sidewalk lamps).
    side = np.zeros_like(top)
    right_edge = (top | front) & ~_shift_mask(top | front, 0, -1)
    for d in range(1, S + 1):
        side |= _shift_mask(right_edge, 0, d)
    side &= ~(top | front)

    # Ground cast shadow from the raised platform onto pavement & ground-level gardens
    shadow = np.zeros_like(top)
    sh_dx = round(T * 0.48)
    sh_dy = round(T * 0.32)
    for step in range(2, max(sh_dx, sh_dy) + 1, 2):
        frac = step / max(1, max(sh_dx, sh_dy))
        shadow |= _shift_mask(ground_fp, round(sh_dy * frac), round(sh_dx * frac))
    shadow &= ~(top | front | side)
    cv.shift(shadow, -1.7, dither=0.45)

    # Rich running-bond brick masonry on south (`front`) and east (`side`) faces
    face(cv, side, "brick", SIDE, lo=0.8, hi=2.5, seed=seed + 1)
    face(cv, front, "brick", FRONT, lo=1.8, hi=4.8, seed=seed, noise=0.35)

    x = cv.xx.astype(int)
    y = cv.yy.astype(int)
    course = max(3, round(5 * k))
    brick_w = max(6, round(12 * k))
    row = y // course
    col = (x + (row % 2) * (brick_w // 2)) // brick_w
    # Per-brick tonal variation (lesson from stone_wall.py)
    b_var = (hash01(col, row, seed + 17) - 0.5) * 1.4
    brick_mask = front | side
    cv.shift(brick_mask & (b_var > 0.25), 0.55)
    cv.shift(brick_mask & (b_var < -0.25), -0.55)
    # Subtle top-left bevel highlight on each brick course
    mortar_h = brick_mask & (y % course == 0)
    mortar_v = front & (((x + (row % 2) * (brick_w // 2)) % brick_w) == 0)
    cv.shift(mortar_h, -1.35)
    cv.shift(mortar_v, -1.1)
    cv.shift(front & (y % course == 1) & ~mortar_v, 0.45)
    # Subtle vertical darkening near the base of the wall (ambient occlusion from ground)
    wall_base = front & ~_shift_mask(front, -round(6 * k), 0)
    cv.shift(wall_base, -0.55, dither=0.5)

    # Stone/concrete coping overhang where the raised lot top meets the brick wall
    coping_h = max(2, round(4 * k))
    lip = np.zeros_like(top)
    for d in range(1, coping_h + 1):
        lip |= front & _shift_mask(top, d, 0)
    cv.fill(lip, "concrete", tone=6.4, new_obj=False)
    cv.fill(front & _shift_mask(top, 1, 0), "concrete", tone=7.6, new_obj=False)
    # Crisp shadow immediately under the coping overhang
    under_lip = front & _shift_mask(lip, 1, 0) & ~lip
    under_lip |= front & _shift_mask(lip, 2, 0) & ~lip
    cv.shift(under_lip, -1.6)

    # Coping cap along east return top edge
    side_lip = side & (_shift_mask(top, 0, 1) | _shift_mask(top, 1, 1) | _shift_mask(top, 1, 2))
    cv.fill(side_lip, "concrete", tone=4.2, new_obj=False)

    # Crisp dark contact line at the foot of the brick wall on the ground
    foot = (front | side) & ~_shift_mask(front | side, -1, 0)
    cv.shift(foot, -1.8)
    # Crisp dark outline along the outer edge of the east wall
    east_out = side & ~_shift_mask(side, 0, -1)
    cv.shift(east_out, -1.4)

    return top, (top | front | side)


def lot_plot(cv, G, x, y, seed):
    L = G.L
    cv.local(x + L / 2, y + L / 2, L / 2 + 2, lambda c, lx, ly: _lot(c, G, lx - L / 2, ly - L / 2, seed))


def _lot(cv, G, x, y, seed):
    """One buildable sandstone lot panel on the raised platform."""
    L, k = G.L, G.k
    g = max(1, round(1.5 * k))
    m = cv.rect(x + g, y + g, x + L - g, y + L - g)
    n = value_noise(cv.w, cv.h, 14 * k, seed=seed, octaves=2)
    grain = hash01(cv.xx.astype(int), cv.yy.astype(int), seed) - 0.5
    cv.fill(m, "lotstone", light=0.5, lo=4.4, hi=6.0, noise=n * 0.5 + grain * 0.6, gain=0.4, dither=0.5)
    # Crisp top-left lit bevel, bottom-right shaded bevel
    cv.fill(m & ~cv.rect(x + g + 1.6 * k, y + g + 1.6 * k, x + L, y + L), "lotstone", tone=6.8, new_obj=False)
    cv.fill(m & ~cv.rect(x, y, x + L - g - 1.6 * k, y + L - g - 1.6 * k), "lotstone", tone=2.4, new_obj=False)
    groove = cv.rect(x, y, x + L, y + L) & ~m
    cv.fill(groove, "lotstone", tone=1.8, new_obj=False)
    rr = rng(seed)
    for _ in range(4):
        px, py = x + rr.uniform(10 * k, L - 10 * k), y + rr.uniform(10 * k, L - 10 * k)
        cv.shift(cv.ellipse(px, py, rr.uniform(3, 7) * k, rr.uniform(2, 4) * k) & m, -0.45, dither=0.7)


# ---------------------------------------------------------------- ground-level gardens


def _garden_runs(G):
    """Connected components of garden feature cells across all blocks."""
    cells = set()
    for q in G.m["quarters"]:
        for fx, fy, _ in q["features"]:
            cells.add((int(fx), int(fy)))
    lab = {}
    for c in sorted(cells):
        if c in lab:
            continue
        stack, lab[c] = [c], (max(lab.values()) + 1 if lab else 1)
        while stack:
            cx, cy = stack.pop()
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nb = (cx + d[0], cy + d[1])
                if nb in cells and nb not in lab:
                    lab[nb] = lab[c]
                    stack.append(nb)
    runs = {}
    for c, i in lab.items():
        runs.setdefault(i, []).append(c)
    return sorted(runs.items())


def gardens_ground(cv, G, seed):
    """Pass 1 (ground level `z = 0`, drawn BEFORE plinths): lawns, clipped hedges, and soil beds.
    Returns a list of standing-foliage placements `(y_foot, cell_y, kind, px, py, size, variant, flip)`
    to be stamped in Pass 2 AFTER plinths with accurate 3/4 occlusion."""
    L, k = G.L, G.k
    g = max(2, round(3 * k))
    hw = max(3, round(5.5 * k))
    placements = []

    tree_choices = ["oak_tree", "forest_tree", "blossom_tree", "pine_tree", "autumn_tree"]
    bush_choices = ["bush_pink_flowers", "bush_white_flowers", "bush_marigold", "bush_daisy", "bush_leafy"]
    flora_choices = ["wildflowers_mixed", "lavender_tuft", "meadow_tuft", "clover_patch"]

    for i, run in _garden_runs(G):
        x0 = min(G.X(c[0]) for c in run)
        y0 = min(G.Y(c[1]) for c in run)
        x1 = max(G.X(c[0] + 1) for c in run)
        y1 = max(G.Y(c[1] + 1) for c in run)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        r = max(x1 - x0, y1 - y0) / 2 + 4

        def _paint_lawn(c, lx, ly, run=run, i=i):
            ox, oy = lx - cx, ly - cy
            m = np.zeros((c.h, c.w), bool)
            for cell in run:
                x, y = G.X(cell[0]) + ox, G.Y(cell[1]) + oy
                m |= c.rect(x + g, y + g, x + L - g, y + L - g)
                if (cell[0] + 1, cell[1]) in run:
                    m |= c.rect(x + L - g - 1, y + g, x + L + g + 1, y + L - g)
                if (cell[0], cell[1] + 1) in run:
                    m |= c.rect(x + g, y + L - g - 1, x + L - g, y + L + g + 1)
            grass(c, m, seed + i * 31, tufts=0.055, flowers=0.008)
            hedge = m & ~ndimage.binary_erosion(m, iterations=hw)
            c.fill(hedge, "hedge", light=c.dome(hedge, radius=hw * 0.85), lo=1.4, hi=5.8, dither=0.35, new_obj=False)
            c.shift(hedge & (hash01(c.xx.astype(int) // 2, c.yy.astype(int) // 2, seed + i) < 0.28), 0.75)
            # Crisp inner shadow cast by the clipped hedge onto the lawn
            inner = ndimage.binary_erosion(m, iterations=hw + 1)
            c.shift(inner & _shift_mask(hedge, max(2, round(2.5 * k)), max(2, round(2.5 * k))), -1.25, dither=0.5)

        cv.local(cx, cy, r, _paint_lawn)

        # Plan handcrafted trees & flowering bushes on the ground inside each garden run
        rr = rng(seed + i * 53)
        cell_set = set(run)
        spots = []
        for idx, cell in enumerate(sorted(run, key=lambda c: (c[1], c[0]))):
            # Place one main tree or flowering shrub cluster near the interior of each cell
            gx, gy = G.X(cell[0]), G.Y(cell[1])
            px = gx + L * rr.uniform(0.36, 0.64)
            py = gy + L * rr.uniform(0.46, 0.74)
            if all(math.hypot(px - a, py - b) > 38 * k for a, b in spots):
                spots.append((px, py))
                tname = tree_choices[int(rr.integers(0, len(tree_choices)))]
                th = round(rr.uniform(54, 68) * k)
                placements.append((py, cell[1], tname, px, py, th, int(rr.integers(0, 3)), bool(rr.random() < 0.5)))
            # Add a small flowering bush or wildflower tuft nearby on the ground
            for _ in range(2):
                bx = gx + L * rr.uniform(0.24, 0.76)
                by = gy + L * rr.uniform(0.28, 0.80)
                if all(math.hypot(bx - a, by - b) > 22 * k for a, b in spots):
                    spots.append((bx, by))
                    if rr.random() < 0.55:
                        bname = bush_choices[int(rr.integers(0, len(bush_choices)))]
                        bh = round(rr.uniform(22, 30) * k)
                    else:
                        bname = flora_choices[int(rr.integers(0, len(flora_choices)))]
                        bh = round(rr.uniform(16, 22) * k)
                    placements.append((by, cell[1], bname, bx, by, bh, int(rr.integers(0, 3)), bool(rr.random() < 0.5)))
                    break
    return placements


def stamp_garden_foliage(img: np.ndarray, G: Geo, placements: list) -> None:
    """Stamp ground-level garden trees and bushes AFTER plinths with exact 3/4 occlusion:
    any raised lot whose ground south edge lies SOUTH of a tree's root (`y_foot`) stands in front
    of that tree and occludes it; lots NORTH of the tree's root stand behind it."""
    L = G.L
    T = G.raise_px
    feats = {(int(f[0]), int(f[1])) for q in G.m["quarters"] for f in q["features"]}
    # Precompute lot rectangles grouped by their ground row `lot["y"]`
    lots_by_row: dict[int, list[tuple[float, float]]] = {}
    for lot in G.m["lots"]:
        if (int(lot["x"]), int(lot["y"])) in feats:
            continue
        lots_by_row.setdefault(int(lot["y"]), []).append((G.X(lot["x"]), G.Y(lot["y"])))

    # Cache occluder masks by cell_y (only ~11 distinct rows -> super fast!)
    occ_cache: dict[int, np.ndarray] = {}
    S = max(4, round(8 * G.k))

    def get_occluder(cell_y: int) -> np.ndarray:
        if cell_y not in occ_cache:
            occ = np.zeros(img.shape[:2], bool)
            for ry, rects in lots_by_row.items():
                # A raised lot at row `ry` is IN FRONT of a ground tree in row `cell_y` if `ry > cell_y`
                if ry > cell_y:
                    for gx, gy in rects:
                        x0 = max(0, int(round(gx)))
                        x1 = min(img.shape[1], int(round(gx + L + S)))
                        y0 = max(0, int(round(gy - T)))
                        y1 = min(img.shape[0], int(round(gy + L)))
                        occ[y0:y1, x0:x1] = True
            occ_cache[cell_y] = occ
        return occ_cache[cell_y]

    for y_foot, cell_y, name, px, py, height, variant, flip in sorted(placements, key=lambda p: p[0]):
        occ = get_occluder(cell_y)
        stamp_nature(img, name, px, py, height, variant=variant, flip=flip, shadow=True, occluder=occ)


# ---------------------------------------------------------------- street furniture (local-canvas sprites)


def M(G):
    """Art px per metre: a lot is ~10 m across."""
    return G.L / 10.0 * getattr(G, "mul", 1.0)


def stamp_car(img: np.ndarray, G: Geo, x: float, y: float, seed: int, colour: str, vertical: bool = True) -> None:
    """A crisp 1970s saloon parked at the kerb, rendered on a local canvas."""
    k = G.k
    w, h = (round(16 * k), round(30 * k)) if vertical else (round(30 * k), round(15 * k))
    pad = max(4, round(6 * k))
    cw, ch = w + 2 * pad, h + 2 * pad
    cx, cy = cw / 2.0, ch / 2.0
    darken_rect(img, x - w / 2 + 2.5 * k, y - h / 2 + 3 * k, x + w / 2 + 3.5 * k, y + h / 2 + 4 * k, factor=0.68)

    def _draw(cv):
        body = cv.rect(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
        # Taper corners slightly
        c1 = max(1, round(1.5 * k))
        for bx in (cx - w / 2, cx + w / 2 - c1):
            for by in (cy - h / 2, cy + h / 2 - c1):
                body &= ~cv.rect(bx, by, bx + c1, by + c1)
        part(cv, body, colour, lo=1.5, flat=0.65)
        if vertical:
            cabin = cv.rect(cx - w / 2 + 2.2 * k, cy - h * 0.20, cx + w / 2 - 2.2 * k, cy + h * 0.24)
            front = cv.rect(cx - w / 2 + 2.4 * k, cy - h * 0.20 - 4.2 * k, cx + w / 2 - 2.4 * k, cy - h * 0.20)
            back = cv.rect(cx - w / 2 + 2.4 * k, cy + h * 0.24, cx + w / 2 - 2.4 * k, cy + h * 0.24 + 3.2 * k)
            bumpers = (
                cv.rect(cx - w / 2 + 1.5 * k, cy - h / 2 - 0.5 * k, cx + w / 2 - 1.5 * k, cy - h / 2 + 1.2 * k)
                | cv.rect(cx - w / 2 + 1.5 * k, cy + h / 2 - 1.2 * k, cx + w / 2 - 1.5 * k, cy + h / 2 + 0.5 * k)
            )
            # Headlights & red taillights
            hl = cv.rect(cx - w / 2 + 1.5 * k, cy - h / 2 + 0.5 * k, cx - w / 2 + 3.8 * k, cy - h / 2 + 2.2 * k) | cv.rect(
                cx + w / 2 - 3.8 * k, cy - h / 2 + 0.5 * k, cx + w / 2 - 1.5 * k, cy - h / 2 + 2.2 * k
            )
            tl = cv.rect(cx - w / 2 + 1.5 * k, cy + h / 2 - 2.2 * k, cx - w / 2 + 3.8 * k, cy + h / 2 - 0.5 * k) | cv.rect(
                cx + w / 2 - 3.8 * k, cy + h / 2 - 2.2 * k, cx + w / 2 - 1.5 * k, cy + h / 2 - 0.5 * k
            )
        else:
            cabin = cv.rect(cx - w * 0.20, cy - h / 2 + 2.2 * k, cx + w * 0.24, cy + h / 2 - 2.2 * k)
            front = cv.rect(cx - w * 0.20 - 4.2 * k, cy - h / 2 + 2.4 * k, cx - w * 0.20, cy + h / 2 - 2.4 * k)
            back = cv.rect(cx + w * 0.24, cy - h / 2 + 2.4 * k, cx + w * 0.24 + 3.2 * k, cy + h / 2 - 2.4 * k)
            bumpers = (
                cv.rect(cx - w / 2 - 0.5 * k, cy - h / 2 + 1.5 * k, cx - w / 2 + 1.2 * k, cy + h / 2 - 1.5 * k)
                | cv.rect(cx + w / 2 - 1.2 * k, cy - h / 2 + 1.5 * k, cx + w / 2 + 0.5 * k, cy + h / 2 - 1.5 * k)
            )
            hl = cv.rect(cx - w / 2 + 0.5 * k, cy - h / 2 + 1.5 * k, cx - w / 2 + 2.2 * k, cy - h / 2 + 3.8 * k)
            tl = cv.rect(cx + w / 2 - 2.2 * k, cy - h / 2 + 1.5 * k, cx + w / 2 - 0.5 * k, cy - h / 2 + 3.8 * k)
        cv.fill(cabin, colour, light=cv.dome(cabin, radius=3 * k, flat=0.55), lo=3.8, hi=6.8, new_obj=False)
        cv.fill(front | back, "glass", light=cv.plane(front | back, ROOF_L), lo=0.9, hi=3.8, new_obj=False)
        # Windshield specular streak
        cv.shift(front & ((cv.xx - cv.yy).astype(int) % max(3, round(4 * k)) == 0), 1.4)
        cv.fill(bumpers, "steel", tone=6.2, new_obj=False)
        cv.fill(hl, "cream", tone=6.2, new_obj=False)
        cv.fill(tl, "red", tone=4.5, new_obj=False)

    sp = render_local_prop(cw, ch, _draw, outline="outer")
    composite_rgba(img, sp, round(x - cx), round(y - cy))


def stamp_lamp(img: np.ndarray, G: Geo, x: float, y: float) -> None:
    """A 1970s concrete street lamp: foot, cast shadow, tapered post, lantern head."""
    m, k = M(G), G.k
    w = max(12, round(4.5 * m))
    h = max(16, round(4.2 * m))
    fx, fy = w * 0.35, h - max(3, round(0.6 * m))
    darken_ellipse(img, x + 1.1 * m, y + 0.45 * m, 1.3 * m, 0.35 * m, factor=0.74)

    def _draw(cv):
        cv.fill(cv.circle(fx, fy, max(1.5, 0.28 * m)), "concrete", tone=3.2, new_obj=False)
        post = cv.rect(fx - max(0.8, 0.13 * m), fy - 2.6 * m, fx + max(0.8, 0.14 * m), fy)
        cv.fill(post, "concrete", light=cv.cylinder(post, fx, max(1.0, 0.15 * m)), lo=2.8, hi=6.6, new_obj=False)
        head = cv.ellipse(fx + 0.22 * m, fy - 2.7 * m, max(2.2, 0.58 * m), max(1.2, 0.24 * m))
        cv.fill(head, "steel", tone=3.0, new_obj=False)
        cv.fill(cv.ellipse(fx + 0.22 * m, fy - 2.62 * m, max(1.2, 0.35 * m), max(0.8, 0.14 * m)), "mustard", tone=6.6, new_obj=False)

    sp = render_local_prop(w, h, _draw, outline="outer")
    composite_rgba(img, sp, round(x - fx), round(y - fy))


def stamp_phone_box(img: np.ndarray, G: Geo, x: float, y: float) -> None:
    """A classic red telephone kiosk with glazed panes, domed top, and cast shadow."""
    m = M(G)
    w = max(14, round(2.6 * m))
    h = max(22, round(3.8 * m))
    fx, fy = w * 0.46, h - max(3, round(0.5 * m))
    darken_rect(img, x - 0.3 * m, y - 0.5 * m, x + 1.5 * m, y + 0.5 * m, factor=0.68)

    def _draw(cv):
        box = cv.rect(fx - 0.52 * m, fy - 2.55 * m, fx + 0.52 * m, fy)
        part(cv, box, "red", light=cv.plane(box, FRONT), lo=1.8)
        for j in range(5):
            for i in range(2):
                cv.fill(
                    cv.rect(
                        fx - 0.38 * m + i * 0.40 * m,
                        fy - 2.02 * m + j * 0.35 * m,
                        fx - 0.08 * m + i * 0.40 * m,
                        fy - 1.76 * m + j * 0.35 * m,
                    ),
                    "glass",
                    tone=3.6 - j * 0.18,
                    new_obj=False,
                )
        cv.fill(cv.rect(fx - 0.42 * m, fy - 2.42 * m, fx + 0.42 * m, fy - 2.20 * m), "cream", tone=5.8, new_obj=False)
        cv.fill(cv.ellipse(fx, fy - 2.55 * m, 0.56 * m, 0.18 * m), "red", tone=5.2, new_obj=False)
        cv.fill(cv.rect(fx + 0.52 * m, fy - 2.55 * m, fx + 0.66 * m, fy), "red", tone=1.3, new_obj=False)

    sp = render_local_prop(w, h, _draw, outline="outer")
    composite_rgba(img, sp, round(x - fx), round(y - fy))


def stamp_bench(img: np.ndarray, G: Geo, x: float, y: float, vertical: bool = False) -> None:
    """A slatted timber park bench on cast-iron ends."""
    m = M(G)
    a, b = (0.52 * m, 1.05 * m) if vertical else (1.05 * m, 0.52 * m)
    w, h = max(10, round(2 * a + 8)), max(10, round(2 * b + 8))
    cx, cy = w / 2.0, h / 2.0
    darken_rect(img, x - a + 0.25 * m, y - b + 0.28 * m, x + a + 0.38 * m, y + b + 0.38 * m, factor=0.7)

    def _draw(cv):
        seat = cv.rect(cx - a, cy - b, cx + a, cy + b)
        cv.fill(seat, "brown", light=cv.plane(seat, ROOF_L), lo=3.0, hi=5.8, new_obj=False)
        slats = seat & (((cv.xx if vertical else cv.yy) // max(2, round(0.18 * m))).astype(int) % 2 == 0)
        cv.shift(slats, -0.95)
        if vertical:
            ends = cv.rect(cx - a, cy - b, cx + a, cy - b + 0.16 * m) | cv.rect(cx - a, cy + b - 0.16 * m, cx + a, cy + b)
        else:
            ends = cv.rect(cx - a, cy - b, cx - a + 0.16 * m, cy + b) | cv.rect(cx + a - 0.16 * m, cy - b, cx + a, cy + b)
        cv.fill(ends, "asphalt", tone=1.5, new_obj=False)

    sp = render_local_prop(w, h, _draw, outline="outer")
    composite_rgba(img, sp, round(x - cx), round(y - cy))


def stamp_planter_bed(img: np.ndarray, G: Geo, x0: float, y0: float, x1: float, y1: float, seed: int) -> None:
    """A raised concrete planter bed filled with handcrafted flowering bushes."""
    m, k = M(G), G.k
    bw, bh = max(12, round(x1 - x0)), max(10, round(y1 - y0))
    pad = max(3, round(0.5 * m))
    darken_rect(img, x0 + 0.3 * m, y0 + 0.3 * m, x1 + 0.45 * m, y1 + 0.55 * m, factor=0.7)

    def _draw(cv):
        bx0, by0, bx1, by1 = pad, pad, pad + bw, pad + bh
        box = cv.rect(bx0, by0, bx1, by1)
        part(cv, box, "concrete", lo=3.2, flat=0.9)
        cv.fill(cv.rect(bx0, by1 - 0.25 * m, bx1, by1 + 0.22 * m), "concrete", tone=2.6, new_obj=False)
        inner = cv.rect(bx0 + 0.26 * m, by0 + 0.26 * m, bx1 - 0.26 * m, by1 - 0.26 * m)
        cv.fill(inner, "brown", tone=1.5, new_obj=False)

    sp = render_local_prop(bw + 2 * pad, bh + 2 * pad + round(0.3 * m), _draw, outline="outer")
    composite_rgba(img, sp, round(x0 - pad), round(y0 - pad))

    # Populate with crisp handcrafted flowering bushes from art/assets/nature/ (varied per planter!)
    rr = rng(seed)
    bushes = ["bush_marigold", "bush_pink_flowers", "bush_white_flowers", "bush_daisy", "bush_leafy", "lavender_tuft"]
    count = max(3, int(round(bw / (1.8 * m))))
    perm = list(rr.permutation(len(bushes)))
    for i in range(count):
        frac = (i + 0.5) / count
        bx = x0 + 0.55 * m + frac * max(2.0, bw - 1.1 * m)
        by = y0 + bh * 0.66 + rr.uniform(-0.12, 0.12) * m
        bname = bushes[perm[i % len(perm)]]
        bh_px = round(rr.uniform(1.65, 2.0) * m)
        stamp_nature(img, bname, bx, by, bh_px, variant=int(rr.integers(0, 3)), flip=bool(rr.random() < 0.5), shadow=False)


def stamp_umbrella(img: np.ndarray, G: Geo, x: float, y: float, seed: int, colour: str) -> None:
    """A café table under a striped 1970s parasol with two chairs."""
    m = M(G)
    w, h = max(16, round(3.4 * m)), max(18, round(3.8 * m))
    fx, fy = w / 2.0, h - max(4, round(0.7 * m))
    darken_ellipse(img, x + 0.65 * m, y + 0.35 * m, 1.25 * m, 0.55 * m, factor=0.72)

    def _draw(cv):
        for dx in (-0.75, 0.75):
            cv.fill(cv.rect(fx + dx * m - 0.22 * m, fy - 0.22 * m, fx + dx * m + 0.22 * m, fy + 0.28 * m), "cream", tone=4.8, new_obj=False)
        # Round table top
        cv.fill(cv.ellipse(fx, fy - 0.15 * m, 0.55 * m, 0.28 * m), "cream", tone=5.8, new_obj=False)
        cv.fill(cv.rect(fx - max(0.6, 0.06 * m), fy - 1.65 * m, fx + max(0.6, 0.08 * m), fy), "steel", tone=2.8, new_obj=False)
        can = cv.ellipse(fx, fy - 1.72 * m, 1.32 * m, 0.62 * m) | cv.poly(
            [(fx - 1.32 * m, fy - 1.72 * m), (fx + 1.32 * m, fy - 1.72 * m), (fx, fy - 2.45 * m)]
        )
        ang = np.arctan2(cv.yy - (fy - 1.72 * m), cv.xx - fx)
        seg = ((ang + math.pi) / (2 * math.pi) * 8).astype(int) % 2 == 0
        part(cv, can & seg, colour, lo=2.3)
        part(cv, can & ~seg, "cream", lo=3.2, line=False)

    sp = render_local_prop(w, h, _draw, outline="outer")
    composite_rgba(img, sp, round(x - fx), round(y - fy))


def stamp_kiosk(img: np.ndarray, G: Geo, x: float, y: float, seed: int) -> None:
    """A 1970s flower-and-paper kiosk: planked timber body, serving hatch, striped awning, flower buckets."""
    m = M(G)
    kw, kd, kh = 3.7 * m, 2.0 * m, 2.7 * m
    cw, ch = max(24, round(kw + 2.4 * m)), max(24, round(kh + kd + 2.2 * m))
    fx, fy = cw * 0.48, ch - max(5, round(1.1 * m))
    darken_rect(img, x - kw / 2 + 0.4 * m, y - 0.4 * m, x + kw / 2 + 1.1 * m, y + 0.7 * m, factor=0.68)

    def _draw(cv):
        front = cv.rect(fx - kw / 2, fy - kh, fx + kw / 2, fy)
        face(cv, front, "brown", FRONT, lo=2.3, hi=5.2, seed=seed)
        planks(cv, front, every=max(2, round(0.28 * m)), horizontal=False, seed=seed)
        # Roof slab with teal overhang
        roof = cv.rect(fx - kw / 2 - 0.22 * m, fy - kh - kd, fx + kw / 2 + 0.22 * m, fy - kh)
        part(cv, roof, "teal", light=cv.plane(roof, ROOF_L), lo=2.8, line=False)
        cv.fill(cv.rect(fx - kw / 2 - 0.22 * m, fy - kh - 0.28 * m, fx + kw / 2 + 0.22 * m, fy - kh), "teal", tone=1.7, new_obj=False)
        # Serving hatch + warm interior counter + papers on rack
        cv.fill(cv.rect(fx - kw * 0.38, fy - kh * 0.82, fx + kw * 0.22, fy - kh * 0.40), "brown", tone=1.4, new_obj=False)
        cv.fill(cv.rect(fx - kw * 0.38, fy - kh * 0.44, fx + kw * 0.22, fy - kh * 0.36), "cream", tone=5.4, new_obj=False)
        for i in range(5):
            cv.fill(
                cv.rect(
                    fx - kw * 0.34 + i * 0.36 * m,
                    fy - kh * 0.72,
                    fx - kw * 0.34 + i * 0.36 * m + 0.27 * m,
                    fy - kh * 0.48,
                ),
                ["cream", "mustard", "orange", "cream", "teal"][i],
                tone=5.2,
                new_obj=False,
            )
        # Striped orange & cream awning
        aw = cv.poly([
            (fx - kw / 2 - 0.32 * m, fy - kh * 0.84),
            (fx + kw / 2 + 0.32 * m, fy - kh * 0.84),
            (fx + kw / 2 + 0.12 * m, fy - kh * 1.04),
            (fx - kw / 2 - 0.12 * m, fy - kh * 1.04),
        ])
        stripe = ((cv.xx - fx) // max(2, round(0.32 * m))).astype(int) % 2 == 0
        part(cv, aw & stripe, "orange", lo=2.5, line=False)
        part(cv, aw & ~stripe, "cream", lo=3.2, line=False)
        # Flower buckets at the right front corner
        for i, col in enumerate(("red", "mustard", "orange", "red")):
            bx = fx + kw * 0.24 + (i % 2) * 0.52 * m
            by = fy + 0.18 * m + (i // 2) * 0.42 * m
            cv.fill(cv.rect(bx - 0.22 * m, by - 0.30 * m, bx + 0.22 * m, by), "steel", tone=4.2, new_obj=False)
            cv.fill(cv.circle(bx, by - 0.42 * m, 0.28 * m), col, tone=4.8, new_obj=False)
            cv.fill(cv.circle(bx - 0.08 * m, by - 0.48 * m, 0.12 * m), "cream", tone=6.0, new_obj=False)

    sp = render_local_prop(cw, ch, _draw, outline="outer")
    composite_rgba(img, sp, round(x - fx), round(y - fy))


def stamp_ring_bench_half(img: np.ndarray, G: Geo, cx: float, cy: float, r: float, front: bool) -> None:
    """Draw strictly the BACK (north, `front=False`) or FRONT (south, `front=True`) half of the
    circular timber bench around the plaza's central bed, so the central tree stands naturally
    BETWEEN the back and front arcs without any bench/paving pixels ever overlapping the tree."""
    m = M(G)
    rx, ry = r, r * 0.78
    bw = max(3.5, 0.56 * m)
    w, h = max(20, round(2 * rx + 2 * m)), max(20, round(2 * ry + 2 * m))
    ox, oy = w / 2.0, h / 2.0

    def _draw(cv):
        ring = cv.ellipse(ox, oy, rx, ry) & ~cv.ellipse(ox, oy, rx - bw, ry - bw * 0.85)
        ang = np.arctan2(cv.yy - oy, cv.xx - ox)
        # Four clean walkway gaps at cardinal directions (0, pi/2, pi, -pi/2)
        seat = ring & ~(np.abs(np.sin(2 * ang)) < 0.22)
        if front:
            seat = seat & (cv.yy > oy)
        else:
            seat = seat & (cv.yy <= oy)
        if not seat.any():
            return
        cv.fill(seat, "brown", light=cv.dome(cv.ellipse(ox, oy, rx, ry)) * 0.5 + 0.35, lo=2.8, hi=6.0, new_obj=False)
        cv.shift(seat & ((ang * 28).astype(int) % 2 == 0), -0.85)
        # Subtle seat front thickness lip on the south-facing edge
        lip = _shift_mask(seat, max(1, round(0.18 * m)), 0) & ~seat
        cv.fill(lip, "brown", tone=1.6, new_obj=False)

    sp = render_local_prop(w, h, _draw, outline="outer")
    composite_rgba(img, sp, round(cx - ox), round(cy - oy))


def stamp_fountain(img: np.ndarray, G: Geo, x: float, y: float, seed: int) -> None:
    """An octagonal tiered stone fountain with Bayer-dithered water and sparkling spray jets."""
    k = G.k
    r = 28 * k
    w, h = max(32, round(r * 2.6)), max(32, round(r * 2.2))
    cx, cy = w / 2.0, h * 0.56
    darken_ellipse(img, x + 3 * k, y + 3 * k, r * 1.05, r * 0.68, factor=0.72)

    def _draw(cv):
        octo = lambda rr, ry: cv.poly([
            (cx + rr * math.cos(a), cy + ry * math.sin(a))
            for a in np.linspace(math.pi / 8, 2 * math.pi + math.pi / 8, 9)[:-1]
        ])
        basin = octo(r, r * 0.64)
        part(cv, basin, "concrete", lo=3.4, flat=0.82)
        water = octo(r - 4.2 * k, r * 0.64 - 3.6 * k)
        n = value_noise(cv.w, cv.h, 4.5 * k, seed=seed, octaves=2)
        cv.fill(water, "sea", light=0.60, lo=3.4, hi=7.4, noise=n, gain=0.85, dither=0.45, new_obj=False)
        # Ripples in basin
        ring_w = octo(r - 9 * k, r * 0.64 - 6.5 * k) & ~octo(r - 10.5 * k, r * 0.64 - 7.8 * k) & water
        cv.fill(ring_w, "cream", tone=5.5, new_obj=False)
        # Two stepped central tiers
        for rr_, dy in ((11.5, 2.5), (6.2, 7.5)):
            step = cv.poly([
                (cx + rr_ * k * math.cos(a), cy - dy * k + rr_ * 0.64 * k * math.sin(a))
                for a in np.linspace(math.pi / 8, 2 * math.pi + math.pi / 8, 9)[:-1]
            ])
            part(cv, step, "concrete", lo=3.8, flat=0.78)
        # Central finial (water spray is drawn AFTER outline so it sparkles brightly without dark outlines!)
        cv.fill(cv.circle(cx, cy - 12 * k, 2.4 * k), "concrete", tone=6.8, new_obj=False)

    sp = render_local_prop(w, h, _draw, outline="outer")
    # Paint crisp, un-outlined sparkling cyan-white water arcs directly onto `sp`
    cyan_hi = np.array([175, 232, 242, 235], dtype=np.uint8)
    white_hi = np.array([244, 252, 255, 255], dtype=np.uint8)
    for a in np.linspace(0, 2 * math.pi, 10, endpoint=False):
        for t in np.linspace(0.18, 0.92, 8):
            px = int(round(cx + math.cos(a) * 16.5 * k * t))
            py = int(round(cy - 12 * k + math.sin(a) * 9.0 * k * t - 6.8 * k * math.sin(t * math.pi)))
            if 1 <= px < w - 1 and 1 <= py < h - 1:
                sp[py, px] = white_hi if t < 0.55 else cyan_hi
                if t > 0.72:
                    sp[py, px + 1] = cyan_hi
    composite_rgba(img, sp, round(x - cx), round(y - cy))


def stamp_boat(img: np.ndarray, G: Geo, x: float, y: float, seed: int, colour: str = "teal") -> None:
    """A moored wooden fishing boat with planked hull, wheelhouse, mast, furled sail, lobster pots."""
    k = G.k
    m = G.L / 10.0
    bw = 7.4 * m
    cw, ch = max(32, round(bw + 3.0 * m)), max(32, round(8.2 * m))
    ox, oy = 1.2 * m, ch - 1.4 * m
    darken_ellipse(img, x + bw * 0.5, y + 3.2 * k, bw * 0.54, 4.2 * k, factor=0.65)

    def _draw(cv):
        hull = cv.poly([(ox, oy - 1.7 * m), (ox + bw, oy - 2.1 * m), (ox + bw - 0.9 * m, oy), (ox + 0.7 * m, oy)])
        part(cv, hull, colour, light=cv.plane(hull, FRONT), lo=1.6)
        planks(cv, hull, every=max(2, round(3 * k)), seed=seed)
        cv.fill(hull & (cv.yy > oy - 0.50 * m), "red", tone=2.4, new_obj=False)
        cv.fill(cv.line_mask([(ox, oy - 1.7 * m), (ox + bw, oy - 2.1 * m)], 1.15 * k), "cream", tone=5.8, new_obj=False)
        # Wheelhouse
        wh = cv.rect(ox + 1.2 * m, oy - 3.6 * m, ox + 2.9 * m, oy - 1.75 * m)
        part(cv, wh, "cream", light=cv.plane(wh, FRONT), lo=2.8)
        cv.fill(cv.rect(ox + 1.45 * m, oy - 3.15 * m, ox + 2.65 * m, oy - 2.55 * m), "glass", tone=2.8, new_obj=False)
        cv.fill(cv.rect(ox + 1.1 * m, oy - 3.85 * m, ox + 3.0 * m, oy - 3.55 * m), colour, tone=2.4, new_obj=False)
        # Mast & furled sail
        mx = ox + 4.8 * m
        cv.fill(cv.rect(mx, oy - 6.2 * m, mx + max(1.2, 1.4 * k), oy - 1.9 * m), "brown", tone=2.2, new_obj=False)
        furl = cv.capsule(mx - 1.7 * m, oy - 2.75 * m, mx + 1.9 * m, oy - 2.75 * m, max(1.4, 1.7 * k))
        part(cv, furl, "cream", lo=2.6)
        # Lobster pots
        for i in range(2):
            pot = cv.rect(ox + (5.6 + i * 0.72) * m, oy - 2.55 * m, ox + (6.22 + i * 0.72) * m, oy - 1.95 * m)
            cv.fill(pot, "brown", tone=3.2 + i, new_obj=False)
            cv.shift(pot & ((cv.xx + cv.yy).astype(int) % 2 == 0), -1.0)

    sp = render_local_prop(cw, ch, _draw, outline="outer")
    composite_rgba(img, sp, round(x - ox), round(y - oy))


# ---------------------------------------------------------------- plaza & fountain garden


def plaza_ground(cv, G, x0, y0, x1, y1, seed):
    """Ground pass ONLY for the left civic plaza: pale slabs, brick bands, round flower bed base,
    and tree grilles. Nothing standing is painted here, so paving can NEVER overlap any tree."""
    Gp = Big(G, 1.0, mul=1.35)
    m = M(Gp)
    msk = cv.rect(x0, y0, x1, y1)
    paving(cv, msk, "slab", round(1.8 * G.L / 10), round(1.8 * G.L / 10), seed, lo=3.4, hi=5.8, stagger=False, rough=0.25, joint=-0.9)
    band = max(6, round(7.2 * G.L / 10))
    grid = msk & (((cv.xx - x0) % band < max(1, round(0.5 * G.L / 10))) | ((cv.yy - y0) % band < max(1, round(0.5 * G.L / 10))))
    cv.fill(grid, "brick", light=0.5, lo=3.0, hi=4.6, noise=hash01(cv.xx.astype(int) // 3, cv.yy.astype(int), seed) - 0.5, gain=0.8, new_obj=False)

    w, h = x1 - x0, y1 - y0
    cx, cy = x0 + w * 0.5, y0 + h * 0.46

    # Central circular flower bed kerb + soil + lush turf border (strictly ground level)
    outer_r = 3.7 * m
    kerb = cv.ellipse(cx, cy, outer_r + 0.38 * m, (outer_r + 0.38 * m) * 0.78)
    inner = cv.ellipse(cx, cy, outer_r, outer_r * 0.78)
    cv.fill(kerb & ~inner, "concrete", light=cv.dome(kerb, radius=outer_r), lo=3.4, hi=6.8, new_obj=False)
    cv.fill(inner, "brown", tone=1.6, new_obj=False)
    edge = inner & ~cv.ellipse(cx, cy, outer_r - 1.1 * m, (outer_r - 1.1 * m) * 0.78)
    cv.fill(edge & (hash01(cv.xx.astype(int), cv.yy.astype(int), seed) < 0.55), "hedge", tone=3.4, new_obj=False)
    # Prominent urban tree grates & soil pits for the 4 north trees
    for fx in (0.14, 0.38, 0.62, 0.86):
        gx_, gy_ = x0 + w * fx, y0 + h * 0.16
        outer_g = cv.rect(gx_ - 1.25 * m, gy_ - 0.72 * m, gx_ + 1.25 * m, gy_ + 0.72 * m)
        inner_g = cv.rect(gx_ - 1.0 * m, gy_ - 0.52 * m, gx_ + 1.0 * m, gy_ + 0.52 * m)
        cv.fill(outer_g & ~inner_g, "concrete", tone=5.8, new_obj=False)
        cv.fill(inner_g, "asphalt", tone=1.6, new_obj=False)
        slats_g = inner_g & (((cv.xx.astype(int) // max(2, round(0.24 * m))) % 2 == 0) | ((cv.yy.astype(int) // max(2, round(0.24 * m))) % 2 == 0))
        cv.fill(slats_g, "steel", tone=3.4, new_obj=False)
        cv.fill(cv.ellipse(gx_, gy_, 0.52 * m, 0.30 * m), "brown", tone=1.5, new_obj=False)


def plaza_props(img: np.ndarray, G: Geo, x0: float, y0: float, x1: float, y1: float, seed: int) -> None:
    """Standing props for the left civic plaza, strictly y-sorted with split back/front ring bench
    so nothing EVER paints over the main central oak tree."""
    Gp = Big(G, 1.0, mul=1.35)
    m = M(Gp)
    w, h = x1 - x0, y1 - y0
    cx, cy = x0 + w * 0.5, y0 + h * 0.46
    ring_r = 5.1 * m

    props = []

    # 1. North row of 4 handcrafted street trees
    north_trees = ["forest_tree", "blossom_tree", "oak_tree", "pine_tree"]
    for i, fx in enumerate((0.14, 0.38, 0.62, 0.86)):
        tx, ty = x0 + w * fx, y0 + h * 0.16
        props.append((ty, lambda tx=tx, ty=ty, i=i: stamp_nature(img, north_trees[i], tx, ty, round(6.8 * m), variant=i % 3, flip=bool(i % 2))))

    # 2. Upper raised flower beds (clear of central tree & ring bench)
    for idx, fx in enumerate((0.04, 0.64)):
        bx, by = x0 + w * fx, y0 + h * 0.255
        props.append((by + 2.1 * m, lambda bx=bx, by=by, s=seed + 10 + idx: stamp_planter_bed(img, Gp, bx, by, bx + w * 0.32, by + 2.1 * m, s)))

    # 3. Central ring bench BACK HALF (drawn BEFORE central hero tree & central bed flowers!)
    props.append((cy - 1.2 * m, lambda: stamp_ring_bench_half(img, Gp, cx, cy, ring_r, front=False)))

    # 4. Small flowering tufts around the back of the central round bed
    for i, ang in enumerate((-2.3, -1.5, -0.8)):
        fx_ = cx + math.cos(ang) * 2.5 * m
        fy_ = cy + math.sin(ang) * 2.5 * m * 0.78
        props.append((fy_, lambda fx_=fx_, fy_=fy_, i=i: stamp_nature(img, ["wildflowers_mixed", "bush_marigold", "bush_pink_flowers"][i], fx_, fy_, round(1.8 * m), variant=i, shadow=False)))

    # 5. CENTRAL HERO OAK TREE (completely unobstructed, rooted at center of round bed!)
    props.append((cy + 0.25 * m, lambda: stamp_nature(img, "oak_tree", cx, cy + 0.25 * m, round(8.2 * m), variant=0, shadow=True)))

    # 6. Small flowering tufts in front of the central tree trunk (inside the round bed)
    for i, ang in enumerate((0.55, 1.55, 2.55)):
        fx_ = cx + math.cos(ang) * 2.55 * m
        fy_ = cy + math.sin(ang) * 2.55 * m * 0.78
        props.append((fy_, lambda fx_=fx_, fy_=fy_, i=i: stamp_nature(img, ["bush_daisy", "bush_marigold", "wildflowers_mixed"][i], fx_, fy_, round(1.75 * m), variant=i, shadow=False)))

    # 7. Central ring bench FRONT HALF (drawn AFTER the tree trunk, framing the front of the bed!)
    props.append((cy + ring_r * 0.78, lambda: stamp_ring_bench_half(img, Gp, cx, cy, ring_r, front=True)))

    # 8. Street lamps, red phone box, side benches
    props.append((y0 + h * 0.56, lambda: stamp_phone_box(img, Gp, x0 + w * 0.07, y0 + h * 0.56)))
    for fy in (0.41, 0.53):
        props.append((y0 + h * fy, lambda fy=fy: stamp_bench(img, Gp, x1 - w * 0.07, y0 + h * fy, vertical=True)))
    for fx, fy in ((0.22, 0.40), (0.78, 0.40), (0.22, 0.60), (0.78, 0.60)):
        props.append((y0 + h * fy, lambda fx=fx, fy=fy: stamp_lamp(img, Gp, x0 + w * fx, y0 + h * fy)))

    # 9. Lower raised flower beds (positioned below ring bench clearance)
    for idx, fx in enumerate((0.04, 0.64)):
        bx, by = x0 + w * fx, y0 + h * 0.665
        props.append((by + 2.1 * m, lambda bx=bx, by=by, s=seed + 30 + idx: stamp_planter_bed(img, Gp, bx, by, bx + w * 0.32, by + 2.1 * m, s)))

    # 10. Kiosk and café tables with parasols
    kx, ky = x0 + w * 0.22, y0 + h * 0.94
    props.append((ky, lambda: stamp_kiosk(img, Gp, kx, ky, seed + 5)))
    tables = ((0.50, 0.83), (0.70, 0.81), (0.88, 0.85), (0.58, 0.95), (0.79, 0.96))
    for i, (ux, uy) in enumerate(tables):
        props.append((y0 + h * uy, lambda ux=ux, uy=uy, i=i: stamp_umbrella(img, Gp, x0 + w * ux, y0 + h * uy, seed + i, ["orange", "mustard", "teal", "orange", "avocado"][i])))

    for _, fn in sorted(props, key=lambda p: p[0]):
        fn()


def fountain_garden_ground(cv, G, x0, y0, x1, y1, seed):
    """Ground pass ONLY for the right fountain garden: lawns, slab cross paths, perimeter hedges,
    and octagonal fountain plaza paving."""
    k = G.k
    m = cv.rect(x0, y0, x1, y1)
    grass(cv, m, seed, tufts=0.045, flowers=0.008)
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    paths = cv.rect(cx - 11 * k, y0, cx + 11 * k, y1) | cv.rect(x0, cy - 10 * k, x1, cy + 10 * k)
    # Octagonal plaza paving around the central fountain (drawn in ground pass!)
    r_pave = 42 * k * 1.45
    octo_pave = cv.poly([
        (cx + r_pave * math.cos(a), cy + r_pave * 0.72 * math.sin(a))
        for a in np.linspace(math.pi / 8, 2 * math.pi + math.pi / 8, 9)[:-1]
    ])
    paving(cv, (paths | octo_pave) & m, "slab", round(10 * k), round(10 * k), seed + 2, lo=3.1, hi=6.2, stagger=False)
    hw = max(3, round(5.5 * k))
    hedge = m & ~ndimage.binary_erosion(m, iterations=hw) & ~paths
    cv.fill(hedge, "hedge", light=cv.dome(hedge, radius=hw * 0.85), lo=1.4, hi=5.8, dither=0.35, new_obj=False)
    inner = ndimage.binary_erosion(m, iterations=hw + 1) & ~paths
    cv.shift(inner & _shift_mask(hedge, max(2, round(2.5 * k)), max(2, round(2.5 * k))), -1.2, dither=0.5)


def fountain_garden_props(img: np.ndarray, G: Geo, x0: float, y0: float, x1: float, y1: float, seed: int) -> None:
    """Standing props for the right fountain garden: 4 lush quadrant trees, flowering bushes,
    tiered octagonal fountain, park benches, and street lamps."""
    Gf = Big(G, 1.45, mul=1.35)
    k = Gf.k
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    w, h = x1 - x0, y1 - y0

    props = [(cy, lambda: stamp_fountain(img, Gf, cx, cy, seed))]
    quad_trees = [
        (0.23, 0.25, "oak_tree", 0),
        (0.77, 0.25, "blossom_tree", 1),
        (0.23, 0.80, "autumn_tree", 2),
        (0.77, 0.80, "forest_tree", 0),
    ]
    for idx, (fx, fy, tname, var) in enumerate(quad_trees):
        tx, ty = x0 + w * fx, y0 + h * fy
        props.append((ty, lambda tx=tx, ty=ty, tname=tname, var=var, idx=idx: stamp_nature(img, tname, tx, ty, round(72 * G.k), variant=var, flip=bool(idx % 2))))

    # Flowering corner shrubs & lavender beds in each quadrant
    corner_shrubs = [
        (0.11, 0.14, "bush_pink_flowers"),
        (0.89, 0.14, "bush_white_flowers"),
        (0.36, 0.16, "lavender_tuft"),
        (0.64, 0.16, "wildflowers_mixed"),
        (0.11, 0.88, "bush_marigold"),
        (0.89, 0.88, "bush_daisy"),
        (0.36, 0.86, "wildflowers_mixed"),
        (0.64, 0.86, "lavender_tuft"),
    ]
    for idx, (fx, fy, bname) in enumerate(corner_shrubs):
        bx, by = x0 + w * fx, y0 + h * fy
        props.append((by, lambda bx=bx, by=by, bname=bname, idx=idx: stamp_nature(img, bname, bx, by, round(24 * G.k), variant=idx % 3, flip=bool(idx % 2))))

    for fy in (0.31, 0.69):
        props.append((y0 + h * fy, lambda fy=fy: stamp_bench(img, Gf, cx - 22 * G.k, y0 + h * fy, vertical=True)))
        props.append((y0 + h * fy, lambda fy=fy: stamp_bench(img, Gf, cx + 22 * G.k, y0 + h * fy, vertical=True)))
    for fx in (0.35, 0.65):
        props.append((cy - 20 * G.k, lambda fx=fx: stamp_lamp(img, Gf, x0 + w * fx, cy - 20 * G.k)))

    for _, fn in sorted(props, key=lambda p: p[0]):
        fn()


# ---------------------------------------------------------------- promenade, harbour & street parking


def promenade_ground(cv, G, seed):
    """Ground pass for the seaside promenade, masonry seawall, jetties, and stepped Bayer-dithered harbour."""
    L, k = G.L, G.k
    m = G.L / 10.0
    qy = G.quay * L
    prom_h = 0.62 * L
    sea_y = qy + prom_h
    wall_h = round(12 * k)

    # Stepped Bayer-dithered harbour water (cohesive pixel-art water bands)
    sea = cv.rect(0, sea_y, cv.w, cv.h)
    n = value_noise(cv.w, cv.h, 22 * k, seed=seed, octaves=3)
    depth = np.clip((cv.yy - sea_y) / max(1.0, cv.h - sea_y), 0, 1)
    # 5 quantized depth bands + gentle wave modulation
    wave = 0.08 * np.sin(cv.yy / max(2.0, 5.5 * k) + n * 2.5)
    L_sea = np.clip(0.68 - 0.38 * depth + wave, 0.05, 0.95)
    cv.fill(sea, "sea", light=L_sea, lo=1.2, hi=5.8, noise=n * 0.45, gain=0.5, dither=0.5)

    # Gentle horizontal wave glints (crisp pixel highlights, not harsh noise)
    rr = rng(seed)
    for _ in range(int(cv.w * (cv.h - sea_y) / (420 * k * k))):
        x = rr.uniform(4 * k, cv.w - 14 * k)
        y = rr.uniform(sea_y + wall_h + 6 * k, cv.h - 4 * k)
        ln = rr.uniform(5, 13) * k
        cv.fill(cv.rect(x, y, x + ln, y + max(1, round(k))), "sea", tone=7.2, new_obj=False)
        cv.fill(cv.rect(x + k, y + max(1, round(k)), x + ln + k, y + max(2, round(1.8 * k))), "sea", tone=2.0, new_obj=False)

    # Promenade patterned concrete slabs + quay kerb
    prom = cv.rect(0, qy, cv.w, sea_y)
    paving(cv, prom, "slab", round(12 * k), round(12 * k), seed + 1, lo=3.1, hi=5.9, stagger=False, rough=0.28)
    band = prom & ((((cv.xx // max(2, round(12 * k))) + (cv.yy // max(2, round(12 * k)))).astype(int) % 5) == 0)
    cv.shift(band, -0.85)
    cv.fill(cv.rect(0, qy, cv.w, qy + 3 * k), "concrete", tone=6.2, new_obj=False)

    # Masonry seawall face + water contact shadow + gentle foam line
    face_m = cv.rect(0, sea_y, cv.w, sea_y + wall_h)
    face(cv, face_m, "concrete", FRONT, lo=1.7, hi=4.8, seed=seed)
    cv.fill(cv.rect(0, sea_y, cv.w, sea_y + 2 * k), "concrete", tone=7.0, new_obj=False)
    cv.shift(face_m & ((cv.xx.astype(int) % max(4, round(24 * k))) == 0), -1.4)
    cv.shift(face_m & ((cv.yy.astype(int) % max(3, round(5 * k))) == 0), -0.8)
    # Cast shadow on water + crisp foam speckles along waterline
    cv.shift(cv.rect(0, sea_y + wall_h, cv.w, sea_y + wall_h + 4 * k), -1.6, dither=0.5)
    foam = cv.rect(0, sea_y + wall_h, cv.w, sea_y + wall_h + max(1.5, 2.2 * k)) & (
        hash01(cv.xx.astype(int) // max(1, round(2 * k)), cv.yy.astype(int), seed + 7) < 0.42
    )
    cv.fill(foam, "cream", tone=5.4, new_obj=False)

    # Two planked wooden jetties extending into the harbour
    for jx in (cv.w * 0.30, cv.w * 0.72):
        j = cv.rect(jx - 1.5 * m, sea_y, jx + 1.5 * m, cv.h - 6 * k)
        cv.shift(cv.rect(jx - 1.0 * m, sea_y + 3 * k, jx + 2.2 * m, cv.h - 2 * k) & ~j, -1.5, dither=0.5)
        face(cv, j, "brown", ROOF_L, lo=2.8, hi=6.0, seed=seed + int(jx))
        planks(cv, j, every=max(2, round(3 * k)), horizontal=True, seed=seed)
        # Jetty edge trim & mooring bollards
        cv.fill(j & (cv.xx < jx - 1.3 * m), "brown", tone=6.4, new_obj=False)
        cv.fill(j & (cv.xx > jx + 1.3 * m), "brown", tone=1.6, new_obj=False)
        for by in np.arange(sea_y + 2.5 * m, cv.h - 10 * k, 4.0 * m):
            for bx in (jx - 1.15 * m, jx + 1.15 * m):
                cv.fill(cv.circle(bx, by, max(1.4, 0.24 * m)), "asphalt", tone=1.4, new_obj=False)
                cv.fill(cv.circle(bx - 0.5 * k, by - 0.5 * k, max(0.8, 0.12 * m)), "steel", tone=5.6, new_obj=False)

    # White seaside railings along the promenade edge
    ry_base = sea_y - 2 * k
    for x in np.arange(1.2 * m, cv.w, 2.5 * m):
        cv.shift(cv.rect(x + 1, ry_base, x + 5 * k, ry_base + 3 * k), -1.1, dither=0.5)
        cv.fill(cv.rect(x - 0.8 * k, ry_base - 9 * k, x + 0.8 * k, ry_base), "cream", tone=5.0, new_obj=False)
    for ry in (ry_base - 9 * k, ry_base - 4.5 * k):
        cv.fill(cv.rect(0, ry, cv.w, ry + 1.2 * k), "cream", tone=6.0, new_obj=False)
        cv.fill(cv.rect(0, ry + 1.2 * k, cv.w, ry + 2.0 * k), "cream", tone=3.2, new_obj=False)


def promenade_props(img: np.ndarray, G: Geo, seed: int) -> None:
    """Standing promenade lamps, benches, and moored harbour fishing boats."""
    L, k = G.L, G.k
    m = G.L / 10.0
    sea_y = G.quay * L + 0.62 * L

    # Moored boats either side of each jetty
    cols = ["teal", "orange", "mustard", "avocado"]
    for idx, jx in enumerate((G.W * 0.30, G.W * 0.72)):
        stamp_boat(img, G, jx - 9.0 * m, sea_y + 6.4 * m, seed + idx * 17, cols[(idx * 2) % 4])
        stamp_boat(img, G, jx + 1.9 * m, sea_y + 9.6 * m, seed + idx * 17 + 1, cols[(idx * 2 + 1) % 4])

    for i, x in enumerate(np.arange(G.W * 0.06, G.W, G.W * 0.125)):
        stamp_lamp(img, G, x, sea_y - 6 * k)
        if i % 2 == 0 and x + 4.0 * m < G.W - 2 * m:
            stamp_bench(img, G, x + 3.8 * m, sea_y - 16 * k, vertical=False)


def parking_props(img: np.ndarray, G: Geo, seed: int) -> None:
    """1970s cars parked along block kerbs and corner street lamps."""
    L, k = G.L, G.k
    rr = rng(seed)
    cols = ["orange", "mustard", "avocado", "teal", "brown", "cream", "red"]
    Gcar = Big(G, 1.55)
    feats = {(int(f[0]), int(f[1])) for q in G.m["quarters"] for f in q["features"]}
    for qi, q in enumerate(G.m["quarters"]):
        x0, y0 = G.X(q["x"]) - PAD * L, G.Y(q["y"]) - PAD * L
        x1, y1 = G.X(q["x"] + q["w"]) + PAD * L, G.Y(q["y"] + q["h"]) + PAD * L
        if rr.random() < 0.85:
            for y in np.arange(y0 + 30 * k, y1 - 40 * k, 52 * k):
                if rr.random() < 0.48:
                    stamp_car(img, Gcar, x1 + 19 * k, y + 13 * k, seed + int(y), cols[int(rr.integers(0, len(cols)))], vertical=True)
        # Place street lamps cleanly on outer sidewalk corners clear of raised plinths
        nw_is_garden = (int(q["x"]), int(q["y"])) in feats
        if nw_is_garden:
            stamp_lamp(img, G, x0 + 6 * k, y0 + 6 * k)
        # South-west outer kerb is always open concrete pavement clear of brick walls
        stamp_lamp(img, G, x0 + 5 * k, y1 - 3 * k)
        # South-east outer kerb: only place if clear of east plinth extrusion (always >= 7*k clear now, place at outer kerb)
        se_is_garden = (int(q["x"] + q["w"] - 1), int(q["y"] + q["h"] - 1)) in feats
        if se_is_garden:
            stamp_lamp(img, G, x1 - 5 * k, y1 - 4 * k)


# ---------------------------------------------------------------- the whole town


class RenderedCanvas:
    """Adapter with `.render()` returning the pre-composited RGBA numpy array."""

    def __init__(self, img: np.ndarray):
        self._img = img

    def render(self, **_kwargs) -> np.ndarray:
        return self._img


def paint(L=96, seed=11):
    """The town at `L` art px a lot: (RenderedCanvas, Geo)."""
    G = Geo(L)
    cv = Canvas(G.W, G.H, RAMPS)
    k = G.k
    m = G.m

    # 1. Ground-level streets, pavement blocks, and ground-level garden lawns/hedges (z = 0)
    streets(cv, G, seed)
    for qi, q in enumerate(m["quarters"]):
        block(
            cv,
            G,
            G.X(q["x"]) - PAD * L,
            G.Y(q["y"]) - PAD * L,
            G.X(q["x"] + q["w"]) + PAD * L,
            G.Y(q["y"] + q["h"]) + PAD * L,
            seed + qi,
        )
    garden_placements = gardens_ground(cv, G, seed + 500)

    # 2. Raised buildable lot platforms (z = +RAISE) & sandstone lot tops
    plinths(cv, G, seed + 60)
    feats = {(int(f[0]), int(f[1])) for q in m["quarters"] for f in q["features"]}
    for i, lot in enumerate(m["lots"]):
        if (int(lot["x"]), int(lot["y"])) in feats:
            continue
        x, y = G.lot(i)
        lot_plot(cv, G, x, y, seed + 100 + i)

    # 3. Ground passes for the two open squares & promenade/harbour
    square_inners = []
    for j, (a, t, b, bt) in enumerate(G.squares()):
        x0, y0, x1, y1 = G.X(a) - PAD * L, G.Y(t) - PAD * L, G.X(b) + PAD * L, G.Y(bt) + PAD * L
        block(cv, G, x0, y0, x1, y1, seed + 40 + j)
        inner = (x0 + 4 * k, y0 + 4 * k, x1 - 4 * k, y1 - 4 * k)
        square_inners.append((j, inner))
        if j == 0:
            plaza_ground(cv, G, *inner, seed + 900 + j)
        else:
            fountain_garden_ground(cv, G, *inner, seed + 900 + j)

    promenade_ground(cv, G, seed + 1000)

    # Render base scene to RGBA uint8 once
    img = cv.render(outline=None, cleanup=False)

    # 4. Composite standing handcrafted foliage & local-canvas props in depth order
    stamp_garden_foliage(img, G, garden_placements)
    for j, inner in square_inners:
        if j == 0:
            plaza_props(img, G, *inner, seed + 900 + j)
        else:
            fountain_garden_props(img, G, *inner, seed + 900 + j)
    parking_props(img, G, seed + 700)
    promenade_props(img, G, seed + 1000)

    return RenderedCanvas(img), G


def draw(L=96, seed=11):
    rc, G = paint(L, seed)
    return rc.render(), G.transform()


def _periodic_noise(size: int, seed: int) -> np.ndarray:
    """Smooth zero-mean periodic 2D noise on a `size x size` torus."""
    rr = rng(seed)
    u = np.linspace(0, 2 * math.pi, size, endpoint=False)
    uu, vv = np.meshgrid(u, u)
    acc = np.zeros((size, size), dtype=np.float32)
    for freq, amp in ((1, 0.42), (2, 0.30), (3, 0.18), (5, 0.10)):
        px = rr.uniform(0, 2 * math.pi)
        py = rr.uniform(0, 2 * math.pi)
        acc += amp * np.sin(freq * uu + px) * np.cos(freq * vv + py)
        px2 = rr.uniform(0, 2 * math.pi)
        py2 = rr.uniform(0, 2 * math.pi)
        acc += amp * 0.65 * np.cos(freq * uu + freq * vv + px2 + py2)
    std = float(np.std(acc)) or 1.0
    return np.clip(acc / (2.2 * std), -1.0, 1.0)


def draw_surround_town(size: int = 128, seed: int = 31) -> np.ndarray:
    """Seamless warm asphalt tile matching `streets()` to surround the town above the quay."""
    cv = Canvas(size, size, RAMPS)
    m = cv.rect(0, 0, size, size)
    n = _periodic_noise(size, seed)
    grain = hash01(cv.xx.astype(int) % size, cv.yy.astype(int) % size, seed) - 0.5
    cv.fill(m, "asphalt", light=0.5 + 0.0 * n, lo=2.2, hi=4.5, noise=n * 0.75 + grain * 0.9, gain=0.6, dither=0.5)
    return cv.render(outline=None, cleanup=False)


def draw_surround_sea(size: int = 128, seed: int = 37) -> np.ndarray:
    """Seamless harbour water tile matching the deep band of `promenade_ground()`."""
    cv = Canvas(size, size, RAMPS)
    m = cv.rect(0, 0, size, size)
    n = _periodic_noise(size, seed)
    # Periodic horizontal wave bands (integer cycles across `size` so top & bottom match seamlessly)
    wave = 0.07 * np.sin(2 * math.pi * (cv.yy / size) * 8.0 + n * 2.0)
    L_sea = np.clip(0.32 + wave, 0.05, 0.95)
    cv.fill(m, "sea", light=L_sea, lo=1.2, hi=5.8, noise=n * 0.45, gain=0.5, dither=0.5)
    # Periodic wave glints (wrapped horizontally so no glint clips at x=0/size)
    rr = rng(seed + 1)
    for _ in range(18):
        x = int(rr.integers(0, size))
        y = int(rr.integers(2, size - 2))
        ln = int(rr.integers(5, 12))
        for dx in range(ln):
            wx = (x + dx) % size
            cv.fill(cv.rect(wx, y, wx + 1, y + 1), "sea", tone=7.0, new_obj=False)
            cv.fill(cv.rect((wx + 1) % size, y + 1, (wx + 1) % size + 1, y + 2), "sea", tone=2.0, new_obj=False)
    return cv.render(outline=None, cleanup=False)


if __name__ == "__main__":
    from canvas import save

    L = int(sys.argv[1]) if len(sys.argv) > 1 else 96
    img, tr = draw(L)
    save(sys.argv[2] if len(sys.argv) > 2 else f"/tmp/town-{L}.png", img)
    print(img.shape, tr)
