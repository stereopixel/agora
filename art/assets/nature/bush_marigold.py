"""Row 3, Asset 6: Orange Marigold Bush (64x70 native, using shared `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._flora_parts import make_canvas_flora, paint_flowering_bush

DEFAULT_SIZE = (64, 70)

_MARIGOLD_LG = make_bush_flower(
    petal_hi=(252, 194, 62),
    petal_mid=(240, 130, 42),
    petal_sh=(194, 76, 32),
    center_hi=(254, 228, 116),
    center_lo=(164, 58, 28),
    kind="large",
)
_MARIGOLD_MED = make_bush_flower(
    petal_hi=(252, 194, 62),
    petal_mid=(240, 130, 42),
    petal_sh=(194, 76, 32),
    center_hi=(254, 228, 116),
    center_lo=(164, 58, 28),
    kind="med",
)
_MARIGOLD_SM = make_bush_flower(
    petal_hi=(252, 194, 62),
    petal_mid=(240, 130, 42),
    petal_sh=(194, 76, 32),
    center_hi=(254, 228, 116),
    center_lo=(164, 58, 28),
    kind="small",
)


def draw(
    size: float | int | None = None,
    seed: int = 306,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)
    paint_flowering_bush(
        rgba,
        s,
        seed,
        cx=32.0,
        mound_cy=54.0,
        mound_rx=26.5,
        mound_ry=13.0,
        boughs=[
            (18.0, 42.0, 13.0, 9.5, seed + 11, -1, 12),
            (46.0, 42.0, 13.0, 9.5, seed + 13, -1, 12),
            (32.0, 44.0, 14.5, 9.5, seed + 17, -1, 14),
            (20.0, 29.0, 12.5, 10.0, seed + 19, 0, 12),
            (44.0, 29.0, 12.5, 10.0, seed + 23, -1, 12),
            (32.0, 28.0, 14.0, 10.5, seed + 29, 0, 14),
            # Squat asymmetric multi-lobed top (NOT a tall Christmas cone!)
            (27.0, 18.0, 10.0, 8.0, seed + 31, 1, 10),
            (37.0, 18.0, 10.0, 8.0, seed + 37, 0, 10),
        ],
        backing_blobs=[(32.0, 34.0, 17.5, 14.0, 0), (32.0, 22.0, 12.0, 7.0, 0)],
        ramp_name="leaf_apple",
        outline_name="apple",
        flowers=[
            # Marigolds breaking the top & side silhouette edges!
            (32.0, 12.0, _MARIGOLD_MED, False),
            (22.0, 17.0, _MARIGOLD_MED, False),
            (14.0, 27.0, _MARIGOLD_MED, True),
            (34.0, 24.0, _MARIGOLD_LG, False),
            (47.0, 25.0, _MARIGOLD_MED, True),
            (19.0, 37.0, _MARIGOLD_LG, False),
            (37.0, 39.0, _MARIGOLD_LG, True),
            (49.0, 35.0, _MARIGOLD_MED, False),
            (31.0, 48.0, _MARIGOLD_SM, False),
        ],
        stem_top_y=43.0,
        stem_base_y=54.0,
        stem_width=2.8,
        ground=ground,
        shadow=shadow,
    )
    return rgba
