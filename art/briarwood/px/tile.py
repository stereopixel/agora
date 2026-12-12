"""A seamless tile of deep woods: what fills the stage round the painted map, so the woods run to every
edge. Trees, bushes and shadows that cross an edge are painted again on the opposite side, so the
tile repeats without a seam. Shaded like the map's far woods (map.py: away from any clearing).
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "pixel"))
sys.path.insert(0, HERE)

import numpy as np

from canvas import Canvas
from nature import canopy, grass, ground_shadow
from map import RAMPS, SEASONS


def wrapped(cv, x, y, r, fn):
    """Paint `fn` at (x, y) and at its copies one tile over, so what crosses an edge comes back."""
    T = cv.w
    for dx in (-T, 0, T):
        for dy in (-T, 0, T):
            px, py = x + dx, y + dy
            if -r <= px <= T + r and -r <= py <= T + r:
                cv.local(px, py, r, fn)


def draw(map_id="standard", T=320, seed=41):
    """Render the seamless woods tile using the handcrafted nature-asset v2 renderer."""
    import terrain

    return terrain.build_woods_tile(map_id=map_id, T=T, seed=seed)


if __name__ == "__main__":
    from canvas import save, up

    img = draw().render()
    save(sys.argv[1], up(np.tile(img, (2, 2, 1)), int(sys.argv[2]) if len(sys.argv) > 2 else 1))
