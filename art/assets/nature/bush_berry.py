"""Row 3, Asset 5: Compact Golden-Berry Shrub (58x60 native, using shared `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._flora_parts import make_canvas_flora, paint_flowering_bush

DEFAULT_SIZE = (58, 60)

_GOLD_BLOOM = make_bush_flower(
    petal_hi=(252, 214, 78),
    petal_mid=(238, 162, 52),
    petal_sh=(198, 106, 38),
    center_hi=(254, 238, 142),
    center_lo=(186, 86, 34),
    kind="med",
)
_GOLD_SM = make_bush_flower(
    petal_hi=(252, 214, 78),
    petal_mid=(238, 162, 52),
    petal_sh=(198, 106, 38),
    center_hi=(254, 238, 142),
    center_lo=(186, 86, 34),
    kind="small",
)


def draw(
    size: float | int | None = None,
    seed: int = 305,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)
    paint_flowering_bush(
        rgba,
        s,
        seed,
        cx=29.0,
        mound_cy=46.0,
        mound_rx=24.0,
        mound_ry=12.0,
        boughs=[
            (17.0, 34.0, 11.0, 8.5, seed + 11, -1, 10),
            (41.0, 33.0, 11.0, 8.5, seed + 13, -1, 10),
            (29.0, 31.0, 12.5, 8.5, seed + 17, 0, 12),
            (22.0, 21.0, 10.5, 8.0, seed + 19, 0, 10),
            (36.0, 22.0, 10.5, 8.0, seed + 23, -1, 10),
            (29.0, 15.0, 9.5, 7.0, seed + 29, 1, 10),
        ],
        backing_blobs=[(29.0, 26.0, 14.0, 10.5, 0)],
        ramp_name="leaf_apple",
        outline_name="apple",
        flowers=[
            (37.0, 23.0, _GOLD_BLOOM, False),
            (25.0, 28.0, _GOLD_BLOOM, True),
            (18.0, 34.0, _GOLD_SM, False),
            (38.0, 34.0, _GOLD_SM, True),
        ],
        stem_top_y=32.0,
        stem_base_y=46.0,
        stem_width=2.8,
        ground=ground,
        shadow=shadow,
    )
    return rgba
