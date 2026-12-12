"""Briarwood Map & Woods Tile v2 Renderer.

Composes all four Briarwood maps (`standard`, `lake`, `mountain`, `frost`) and their
seamless `woods-tile-*` surroundings from the reusable pixel-art asset library in
`art/assets/nature/`, blended with classic granite boulders and textured canopy clusters
on `mountain` and `frost`.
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

HERE = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)
if os.path.join(REPO_ROOT, "art", "pixel") not in sys.path:
    sys.path.insert(0, os.path.join(REPO_ROOT, "art", "pixel"))

from art.marchwall.px.assets_bridge import hash01, periodic_noise, trim_rgba  # noqa: E402
from canvas import Canvas  # noqa: E402
from nature import canopy as old_canopy, stone as old_stone  # noqa: E402


class RenderedCanvas:
    """Thin `.render()`-compatible wrapper around an already-composited RGBA uint8 array."""

    def __init__(self, img: np.ndarray):
        self._img = img

    def render(self) -> np.ndarray:
        return self._img


# ---------------------------------------------------------------------------
# Helpers: crisp scaling, noise, tinting, snow-capping, compositing
# ---------------------------------------------------------------------------

def downsample_crisp(img: np.ndarray, new_w: int, new_h: int) -> np.ndarray:
    """Premultiplied Lanczos downsample with crisp alpha threshold to preserve fine detail."""
    h, w = img.shape[:2]
    new_w, new_h = max(1, int(new_w)), max(1, int(new_h))
    if w == new_w and h == new_h:
        return img.copy()
    if new_w >= w and new_h >= h:
        return np.asarray(
            Image.fromarray(img).resize((new_w, new_h), Image.Resampling.NEAREST),
            dtype=np.uint8,
        )
    arr = img.astype(np.float32)
    alpha = arr[..., 3:4] / 255.0
    pm = np.concatenate([arr[..., :3] * alpha, arr[..., 3:4]], axis=-1)
    pm_u8 = np.clip(np.round(pm), 0, 255).astype(np.uint8)
    res = np.asarray(
        Image.fromarray(pm_u8).resize((new_w, new_h), Image.Resampling.LANCZOS),
        dtype=np.float32,
    )
    out_a = res[..., 3:4]
    valid = out_a > 110.0
    safe_a = np.where(valid, out_a / 255.0, 1.0)
    rgb = np.where(valid, np.clip(res[..., :3] / safe_a, 0, 255), 0)
    a_bin = np.where(valid, 255.0, 0.0)
    return np.concatenate([np.round(rgb), a_bin], axis=-1).astype(np.uint8)


def smooth_noise(w: int, h: int, cell: float, seed: int, octaves: int = 3) -> np.ndarray:
    """Smooth value noise in [-1, 1] of shape (h, w)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    out = np.zeros((h, w), np.float32)
    amp = 1.0
    total = 0.0
    c = float(cell)
    for _ in range(octaves):
        gw = max(3, int(math.ceil(w / c)) + 2)
        gh = max(3, int(math.ceil(h / c)) + 2)
        g = rng.uniform(-1.0, 1.0, (gh, gw)).astype(np.float32)
        out += amp * ndimage.map_coordinates(g, [yy / c, xx / c], order=3, mode="nearest")
        total += amp
        amp *= 0.5
        c = max(1.5, c * 0.5)
    return np.clip(out / total * 1.45, -1.0, 1.0)


