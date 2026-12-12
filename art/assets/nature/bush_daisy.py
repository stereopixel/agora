"""Row 3, Asset 4: Compact Daisy Bush (66x62 native, using shared `_flora_parts` & `_botanicals`)."""

from __future__ import annotations

import numpy as np

from ._botanicals import make_bush_flower
from ._flora_parts import make_canvas_flora, paint_flowering_bush

DEFAULT_SIZE = (66, 62)

_DAISY_LG = make_bush_flower(
    petal_hi=(254, 250, 240),
    petal_mid=(242, 238, 222),
    petal_sh=(206, 206, 188),
    center_hi=(246, 202, 74),
    center_lo=(196, 134, 46),
    kind="large",
)
_DAISY_MED = make_bush_flower(
    petal_hi=(254, 250, 240),
    petal_mid=(242, 238, 222),
    petal_sh=(206, 206, 188),
    center_hi=(246, 202, 74),
    center_lo=(196, 134, 46),
    kind="med",
)


def draw(
    size: float | int | None = None,
    seed: int = 304,
    ground: bool = True,
    shadow: bool = True,
) -> np.ndarray:
    rgba, w, h, s = make_canvas_flora(size, DEFAULT_SIZE)
    paint_flowering_bush(
        rgba,
        s,
        seed,
        cx=33.0,
        mound_cy=46.0,
        mound_rx=27.0,
        mound_ry=13.0,
        boughs=[
            (18.0, 36.0, 13.0, 9.5, seed + 11, -1, 12),
            (48.0, 36.0, 13.0, 9.5, seed + 13, -1, 12),
            (33.0, 37.0, 15.0, 9.5, seed + 17, -1, 14),
            (23.0, 24.0, 12.5, 9.5, seed + 19, 0, 12),
            (43.0, 24.0, 12.5, 9.5, seed + 23, 0, 12),
            (33.0, 17.0, 11.5, 7.5, seed + 29, 1, 12),
        ],
        backing_blobs=[(33.0, 30.0, 18.0, 12.5, 0), (33.0, 20.0, 11.0, 6.5, 0)],
        ramp_name="leaf_apple",
        outline_name="apple",
        flowers=[
            (33.0, 13.0, _DAISY_MED, False),
            (45.0, 19.0, _DAISY_MED, True),
            (26.0, 25.0, _DAISY_LG, False),
            (44.0, 32.0, _DAISY_LG, True),
            (19.0, 35.0, _DAISY_MED, False),
        ],
        stem_top_y=36.0,
        stem_base_y=47.0,
        stem_width=2.8,
        ground=ground,
        shadow=shadow,
    )
    return rgba
