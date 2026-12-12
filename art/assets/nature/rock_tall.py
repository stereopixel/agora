"""Row 5, Asset 1: Tall Conical Boulder (44x41 native, using shared `_rock_parts`)."""

from __future__ import annotations

import numpy as np

from ._rock_parts import build_crag_rock

DEFAULT_SIZE = (44, 41)

_SHOULDERS = [
    (22.0, 3.0, 29.0, 5.2, 9.8, 7.6, 1.5, -0.06, 0.35, 0.00, 0.12, False, False, 0.78, 0.48),  # Main conical peak
    (15.0, 12.0, 31.0, 4.4, 6.8, 5.8, 1.2, 0.25, 0.28, 0.00, 0.04, True, True, 0.56, 0.0),     # Left shoulder
    (29.0, 15.0, 32.0, 4.4, 6.6, 5.6, -0.8, -0.18, 0.94, 0.15, -0.08, True, True, 0.52, 0.0),  # Right steep flank
    (21.5, 20.0, 35.0, 5.0, 7.2, 5.4, 0.8, 0.04, 0.72, 0.05, 0.04, True, True, 0.62, 0.0),     # Front lower facet
    (8.8, 28.5, 34.5, 2.8, 3.8, 2.8, 0.4, 0.08, 0.42, 0.00, 0.04, True, True, 0.45, 0.0),      # Small left pebble
]


def draw(size: float | int | None = None, seed: int = 51, ground: bool = True, shadow: bool = True) -> np.ndarray:
    return build_crag_rock(
        DEFAULT_SIZE, size, seed,
        shoulders=_SHOULDERS,
        shadows=[(27.0, 33.0, 12.0, 7.0), (31.0, 30.0, 9.0, 5.5)],
        under_bed=(21.5, 33.5, 13.5, 4.5),
        volume_shade={"pocket": (28.0, 24.0, 4.0, 5.5), "sky_bounce": (33.0, 19.0, 2.6, 4.0), "ground_ao_y": (31.5, 36.0)},
        back_ferns=[(32.0, 24.0, 38.5, 18.5, 2.4, 1.0, "cool"), (33.5, 27.5, 40.5, 25.0, 2.3, 0.4, "cool")],
        fg_moss=[(12.5, 33.0, 1), (32.5, 33.0, 1)],
        tufts_back=[(8.0, 34.5, 3), (13.0, 36.5, 3), (19.0, 38.0, 3), (25.0, 38.0, 3), (31.0, 36.5, 2), (36.0, 34.5, 2)],
        tufts_front=[(6.5, 34.0, 4), (11.0, 36.5, 4), (16.5, 38.0, 5), (22.5, 39.0, 5), (28.5, 38.0, 4), (34.0, 36.0, 3)],
        ground=ground, shadow=shadow,
    )
