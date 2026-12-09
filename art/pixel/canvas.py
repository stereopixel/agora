"""The pixel kit's canvas: paint with *tones*, not colours.

Every pixel holds a ramp (a named list of colours, dark to light) and a continuous tone value in that ramp's index
units. Painting lays down form (a lit volume gives a smooth value), later passes push values up or down (cast
shadows, light shafts, ambient occlusion), and only `render()` quantizes to the ramp, with ordered dither where a pass
asked for it. So the output only ever uses palette colours, and lighting stays consistent across a whole scene.

Shapes are boolean masks over the canvas grid. `dome()` turns any mask into a rounded volume (height from the
distance to its edge) and lights it, which is what makes a leaf clump, a stone or a cat's head read as solid.
"""
import math
import struct
import zlib

import numpy as np
from scipy import ndimage

from color import RAMPS, hx

LIGHT = np.array([-0.55, -0.62, 0.56])  # from the upper left, a little in front
LIGHT = LIGHT / np.linalg.norm(LIGHT)

BAYER = (
    np.array(
        [
            [0, 32, 8, 40, 2, 34, 10, 42],
            [48, 16, 56, 24, 50, 18, 58, 26],
            [12, 44, 4, 36, 14, 46, 6, 38],
            [60, 28, 52, 20, 62, 30, 54, 22],
            [3, 35, 11, 43, 1, 33, 9, 41],
            [51, 19, 59, 27, 49, 17, 57, 25],
            [15, 47, 7, 39, 13, 45, 5, 37],
            [63, 31, 55, 23, 61, 29, 53, 21],
        ],
        np.float32,
    )
    / 64.0
)


