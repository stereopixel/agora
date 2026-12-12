"""Bridge between Marchwall tile rendering and the reusable pixel-art asset libraries
(`art/assets/nature/` and `art/assets/buildings/`).

Provides:
- LRU-cached trimmed nature sprites (`get_nature_sprite`) rendered with `ground=False, shadow=False`
- Edge-safe RGBA compositing (`composite_rgba`, `composite_bottom_center`) so standing sprites never
  bleed across east/west/south tile borders
- Periodic multi-octave noise (`periodic_noise`) and deterministic coordinate hashing (`hash01`)
- Soft warm-tinted directional cast shadows (`apply_cast_shadow`)
- Geometry rasterization helpers (`poly_mask`, `line_mask`, `ellipse_mask`)
"""

from __future__ import annotations

import functools
import importlib
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

# Ensure repo root is on sys.path so `art.assets.nature` and `art.assets.buildings` import cleanly
_REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

from art.assets.buildings._common import composite_over, scale_nearest  # noqa: E402


def resize_nearest(img: np.ndarray, w: int, h: int) -> np.ndarray:
    """Nearest-neighbor resize RGBA uint8 array to `(h, w, 4)`."""
    return np.asarray(Image.fromarray(img).resize((max(1, int(w)), max(1, int(h))), Image.Resampling.NEAREST), dtype=np.uint8)


def hash01(x: np.ndarray | int, y: np.ndarray | int, seed: int = 0) -> np.ndarray | float:
    """Deterministic pseudo-random float in [0, 1) from integer coordinates."""
    with np.errstate(over="ignore"):
        h = (
            np.asarray(x, dtype=np.uint64) * np.uint64(374761393)
            + np.asarray(y, dtype=np.uint64) * np.uint64(668265263)
            + np.uint64(int(seed) & 0xFFFFFFFF) * np.uint64(1442695041)
        )
        h = (h ^ (h >> np.uint64(13))) * np.uint64(1274126177)
        h = (h ^ (h >> np.uint64(16))) & np.uint64(0x7FFFFFFF)
    out = h.astype(np.float64) / float(0x80000000)
    return float(out) if np.ndim(x) == 0 and np.ndim(y) == 0 else out


