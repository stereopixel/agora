"""Row 5, Asset 2: Small Blocky Granite Cluster (44x38 native, using shared `_rock_parts`)."""

from __future__ import annotations

import numpy as np

from ._rock_parts import build_crag_rock

DEFAULT_SIZE = (44, 38)

_SHOULDERS = [
    (21.5, 4.5, 28.5, 7.4, 9.6, 6.2, 0.6, -0.04, 0.45, 0.00, 0.12, False, False, 0.82, 0.46),  # Main blocky pillar
    (11.5, 19.0, 30.5, 4.2, 5.8, 4.6, 0.8, 0.14, 0.42, 0.00, 0.06, True, True, 0.62, 0.0),     # Left satellite rock
    (33.5, 18.5, 29.5, 4.2, 5.8, 4.4, -0.6, -0.12, 0.92, 0.20, -0.10, True, True, 0.50, 0.0),  # Right rounded rock
    (24.5, 23.5, 32.0, 3.6, 5.0, 3.8, 0.4, 0.02, 0.78, 0.10, 0.02, True, True, 0.55, 0.0),     # Front-right knob
    (16.0, 27.5, 33.0, 2.4, 3.4, 2.5, 0.3, 0.04, 0.50, 0.00, 0.05, True, True, 0.42, 0.0),     # Tiny front pebble
]


def draw(size: float | int | None = None, seed: int = 52, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return build_crag_rock(
        DEFAULT_SIZE, size, seed,
        shoulders=_SHOULDERS,
        shadows=[(26.0, 30.5, 13.0, 6.5), (32.0, 28.0, 9.0, 5.0)],
        under_bed=(21.5, 31.0, 14.5, 4.2),
        volume_shade={"pocket": (28.0, 22.0, 3.8, 5.0), "sky_bounce": (31.0, 14.0, 2.6, 4.0), "ground_ao_y": (29.0, 33.5)},
        fg_moss=[(12.0, 31.5, 1), (31.0, 31.0, 1)],
        tufts_back=[(7.5, 31.5, 3), (13.0, 34.0, 3), (19.5, 35.5, 3), (26.5, 35.0, 2), (33.5, 33.0, 2)],
        tufts_front=[(6.5, 31.0, 4), (11.5, 33.8, 4), (17.5, 35.5, 5), (23.5, 36.2, 4), (30.0, 34.5, 3), (36.0, 32.5, 3)],
        ground=ground, shadow=shadow,
    )
