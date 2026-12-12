"""Row 5, Asset 3: Sloped Granite Ledge Cliff (55x52 native, using shared `_rock_parts`)."""

from __future__ import annotations

import numpy as np

from ._rock_parts import build_crag_rock

DEFAULT_SIZE = (55, 52)

_SHOULDERS = [
    (32.0, 3.2, 36.5, 7.2, 10.6, 8.2, 0.8, -0.10, 0.58, 0.00, 0.12, False, False, 0.85, 0.52),  # High upper-right peak
    (22.5, 12.5, 41.5, 7.2, 9.8, 7.6, 1.4, 0.14, 0.36, 0.00, 0.08, False, True, 0.82, 0.58),    # Sloped front-left face
    (39.0, 16.5, 40.5, 5.4, 7.6, 5.8, -0.8, -0.16, 0.96, 0.25, -0.12, True, True, 0.48, 0.0),   # Steep right flank
    (29.0, 22.0, 44.5, 6.4, 8.6, 6.2, 0.4, 0.02, 0.72, 0.08, 0.02, True, True, 0.70, 0.0),      # Front central wall
    (35.0, 36.5, 45.5, 3.4, 4.6, 3.4, 0.4, 0.02, 0.70, 0.08, 0.04, True, True, 0.48, 0.0),      # Small front-right pebble
]


def draw(size: float | int | None = None, seed: int = 53, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return build_crag_rock(
        DEFAULT_SIZE, size, seed,
        shoulders=_SHOULDERS,
        shadows=[(34.0, 42.0, 14.5, 8.0), (40.0, 38.0, 10.5, 6.0)],
        under_bed=(27.5, 43.0, 16.5, 5.2),
        volume_shade={"pocket": (35.5, 30.0, 4.8, 6.8), "sky_bounce": (42.0, 22.0, 3.0, 5.0), "ground_ao_y": (40.0, 46.5)},
        back_ferns=[
            (15.5, 33.5, 5.0, 29.0, 2.8, 1.0, "warm"),
            (15.0, 37.0, 3.5, 36.5, 2.9, 0.4, "warm"),
            (16.5, 40.0, 6.5, 43.5, 2.6, -0.5, "warm"),
            (41.0, 36.0, 50.0, 34.5, 2.6, 0.5, "cool"),
            (39.5, 39.5, 48.0, 42.5, 2.5, -0.5, "cool"),
        ],
        fg_ferns=[
            (16.5, 36.5, 7.5, 34.0, 2.4, 0.7, "warm"),
            (17.5, 39.5, 9.0, 43.0, 2.4, -0.4, "warm"),
        ],
        fg_moss=[(16.0, 42.5, 0), (41.0, 43.0, 1), (22.0, 45.0, 1)],
        tufts_back=[(8.5, 43.5, 3), (14.5, 46.0, 3), (21.5, 47.8, 3), (29.0, 48.5, 3), (36.5, 47.0, 2), (43.5, 44.5, 2)],
        tufts_front=[(7.0, 42.5, 4), (12.5, 45.5, 4), (19.0, 47.8, 5), (26.5, 49.2, 5), (34.0, 48.0, 4), (41.0, 45.5, 3)],
        ground=ground, shadow=shadow,
    )
