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
    season = SEASONS[map_id]
    cv = Canvas(T, T, {**RAMPS, **season["ramps"]})
    grass(cv, cv.rect(0, 0, T, T), seed, ramp="floor", tufts=0.05, flowers=0.0003, base=np.full((T, T), 0.3, np.float32), patch=0.8)
    rr = np.random.default_rng(seed)
    trees = []
    # a loose grid with jitter: even cover, no clumps or holes, and every tree whole across the seams
    n = 9
    for i in range(n):
        for j in range(n):
            x = (i + 0.5 + rr.uniform(-0.35, 0.35)) * T / n
            y = (j + 0.5 + rr.uniform(-0.35, 0.35)) * T / n
            r = rr.uniform(22, 34)
            # only the map's common trees: a rare colour would show where the tile repeats
            kinds, weights = season["trees"]
            common = [(k, p) for k, p in zip(kinds, weights) if k not in ("autumn", "gold_leaf")]
            kind = rr.choice([k for k, _ in common], p=np.array([p for _, p in common]) / sum(p for _, p in common))
            trees.append((x, y, r, kind))
    trees.sort(key=lambda t: t[1])
    for x, y, r, _ in trees:
        wrapped(cv, x + r * 0.45, y + r * 0.55, r * 1.3, lambda s, lx, ly, r=r: ground_shadow(s, lx, ly, r * 1.05, r * 0.8, by=-2.2))
    for i, (x, y, r, kind) in enumerate(trees):
        tone = rr.uniform(-0.8, 0.3)
        wrapped(cv, x, y - r * 0.2, r * 1.5, lambda s, lx, ly, r=r, kind=kind, i=i, tone=tone: canopy(s, lx, ly, r, r * 0.88, seed + 300 + i, ramp=kind, sparkle=0.6, leaf=2.6, tone=tone))
    # the map's far woods are shaded down (no clearing's light reaches them); the frost's snow less so
    cv.shift(np.ones((T, T), bool), -0.3 if map_id == "frost" else -0.55, dither=0.9)
    return cv


if __name__ == "__main__":
    from canvas import save, up

    img = draw().render()
    save(sys.argv[1], up(np.tile(img, (2, 2, 1)), int(sys.argv[2]) if len(sys.argv) > 2 else 1))
