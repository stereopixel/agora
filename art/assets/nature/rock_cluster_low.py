"""Row 5, Asset 5: Low Twin-Boulder Cluster (53x44 native, using shared `_rock_parts`)."""

from __future__ import annotations

import numpy as np

from ._rock_parts import build_crag_rock

DEFAULT_SIZE = (53, 44)

_SHOULDERS = [
    (34.5, 6.5, 31.5, 6.2, 8.6, 6.4, -0.6, -0.10, 0.88, 0.18, -0.06, False, False, 0.72, 0.44),  # Taller rear-right rock
    (19.5, 11.0, 34.5, 6.8, 9.6, 6.8, 1.4, 0.16, 0.36, 0.00, 0.12, True, True, 0.78, 0.48),      # Broad sunlit left rock
    (25.5, 20.5, 37.5, 5.4, 7.6, 5.4, 0.6, 0.04, 0.62, 0.04, 0.06, True, True, 0.64, 0.0),       # Front-center facet
    (34.0, 29.0, 37.5, 4.0, 5.2, 3.6, 0.2, -0.04, 0.76, 0.12, 0.02, True, True, 0.50, 0.0),      # Front-right low pebble
]


def draw(size: float | int | None = None, seed: int = 55, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return build_crag_rock(
        DEFAULT_SIZE, size, seed,
        shoulders=_SHOULDERS,
        shadows=[(32.0, 34.5, 14.5, 7.5), (38.0, 31.5, 10.0, 5.5)],
        under_bed=(26.0, 35.5, 16.5, 5.0),
        volume_shade={"pocket": (31.0, 23.0, 4.2, 5.5), "sky_bounce": (39.0, 16.0, 2.8, 4.2), "ground_ao_y": (33.5, 39.0)},
        back_ferns=[
            (13.0, 28.0, 4.5, 25.0, 2.5, 0.8, "warm"),
            (12.5, 31.5, 3.5, 32.0, 2.5, 0.2, "warm"),
            (40.0, 28.5, 48.0, 27.0, 2.5, 0.5, "cool"),
        ],
        fg_moss=[(13.5, 35.0, 1), (39.5, 35.5, 1), (20.0, 38.0, 1)],
        tufts_back=[(7.5, 35.5, 3), (13.5, 38.5, 3), (20.5, 40.2, 3), (28.5, 40.5, 3), (36.0, 38.5, 2), (43.0, 36.0, 2)],
        tufts_front=[(6.0, 34.8, 4), (11.5, 38.0, 4), (18.0, 40.2, 5), (26.0, 41.5, 5), (33.5, 39.8, 4), (40.5, 37.5, 3)],
        ground=ground, shadow=shadow,
    )