def periodic_noise(S: int, cell: float, seed: int, octaves: int = 3) -> np.ndarray:
    """Smooth noise in [-1, 1] with exact period S on both axes (zero seam across tile edges)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    out = np.zeros((S, S), np.float32)
    amp = 1.0
    total = 0.0
    n = max(2, round(S / cell))
    for _ in range(octaves):
        g = rng.uniform(-1.0, 1.0, (n, n)).astype(np.float32)
        out += amp * ndimage.map_coordinates(g, [yy * n / S, xx * n / S], order=3, mode="grid-wrap")
        total += amp
        amp *= 0.5
        n *= 2
    return np.clip(out / total * 1.55, -1.0, 1.0)


def trim_rgba(img: np.ndarray) -> np.ndarray:
    """Crop RGBA image tightly to non-transparent pixels."""
    ys, xs = np.nonzero(img[..., 3] > 0)
    if len(ys) == 0:
        return img[:1, :1]
    return np.ascontiguousarray(img[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1])


@functools.lru_cache(maxsize=256)
def get_nature_sprite(name: str, height: int, variant: int = 0, flip: bool = False) -> np.ndarray:
    """Load, render (`ground=False, shadow=False`), trim, and scale a nature asset.

    Cached by `(name, height, variant % 3, flip)` so building all 96 tiles stays fast while
    preserving natural variety across rotations and layouts.
    """
    mod = importlib.import_module(f"art.assets.nature.{name}")
    seed = (variant % 3) * 17 + 11
    raw = mod.draw(size=None, seed=seed, ground=False, shadow=False)
    trimmed = trim_rgba(raw)
    th, tw = trimmed.shape[:2]
    if th != height:
        new_w = max(4, round(tw * (height / float(th))))
        trimmed = resize_nearest(trimmed, new_w, height)
    if flip:
        trimmed = np.ascontiguousarray(trimmed[:, ::-1])
    return trimmed


def strip_dark_outline(img: np.ndarray, luma_thresh: float = 48.0) -> np.ndarray:
    """Soften/remove outer dark outline pixels (used for countryside background so it never
    competes visually with playable tiles or followers)."""
    out = img.copy()
    a = out[..., 3] > 0
    if not a.any():
        return out
    pad = np.pad(a, 1, constant_values=False)
    border = a & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
    luma = 0.299 * out[..., 0] + 0.587 * out[..., 1] + 0.114 * out[..., 2]
    drop = border & (luma < luma_thresh)
    out[drop, 3] = 0
    return out


def composite_rgba(dst: np.ndarray, src: np.ndarray, x: int, y: int, clip_x: tuple[int, int] | None = None) -> None:
    """Alpha-composite `src` onto `dst` at `(x, y)` with optional horizontal clipping `[x_min, x_max)`."""
    dh, dw = dst.shape[:2]
    sh, sw = src.shape[:2]
    x_min = 0 if clip_x is None else max(0, clip_x[0])
    x_max = dw if clip_x is None else min(dw, clip_x[1])
    x0 = max(x_min, x)
    y0 = max(0, y)
    x1 = min(x_max, x + sw)
    y1 = min(dh, y + sh)
    if x1 <= x0 or y1 <= y0:
        return
    sub = src[y0 - y : y1 - y, x0 - x : x1 - x]
    a = sub[..., 3:4].astype(np.float32) / 255.0
    dst_slice = dst[y0:y1, x0:x1]
    da = dst_slice[..., 3:4].astype(np.float32) / 255.0
    out_a = a + da * (1.0 - a)
    safe_a = np.where(out_a > 1e-5, out_a, 1.0)
    out_rgb = (sub[..., :3].astype(np.float32) * a + dst_slice[..., :3].astype(np.float32) * da * (1.0 - a)) / safe_a
    dst_slice[..., :3] = np.clip(np.round(out_rgb), 0, 255).astype(np.uint8)
    dst_slice[..., 3:4] = np.clip(np.round(out_a * 255.0), 0, 255).astype(np.uint8)


def composite_bottom_center(
    dst: np.ndarray,
    src: np.ndarray,
    cx: float,
    base_y: float,
    clip_x: tuple[int, int] | None = None,
) -> None:
    """Composite `src` with its bottom-center anchored at `(cx, base_y)`."""
    sh, sw = src.shape[:2]
    x = int(round(cx - sw / 2.0))
    y = int(round(base_y - sh))
    composite_rgba(dst, src, x, y, clip_x=clip_x)


def add_soft_outline(img: np.ndarray, color: tuple[int, int, int] = (34, 24, 20), clip_x: tuple[int, int] | None = None) -> np.ndarray:
    """Add a 1px selective dark warm-umber outer outline around opaque pixels without bleeding
    past `clip_x`."""
    h, w = img.shape[:2]
    a = img[..., 3] > 0
    if not a.any():
        return img
    pad = np.pad(a, 1, constant_values=False)
    ring = ~a & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    if clip_x is not None:
        ring[:, : max(0, clip_x[0])] = False
        ring[:, min(w, clip_x[1]) :] = False
    out = img.copy()
    out[ring, :3] = color
    out[ring, 3] = 255
    return out


def apply_cast_shadow(
    ground_rgba: np.ndarray,
    standing_alpha: np.ndarray,
    head: int,
    dx: int = 4,
    dy: int = 2,
    strength: float = 0.28,
    tint: tuple[int, int, int] = (26, 22, 34),
) -> None:
    """Project a soft directional shadow from the standing layer down-right onto `ground_rgba`."""
    h, w = standing_alpha.shape
    a = standing_alpha > 0
    if not a.any():
        return
    # Shift full standing alpha by (dx, dy) and slice to ground rows [head:]
    sh = np.zeros_like(a)
    if dy >= 0 and dx >= 0:
        sh[dy:, dx:] = a[: h - dy, : w - dx]
    elif dy >= 0:
        sh[dy:, : w + dx] = a[: h - dy, -dx:]
    sh_ground = sh[head:] & ~a[head:]
    if not sh_ground.any():
        return
    # Subtle feathered edge: core gets full strength, 1px fringe gets half strength
    eroded = ndimage.binary_erosion(sh_ground)
    core = sh_ground & eroded
    edge = sh_ground & ~eroded
    t = np.array(tint, dtype=np.float32)
    for mask, s in ((core, strength), (edge, strength * 0.55)):
        if mask.any():
            px = ground_rgba[mask, :3].astype(np.float32)
            ground_rgba[mask, :3] = np.clip(np.round(px * (1.0 - s) + t * s), 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ Raster masks


def poly_mask(w: int, h: int, pts: list[tuple[float, float]]) -> np.ndarray:
    """Rasterize a polygon into a boolean `(h, w)` mask."""
    if len(pts) < 3:
        return np.zeros((h, w), dtype=bool)
    im = Image.new("L", (w, h), 0)
    ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    return np.array(im, dtype=np.uint8) > 0


def line_mask(w: int, h: int, pts: list[tuple[float, float]], radius: float) -> np.ndarray:
    """Rasterize a polyline with round caps of radius `radius` into a boolean `(h, w)` mask."""
    if len(pts) < 2:
        return np.zeros((h, w), dtype=bool)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    best = np.full((h, w), 1e9, dtype=np.float32)
    r2 = float(radius * radius)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        dx, dy = float(x1 - x0), float(y1 - y0)
        l2 = dx * dx + dy * dy
        if l2 < 1e-6:
            d2 = (xx - x0) ** 2 + (yy - y0) ** 2
        else:
            t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / l2, 0.0, 1.0)
            px = x0 + t * dx
            py = y0 + t * dy
            d2 = (xx - px) ** 2 + (yy - py) ** 2
        best = np.minimum(best, d2)
    return best <= r2


def ellipse_mask(w: int, h: int, cx: float, cy: float, rx: float, ry: float) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return ((xx - cx) / max(0.5, rx)) ** 2 + ((yy - cy) / max(0.5, ry)) ** 2 <= 1.0


def rect_mask(w: int, h: int, x0: float, y0: float, x1: float, y1: float) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)