class Canvas:
    def __init__(self, w, h, ramps=None):
        self.w, self.h = w, h
        self.ramps = dict(RAMPS)
        if ramps:
            self.ramps.update(ramps)
        self.names = list(self.ramps)
        self.rid = np.full((h, w), -1, np.int16)  # ramp index into self.names, -1 empty
        self.val = np.zeros((h, w), np.float32)  # tone in ramp-index units
        self.dith = np.zeros((h, w), np.float32)  # dither strength 0..1 where values fall between tones
        self.obj = np.zeros((h, w), np.int32)  # object id, for outlines between objects
        self.fixed = {}  # (y, x) -> rgb set by hand, wins over tones
        self.next_obj = 1
        self.yy, self.xx = np.mgrid[0:h, 0:w].astype(np.float32) + 0.5

    # ---------------------------------------------------------------- masks
    def ellipse(self, cx, cy, rx, ry):
        return ((self.xx - cx) / rx) ** 2 + ((self.yy - cy) / ry) ** 2 <= 1.0

    def circle(self, cx, cy, r):
        return self.ellipse(cx, cy, r, r)

    def rect(self, x0, y0, x1, y1):
        return (self.xx >= x0) & (self.xx < x1) & (self.yy >= y0) & (self.yy < y1)

    def capsule(self, x0, y0, x1, y1, r0, r1=None):
        r1 = r0 if r1 is None else r1
        px, py = self.xx - x0, self.yy - y0
        dx, dy = x1 - x0, y1 - y0
        t = np.clip((px * dx + py * dy) / max(dx * dx + dy * dy, 1e-6), 0, 1)
        r = r0 + (r1 - r0) * t
        return (px - t * dx) ** 2 + (py - t * dy) ** 2 <= r * r

    def poly(self, pts):
        m = np.zeros((self.h, self.w), bool)
        n = len(pts)
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
            if y0 == y1:
                continue
            lo, hi = (y0, y1) if y0 < y1 else (y1, y0)
            cross = (self.yy >= lo) & (self.yy < hi)
            x = x0 + (self.yy - y0) * (x1 - x0) / (y1 - y0)
            m ^= cross & (self.xx < x)
        return m

    def line_mask(self, pts, r=0.5):
        m = np.zeros((self.h, self.w), bool)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            m |= self.capsule(x0, y0, x1, y1, r)
        return m

    # ---------------------------------------------------------------- form
    def dome(self, m, radius=None, light=LIGHT, flat=0.0, ambient=0.18):
        """Lambert light (0..1) over `m` treated as a rounded volume: height grows from its edge over `radius`
        pixels. `flat` blends towards a flat face pointing at the viewer (shallow relief)."""
        if radius is None:
            radius = max(2.0, np.sqrt(m.sum() / np.pi))
        d = ndimage.distance_transform_edt(m).astype(np.float32)
        t = np.clip(d / radius, 0, 1)
        z = np.sqrt(1 - (1 - t) ** 2) * radius
        z = ndimage.gaussian_filter(z, 0.7)
        gy, gx = np.gradient(z)
        n = np.stack([-gx, -gy, np.ones_like(z) * (1 + flat * 4)], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        v = np.clip(n @ light, 0, 1)
        return np.where(m, ambient + (1 - ambient) * v, 0).astype(np.float32)

    def cylinder(self, m, cx, r, light=LIGHT, ambient=0.15):
        """Vertical cylinder of radius r centred on x=cx (trunks, posts)."""
        nx = np.clip((self.xx - cx) / r, -1, 1)
        n = np.stack([nx, np.zeros_like(nx) - 0.15, np.sqrt(1 - nx * nx)], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        v = np.clip(n @ light, 0, 1)
        return np.where(m, ambient + (1 - ambient) * v, 0).astype(np.float32)

    def plane(self, m, normal, light=LIGHT):
        n = np.array(normal, np.float32)
        n /= np.linalg.norm(n)
        return np.where(m, float(np.clip(n @ light, 0, 1)) * 0.85 + 0.15, 0).astype(np.float32)

    # ---------------------------------------------------------------- paint
    def ramp_id(self, name):
        return self.names.index(name)

    def fill(self, m, ramp, light=None, lo=None, hi=None, tone=None, dither=0.0, new_obj=True, noise=None, gain=1.0):
        """Lay `ramp` over `m`. With `light` (0..1 per pixel) tones run from `lo` to `hi`; with `tone` it's one
        level. `noise` (per-pixel, about -1..1) roughens the value by `gain` tone steps (texture)."""
        if not m.any():
            return m
        R = self.ramps[ramp]
        n = len(R)
        lo = 0.6 if lo is None else lo
        hi = n - 1.2 if hi is None else hi
        if tone is not None:
            v = np.full(m.shape, float(tone), np.float32)
        else:
            L = light if light is not None else np.full(m.shape, 0.6, np.float32)
            v = lo + (hi - lo) * L
        if noise is not None:
            v = v + noise * gain
        self.rid[m] = self.ramp_id(ramp)
        self.val[m] = np.clip(v[m], 0, n - 1)
        self.dith[m] = dither
        if new_obj:
            self.obj[m] = self.next_obj
            self.next_obj += 1
        for k in [k for k in self.fixed if m[k]]:
            del self.fixed[k]
        return m

    def shift(self, m, by, dither=None):
        """Push tones in `m` by `by` steps (negative = shadow). `by` may be an array."""
        m = m & (self.rid >= 0)
        b = by if np.isscalar(by) else by[m]
        self.val[m] = self.val[m] + b
        if dither is not None:
            self.dith[m] = np.maximum(self.dith[m], dither)

    def put(self, x, y, ramp, tone):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.rid[y, x] = self.ramp_id(ramp)
            self.val[y, x] = tone
            self.dith[y, x] = 0
            self.fixed.pop((y, x), None)

    def put_rgb(self, x, y, rgb):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.fixed[(y, x)] = hx(rgb) if isinstance(rgb, str) else tuple(rgb)
            if self.rid[y, x] < 0:
                self.rid[y, x] = 0
                self.val[y, x] = 0

    def stamp(self, x, y, rows, key, flip=False):
        """Hand-placed pixels: rows of characters, '.' or ' ' empty; key maps a char to (ramp, tone) or a hex."""
        for j, row in enumerate(rows):
            r = row[::-1] if flip else row
            for i, ch in enumerate(r):
                if ch in ". ":
                    continue
                k = key[ch]
                if isinstance(k, str):
                    self.put_rgb(x + i, y + j, k)
                else:
                    self.put(x + i, y + j, k[0], k[1])
                    self.obj[y + j, x + i] = -1

    # ---------------------------------------------------------------- local work
    def local(self, x, y, r, fn):
        """Run `fn(sub, lx, ly)` on a small canvas round (x, y) of half-size r, seeded with this canvas's tones
        there, then copy its tones back. Big scenes stay fast: painters only touch their own window."""
        x0, y0 = int(math.floor(x - r)), int(math.floor(y - r))
        w = h = int(2 * r) + 2
        sub = Canvas(w, h)
        sub.ramps, sub.names = self.ramps, self.names
        sx0, sy0 = max(0, x0), max(0, y0)
        sx1, sy1 = min(self.w, x0 + w), min(self.h, y0 + h)
        if sx0 >= sx1 or sy0 >= sy1:
            return None
        ix, iy = sx0 - x0, sy0 - y0
        win = (slice(sy0, sy1), slice(sx0, sx1))
        loc = (slice(iy, iy + sy1 - sy0), slice(ix, ix + sx1 - sx0))
        sub.rid[loc] = self.rid[win]
        sub.val[loc] = self.val[win]
        sub.dith[loc] = self.dith[win]
        sub.next_obj = self.next_obj
        out = fn(sub, x - x0, y - y0)
        self.rid[win] = sub.rid[loc]
        self.val[win] = sub.val[loc]
        self.dith[win] = sub.dith[loc]
        self.obj[win] = np.where(sub.obj[loc] != 0, sub.obj[loc], self.obj[win])
        self.next_obj = sub.next_obj
        for (yy, xx), c in sub.fixed.items():
            if iy <= yy < iy + sy1 - sy0 and ix <= xx < ix + sx1 - sx0:
                self.fixed[(yy - iy + sy0, xx - ix + sx0)] = c
        return out

    # ---------------------------------------------------------------- finish
    def indices(self):
        """Quantize: each pixel's ramp index, with ordered dither where asked."""
        t = np.tile(BAYER, (self.h // 8 + 1, self.w // 8 + 1))[: self.h, : self.w]
        q = np.floor(self.val + 0.5 + (t - 0.5) * self.dith)
        return q.astype(np.int32)

    def render(self, outline=None, cleanup=True, inner=None):
        """RGBA uint8. `outline`: None, 'outer' (selective, hue-matched), or an rgb for a plain line.
        `inner`: a set of ramp names whose border with any other ramp gets a dark line (cloth vs fur)."""
        idx = self.indices()
        self._idx = idx
        out = np.zeros((self.h, self.w, 4), np.uint8)
        for r, name in enumerate(self.names):
            m = self.rid == r
            if not m.any():
                continue
            R = np.array(self.ramps[name], np.uint8)
            out[m, :3] = R[np.clip(idx[m], 0, len(R) - 1)]
            out[m, 3] = 255
        for (y, x), c in self.fixed.items():
            out[y, x, :3] = c
            out[y, x, 3] = 255
        if inner:
            out = inner_lines(out, self, inner)
        if cleanup:
            out = orphans(out)
        if outline is not None:
            out = add_outline(out, self, outline)
        return out


def inner_lines(img, cv, names):
    """Where a pixel of one of `names` borders a different non-empty ramp below or to its right (or above/left on
    the shadow side), darken the `names` pixel to its ramp's second-darkest tone: materials stay apart whatever
    colour the seat cloth takes."""
    out = img.copy()
    ids = {cv.names.index(n) for n in names if n in cv.names}
    rid = cv.rid
    pad = np.pad(rid, 1, constant_values=-1)
    border = np.zeros(rid.shape, bool)
    for dy, dx in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        nb = pad[1 + dy : 1 + dy + cv.h, 1 + dx : 1 + dx + cv.w]
        border |= (nb >= 0) & (nb != rid) & ~np.isin(nb, list(ids))
    for r in ids:
        R = cv.ramps[cv.names[r]]
        m = border & (rid == r)
        out[m, :3] = R[1]
    return out


def orphans(img):
    """Replace a lone pixel whose 4 neighbours all share one other colour (single-pixel noise reads as dirt)."""
    a = img.copy()
    h, w, _ = img.shape
    c = img.view(np.uint32).reshape(h, w) if img.flags["C_CONTIGUOUS"] else np.ascontiguousarray(img).view(np.uint32).reshape(h, w)
    p = np.pad(c, 1, mode="edge")
    up, dn, lf, rt = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    lone = (up == dn) & (dn == lf) & (lf == rt) & (c != up) & (img[..., 3] > 0) & ((up >> 24) > 0)
    av = a.view(np.uint32).reshape(h, w)
    av[lone] = up[lone]
    return a


def add_outline(img, cv, mode):
    """An outer line round the sprite. 'outer': each line pixel takes the darkest tone of the ramp it borders, and
    on the lit (upper-left) side one step lighter, so the silhouette is clear without a hard black cut-out."""
    a = img[..., 3] > 0
    pad = np.pad(a, 1)
    ring = ~a & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
    out = img.copy()
    if mode != "outer":
        out[ring, :3] = hx(mode) if isinstance(mode, str) else mode
        out[ring, 3] = 255
        return out
    # neighbour ramp for each ring pixel: prefer below/right (shadow side) neighbours
    rid = np.pad(cv.rid, 1, constant_values=-1)
    pick = np.full(cv.rid.shape, -1, np.int16)
    lit = np.zeros(cv.rid.shape, bool)
    for dy, dx, is_lit in ((0, 1, True), (1, 0, True), (0, -1, False), (-1, 0, False)):
        nb = rid[1 + dy : 1 + dy + cv.h, 1 + dx : 1 + dx + cv.w]
        take = ring & (pick < 0) & (nb >= 0)
        pick[take] = nb[take]
        lit[take] = is_lit
    for r, name in enumerate(cv.names):
        R = cv.ramps[name]
        m = ring & (pick == r)
        out[m & ~lit, :3] = R[0]
        out[m & lit, :3] = R[min(1, len(R) - 1)]
        out[m, 3] = 255
    out[ring & (pick < 0), :3] = RAMPS["ink"][0]
    out[ring & (pick < 0), 3] = 255
    return out


# -------------------------------------------------------------------- noise
def value_noise(w, h, scale, seed=0, octaves=3, persistence=0.5):
    """Smooth fractal noise in -1..1, deterministic from seed."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, total = 1.0, 0.0
    s = scale
    for _ in range(octaves):
        gw, gh = int(w / s) + 3, int(h / s) + 3
        g = rng.uniform(-1, 1, (gh, gw)).astype(np.float32)
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        out += amp * ndimage.map_coordinates(g, [yy / s, xx / s], order=3, mode="wrap")
        total += amp
        amp *= persistence
        s = max(1.0, s / 2)
    return np.clip(out / total * 1.6, -1, 1)


def hash01(x, y, seed=0):
    """Per-pixel deterministic random in 0..1 (arrays welcome)."""
    v = (np.asarray(x, np.int64) * 73856093) ^ (np.asarray(y, np.int64) * 19349663) ^ (seed * 83492791)
    v = (v ^ (v >> 13)) * 1274126177
    return ((v ^ (v >> 16)) & 0xFFFF) / 65535.0


# -------------------------------------------------------------------- output
def png(rgba):
    h, w, _ = rgba.shape
    raw = b"".join(b"\x00" + rgba[y].tobytes() for y in range(h))

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


def up(rgba, k):
    return np.repeat(np.repeat(rgba, k, 0), k, 1)


def paste(dst, src, x, y):
    """Alpha-over (binary alpha) of src onto dst at (x, y); clips."""
    h, w = src.shape[:2]
    H, W = dst.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return dst
    s = src[y0 - y : y1 - y, x0 - x : x1 - x]
    m = s[..., 3] > 0
    d = dst[y0:y1, x0:x1]
    d[m] = s[m]
    return dst


def save(path, rgba):
    with open(path, "wb") as f:
        f.write(png(rgba))
