"""Taproom's hand-painted pixel art: shapes shaded by a cel rule, then features placed pixel by pixel.

Pure numpy, no Blender. A Canvas takes shapes (ellipse, rect, capsule, polygon masks), fills each from a
six-tone ramp (light from the upper left: a bright rim, a shadow band down the lower right, a deep edge),
outlines it softly, and finally wraps the whole sprite in a dark silhouette line."""
import base64, struct, zlib
import numpy as np

RAMPS = {
    "ink":     ["#0e0a0c", "#17101a", "#241a24", "#352a30", "#4a3c3c", "#645448"],
    "wood":    ["#26160e", "#3e2416", "#5e3a20", "#855630", "#b0803f", "#d8aa5e"],
    "wood2":   ["#321e12", "#52331c", "#7a4e2a", "#a37238", "#cb9a4e", "#ecc276"],
    "dark_wood": ["#1a100c", "#2a1a12", "#40281a", "#5a3a24", "#78513a", "#946a42"],
    "iron":    ["#12141c", "#20242e", "#363c4a", "#525a6c", "#7a8498", "#aab4c6"],
    "gold":    ["#3e2408", "#6e400c", "#a8681a", "#d89a2c", "#f2c84e", "#fff0a0"],
    "cream":   ["#4e4258", "#7e6e7a", "#b5a392", "#dccdb0", "#f2e6cc", "#fffaf0"],
    "beer":    ["#3e1604", "#7e3208", "#bc5a14", "#e88618", "#fcb034", "#ffe078"],
    "skin_l":  ["#5c3040", "#9a5448", "#cf8664", "#eead84", "#f8cc9c", "#fee4bc"],
    "skin_t":  ["#4c2836", "#86443c", "#bb6e50", "#d9966a", "#ecb684", "#f8d2a2"],
    "skin_d":  ["#321c28", "#5e3430", "#8c5236", "#ae7248", "#cc965e", "#e6b882"],
    "red":     ["#2e1020", "#5e1a2a", "#922c30", "#c4463a", "#e06a4a", "#f69c70"],
    "green":   ["#0e2420", "#1a4632", "#2c6a3a", "#4a9244", "#7cb852", "#b4d870"],
    "blue":    ["#121a3a", "#1c3266", "#2c5296", "#4476c4", "#6c9ee0", "#a4cef4"],
    "purple":  ["#20103a", "#3a1e68", "#5c3298", "#824ec0", "#ac76de", "#d4a8f4"],
    "orange":  ["#401c08", "#82380c", "#c4601a", "#e88624", "#f6ae40", "#fcd678"],
    "brown":   ["#1c1210", "#34201a", "#523424", "#765034", "#9c7046", "#c49662"],
    "boots":   ["#1a0e0a", "#33201a", "#523424", "#7a5232", "#a07446", "#c8a064"],
    "steel":   ["#1e2030", "#3a4058", "#5e688a", "#8c98b8", "#bcc8e0", "#f0f6ff"],
    "straw":   ["#4e3a1c", "#7c6230", "#a8883e", "#d0aa56", "#ecc878", "#fae6a8"],
    "plum":    ["#2a1238", "#4e2468", "#7a3c98", "#a85cc0", "#cc88e0", "#eab8f4"],
    "moss":    ["#14281a", "#244a2a", "#3c7034", "#5c9a40", "#8cc058", "#c0e282"],
    "sky":     ["#1c2848", "#304c80", "#4874b4", "#6c9ce0", "#98c4f4", "#cce8fc"],
    "ginger":  ["#3a1208", "#6e2410", "#a8441c", "#d06a2c", "#ee9444", "#fcc078"],
    "silver":  ["#3a3a4e", "#62627a", "#90909e", "#bcbcc6", "#e0e0e6", "#fafafa"],
    "water":   ["#0e2444", "#17407a", "#256ea8", "#4a9ad2", "#84c6ee", "#c0e8fa"],
    "copper":  ["#2a0e0e", "#5a2216", "#8c3a20", "#c25a2a", "#e4864a", "#fbb882"],
    "fur":     ["#3a2a22", "#6a5242", "#9c8266", "#c8b090", "#e6d6b8", "#faf2e0"],
    "teal":    ["#0e2a2e", "#1a4a50", "#2c6e72", "#4a9692", "#7cc0b4", "#b4e4d4"],
    "hair_d":  ["#0e0a0c", "#1e1410", "#34241a", "#503a28", "#745a3c", "#9c7c56"],
    "hair_b":  ["#4e2c10", "#82541a", "#bc8428", "#e2ac44", "#f4cc6c", "#fce8a4"],
    "hair_w":  ["#34344a", "#5a5870", "#8a869a", "#b8b2bc", "#dcd6da", "#f6f0f0"],
}


