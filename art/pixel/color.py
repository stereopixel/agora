"""Colour for the pixel kit: OKLab conversion and hue-shifted ramps.

A ramp is a list of RGB tuples from darkest to lightest. Good pixel-art ramps don't just change lightness: shadows turn
cooler (towards blue/violet) and a little less saturated, highlights turn warmer (towards yellow) and the middle
carries the most chroma. `ramp()` builds that from one base colour, so every material in a game shares one lighting
story. `RAMPS` holds the shared named ramps every game may use; a game adds its own with `ramp()`.
"""
import numpy as np


def hx(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def to_hex(c):
    return "#%02x%02x%02x" % tuple(int(v) for v in c)


def _lin(c):
    c = np.asarray(c, np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255.0


def oklab(rgb):
    r, g, b = np.moveaxis(_lin(rgb), -1, 0)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = np.cbrt(l), np.cbrt(m), np.cbrt(s)
    return np.stack(
        [
            0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
        ],
        -1,
    )


def from_oklab(lab):
    L, a, b = np.moveaxis(np.asarray(lab, np.float64), -1, 0)
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    rgb = np.stack(
        [
            4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
        ],
        -1,
    )
    return _srgb(rgb)


def lch(c):
    L, a, b = oklab(hx(c) if isinstance(c, str) else c)
    return float(L), float(np.hypot(a, b)), float(np.degrees(np.arctan2(b, a)) % 360)


def from_lch(L, C, H):
    h = np.radians(H)
    return tuple(int(round(v)) for v in from_oklab([L, C * np.cos(h), C * np.sin(h)]))


def _toward(h, target, k):
    d = (target - h + 540) % 360 - 180
    return (h + d * k) % 360


def ramp(base, n=8, lo=0.16, hi=0.93, cool=265.0, warm=85.0, shift=0.28, chroma=1.0):
    """`n` tones of `base` from dark to light: darks turn towards `cool`, lights towards `warm`, by up to `shift` of the
    way; chroma peaks at the base and falls off at both ends (more at the light end, so highlights don't neon)."""
    L0, C0, H0 = lch(base)
    out = []
    for i in range(n):
        t = i / (n - 1)
        L = lo + (hi - lo) * t
        if L < L0:
            k = (L0 - L) / max(L0 - lo, 1e-6)
            H = _toward(H0, cool, shift * k)
            C = C0 * chroma * (1 - 0.35 * k)
        else:
            k = (L - L0) / max(hi - L0, 1e-6)
            H = _toward(H0, warm, shift * k)
            C = C0 * chroma * (1 - 0.55 * k * k)
        out.append(_fit(L, C, H))
    return out


def _fit(L, C, H):
    """The colour, its chroma lowered until it fits in sRGB."""
    for _ in range(24):
        h = np.radians(H)
        raw = from_oklab_unclipped([L, C * np.cos(h), C * np.sin(h)])
        if (raw >= -0.5).all() and (raw <= 255.5).all():
            break
        C *= 0.92
    return tuple(int(round(v)) for v in np.clip(raw, 0, 255))


def from_oklab_unclipped(lab):
    L, a, b = lab
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    lin = np.array(
        [
            4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
        ]
    )
    sign = np.sign(lin)
    lin = np.abs(lin)
    s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return sign * s * 255.0


def mix(a, b, t):
    return tuple(int(round(x + (y - x) * t)) for x, y in zip(a, b))


def distance(a, b):
    """Perceptual distance (OKLab ΔE ×100)."""
    return float(np.linalg.norm(oklab(a) - oklab(b)) * 100)


# Shared ramps. Every game's art draws from these plus its own; `check.py` lints that a sprite uses only known tones.
RAMPS = {
    "leaf": ramp("#4f8a32", 9, lo=0.14, hi=0.92, shift=0.32),
    "moss": ramp("#7a9a2c", 8, lo=0.2, hi=0.93, shift=0.3),
    "pine": ramp("#2f6a48", 8, lo=0.12, hi=0.82, shift=0.3),
    "grass": ramp("#5e9a3a", 8, lo=0.2, hi=0.93, shift=0.3),
    "bark": ramp("#6e4a34", 8, lo=0.13, hi=0.8, shift=0.3),
    "earth": ramp("#8a6440", 8, lo=0.18, hi=0.9, shift=0.28),
    "stone": ramp("#7f7c74", 9, lo=0.14, hi=0.93, shift=0.35, chroma=1.4),
    "water": ramp("#3f86a8", 8, lo=0.18, hi=0.95, shift=0.25),
    "sky": ramp("#78b4dc", 7, lo=0.45, hi=0.97, shift=0.2),
    "wood": ramp("#9a6436", 8, lo=0.16, hi=0.9, shift=0.3),
    "thatch": ramp("#c89a4a", 8, lo=0.22, hi=0.95, shift=0.25),
    "roof": ramp("#c0622e", 8, lo=0.16, hi=0.9, shift=0.3),
    "cloth": ramp("#8c8c8c", 7, lo=0.18, hi=0.92, shift=0.0),  # neutral: recoloured to the seat at runtime
    "ginger": ramp("#d0782c", 8, lo=0.18, hi=0.95, shift=0.3),
    "fur_grey": ramp("#8a8a90", 8, lo=0.16, hi=0.96, shift=0.3, chroma=1.6),
    "feather": ramp("#4f6fa8", 8, lo=0.15, hi=0.95, shift=0.25),
    "cream": ramp("#e8dcbc", 7, lo=0.3, hi=0.98, shift=0.25),
    "gold": ramp("#d8a430", 7, lo=0.25, hi=0.97, shift=0.3),
    "iron": ramp("#6a7488", 7, lo=0.16, hi=0.92, shift=0.2),
    "flower_red": ramp("#d04a4a", 5, lo=0.35, hi=0.9),
    "flower_yel": ramp("#e8c84a", 5, lo=0.45, hi=0.97),
    "flower_vio": ramp("#9a6ad0", 5, lo=0.35, hi=0.9),
    "ink": [hx("#140e14"), hx("#1e1620"), hx("#2a2030")],
}
