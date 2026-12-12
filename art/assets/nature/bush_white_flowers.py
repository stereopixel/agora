"""Row 3, Asset 2: White-Flowering Bush (68x72 native, using shared `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._flora_parts import make_canvas_flora, paint_flowering_bush

DEFAULT_SIZE = (68, 72)

_WHITE_LG = make_bush_flower(
    petal_hi=(254, 250, 242),
    petal_mid=(242, 236, 218),
    petal_sh=(208, 202, 182),
    center_hi=(248, 202, 68),
    center_lo=(214, 146, 44),
    notch=(54, 82, 46),
    kind="large",
)
_WHITE_MED = make_bush_flower(
    petal_hi=(254, 250, 242),
    petal_mid=(242, 236, 218),
    petal_sh=(208, 202, 182),
    center_hi=(248, 202, 68),
    center_lo=(214, 146, 44),
    notch=(54, 82, 46),
    kind="med",
)


def draw(
    size: float | int | None = None,
    seed: int = 302,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)
    paint_flowering_bush(
        rgba,
        s,
        seed,
        cx=34.0,
        mound_cy=56.0,
        mound_rx=28.0,
        mound_ry=13.5,
        boughs=[
            (20.0, 44.0, 13.5, 10.0, seed + 11, -1, 12),
            (48.0, 43.0, 13.5, 10.0, seed + 13, -1, 12),
            (34.0, 45.0, 15.0, 9.5, seed + 17, -1, 14),
            (22.0, 30.0, 13.0, 10.5, seed + 19, 0, 12),
            (46.0, 30.0, 13.0, 10.5, seed + 23, 0, 12),
            (34.0, 29.0, 15.0, 11.0, seed + 29, 1, 14),
            # Squat wider top shoulders (NOT a Christmas-tree cone!)
            (27.0, 18.0, 11.0, 8.5, seed + 31, 1, 10),
            (41.0, 18.0, 11.0, 8.5, seed + 37, 0, 10),
        ],
        backing_blobs=[(34.0, 35.0, 18.0, 14.5, 0), (34.0, 22.0, 13.0, 7.5, 0)],
        ramp_name="leaf_blossom",
        outline_name="blossom",
        flowers=[
            # Upper-rim blossoms breaking the top silhouette!
            (26.0, 13.0, _WHITE_MED, False),
            (41.0, 13.0, _WHITE_MED, True),
            (17.0, 23.0, _WHITE_MED, False),
            (51.0, 23.0, _WHITE_MED, True),
            (33.0, 25.0, _WHITE_MED, False),
            (16.0, 34.0, _WHITE_MED, False),
            (46.0, 38.0, _WHITE_MED, True),
            (27.0, 41.0, _WHITE_MED, False),
        ],
        stem_top_y=45.0,
        stem_base_y=56.0,
        stem_width=2.8,
        ground=ground,
        shadow=shadow,
    )
    return rgba
