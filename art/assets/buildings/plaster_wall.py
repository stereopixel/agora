"""High-detail medieval half-timbered plaster panels and wood-grained timber posts/beams (2x native detail)."""

from __future__ import annotations

import math
import numpy as np

from ._common import PALETTES, paint_wood_grain, rgba_canvas, scale_nearest, set_px

DEFAULT_SIZE = (108, 80)


def _hash(a: int, b: int, seed: int) -> float:
    n = (a * 374761393 + b * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def draw_plaster_panel(w: int = 88, h: int = 68, seed: int = 13) -> np.ndarray:
    """Luminous warm cream stucco panel with proportional feathered 4-sided timber AO (80%+ bright cream!)."""
    img = rgba_canvas(w, h)
    pal = PALETTES["plaster"]

    # Proportional AO margin so narrow panels never get choked by dark borders
    ao_scale = min(1.0, min(w, h) / 24.0)
    t_scale = max(0.45, ao_scale)

    for y in range(h):
        for x in range(w):
            dt = y / (1.35 * t_scale)
            db = (h - 1 - y) / (1.0 * t_scale)
            dl = x / (1.05 * t_scale)
            dr = (w - 1 - x) / (1.05 * t_scale)

            d_min = min(dt, db, dl, dr)
            d_corner = min(
                math.hypot(dt, dl),
                math.hypot(dt, dr),
                math.hypot(db, dl),
                math.hypot(db, dr),
            )

            if y == 0:
                idx = 1
            elif d_min < 1.1 or d_corner < 2.2:
                idx = 2
            elif d_min < 2.5 or d_corner < 4.0:
                idx = 3
            elif d_min < 4.2 or d_corner < 5.8:
                idx = 4
            else:
                # Open luminous warm cream parchment center with very subtle organic stucco mottling
                idx = 5
                # Gentle warm cream gradient toward lower third & subtle weathering near sill
                if y > h * 0.72 and _hash(x // 4, y // 3, seed + 17) < 0.30:
                    idx = 4
                elif (h - 1 - y) <= 5 and _hash(x // 3, y, seed + 31) < 0.28:
                    idx = 3
                elif _hash(x // 5, y // 5, seed + 53) < 0.14:
                    idx = 4

            set_px(img, x, y, pal[max(0, min(5, idx))])

    return img


def draw_timber_post(w: int = 10, h: int = 76, seed: int = 17, tone_shift: int = 0) -> np.ndarray:
    """Vertical structural timber post with fine 1px longitudinal wood grain & smooth bevels."""
    img = rgba_canvas(w, h)
    paint_wood_grain(
        img, 0, 0, w, h,
        orientation="vertical",
        palette="timber",
        seed=seed,
        outline=True,
        end_ao=True,
        tone_shift=tone_shift,
    )
    return img


def draw_timber_beam(w: int = 108, h: int = 12, seed: int = 23, tone_shift: int = 0) -> np.ndarray:
    """Horizontal structural timber beam with fine 1px longitudinal wood grain & smooth bevels."""
    img = rgba_canvas(w, h)
    paint_wood_grain(
        img, 0, 0, w, h,
        orientation="horizontal",
        palette="timber",
        seed=seed,
        outline=True,
        end_ao=True,
        tone_shift=tone_shift,
    )
    return img


def draw(size: float | int | None = None, seed: int = 13) -> np.ndarray:
    from ._common import composite_over

    w, h = DEFAULT_SIZE
    img = rgba_canvas(w, h)
    panel = draw_plaster_panel(w - 20, h - 20, seed=seed)
    composite_over(img, panel, 10, 10)
    composite_over(img, draw_timber_post(10, h, seed=seed + 1), 0, 0)
    composite_over(img, draw_timber_post(10, h, seed=seed + 2), w - 10, 0)
    composite_over(img, draw_timber_beam(w, 10, seed=seed + 3), 0, 0)
    composite_over(img, draw_timber_beam(w, 10, seed=seed + 4), 0, h - 10)
    return scale_nearest(img, size)
