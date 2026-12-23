"""Marchwall's followers in every seat colour, from the clean kit.

The kit's followers wear flat neutral grey cloth; that cloth (low saturation,
mid lightness) takes the seat colour, keeping the painting's light and shade, while skin, wood and
leather keep theirs. Seat colours are read from `web/src/app.css` (`--seat-N`), so the sprites
follow the design tokens.

    python3 art/kit/followers_marchwall.py
"""

from __future__ import annotations

import pathlib
import re
import sys

import numpy as np
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("marchwall")  # this skin's (`--skin <id>`)
CLEAN, OUT = PATHS.clean, PATHS.web / "followers"
# The figure for each job (`FIGURE` in `games/marchwall/px.ts`): a traveller on a road, a farmer in a
# field, a monk at a priory, a knight in a town. Pixels wide; a standing one is about 20 board units.
WIDTH = {"follower": 128, "farmer": 168, "monk": 128, "knight": 144}
# Grey things that aren't cloth, as the part of the picture (width, height) from its top left corner
# they stand in.
NOT_CLOTH = {("steampunk", "follower"): (0.24, 1), ("storybook", "knight"): (0.24, 0.42)}  # spanner, sword


def seat_colours() -> list[np.ndarray]:
    css = (ROOT / "web/src/app.css").read_text()
    found = dict(re.findall(r"--seat-(\d):\s*#([0-9a-fA-F]{6})", css))
    return [np.array([int(found[str(i)][j : j + 2], 16) for j in (0, 2, 4)], np.float32) / 255 for i in range(8)]


def cloth(img: np.ndarray) -> np.ndarray:
    """How much each pixel is the grey cloth (0..1)."""
    rgb = img[..., :3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-3)
    m = np.clip((0.16 - sat) / 0.08, 0, 1) * np.clip((mx - 0.22) / 0.1, 0, 1) * np.clip((0.93 - mx) / 0.08, 0, 1)
    m = ndimage.median_filter(m * img[..., 3], 3)
    return ndimage.gaussian_filter(m, 0.8)


def tint(img: np.ndarray, m: np.ndarray, colour: np.ndarray) -> np.ndarray:
    light = img[..., :3].mean(-1, keepdims=True)
    # a seat colour is shown as it is where the cloth has its usual lightness
    col = np.clip(colour * (light / kit.tune("cloth_light", 0.52)) ** 1.05, 0, 1)
    out = img.copy()
    out[..., :3] = img[..., :3] * (1 - m[..., None]) + col * m[..., None]
    return out


def main() -> None:
    seats = seat_colours()
    for name, w in WIDTH.items():
        img = kit.load(CLEAN / f"{name}.png")
        img = kit.resize(img, w, round(img.shape[0] * w / img.shape[1]))
        m = cloth(img)
        nw, nh = NOT_CLOTH.get((kit.skin(), name), (0, 0))
        m[: round(m.shape[0] * nh), : round(w * nw)] = 0
        for i, c in enumerate(seats):
            kit.save(tint(img, m, c), OUT / f"{name}.seat-{i}.webp", quality=90)
    print("followers:", len(seats), "seats")


if __name__ == "__main__":
    main()
