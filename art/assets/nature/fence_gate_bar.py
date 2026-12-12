"""Row 6, Asset 9: Wooden Fence Gate Bar (57x59 native, using shared `paint_wooden_fence`)."""

from __future__ import annotations

import numpy as np

from ._wood_parts import make_canvas_prop, paint_wooden_fence

DEFAULT_SIZE = (57, 59)


def draw(size: float | int | None = None, seed: int = 609, ground: bool = True, shadow: bool = True) -> np.ndarray:
    rgba, w, h, s = make_canvas_prop(size, DEFAULT_SIZE)
    paint_wooden_fence(
        rgba,
        posts=[
            (42.5, 45.0, 10.0, 5.6),  # Rear-right tall post
            (17.5, 51.0, 22.0, 5.2),  # Front-left post (wider gate span!)
        ],
        rails=[((20.0, 35.0), (40.5, 24.5), 2.6)],
        sprouts=[(46.5, 25.0, 53.0, 31.0), (14.5, 36.0, 10.5, 34.0)],
        s=s,
        seed=seed,
        ground=ground,
        shadow=shadow,
    )
    return rgba
