"""Row 3, Asset 1: Pink-Flowering Bush (70x74 native, using shared `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._flora_parts import make_canvas_flora, paint_flowering_bush

DEFAULT_SIZE = (70, 74)

_PINK_MED = make_bush_flower(
    petal_hi=(252, 206, 206),
    petal_mid=(238, 152, 158),
    petal_sh=(198, 102, 118),
    center_hi=(252, 232, 146),
    center_lo=(224, 154, 72),
    kind="med",
)
_PINK_LG = make_bush_flower(
    petal_hi=(252, 206, 206),
    petal_mid=(238, 152, 158),
    petal_sh=(198, 102, 118),
    center_hi=(252, 232, 146),
    center_lo=(224, 154, 72),
    kind="large",
)


def draw(
    size: float | int | None = None,
    seed: int = 301,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)
    paint_flowering_bush(
        rgba,
        s,
        seed,
        cx=35.0,
        mound_cy=57.0,
        mound_rx=29.0,
        mound_ry=14.0,
        boughs=[
            (20.0, 44.0, 14.0, 10.5, seed + 11, -1, 12),
            (50.0, 44.0, 14.0, 10.5, seed + 13, -1, 12),
            (35.0, 46.0, 16.0, 9.5, seed + 17, -1, 14),
            (21.0, 29.0, 13.0, 10.5, seed + 19, 0, 12),
            (49.0, 30.0, 13.0, 10.5, seed + 23, -1, 12),
            (35.0, 31.0, 14.0, 11.0, seed + 29, 0, 14),
            # Twin top-crown lobes forming OG's signature top-center notch!
            (29.0, 16.0, 10.0, 8.5, seed + 31, 1, 10),
            (41.0, 17.0, 10.0, 8.5, seed + 37, 0, 10),
        ],
        backing_blobs=[(35.0, 36.0, 19.0, 15.0, 0), (35.0, 22.0, 12.0, 7.0, 0)],
        ramp_name="leaf_apple",
        outline_name="apple",
        flowers=[
            (28.0, 22.0, _PINK_MED, False),
            (44.0, 24.0, _PINK_MED, True),
            (18.0, 35.0, _PINK_MED, False),
            (51.0, 36.0, _PINK_MED, True),
            (37.0, 42.0, _PINK_MED, False),
        ],
        stem_top_y=45.0,
        stem_base_y=57.0,
        stem_width=3.0,
        ground=ground,
        shadow=shadow,
    )
    return rgba