def hx(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def tones(ramp):
    return [hx(c) for c in (RAMPS[ramp] if isinstance(ramp, str) else ramp)]


def sh(m, dx, dy):
    """m moved by (dx, dy): out[y, x] = m[y - dy, x - dx]."""
    H, W = m.shape
    out = np.zeros_like(m)
    out[max(dy, 0) : H + min(dy, 0), max(dx, 0) : W + min(dx, 0)] = m[max(-dy, 0) : H + min(-dy, 0), max(-dx, 0) : W + min(-dx, 0)]
    return out


class Canvas:
    def __init__(self, w, h, bg=None):
        self.w, self.h = w, h
        self.sc = 1.0  # shading scale: bigger sprites get wider rim and shadow bands
        self.rgb = np.zeros((h, w, 3), np.uint8)
        self.cov = np.zeros((h, w), bool)
        self.ink = np.zeros((h, w, 3), np.uint8)
        self.yy, self.xx = np.mgrid[0:h, 0:w].astype(np.float32) + 0.5

    # ---- masks
    def ellipse(self, cx, cy, rx, ry):
        return ((self.xx - cx) / rx) ** 2 + ((self.yy - cy) / ry) ** 2 <= 1.0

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

    # ---- painting
    def paint(self, m, ramp, line=True, hot=False, soft=0, deep=False):
        """Fill a mask: base tone, bright upper-left rim, shadow band lower right, deep edge, soft outline."""
        m = m & np.ones_like(m)
        if not m.any():
            return m
        R = tones(ramp)
        big = m.sum() > 220
        t = max(2, round((3 if big else 2) * self.sc))
        img = self.rgb
        img[m] = R[3 - soft]
        dr = lambda k: m & ~sh(m, -k, -k)
        ul = lambda k: m & ~sh(m, k, k)
        img[dr(t) & m] = R[2 - soft if soft < 2 else 1]
        if deep:
            img[dr(max(1, round(t * 0.4))) & m] = R[1]
        img[ul(max(2, round(1.3 * self.sc))) & m] = R[4]
        if hot and m.sum() > 90:
            img[m & ~sh(m, 1, 1) & ~sh(m, 1, 0) & ~sh(m, 0, 1) & ~sh(m, 2, 2)] = R[5]
        if line:
            er = m & sh(m, 1, 0) & sh(m, -1, 0) & sh(m, 0, 1) & sh(m, 0, -1)
            img[m & ~er] = np.where(ul(1)[m & ~er][:, None], R[1], R[0])
        self.ink[m] = R[0]
        self.cov |= m
        return m

    def volume(self, m, cx, cy, rx, ry, ramp, light=(-0.5, -0.55, 0.68), dither=0.45, lo=1, hi=5, bias=0.0):
        """Re-colour the inside of a mask as if it were an ellipsoid lit from `light`: smooth form shading folded onto the
        ramp's tones with a little ordered dither, so a head reads as a volume instead of a flat cut-out."""
        R = np.array(tones(ramp), np.float32)
        nx = (self.xx - cx) / rx
        ny = (self.yy - cy) / ry
        nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0.0, 1.0))
        n = np.stack([nx, ny, nz], -1)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
        L = np.array(light, np.float32)
        L /= np.linalg.norm(L)
        v = np.clip(n @ L + bias, 0, 1)
        bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16.0
        t = np.tile(bayer, (self.h // 4 + 1, self.w // 4 + 1))[: self.h, : self.w]
        idx = np.clip(np.floor(lo + v * (hi - lo + 0.999) + (t - 0.5) * dither), lo, hi).astype(int)
        er = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
        self.rgb[er] = R[idx[er]].astype(np.uint8)

    def put(self, x, y, color, a=1.0):
        if 0 <= x < self.w and 0 <= y < self.h:
            c = np.array(color if not isinstance(color, str) else hx(color), np.float32)
            self.rgb[y, x] = np.clip(self.rgb[y, x] * (1 - a) + c * a, 0, 255).astype(np.uint8)
            self.cov[y, x] = True

    def pix(self, x, y, rows, cols, flip=False):
        """Stamp a tiny sprite: rows of characters, '.' empty, each char a colour in cols."""
        for j, row in enumerate(rows):
            r = row[::-1] if flip else row
            for i, ch in enumerate(r):
                if ch != "." and ch in cols:
                    self.put(x + i, y + j, cols[ch])

    def stroke(self, pts, color):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
            for k in range(n + 1):
                f = k / n
                self.put(int(round(x0 + (x1 - x0) * f)), int(round(y0 + (y1 - y0) * f)), color)

    def hatch(self, m, ramp, vertical=False):
        """Hair, fur, wood grain: short strands of lighter and darker tone inside a mask, from a fixed hash."""
        R = tones(ramp)
        ys, xs = np.nonzero(m)
        inside = set(zip(ys.tolist(), xs.tolist()))
        for y, x in zip(ys.tolist(), xs.tolist()):
            hsh = (x * 73856093 ^ y * 19349663) % 97
            if hsh < 2:
                col, ln = R[4], max(3, round(4 * self.sc))
            elif hsh < 5:
                col, ln = R[2], max(3, round(4 * self.sc))
            else:
                continue
            for k in range(ln):
                yy, xx = (y + k, x) if vertical else (y + k, x + (k // 2 if hsh % 2 else 0))
                if (yy, xx) in inside and self.rgb[yy, xx].tolist() not in ([*R[0]], [*R[1]]):
                    self.rgb[yy, xx] = col

    def finish(self, outline=(0x1e, 0x12, 0x14)):
        pad = np.pad(self.cov, 1)
        ring = ~self.cov & (pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:])
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[self.cov, :3] = self.rgb[self.cov]
        out[self.cov, 3] = 255
        out[ring, :3] = outline
        out[ring, 3] = 255
        return out


def png(rgba):
    h, w, _ = rgba.shape
    raw = b"".join(b"\x00" + rgba[y].tobytes() for y in range(h))

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def up(rgba, k):
    return np.repeat(np.repeat(rgba, k, 0), k, 1)
