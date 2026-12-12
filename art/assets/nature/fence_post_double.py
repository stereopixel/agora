"""Row 6, Asset 8: Double Wooden Fence Post (56x56 native, using shared `paint_wooden_fence`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_wooden_fence

DEFAULT_SIZE = (56, 56)


def draw(size: float | int | None = None, seed: int = 608, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_wooden_fence(
        rgba,
        posts=[
            (37.5, 42.0, 11.0, 5.4),  # Rear-right taller post
            (21.5, 48.0, 21.0, 5.2),  # Front-left post
        ],
        rails=[((23.0, 34.0), (36.0, 27.0), 2.8)],
        sprouts=[(41.5, 23.0, 49.0, 28.0)],
        s=s,
        seed=seed,
        ground=ground,
        shadow=shadow,
    )
    return rgba
