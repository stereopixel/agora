"""Row 5, Asset 4: Tall Granite Monolith Cluster (59x55 native, using shared `_rock_parts`)."""

from __future__ import annotations

import numpy as np

from ._rock_parts import build_crag_rock

DEFAULT_SIZE = (59, 55)

_SHOULDERS = [
    (25.0, 3.0, 38.5, 7.8, 10.6, 7.6, 1.2, -0.04, 0.36, 0.00, 0.12, False, False, 0.86, 0.54),  # Towering flat-top monolith
    (37.5, 11.5, 39.5, 5.4, 7.6, 6.2, -0.6, -0.14, 0.92, 0.20, -0.10, False, True, 0.54, 0.0),  # Rear-right pillar
    (16.0, 18.5, 40.5, 4.6, 6.6, 5.4, 1.0, 0.16, 0.32, 0.00, 0.02, True, True, 0.52, 0.0),      # Lower-left shoulder
    (34.5, 24.5, 47.0, 5.8, 7.6, 5.8, -0.4, -0.10, 0.86, 0.10, 0.04, True, True, 0.80, 0.0),    # Bold front-right boulder
    (26.5, 38.5, 48.0, 3.8, 5.0, 3.6, 0.4, 0.02, 0.68, 0.08, 0.04, True, True, 0.50, 0.0),      # Front pebble
]


def draw(size: float | int | None = None, seed: int = 54, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return build_crag_rock(
        DEFAULT_SIZE, size, seed,
        shoulders=_SHOULDERS,
        shadows=[(36.0, 44.0, 15.5, 8.5), (43.0, 40.0, 11.0, 6.5)],
        under_bed=(28.5, 45.0, 18.0, 5.6),
        volume_shade={"pocket": (33.5, 29.0, 4.5, 6.5), "sky_bounce": (41.0, 19.0, 3.0, 4.8), "ground_ao_y": (42.5, 49.0)},
        back_ferns=[
            (15.5, 31.5, 5.5, 26.5, 2.8, 1.1, "warm"),
            (14.5, 35.5, 3.5, 35.0, 2.9, 0.4, "warm"),
            (15.5, 39.5, 5.5, 43.0, 2.7, -0.5, "warm"),
            (42.0, 28.5, 52.5, 24.0, 2.8, 1.0, "cool"),
            (43.5, 33.5, 55.0, 32.5, 2.9, 0.3, "cool"),
            (42.5, 38.5, 52.0, 42.0, 2.7, -0.5, "cool"),
        ],
        fg_ferns=[
            (17.5, 35.0, 9.0, 32.0, 2.4, 0.7, "warm"),
            (18.5, 39.0, 10.5, 43.0, 2.4, -0.4, "warm"),
            (42.0, 34.5, 50.5, 35.5, 2.5, 0.2, "cool"),
        ],
        crevice_moss=[(24.5, 32.0, 1), (31.0, 36.0, 1)],
        fg_moss=[(16.5, 43.5, 0), (42.5, 44.0, 0), (22.5, 47.0, 1)],
        tufts_back=[(8.0, 44.5, 3), (14.5, 47.5, 3), (22.0, 50.0, 3), (30.5, 51.0, 3), (38.5, 49.0, 2), (46.0, 46.0, 2)],
        tufts_front=[(6.5, 43.5, 4), (12.0, 47.0, 4), (19.0, 49.5, 5), (27.5, 51.8, 5), (36.0, 50.0, 4), (44.0, 47.0, 3)],
        ground=ground, shadow=shadow,
    )
