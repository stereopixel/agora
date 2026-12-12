"""Row 5, Asset 7: Grand Towering Granite Cliff Crag (67x62 native, using shared `_rock_parts`)."""

from __future__ import annotations

import numpy as np

from ._rock_parts import build_crag_rock

DEFAULT_SIZE = (67, 62)

_SHOULDERS = [
    (32.0, 2.5, 40.0, 8.2, 12.2, 9.2, 1.4, -0.04, 0.36, 0.00, 0.14, False, False, 0.88, 0.56),  # Towering crown crag
    (44.5, 16.5, 45.0, 5.8, 8.2, 6.4, -1.0, -0.16, 0.96, 0.24, -0.12, True, True, 0.44, 0.0),   # Right flank shoulder
    (20.5, 16.0, 42.0, 5.4, 7.6, 6.2, 1.4, 0.22, 0.30, 0.00, 0.04, False, True, 0.62, 0.0),     # Upper-left shoulder
    (13.0, 29.0, 46.5, 4.4, 6.2, 4.8, 0.8, 0.18, 0.34, 0.00, -0.02, True, True, 0.48, 0.0),     # Far-left boulder
    (24.5, 31.0, 51.5, 6.0, 8.0, 6.4, 0.8, 0.06, 0.54, 0.02, 0.08, True, True, 0.78, 0.0),      # Bold front-left block
    (43.5, 35.5, 51.0, 5.2, 6.8, 5.0, -0.6, -0.12, 0.92, 0.18, -0.08, True, True, 0.52, 0.0),   # Front-right block
    (34.5, 43.0, 53.5, 3.8, 5.0, 3.6, 0.4, 0.02, 0.70, 0.08, 0.02, True, True, 0.48, 0.0),      # Center front pebble
]


def draw(size: float | int | None = None, seed: int = 57, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return build_crag_rock(
        DEFAULT_SIZE, size, seed,
        shoulders=_SHOULDERS,
        shadows=[(42.0, 49.0, 18.0, 10.0), (49.0, 44.0, 13.0, 8.0)],
        under_bed=(33.0, 50.0, 20.5, 6.5),
        volume_shade={"pocket": (41.5, 34.0, 5.5, 8.0), "sky_bounce": (49.0, 25.0, 3.2, 5.5), "ground_ao_y": (47.5, 55.0)},
        back_ferns=[
            (16.0, 36.0, 4.5, 30.0, 3.0, 1.1, "warm"),
            (14.5, 40.5, 2.5, 40.0, 3.1, 0.4, "warm"),
            (16.0, 45.0, 5.5, 49.0, 2.8, -0.5, "warm"),
            (48.5, 34.0, 60.0, 28.0, 3.0, 1.1, "cool"),
            (50.0, 38.5, 62.5, 37.5, 3.1, 0.4, "cool"),
            (48.5, 43.5, 59.0, 47.5, 2.9, -0.5, "cool"),
        ],
        fg_ferns=[
            (17.5, 39.5, 7.5, 36.0, 2.5, 0.8, "warm"),
            (18.5, 44.5, 9.5, 49.0, 2.5, -0.5, "warm"),
            (49.5, 39.0, 58.5, 40.5, 2.5, 0.2, "cool"),
            (47.5, 44.0, 55.5, 49.0, 2.5, -0.5, "cool"),
        ],
        crevice_moss=[(29.0, 35.0, 0), (35.5, 40.0, 1), (40.0, 44.5, 1)],
        fg_moss=[(16.5, 49.0, 0), (48.0, 49.5, 0), (31.0, 52.5, 1), (22.0, 52.5, 1)],
        tufts_back=[
            (8.5, 50.0, 3), (14.5, 53.0, 3), (21.5, 55.5, 3), (29.0, 57.0, 3),
            (37.0, 56.8, 3), (44.5, 54.5, 2), (51.5, 51.5, 2),
        ],
        tufts_front=[
            (7.0, 49.0, 4), (12.0, 52.5, 4), (18.5, 55.5, 5), (26.0, 57.5, 5),
            (33.5, 58.8, 5), (41.0, 56.8, 4), (48.5, 53.5, 3), (54.5, 50.5, 3),
        ],
        ground=ground, shadow=shadow,
    )