def snow_cap_sprite(img: np.ndarray, strength: float = 0.85, is_rock: bool = False) -> np.ndarray:
    """Apply crisp pixel-art snow caps to top-facing foliage boughs or rock tops."""
    out = img.copy()
    a = out[..., 3] > 0
    if not np.any(a):
        return out
    rgb = out[..., :3].astype(np.float32)
    luma = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

    if is_rock:
        rgb[..., 0] *= 0.90
        rgb[..., 1] *= 0.95
        rgb[..., 2] = np.clip(rgb[..., 2] * 1.08 + 6, 0, 255)
    else:
        is_bark = (rgb[..., 0] > rgb[..., 1] + 10) & (rgb[..., 1] > rgb[..., 2])
        rgb[..., 0] = np.where(is_bark, rgb[..., 0] * 0.92, rgb[..., 0] * 0.78)
        rgb[..., 1] = np.where(is_bark, rgb[..., 1] * 0.90, rgb[..., 1] * 0.94)
        rgb[..., 2] = np.where(is_bark, rgb[..., 2] * 0.98, np.clip(rgb[..., 2] * 1.18 + 10, 0, 255))

    h, w = a.shape
    open_above = np.zeros_like(a)
    for dy in range(1, 5):
        shifted = np.zeros_like(a)
        shifted[dy:, :] = ~a[:-dy, :]
        shifted[:dy, :] = True
        open_above |= shifted

    luma_below = np.zeros_like(luma)
    luma_below[:-2, :] = luma[2:, :]
    shelf = (luma > 92) & (luma - luma_below > 14)

    ys = np.arange(h)[:, None]
    y_norm = ys / max(1.0, float(h))
    not_outline = luma > 46
    not_trunk = ~(
        (rgb[..., 0] > rgb[..., 1] + 12) & (y_norm > 0.58)
    ) if not is_rock else np.ones_like(a)

    n = hash01(np.arange(w)[None, :], np.arange(h)[:, None], seed=707)
    snow_mask = a & not_outline & not_trunk & (
        (open_above & (y_norm < (0.68 if is_rock else 0.78)) & (luma > 56) & (n < strength))
        | (shelf & (y_norm < 0.72) & (n < strength * 0.72))
    )
    snow_down = np.zeros_like(snow_mask)
    snow_down[1:, :] = snow_mask[:-1, :]
    snow_mask |= snow_down & a & not_outline & not_trunk & (luma > 74) & (n < strength * 0.65)

    snow_hi = snow_mask & (open_above | (luma > 135))
    snow_lo = snow_mask & ~snow_hi & (luma < 92)
    snow_mid = snow_mask & ~snow_hi & ~snow_lo

    rgb[snow_hi] = [238, 246, 252]
    rgb[snow_mid] = [204, 222, 238]
    rgb[snow_lo] = [156, 178, 204]

    out[..., :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
    return out


def tint_sprite(img: np.ndarray, r_mul: float, g_mul: float, b_mul: float) -> np.ndarray:
    """Subtle multiplicative color shift preserving alpha and dark outlines."""
    out = img.copy()
    a = out[..., 3] > 0
    rgb = out[..., :3].astype(np.float32)
    luma = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    blend = np.clip((luma - 38.0) / 45.0, 0.0, 1.0)[..., None]
    shifted = np.stack([rgb[..., 0] * r_mul, rgb[..., 1] * g_mul, rgb[..., 2] * b_mul], axis=-1)
    rgb = rgb * (1.0 - blend) + shifted * blend
    out[..., :3] = np.where(a[..., None], np.clip(np.round(rgb), 0, 255), 0).astype(np.uint8)
    return out


@functools.lru_cache(maxsize=512)
def get_old_rock_sprite(
    target_h: int,
    variant: int = 0,
    season: str = "mountain",
    flip: bool = False,
) -> np.ndarray:
    """Render one of the classic mossy granite boulder clusters as a transparent RGBA sprite."""
    import map as mapmod

    ramps = {**mapmod.RAMPS, **mapmod.SEASONS.get(season, mapmod.SEASONS["standard"])["ramps"]}
    r = max(10.0, target_h * 0.42)
    sz = int(math.ceil(r * 4.2)) + 8
    cv = Canvas(sz, sz, ramps)
    cx, cy = sz * 0.44, sz * 0.52
    seed = 810 + (variant % 6) * 29
    if variant % 2 == 0:
        m = cv.ellipse(cx, cy, r * 1.15, r * 0.85) | cv.ellipse(cx + r * 0.52, cy + r * 0.18, r * 0.72, r * 0.60)
    else:
        m = cv.ellipse(cx + r * 0.15, cy, r * 1.05, r * 0.82) | cv.ellipse(cx - r * 0.42, cy + r * 0.22, r * 0.65, r * 0.52)
    moss = 0.52 if season == "mountain" else 0.18
    old_stone(cv, m, seed, radius=r, crack=0.65, moss=moss)
    raw = cv.render()
    trimmed = trim_rgba(raw)
    th, tw = trimmed.shape[:2]
    if th != target_h:
        new_w = max(4, round(tw * (target_h / float(th))))
        trimmed = downsample_crisp(trimmed, new_w, target_h)
    if flip:
        trimmed = np.ascontiguousarray(trimmed[:, ::-1])
    if season == "frost":
        trimmed = snow_cap_sprite(trimmed, strength=0.68, is_rock=True)
    return trimmed


@functools.lru_cache(maxsize=512)
def get_old_foliage_sprite(
    target_h: int,
    variant: int = 0,
    kind: str = "pine",
    season: str = "mountain",
    flip: bool = False,
) -> np.ndarray:
    """Render one of the classic textured canopy foliage clusters as a transparent RGBA sprite."""
    import map as mapmod

    ramps = {**mapmod.RAMPS, **mapmod.SEASONS.get(season, mapmod.SEASONS["standard"])["ramps"]}
    r = max(14.0, target_h * 0.46)
    sz = int(math.ceil(r * 3.0)) + 10
    cv = Canvas(sz, sz, ramps)
    cx, cy = sz * 0.5, sz * 0.52
    seed = 340 + (variant % 6) * 37
    tone = [-0.45, -0.2, 0.05, 0.2, -0.3, 0.1][variant % 6]
    old_canopy(cv, cx, cy, r, r * 0.86, seed, ramp=kind, sparkle=0.55, leaf=2.4, tone=tone)
    raw = cv.render()
    trimmed = trim_rgba(raw)
    th, tw = trimmed.shape[:2]
    if th != target_h:
        new_w = max(4, round(tw * (target_h / float(th))))
        trimmed = downsample_crisp(trimmed, new_w, target_h)
    if flip:
        trimmed = np.ascontiguousarray(trimmed[:, ::-1])
    if season == "frost":
        trimmed = snow_cap_sprite(trimmed, strength=0.35, is_rock=False)
    return trimmed


@functools.lru_cache(maxsize=512)
def get_sprite(
    name: str,
    target_h: int,
    variant: int = 0,
    flip: bool = False,
    season: str = "standard",
    is_rock: bool = False,
) -> np.ndarray:
    """Load, render, trim, scale, and season-adapt a nature asset (or classic rock/foliage cluster)."""
    if name == "old_rock":
        return get_old_rock_sprite(target_h, variant=variant, season=season, flip=flip)
    if name.startswith("old_foliage:"):
        kind = name.split(":", 1)[1]
        return get_old_foliage_sprite(target_h, variant=variant, kind=kind, season=season, flip=flip)
    mod = importlib.import_module(f"art.assets.nature.{name}")
    seed = (variant % 3) * 19 + 11
    raw = mod.draw(size=None, seed=seed, ground=False, shadow=False)
    trimmed = trim_rgba(raw)
    th, tw = trimmed.shape[:2]
    if th != target_h:
        new_w = max(4, round(tw * (target_h / float(th))))
        trimmed = downsample_crisp(trimmed, new_w, target_h)
    if flip:
        trimmed = np.ascontiguousarray(trimmed[:, ::-1])
    if season == "frost":
        if name == "blue_tree":
            trimmed = tint_sprite(trimmed, 0.86, 0.94, 0.78)
        trimmed = snow_cap_sprite(trimmed, strength=0.88 if not is_rock else 0.78, is_rock=is_rock)
    elif season == "mountain" and not is_rock:
        if name == "oak_tree":
            trimmed = tint_sprite(trimmed, 1.04, 0.96, 0.84)
        else:
            trimmed = tint_sprite(trimmed, 0.92, 0.97, 1.02)
    elif season == "lake" and not is_rock:
        trimmed = tint_sprite(trimmed, 0.98, 1.04, 0.99)
    return trimmed


def paste_alpha(dst: np.ndarray, src: np.ndarray, x0: int, y0: int) -> None:
    """Alpha-composite src onto dst at top-left (x0, y0) with clipping."""
    H, W = dst.shape[:2]
    sh, sw = src.shape[:2]
    dx0, dy0 = max(0, x0), max(0, y0)
    dx1, dy1 = min(W, x0 + sw), min(H, y0 + sh)
    if dx0 >= dx1 or dy0 >= dy1:
        return
    sx0, sy0 = dx0 - x0, dy0 - y0
    sx1, sy1 = sx0 + (dx1 - dx0), sy0 + (dy1 - dy0)
    sub_src = src[sy0:sy1, sx0:sx1]
    sub_dst = dst[dy0:dy1, dx0:dx1]
    a = sub_src[..., 3:4].astype(np.float32) / 255.0
    out_rgb = sub_src[..., :3].astype(np.float32) * a + sub_dst[..., :3].astype(np.float32) * (1.0 - a)
    sub_dst[..., :3] = np.clip(np.round(out_rgb), 0, 255).astype(np.uint8)
    sub_dst[..., 3] = np.maximum(sub_dst[..., 3], sub_src[..., 3])


def draw_soft_shadow(
    img: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    strength: float = 0.36,
    tint: tuple[int, int, int] = (20, 30, 18),
    mask_allow: np.ndarray | None = None,
) -> None:
    """Multiply-blend a 2-step elliptical cast shadow onto img."""
    H, W = img.shape[:2]
    x0 = max(0, int(math.floor(cx - rx - 2)))
    x1 = min(W, int(math.ceil(cx + rx + 2)))
    y0 = max(0, int(math.floor(cy - ry - 2)))
    y1 = min(H, int(math.ceil(cy + ry + 2)))
    if x0 >= x1 or y0 >= y1:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = np.hypot((xx - cx) / max(1.0, rx), (yy - cy) / max(1.0, ry))
    s = np.where(d < 0.72, strength, np.where(d < 1.0, strength * 0.52, 0.0))
    if mask_allow is not None:
        s = np.where(mask_allow[y0:y1, x0:x1], s, 0.0)
    if not np.any(s > 0):
        return
    sub = img[y0:y1, x0:x1, :3].astype(np.float32)
    t = np.array(tint, dtype=np.float32)[None, None, :]
    out = sub * (1.0 - s[..., None]) + t * s[..., None]
    img[y0:y1, x0:x1, :3] = np.clip(np.round(out), 0, 255).astype(np.uint8)


# ---------------------------------------------------------------------------
# Palettes per Season
# ---------------------------------------------------------------------------

SEASON_PALETTES = {
    "standard": {
        "floor": [(42, 68, 34), (52, 82, 40), (64, 96, 46), (76, 110, 52)],
        "glade": [(96, 140, 56), (114, 158, 66), (132, 174, 76), (152, 190, 88)],
        "dirt": [(102, 74, 48), (126, 94, 62), (148, 114, 78), (166, 132, 92)],
        "bank": [(72, 54, 36), (92, 70, 48)],
        "water_shallow": (108, 178, 192),
        "water_mid": (58, 126, 166),
        "water_deep": (34, 80, 122),
        "water_foam": (192, 232, 240),
        "shadow_tint": (20, 32, 18),
        "trees": [
            ("oak_tree", 0.31),
            ("forest_tree", 0.24),
            ("autumn_tree", 0.19),
            ("pine_tree", 0.12),
            ("ancient_tree", 0.10),
            ("blossom_tree", 0.04),
        ],
        "water_trees": [("willow_tree", 0.65), ("oak_tree", 0.35)],
        "bushes": ["bush_leafy", "bush_berry", "bush_marigold", "low_shrub"],
        "flora": ["fern_tall", "small_fern", "clover_patch", "meadow_tuft", "wildflowers_mixed"],
        "props": ["tree_stump", "fallen_log", "hollow_log", "mushrooms_brown", "leaf_pile"],
        "rocks": ["rock_small", "rock_cluster_low", "rock_mound_moss"],
        "crags": [],
        "crag_prob": 0.0,
    },
    "lake": {
        "floor": [(36, 66, 36), (46, 80, 42), (58, 96, 48), (70, 112, 56)],
        "glade": [(92, 142, 58), (112, 162, 68), (130, 178, 78), (150, 194, 92)],
        "dirt": [(104, 78, 52), (128, 98, 66), (150, 118, 82), (170, 138, 98)],
        "bank": [(138, 120, 86), (168, 148, 108)],
        "water_shallow": (98, 176, 192),
        "water_mid": (48, 118, 162),
        "water_deep": (26, 72, 118),
        "water_foam": (196, 236, 244),
        "shadow_tint": (18, 34, 22),
        "trees": [
            ("oak_tree", 0.34),
            ("forest_tree", 0.30),
            ("blossom_tree", 0.14),
            ("ancient_tree", 0.14),
            ("willow_tree", 0.08),
        ],
        "water_trees": [("willow_tree", 0.75), ("blossom_tree", 0.25)],
        "bushes": ["bush_daisy", "bush_white_flowers", "bush_pink_flowers", "bush_leafy"],
        "flora": ["fern_tall", "small_fern", "wildflowers_mixed", "lavender_tuft", "clover_large"],
        "props": ["fallen_log", "hollow_log", "tree_stump", "mushrooms_brown"],
        "rocks": ["rock_small", "rock_cluster_low", "rock_mound_moss"],
        "crags": [],
        "crag_prob": 0.0,
    },
    "mountain": {
        "floor": [(52, 64, 48), (64, 76, 56), (76, 90, 66), (90, 104, 76)],
        "glade": [(104, 130, 68), (122, 148, 78), (140, 166, 88), (158, 182, 100)],
        "dirt": [(98, 86, 72), (118, 106, 90), (138, 126, 108), (158, 146, 126)],
        "bank": [(78, 74, 68), (98, 94, 86)],
        "water_shallow": (96, 152, 168),
        "water_mid": (52, 102, 134),
        "water_deep": (30, 64, 96),
        "water_foam": (186, 218, 228),
        "shadow_tint": (24, 28, 26),
        "trees": [
            ("pine_tree", 0.40),
            ("forest_tree", 0.18),
            ("ancient_tree", 0.10),
            ("oak_tree", 0.08),
            ("old_foliage:pine", 0.14),
            ("old_foliage:dark_leaf", 0.10),
        ],
        "water_trees": [("pine_tree", 0.55), ("forest_tree", 0.25), ("old_foliage:pine", 0.20)],
        "bushes": ["low_shrub", "bush_leafy", "bush_berry"],
        "flora": ["fern_tall", "small_fern", "grass_tuft_tall", "weed_a"],
        "props": ["dead_stump", "tree_stump", "fallen_log", "pebbles_cluster"],
        "rocks": ["rock_small", "rock_tall", "rock_cluster_low", "rock_mound_moss", "old_rock"],
        "crags": ["rock_cliff", "rock_cluster_tall", "rock_mound_moss", "rock_ledge", "old_rock", "old_rock", "old_rock"],
        "crag_prob": 0.36,
    },
    "frost": {
        "floor": [(82, 102, 128), (96, 116, 142), (112, 132, 156), (126, 146, 170)],
        "glade": [(164, 184, 206), (178, 198, 218), (192, 210, 228), (206, 222, 238)],
        "dirt": [(102, 90, 78), (122, 110, 96), (142, 130, 114), (160, 148, 132)],
        "bank": [(122, 144, 170), (164, 186, 208)],
        "water_shallow": (132, 186, 210),
        "water_mid": (74, 134, 176),
        "water_deep": (44, 90, 134),
        "water_foam": (214, 234, 246),
        "shadow_tint": (46, 62, 90),
        "trees": [
            ("pine_tree", 0.46),
            ("blue_tree", 0.20),
            ("ancient_tree", 0.10),
            ("old_foliage:pine", 0.14),
            ("old_foliage:dark_leaf", 0.10),
        ],
        "water_trees": [("pine_tree", 0.60), ("blue_tree", 0.20), ("old_foliage:pine", 0.20)],
        "bushes": ["low_shrub"],
        "flora": ["grass_tuft_tall", "meadow_tuft"],
        "props": ["dead_stump", "fallen_log", "tree_stump", "pebbles_cluster"],
        "rocks": ["rock_small", "rock_tall", "rock_cluster_low", "old_rock"],
        "crags": ["rock_cliff", "rock_cluster_tall", "rock_tall", "old_rock", "old_rock"],
        "crag_prob": 0.20,
    },
}

SUIT_PALETTES = {
    "fox": ((118, 34, 18), (186, 62, 30), (224, 96, 46), (248, 156, 98)),
    "rabbit": ((124, 86, 16), (196, 146, 34), (234, 192, 58), (252, 230, 128)),
    "mouse": ((64, 34, 108), (118, 74, 174), (156, 108, 212), (206, 172, 242)),
}


# ---------------------------------------------------------------------------
# Terrain painters (Ground, Glades, Paths, Water, Bridges, Slot Pads, Rings)
# ---------------------------------------------------------------------------

def paint_ground_texture(
    h: int,
    w: int,
    palette: list[tuple[int, int, int]],
    seed: int,
    periodic: bool = False,
    tuft_prob: float = 0.015,
    flower_prob: float = 0.0,
    frost: bool = False,
) -> np.ndarray:
    """Paint rich multi-tone pixel-art turf/snow ground layer."""
    if periodic:
        n1 = periodic_noise(w, 28.0, seed, octaves=3)
        n2 = periodic_noise(w, 8.0, seed + 17, octaves=2)
    else:
        n1 = smooth_noise(w, h, 34.0, seed, octaves=3)
        n2 = smooth_noise(w, h, 8.0, seed + 17, octaves=2)

    yy, xx = np.mgrid[0:h, 0:w]
    bayer = (((xx & 1) << 1) | (yy & 1)).astype(np.float32) / 4.0 - 0.375
    t = np.clip(0.5 + n1 * 0.34 + n2 * 0.16 + bayer * 0.11, 0.0, 0.999)
    idx = np.floor(t * len(palette)).astype(np.int32)
    pal = np.array(palette, dtype=np.uint8)
    rgb = pal[idx]

    hval = hash01(xx, yy, seed + 53)
    tufts = hval < tuft_prob
    if np.any(tufts):
        ys, xs = np.nonzero(tufts)
        hi = np.clip(idx[ys, xs] + 1, 0, len(palette) - 1)
        lo = np.clip(idx[ys, xs] - 1, 0, len(palette) - 1)
        rgb[ys, xs] = pal[hi]
        ys_b = np.minimum(h - 1, ys + 1)
        rgb[ys_b, xs] = pal[lo]

    if flower_prob > 0:
        fval = hash01(xx, yy, seed + 91)
        fl = fval < flower_prob
        if np.any(fl):
            fys, fxs = np.nonzero(fl)
            if frost:
                cols = np.array([(188, 172, 128), (168, 152, 110)], dtype=np.uint8)
            else:
                cols = np.array(
                    [(244, 236, 178), (248, 246, 236), (236, 198, 112), (222, 186, 228)],
                    dtype=np.uint8,
                )
            ci = (fxs * 7 + fys * 13) % len(cols)
            rgb[fys, fxs] = cols[ci]

    out = np.empty((h, w, 4), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = 255
    return out


def wobbly_mask(h: int, w: int, cx: float, cy: float, r: float, seed: int, amt: float = 0.06) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    th = np.arctan2(yy - cy, xx - cx)
    rng = np.random.default_rng(seed)
    e = sum(rng.uniform(-1, 1) * np.sin(k * th + rng.uniform(0, 6.28)) / k for k in (2, 3, 5, 8))
    return np.hypot(xx - cx, yy - cy) <= r * (1.0 + amt * e)


def line_mask_pil(h: int, w: int, pts: list[tuple[float, float]], radius: float) -> np.ndarray:
    im = Image.new("L", (w, h), 0)
    dr = ImageDraw.Draw(im)
    w_px = max(1, int(round(radius * 2)))
    if len(pts) >= 2:
        dr.line([(float(x), float(y)) for x, y in pts], fill=255, width=w_px)
    r_i = int(round(radius))
    for x, y in pts:
        dr.ellipse((x - r_i, y - r_i, x + r_i, y + r_i), fill=255)
    return np.asarray(im) > 127


def poly_mask_pil(h: int, w: int, pts: list[tuple[float, float]]) -> np.ndarray:
    im = Image.new("L", (w, h), 0)
    ImageDraw.Draw(im).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    return np.asarray(im) > 127


def paint_path(img: np.ndarray, pm: np.ndarray, gm: np.ndarray, pal_dirt: list[tuple[int, int, int]], seed: int, frost: bool = False) -> None:
    """Paint crisp pixel-art woodland dirt trails with pebbles, stepping stones, worn ruts, and dark-earth verge."""
    H, W = img.shape[:2]
    if not np.any(pm):
        return
    dist_in = ndimage.distance_transform_edt(pm)
    n1 = smooth_noise(W, H, 10.0, seed + 11, octaves=2)
    n2 = smooth_noise(W, H, 3.2, seed + 23, octaves=2)
    yy, xx = np.mgrid[0:H, 0:W]
    bayer = (((xx & 1) << 1) | (yy & 1)).astype(np.float32) / 4.0 - 0.375

    center_t = np.clip(dist_in / 5.5, 0.0, 1.0)
    val = np.clip(0.22 + center_t * 0.48 + n1 * 0.16 + n2 * 0.14 + bayer * 0.12, 0.0, 0.999)
    pal = np.array(pal_dirt, dtype=np.uint8)
    idx = np.floor(val * len(pal)).astype(np.int32)
    dirt_rgb = pal[idx]

    verge = ndimage.binary_dilation(pm, iterations=1) & ~pm & ~gm
    if frost:
        verge_top = verge & np.roll(pm, -1, axis=0)
        verge_bot = verge & ~verge_top
        img[verge_top, :3] = (206, 220, 236)
        img[verge_bot, :3] = (86, 100, 122)
    else:
        edge_col = np.clip(pal[0].astype(np.float32) * 0.62, 0, 255).astype(np.uint8)
        edge_break = hash01(xx, yy, seed + 77) > 0.18
        img[verge & edge_break, :3] = edge_col

    img[pm, :3] = dirt_rgb[pm]

    rng = np.random.default_rng(seed + 41)
    ys, xs = np.nonzero(pm & (dist_in > 2.0))
    if len(ys) > 0:
        n_stones = max(12, len(ys) // 135)
        picks = rng.choice(len(ys), size=min(n_stones, len(ys)), replace=False)
        st_hi = (196, 186, 168) if not frost else (194, 202, 214)
        st_md = (156, 146, 130) if not frost else (146, 156, 170)
        st_lo = (96, 86, 72) if not frost else (88, 96, 110)
        for i in picks:
            px, py = int(xs[i]), int(ys[i])
            if 1 <= px < W - 2 and 1 <= py < H - 2:
                img[py, px, :3] = st_hi
                img[py, px + 1, :3] = st_md
                img[py + 1, px, :3] = st_md
                img[py + 1, px + 1, :3] = st_lo
        n_peb = max(20, len(ys) // 48)
        for i in rng.choice(len(ys), size=min(n_peb, len(ys)), replace=False):
            px, py = int(xs[i]), int(ys[i])
            img[py, px, :3] = st_hi if (px + py) % 2 == 0 else pal[0]


def paint_water(
    img: np.ndarray,
    wm: np.ndarray,
    gm: np.ndarray,
    pal_info: dict,
    seed: int,
    is_lake: bool = False,
    frost: bool = False,
) -> None:
    """Paint crisp stepped pixel-art water with outlined banks, quantized depth bands, shore foam, and ripples."""
    H, W = img.shape[:2]
    if not np.any(wm):
        return
    yy, xx = np.mgrid[0:H, 0:W]
    n_bank = smooth_noise(W, H, 6.0, seed + 31, octaves=2)
    n_wave = smooth_noise(W, H, 9.0, seed + 47, octaves=2)
    bayer = (((xx & 1) << 1) | (yy & 1)).astype(np.float32) / 4.0 - 0.375

    bank_outer = ndimage.binary_dilation(wm, iterations=3) & ~wm
    bank_inner = ndimage.binary_dilation(wm, iterations=1) & ~wm
    b_dark, b_light = pal_info["bank"]
    if is_lake:
        beach = ndimage.binary_dilation(wm, iterations=5) & ~wm & ndimage.binary_dilation(gm, iterations=7)
        bank_outer |= beach
    bank_pick = (n_bank + bayer * 0.25) > 0.0
    outer_only = bank_outer & ~bank_inner
    img[outer_only & bank_pick, :3] = b_light
    img[outer_only & ~bank_pick, :3] = b_dark
    rim_col = (54, 72, 98) if frost else (48, 38, 26)
    img[bank_inner, :3] = rim_col

    c_sh = np.array(pal_info["water_shallow"], dtype=np.float32)
    c_md = np.array(pal_info["water_mid"], dtype=np.float32)
    c_dp = np.array(pal_info["water_deep"], dtype=np.float32)
    c_fm = np.array(pal_info["water_foam"], dtype=np.uint8)
    bands = np.array(
        [
            c_sh,
            c_sh * 0.45 + c_md * 0.55,
            c_md,
            c_md * 0.42 + c_dp * 0.58,
            c_dp,
        ],
        dtype=np.uint8,
    )

    depth = ndimage.distance_transform_edt(wm)
    max_d = 42.0 if is_lake else 10.5
    d_norm = np.clip(depth / max_d + n_wave * 0.07 + bayer * 0.09, 0.0, 0.999)
    b_idx = np.floor(d_norm * len(bands)).astype(np.int32)
    w_rgb_u8 = bands[b_idx]
    img[wm, :3] = w_rgb_u8[wm]

    if frost:
        ice_rim = wm & (depth <= 2.4 + n_bank * 0.7)
        img[ice_rim, :3] = (196, 218, 236)
        ice_hi = wm & (depth <= 1.2)
        img[ice_hi, :3] = (224, 238, 248)
    else:
        foam = wm & (depth >= 1.0) & (depth <= 2.1) & ((n_wave + bayer * 0.2) > 0.06)
        img[foam, :3] = c_fm

    rng = np.random.default_rng(seed + 61)
    ys, xs = np.nonzero(wm & (depth > (3.5 if frost else 2.4)))
    if len(ys) > 0:
        count = max(10, len(ys) // (110 if is_lake else 62))
        picks = rng.choice(len(ys), size=min(count, len(ys)), replace=False)
        mid_glint = np.clip(c_sh + 14, 0, 255).astype(np.uint8)
        for i in picks:
            x, y = int(xs[i]), int(ys[i])
            length = int(rng.integers(3, 7 if is_lake else 5))
            for k in range(length):
                if x + k < W and wm[y, x + k] and depth[y, x + k] > 2.0:
                    img[y, x + k, :3] = c_fm if k == 0 else mid_glint

    if is_lake:
        cove_ys, cove_xs = np.nonzero(wm & (depth > 4.5) & (depth < 14.0))
        if len(cove_ys) > 0:
            for i in rng.choice(len(cove_ys), size=min(18, len(cove_ys)), replace=False):
                lx, ly = int(cove_xs[i]), int(cove_ys[i])
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        if dx * dx + dy * dy <= 4 and not (dx > 0 and dy == 0):
                            py, px = ly + dy, lx + dx
                            if 0 <= py < H and 0 <= px < W and wm[py, px]:
                                img[py, px, :3] = (54, 118, 52) if dy < 0 else (38, 86, 42)
                if rng.random() < 0.35 and 0 <= ly - 1 < H and 0 <= lx < W:
                    img[ly - 1, lx, :3] = (246, 208, 224)


def paint_slot_pad(img: np.ndarray, cx: float, cy: float, r: float, seed: int, frost: bool = False) -> None:
    """Paint a medieval leveled flagstone-curbed building foundation pad."""
    H, W = img.shape[:2]
    rx, ry = r, r * 0.64
    x0 = max(0, int(cx - rx - 5))
    x1 = min(W, int(cx + rx + 6))
    y0 = max(0, int(cy - ry - 5))
    y1 = min(H, int(cy + ry + 6))
    if x0 >= x1 or y0 >= y1:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = np.hypot((xx - cx) / rx, (yy - cy) / ry)
    pad = d <= 1.0
    if not np.any(pad):
        return

    rng = np.random.default_rng(seed)
    hval = hash01(xx.astype(np.int32), yy.astype(np.int32), seed + 7)
    if frost:
        base_cols = np.array([(94, 86, 80), (112, 104, 96), (128, 120, 112)], dtype=np.uint8)
        stone_hi, stone_md, stone_lo = (182, 192, 206), (128, 138, 152), (68, 76, 90)
    else:
        base_cols = np.array([(128, 108, 82), (146, 126, 98), (162, 144, 114)], dtype=np.uint8)
        stone_hi, stone_md, stone_lo = (196, 188, 172), (156, 148, 134), (96, 90, 80)

    outer_sh = (d > 1.0) & (d <= 1.20) & ((yy > cy - 1.5) | (xx > cx - 1.5))
    sub = img[y0:y1, x0:x1]
    sub[outer_sh, :3] = (sub[outer_sh, :3].astype(np.float32) * (0.62 if frost else 0.72)).astype(np.uint8)

    c_idx = np.clip(np.floor(hval * 3.0).astype(np.int32), 0, 2)
    inner_rgb = base_cols[c_idx].astype(np.float32)
    recess = pad & (d > 0.72) & ((yy - cy) * 0.7 + (xx - cx) * 0.5 < 0)
    inner_rgb[recess] *= 0.76
    sub[pad, :3] = np.clip(np.round(inner_rgb[pad]), 0, 255).astype(np.uint8)

    n_stones = 12
    a0 = rng.uniform(0, 2 * math.pi / n_stones)
    for k in range(n_stones):
        a = a0 + 2 * math.pi * k / n_stones + rng.uniform(-0.08, 0.08)
        sx = cx + math.cos(a) * (rx - 0.6)
        sy = cy + math.sin(a) * (ry - 0.4)
        srx = rng.uniform(2.0, 2.7)
        sry = rng.uniform(1.4, 1.9)
        sd = np.hypot((xx - sx) / srx, (yy - sy) / sry)
        sm = sd <= 1.0
        if not np.any(sm):
            continue
        hi = sm & ((yy - sy) + (xx - sx) * 0.7 < -0.3)
        lo = sm & ((yy - sy) + (xx - sx) * 0.7 > 0.55)
        sub[sm, :3] = stone_md
        sub[hi, :3] = stone_hi
        sub[lo, :3] = stone_lo


def paint_suit_ring(img: np.ndarray, m: np.ndarray, wm: np.ndarray, g: dict, seed: int) -> None:
    """Paint a refined medieval painted-stone & wildflower suit ring around a clearing."""
    suit = g.get("suit")
    if not suit:
        return
    H, W = img.shape[:2]
    c_dark, c_mid, c_hi, c_spark = SUIT_PALETTES[suit]
    band = m & ~ndimage.binary_erosion(m, iterations=5) & ~wm
    outer_rim = ndimage.binary_dilation(m, iterations=2) & ~m & ~wm
    inner_rim = ndimage.binary_erosion(m, iterations=5) & ~ndimage.binary_erosion(m, iterations=6) & ~wm

    outer_mul = 0.34 if suit == "rabbit" else 0.42
    inner_mul = 0.46 if suit == "rabbit" else 0.58
    img[outer_rim, :3] = (img[outer_rim, :3].astype(np.float32) * outer_mul).astype(np.uint8)
    img[inner_rim, :3] = (img[inner_rim, :3].astype(np.float32) * inner_mul).astype(np.uint8)

    yy, xx = np.mgrid[0:H, 0:W]
    ang = np.arctan2(yy - g["py"], xx - g["px"])
    seam = np.abs(((ang + math.pi) / (2 * math.pi) * 34.0) % 1.0 - 0.5) > 0.43
    lit = (xx - g["px"]) * -0.55 + (yy - g["py"]) * -0.75 > -12.0
    hval = hash01(xx, yy, seed + 201 + g["index"])

    rgb = img[..., :3]
    rgb[band] = c_mid
    rgb[band & lit & (hval > 0.25)] = c_hi
    rgb[band & ~lit & (hval < 0.45)] = c_dark
    rgb[band & seam] = c_dark
    rgb[band & (hval > 0.87)] = c_spark


def paint_footbridge(
    img: np.ndarray,
    cx: float,
    cy: float,
    angle: float,
    length: float = 24.0,
    width: float = 11.0,
) -> None:
    """Paint a pixel-art timber plank footbridge over a stream."""
    H, W = img.shape[:2]
    ca, sa = math.cos(angle), math.sin(angle)
    nx, ny = -sa, ca
    rad = int(math.hypot(length, width) * 0.7) + 4
    x0, x1 = max(0, int(cx - rad)), min(W, int(cx + rad + 1))
    y0, y1 = max(0, int(cy - rad)), min(H, int(cy + rad + 1))
    if x0 >= x1 or y0 >= y1:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    u = (xx - cx) * ca + (yy - cy) * sa
    v = (xx - cx) * nx + (yy - cy) * ny

    deck = (np.abs(u) <= length * 0.5) & (np.abs(v) <= width * 0.5)
    if not np.any(deck):
        return
    sub = img[y0:y1, x0:x1]

    sh = (np.abs(u - 1.5) <= length * 0.52) & (np.abs(v - 2.0) <= width * 0.54) & ~deck
    sub[sh, :3] = (sub[sh, :3].astype(np.float32) * 0.58).astype(np.uint8)

    plank_idx = np.floor((u + length * 0.5) / 3.0).astype(np.int32)
    seam = ((u + length * 0.5) % 3.0) < 0.75
    rail = deck & (np.abs(v) >= width * 0.5 - 1.8)

    plank_hi = np.array((174, 134, 86), dtype=np.uint8)
    plank_md = np.array((144, 106, 64), dtype=np.uint8)
    plank_lo = np.array((96, 68, 40), dtype=np.uint8)
    rail_hi = np.array((124, 88, 52), dtype=np.uint8)
    rail_lo = np.array((72, 48, 28), dtype=np.uint8)

    sub[deck, :3] = np.where((plank_idx % 2 == 0)[..., None], plank_md, plank_hi)[deck]
    sub[deck & seam, :3] = plank_lo
    sub[rail, :3] = np.where((v < 0)[..., None], rail_hi, rail_lo)[rail]

    for su in (-length * 0.44, 0.0, length * 0.44):
        for sv in (-width * 0.46, width * 0.46):
            px = int(round(cx + su * ca + sv * nx))
            py = int(round(cy + su * sa + sv * ny))
            if 1 <= px < W - 1 and 1 <= py < H - 1:
                img[py - 1 : py + 2, px - 1 : px + 2, :3] = (72, 48, 28)
                img[py - 1, px, :3] = (158, 120, 74)


# ---------------------------------------------------------------------------
# Main Map & Seamless Tile Builders
# ---------------------------------------------------------------------------

def build_map(map_id: str = "standard", seed: int = 21) -> tuple[RenderedCanvas, dict]:
    """Paint the full Briarwood map scene (without plaques; `make.py` pastes plaques on top)."""
    import map as mapmod

    R_PX = mapmod.R_PX
    PX_LAYOUT = mapmod.PX_LAYOUT

    d, glades, w, h = mapmod.layout(map_id)
    pal = SEASON_PALETTES.get(map_id, SEASON_PALETTES["standard"])
    frost = map_id == "frost"
    is_lake = bool(d["lake"])
    rng = np.random.default_rng(seed)

    # 1. Forest floor base
    img = paint_ground_texture(h, w, pal["floor"], seed=seed, tuft_prob=0.014, flower_prob=0.0, frost=frost)

    # 2. Glade masks
    gm = np.zeros((h, w), bool)
    masks = []
    for g in glades:
        m = wobbly_mask(h, w, g["px"], g["py"], R_PX, seed + g["index"], amt=0.055)
        masks.append(m)
        gm |= m

    # 3. Path masks (using exact map.curve so mids match!)
    pm = np.zeros((h, w), bool)
    path_segs = []
    mids = []
    for a, b in d["paths"]:
        ga, gb = glades[a], glades[b]
        L = math.hypot(gb["px"] - ga["px"], gb["py"] - ga["py"])
        seg = mapmod.curve(
            (ga["px"], ga["py"]),
            (gb["px"], gb["py"]),
            (1 if (a + b) % 2 else -1) * L * 0.06,
            seed + a * 13 + b,
            wiggle=L * 0.03,
        )
        path_segs.append(seg)
        mids.append([a, b, round(seg[len(seg) // 2][0], 1), round(seg[len(seg) // 2][1], 1)])
        m = line_mask_pil(h, w, seg, 7.2)
        wob = smooth_noise(w, h, 7.0, seed + a * 31 + b, octaves=2)
        dd = ndimage.distance_transform_edt(m)
        pm |= m & (dd > 0.7 + wob * 1.3)

    # 4. Water mask (lake or river, deflecting river cleanly below building slot pads)
    wm = np.zeros((h, w), bool)
    river_pts = []
    if is_lake:
        pts = [(glades[i]["px"], glades[i]["py"]) for i in d["lake"]]
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        ring = sorted(
            ((cx + (x - cx) * 0.92, cy + (y - cy) * 0.92) for x, y in pts),
            key=lambda p: math.atan2(p[1] - cy, p[0] - cx),
        )
        soft = ndimage.gaussian_filter(poly_mask_pil(h, w, ring).astype(np.float32), 16)
        wob = smooth_noise(w, h, 16.0, seed + 7, octaves=3) * 0.065 + smooth_noise(w, h, 6.5, seed + 19, octaves=2) * 0.025
        wm |= (soft + wob > 0.42) & ~ndimage.binary_dilation(gm, iterations=5)
    elif d["rivers"]:
        raw_pts = mapmod.river_line(glades, d["rivers"], w, h, seed)
        slot_all = [pt for g in glades for pt in mapmod.slot_spots(g, g["slots"])]
        nudged = list(raw_pts)
        for _pass in range(3):
            nxt = []
            for x, y in nudged:
                nx, ny = x, y
                for sx, sy in slot_all:
                    dx, dy = nx - sx, ny - sy
                    dist = math.hypot(dx, dy)
                    if dist < 35.0:
                        push = (35.0 - dist) * 0.72
                        ny += push * 0.92
                        nx += (dx / max(1.0, dist)) * push * 0.40
                nxt.append((nx, ny))
            sm = [nxt[0]]
            for i in range(1, len(nxt) - 1):
                sm.append((
                    0.22 * nxt[i - 1][0] + 0.56 * nxt[i][0] + 0.22 * nxt[i + 1][0],
                    0.22 * nxt[i - 1][1] + 0.56 * nxt[i][1] + 0.22 * nxt[i + 1][1],
                ))
            sm.append(nxt[-1])
            nudged = sm
        river_pts = nudged
        wm |= line_mask_pil(h, w, river_pts, 10.0)
        wob = smooth_noise(w, h, 9.0, seed + 5, octaves=2)
        wm = wm & (ndimage.distance_transform_edt(wm) > 0.9 + wob * 1.7)

    # 5. Paint sunlit glades with crisp Bayer-dithered turf transition
    glade_layer = paint_ground_texture(
        h, w, pal["glade"], seed=seed + 101,
        tuft_prob=0.020 if not frost else 0.010,
        flower_prob=0.0035 if not frost else 0.0022,
        frost=frost,
    )
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    gm_dist = ndimage.distance_transform_edt(gm)
    out_dist = ndimage.distance_transform_edt(~gm)
    sdist = np.where(gm, gm_dist, -out_dist)
    edge_n = smooth_noise(w, h, 4.5, seed + 131, octaves=2)
    bayer2 = (((xx.astype(np.int32) & 1) << 1) | (yy.astype(np.int32) & 1)).astype(np.float32) / 4.0
    glade_prob = np.clip((sdist + edge_n * 2.4 + 1.8) / 5.2, 0.0, 1.0)
    use_glade = glade_prob > (bayer2 * 0.85 + 0.075)
    glade_rgb = glade_layer[..., :3].astype(np.float32)
    for g, m in zip(glades, masks):
        rad = np.clip(1.0 - np.hypot(xx - (g["px"] - 14), yy - (g["py"] - 16)) / (R_PX * 1.35), 0.0, 1.0)
        rad_q = np.floor(np.clip(rad + (bayer2 - 0.375) * 0.18, 0.0, 0.999) * 3.0) / 2.0
        boost = 1.0 + (rad_q - 0.45) * (0.09 if not frost else 0.05)
        glade_rgb[m] = np.clip(glade_rgb[m] * boost[m, None], 0, 255)
    img[use_glade, :3] = np.clip(np.round(glade_rgb[use_glade]), 0, 255).astype(np.uint8)
    rim_zone = gm & ~ndimage.binary_erosion(gm, iterations=3) & (bayer2 < 0.65)
    img[rim_zone, :3] = np.clip(np.round(img[rim_zone, :3].astype(np.float32) * (0.91 if not frost else 0.93)), 0, 255).astype(np.uint8)

    # 6. Paths
    gm_inner = ndimage.binary_erosion(gm, iterations=12)
    in_rim = pm & gm & ~gm_inner
    rim_d = ndimage.distance_transform_edt(gm)
    rim_n = smooth_noise(w, h, 4.0, seed + 149, octaves=2)
    path_out = (pm & ~gm) | (in_rim & (rim_d < 8.5 + rim_n * 3.5))
    paint_path(img, path_out, gm, pal["dirt"], seed + 3, frost=frost)

    # 7. Water
    paint_water(img, wm, gm, pal, seed + 5, is_lake=is_lake, frost=frost)

    # 8. Timber footbridges where visible paths outside glades cross a river
    if river_pts:
        slot_all_check = [pt for g in glades for pt in mapmod.slot_spots(g, g["slots"])]
        cross_seen = []
        for seg in path_segs:
            for i in range(len(seg) - 1):
                mx = 0.5 * (seg[i][0] + seg[i + 1][0])
                my = 0.5 * (seg[i][1] + seg[i + 1][1])
                ix, iy = min(w - 1, max(0, int(mx))), min(h - 1, max(0, int(my)))
                if (
                    wm[iy, ix]
                    and path_out[iy, ix]
                    and not gm[iy, ix]
                    and not any(math.hypot(mx - sx, my - sy) < 28.0 for sx, sy in slot_all_check)
                    and not any(math.hypot(mx - ox, my - oy) < 30.0 for ox, oy in cross_seen)
                ):
                    ang = math.atan2(seg[i + 1][1] - seg[i][1], seg[i + 1][0] - seg[i][0])
                    paint_footbridge(img, mx, my, ang, length=24.0, width=10.5)
                    cross_seen.append((mx, my))

    # 9. Suit rings (only on fixed-suit maps like `standard`)
    for g, m in zip(glades, masks):
        if g.get("suit"):
            paint_suit_ring(img, m, wm, g, seed)

    # 10. Building slot pads
    spots = {}
    for g in glades:
        spots[g["index"]] = mapmod.slot_spots(g, g["slots"])
        for k, (sx, sy) in enumerate(spots[g["index"]]):
            paint_slot_pad(img, sx, sy, 14.5, seed + 70 + g["index"] * 5 + k, frost=frost)

    # 11. Compose Handcrafted Nature Assets (Y-sorted with cast shadows & strict lane clearance)
    path_or_water = path_out | wm
    dist_pw = ndimage.distance_transform_edt(~path_or_water)
    dist_water = ndimage.distance_transform_edt(~wm) if np.any(wm) else np.full((h, w), 999.0, np.float32)
    core_lanes = ndimage.binary_dilation(path_or_water, iterations=2) | ndimage.binary_erosion(gm, iterations=3)

    def can_place_tree(x: float, y_foot: float, th: int, tw_est: float | None = None) -> bool:
        xi, yi = min(w - 1, max(0, int(x))), min(h - 1, max(0, int(y_foot)))
        if gm[yi, xi] or path_or_water[yi, xi]:
            return False
        if dist_pw[yi, xi] < 10.0:
            return False
        half_w = int(round((tw_est if tw_est is not None else th * 0.66) * 0.42))
        bx0 = max(0, int(round(x - half_w)))
        bx1 = min(w, int(round(x + half_w + 1)))
        by0 = max(0, int(round(y_foot - th * 0.88)))
        by1 = min(h, int(round(y_foot - 2)))
        if bx0 < bx1 and by0 < by1:
            if np.count_nonzero(core_lanes[by0:by1, bx0:bx1]) > 4:
                return False
        for g in glades:
            dx = x - g["px"]
            dy = y_foot - g["py"]
            extra_y = th * 0.72 if dy > 0 else 5.0
            rx = R_PX + half_w * 0.55 + 4.0
            ry = R_PX + extra_y
            if (dx / rx) ** 2 + (dy / ry) ** 2 < 1.0:
                return False
        return True

    sprites: list[tuple[float, float, np.ndarray, float, float]] = []
    tree_names, tree_weights = zip(*pal["trees"])
    wtree_names, wtree_weights = zip(*pal["water_trees"])
    occupied: list[tuple[float, float, float]] = []

    step = 26
    grid_pts = []
    for gy in range(-18, h + 44, step):
        for gx in range(-18, w + 30, step):
            grid_pts.append((gx + rng.uniform(-step * 0.44, step * 0.44), gy + rng.uniform(-step * 0.44, step * 0.44)))
    rng.shuffle(grid_pts)

    for x, y_foot in grid_pts:
        xi, yi = min(w - 1, max(0, int(x))), min(h - 1, max(0, int(y_foot)))
        is_crag = bool(pal["crags"]) and (rng.random() < pal["crag_prob"])
        if is_crag:
            name = str(rng.choice(pal["crags"]))
            th = int(rng.integers(28, 44)) if name == "old_rock" else int(rng.integers(32, 50))
            tw_est = th * 1.25 if name == "old_rock" else th * 0.9
            if not can_place_tree(x, y_foot, int(th * 0.85), tw_est=tw_est):
                continue
            sep = th * 0.44
            if any(math.hypot(x - ox, y_foot - oy) < max(sep, osep * 0.72) for ox, oy, osep in occupied):
                continue
            sp = get_sprite(name, th, int(rng.integers(0, 6)), bool(rng.integers(0, 2)), map_id, is_rock=True)
            sprites.append((y_foot, x, sp, sp.shape[1] * 0.46, sp.shape[0] * 0.24))
            occupied.append((x, y_foot, sep))
        else:
            near_water = dist_water[yi, xi] < 38.0
            name = str(rng.choice(wtree_names, p=wtree_weights)) if near_water else str(rng.choice(tree_names, p=tree_weights))
            is_old_fol = name.startswith("old_foliage:")
            th = int(rng.integers(36, 54)) if is_old_fol else int(rng.integers(52, 72))
            tw_est = th * 1.15 if is_old_fol else th * 0.66
            if not can_place_tree(x, y_foot, th, tw_est=tw_est):
                th = int(rng.integers(28, 38)) if is_old_fol else int(rng.integers(38, 48))
                tw_est = th * 1.15 if is_old_fol else th * 0.66
                if not can_place_tree(x, y_foot, th, tw_est=tw_est):
                    continue
            sep = th * (0.36 if is_old_fol else 0.30)
            if any(math.hypot(x - ox, y_foot - oy) < max(sep, osep * 0.76) for ox, oy, osep in occupied):
                continue
            sp = get_sprite(name, th, int(rng.integers(0, 6)), bool(rng.integers(0, 2)), map_id, is_rock=False)
            sprites.append((y_foot, x, sp, sp.shape[1] * 0.42, sp.shape[0] * 0.20))
            occupied.append((x, y_foot, sep))

    # Glade perimeter framing
    for g in glades:
        n_rim = 7 if not frost else 5
        for k in range(n_rim):
            a = (2 * math.pi * k / n_rim) + rng.uniform(-0.32, 0.32)
            rad = R_PX + rng.uniform(2.0, 9.0)
            px = g["px"] + math.cos(a) * rad
            py = g["py"] + math.sin(a) * rad
            xi, yi = min(w - 1, max(0, int(px))), min(h - 1, max(0, int(py)))
            if path_or_water[yi, xi] or dist_pw[yi, xi] < 9.0:
                continue
            if math.hypot(px - (g["px"] + PX_LAYOUT["plaque"][0]), py - (g["py"] + PX_LAYOUT["plaque"][1])) < 20:
                continue
            roll = rng.random()
            if roll < 0.34:
                name = str(rng.choice(pal["rocks"]))
                th = int(rng.integers(14, 21))
                sp = get_sprite(name, th, int(rng.integers(0, 6)), bool(rng.integers(0, 2)), map_id, is_rock=True)
                sprites.append((py, px, sp, sp.shape[1] * 0.45, sp.shape[0] * 0.25))
            elif roll < 0.68:
                name = str(rng.choice(pal["flora"]))
                th = int(rng.integers(13, 19))
                sp = get_sprite(name, th, int(rng.integers(0, 3)), bool(rng.integers(0, 2)), map_id, is_rock=False)
                sprites.append((py, px, sp, sp.shape[1] * 0.38, sp.shape[0] * 0.20))
            else:
                name = str(rng.choice(pal["bushes"]))
                th = int(rng.integers(16, 23))
                sp = get_sprite(name, th, int(rng.integers(0, 3)), bool(rng.integers(0, 2)), map_id, is_rock=False)
                sprites.append((py, px, sp, sp.shape[1] * 0.42, sp.shape[0] * 0.22))

    # Understory pockets
    open_floor = ~ndimage.binary_dilation(gm | path_or_water, iterations=6)
    n_under = int(w * h / 4200)
    for _ in range(n_under):
        px = rng.uniform(12, w - 12)
        py = rng.uniform(12, h - 12)
        xi, yi = int(px), int(py)
        if not open_floor[yi, xi]:
            continue
        if any(math.hypot(px - ox, py - oy) < 16.0 for ox, oy, _ in occupied):
            continue
        roll = rng.random()
        if roll < 0.42:
            name = str(rng.choice(pal["bushes"]))
            th = int(rng.integers(18, 26))
            is_r = False
        elif roll < 0.74:
            name = str(rng.choice(pal["flora"]))
            th = int(rng.integers(14, 21))
            is_r = False
        elif roll < 0.90:
            name = str(rng.choice(pal["props"]))
            th = int(rng.integers(14, 22))
            is_r = name.startswith("pebbles")
        else:
            name = str(rng.choice(pal["rocks"]))
            th = int(rng.integers(16, 24))
            is_r = True
        sp = get_sprite(name, th, int(rng.integers(0, 6)), bool(rng.integers(0, 2)), map_id, is_rock=is_r)
        sprites.append((py, px, sp, sp.shape[1] * 0.40, sp.shape[0] * 0.22))

    # Reeds along water shore
    if np.any(wm) and not frost:
        shore = ndimage.binary_dilation(wm, iterations=4) & ~wm & ~gm & ~path_out
        ys_s, xs_s = np.nonzero(shore)
        if len(ys_s) > 0:
            n_reeds = 26 if is_lake else 16
            chosen_reeds = []
            for i in rng.choice(len(ys_s), size=min(n_reeds * 4, len(ys_s)), replace=False):
                rx_, ry_ = float(xs_s[i]), float(ys_s[i])
                if any(math.hypot(rx_ - ox, ry_ - oy) < 18.0 for ox, oy in chosen_reeds):
                    continue
                chosen_reeds.append((rx_, ry_))
                sp = get_sprite("reeds", int(rng.integers(16, 22)), int(rng.integers(0, 3)), bool(rng.integers(0, 2)), map_id)
                sprites.append((ry_, rx_, sp, sp.shape[1] * 0.35, sp.shape[0] * 0.18))
                if len(chosen_reeds) >= n_reeds:
                    break

    # 12. Cast shadows + Y-sorted sprites
    sprites.sort(key=lambda s: s[0])
    non_water = ~wm
    for y_foot, x_c, sp, srx, sry in sprites:
        draw_soft_shadow(
            img,
            x_c + srx * 0.28,
            y_foot + 1.5,
            srx,
            sry,
            strength=0.34 if not frost else 0.28,
            tint=pal["shadow_tint"],
            mask_allow=non_water,
        )
    for y_foot, x_c, sp, _, _ in sprites:
        sh, sw = sp.shape[:2]
        paste_alpha(img, sp, int(round(x_c - sw * 0.5)), int(round(y_foot - sh + 2)))

    # 13. Gentle atmospheric lighting
    dmin = np.full((h, w), 9.0, np.float32)
    for g in glades:
        dmin = np.minimum(dmin, np.hypot(xx - g["px"] + 12.0, yy - g["py"] + 16.0) / (R_PX * 1.65))
    shade = np.clip(1.04 - dmin * (0.09 if not frost else 0.06), 0.87 if not frost else 0.91, 1.05)
    beam = (((xx * 0.78 + yy) % 130.0) < 15.0).astype(np.float32)
    beam_n = smooth_noise(w, h, 24.0, seed + 55, octaves=2)
    beam_boost = np.where((beam > 0) & (beam_n > -0.15), 0.035 if not frost else 0.02, 0.0)
    mult = (shade + beam_boost)[..., None]
    rgb_f = img[..., :3].astype(np.float32) * mult
    if not frost:
        rgb_f[..., 0] *= np.where(shade[..., None] > 0.99, 1.015, 0.99)[..., 0]
        rgb_f[..., 2] *= np.where(shade[..., None] < 0.93, 1.02, 0.995)[..., 0]
    img[..., :3] = np.clip(np.round(rgb_f), 0, 255).astype(np.uint8)

    d["transform"]["suits"] = all(g.get("suit") for g in glades)
    d["transform"]["mids"] = mids
    return RenderedCanvas(img), {"glades": glades, "slots": spots, "w": w, "h": h, "transform": d["transform"]}


def build_woods_tile(map_id: str = "standard", T: int = 320, seed: int = 41) -> RenderedCanvas:
    """Seamless 320x320 woods tile matching the outer woodland of `map_id`."""
    pal = SEASON_PALETTES.get(map_id, SEASON_PALETTES["standard"])
    frost = map_id == "frost"
    rng = np.random.default_rng(seed)
    img = paint_ground_texture(T, T, pal["floor"], seed=seed, periodic=True, tuft_prob=0.014, frost=frost)

    exclude = ("blossom_tree", "sakura_tree", "apple_tree")
    common = [(k, p * (0.75 if k == "autumn_tree" else 1.0)) for k, p in pal["trees"] if k not in exclude]
    names, weights = zip(*common)
    weights = np.array(weights, dtype=np.float64)
    weights /= weights.sum()

    def torus_dist(x1: float, y1: float, x2: float, y2: float) -> float:
        dx = abs(x1 - x2)
        dy = abs(y1 - y2)
        dx = min(dx, T - dx)
        dy = min(dy, T - dy)
        return math.hypot(dx, dy)

    placed: list[tuple[float, float, str, int]] = []
    min_d = 27.0
    for _ in range(1800):
        x = rng.uniform(0, T)
        y_foot = rng.uniform(0, T)
        if any(torus_dist(x, y_foot, ox, oy) < min_d for ox, oy, _, _ in placed):
            continue
        name = str(rng.choice(names, p=weights))
        if sum(1 for ox, oy, on, _ in placed if on == name and torus_dist(x, y_foot, ox, oy) < 62.0) >= 2:
            name = str(rng.choice(names, p=weights))
        th = int(rng.integers(38, 52)) if name.startswith("old_foliage:") else int(rng.integers(52, 66))
        placed.append((x, y_foot, name, th))

    sprites = []
    for x, y_foot, name, th in placed:
        sp = get_sprite(name, th, int(rng.integers(0, 6)), bool(rng.integers(0, 2)), map_id, is_rock=False)
        sprites.append((y_foot, x, sp, sp.shape[1] * 0.42, sp.shape[0] * 0.18))
    for _ in range(16):
        x = rng.uniform(0, T)
        y_foot = rng.uniform(0, T)
        name = str(rng.choice(pal["bushes"] + pal["flora"]))
        th = int(rng.integers(15, 21))
        sp = get_sprite(name, th, int(rng.integers(0, 3)), bool(rng.integers(0, 2)), map_id, is_rock=False)
        sprites.append((y_foot, x, sp, sp.shape[1] * 0.38, sp.shape[0] * 0.20))

    wrapped_items = []
    for y_foot, x, sp, srx, sry in sprites:
        for dy in (-T, 0, T):
            for dx in (-T, 0, T):
                px, py = x + dx, y_foot + dy
                if -80 <= px <= T + 80 and -80 <= py <= T + 100:
                    wrapped_items.append((py, px, sp, srx, sry))

    wrapped_items.sort(key=lambda s: s[0])
    for py, px, sp, srx, sry in wrapped_items:
        draw_soft_shadow(img, px + srx * 0.28, py + 1.5, srx, sry, strength=0.34 if not frost else 0.26, tint=pal["shadow_tint"])
    for py, px, sp, _, _ in wrapped_items:
        sh, sw = sp.shape[:2]
        paste_alpha(img, sp, int(round(px - sw * 0.5)), int(round(py - sh + 2)))

    mult = 0.91 if frost else 0.87
    img[..., :3] = np.clip(np.round(img[..., :3].astype(np.float32) * mult), 0, 255).astype(np.uint8)
    return RenderedCanvas(img)
