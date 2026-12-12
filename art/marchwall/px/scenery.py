"""The countryside round the board: a seamless 256 x 256 square of lush meadow dressed with
wrapped `art/assets/nature/` copses, bushes, rocks, and wildflowers — subtly darker, cooler, and
without dark outer outlines so the played tiles and followers read unmistakably as the lit focus
of the table.
"""

from __future__ import annotations

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import numpy as np

from assets_bridge import composite_bottom_center, get_nature_sprite, strip_dark_outline
from ground_tex import _base_meadow

_BG_TREES = ("oak_tree", "forest_tree", "pine_tree", "willow_tree")
_BG_BUSHES = ("bush_leafy", "low_shrub", "fern_wide", "meadow_tuft")
_BG_ROCKS = ("rock_small", "rock_mound_moss", "rock_cluster_low")


def _wrap_composite(dst: np.ndarray, spr: np.ndarray, cx: float, by: float) -> None:
    """Composite `spr` wrapped seamlessly across all 3x3 periodic copies of a T x T tile."""
    T = dst.shape[0]
    sh, sw = spr.shape[:2]
    for dx in (-T, 0, T):
        for dy in (-T, 0, T):
            px, py = cx + dx, by + dy
            if -sw <= px <= T + sw and -sh <= py <= T + sh:
                composite_bottom_center(dst, spr, px, py)


def _mute_for_bg(img: np.ndarray) -> np.ndarray:
    """Calm, slightly cooler/darker atmospheric tone for background scenery: recolors dark outer
    outline pixels to soft shaded woodland green instead of dropping them, keeping silhouettes solid
    with zero harsh outlines competing with playable tiles."""
    out = img.copy()
    a = out[..., 3] > 0
    if a.any():
        luma = 0.299 * out[..., 0] + 0.587 * out[..., 1] + 0.114 * out[..., 2]
        dark = a & (luma < 56.0)
        out[dark, :3] = (44, 78, 48)
    rgb = out[..., :3].astype(np.float32)
    rgb = rgb * 0.72 + np.array([18.0, 28.0, 24.0], dtype=np.float32) * 0.28
    out[..., :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
    return out


def draw(T: int = 256, seed: int = 7) -> np.ndarray:
    """Render seamless T x T countryside background (RGBA uint8)."""
    bg = _base_meadow(T).copy()
    # Calm atmospheric tint on the background meadow
    rgb = bg[..., :3].astype(np.float32)
    bg[..., :3] = np.clip(np.round(rgb * 0.72 + np.array([18.0, 30.0, 26.0], dtype=np.float32) * 0.28), 0, 255).astype(np.uint8)

    rng = np.random.default_rng(seed)
    items: list[tuple[float, float, str, int, int, bool]] = []

    # 4 natural woodland copses
    for _ in range(4):
        cx, cy = float(rng.uniform(0, T)), float(rng.uniform(0, T))
        for _ in range(int(rng.integers(3, 6))):
            x = (cx + float(rng.normal(0, 18))) % T
            y = (cy + float(rng.normal(0, 12))) % T
            name = _BG_TREES[int(rng.integers(0, len(_BG_TREES)))]
            h = int(rng.integers(22, 32))
            items.append((y, x, name, h, int(rng.integers(0, 3)), bool(rng.random() < 0.5)))

    # Scattered bushes, ferns, and mossy rocks
    for _ in range(16):
        x, y = float(rng.uniform(0, T)), float(rng.uniform(0, T))
        if rng.random() < 0.72:
            name = _BG_BUSHES[int(rng.integers(0, len(_BG_BUSHES)))]
            h = int(rng.integers(11, 17))
        else:
            name = _BG_ROCKS[int(rng.integers(0, len(_BG_ROCKS)))]
            h = int(rng.integers(10, 15))
        items.append((y, x, name, h, int(rng.integers(0, 3)), bool(rng.random() < 0.5)))

    # Paint back-to-front by wrapped y
    for y, x, name, h, var, flip in sorted(items, key=lambda it: it[0]):
        spr = _mute_for_bg(get_nature_sprite(name, height=h, variant=var, flip=flip))
        _wrap_composite(bg, spr, x, y)

    return bg
