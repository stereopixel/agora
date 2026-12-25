"""Where the bird stands in each painting: the top of its head and the foot of its body, as shares of
the picture's height. The table places a painting by them (`fit-card.ts`), so a card's name and words
lie clear of the bird whatever its shape. Found by what stands out from the soft setting; the ones that
gets wrong (white birds on pale water, a bird against bark) were measured by eye."""

from __future__ import annotations

import numpy as np
from scipy import ndimage as nd

N = 280
#: By eye, by set.
BY_EYE = {
    "storybook": {
        "arctic-tern": (0.29, 0.66), "avocet": (0.18, 0.55), "black-headed-gull": (0.2, 0.66),
        "eider": (0.27, 0.7), "great-black-backed-gull": (0.16, 0.66), "hoopoe": (0.1, 0.72),
        "little-egret": (0.13, 0.7), "nightjar": (0.26, 0.72), "white-stork": (0.08, 0.6),
        "fieldfare": (0.16, 0.72), "house-martin": (0.23, 0.72), "nuthatch": (0.19, 0.65),
        "tawny-owl": (0.15, 0.72), "white-tailed-eagle": (0.09, 0.7), "cormorant": (0.14, 0.72),
        "fulmar": (0.25, 0.72), "song-thrush": (0.24, 0.72), "water-rail": (0.27, 0.72),
        "capercaillie": (0.16, 0.72), "tree-sparrow": (0.26, 0.72), "waxwing": (0.11, 0.72),
        "whooper-swan": (0.2, 0.72), "ringed-plover": (0.26, 0.66), "mute-swan": (0.19, 0.72),
        "spoonbill": (0.13, 0.7), "bearded-tit": (0.155, 0.72), "red-backed-shrike": (0.155, 0.7),
        "smew": (0.28, 0.72), "sandwich-tern": (0.25, 0.72),
    }
}  # fmt: skip
#: Feet and tails may lie under the words.
LOWEST = 0.72


def edges(a: np.ndarray) -> np.ndarray:
    soft = [nd.gaussian_filter(a[..., c], 1.0) for c in range(3)]
    return sum(np.hypot(nd.sobel(s, 0), nd.sobel(s, 1)) for s in soft)


def place(img: np.ndarray, slug: str, skin: str) -> tuple[float, float]:
    """`img`: the square painting at `N` x `N`, 0-1."""
    if slug in BY_EYE.get(skin, {}):
        return BY_EYE[skin][slug]
    a = img[..., :3].astype(np.float32)
    # how far each point is from the setting, as its row shows it at the two sides
    side = np.concatenate([a[:, 4:26], a[:, -26:-4]], 1)
    away = np.abs(a - np.median(side, 1)[:, None]).sum(-1) / (0.25 + 3 * side.std(1).mean(-1)[:, None])
    y, x = np.mgrid[0:N, 0:N] / N
    middle = np.exp(-(((x - 0.5) / 0.34) ** 4)) * np.exp(-(((y - 0.43) / 0.36) ** 4))
    s = (nd.gaussian_filter(edges(a), 2.5) * 0.9 + nd.gaussian_filter(away, 2) * 0.6) * middle
    solid = nd.binary_opening(nd.binary_closing(s > np.percentile(s, 99) * 0.36, iterations=4), iterations=2)
    lab, n = nd.label(solid)
    if not n:
        return 0.14, 0.64
    bird = int(np.argmax(nd.sum(middle * solid, lab, range(1, n + 1)))) + 1
    ys = np.where(lab == bird)[0]
    return round(ys.min() / N, 3), round(min(LOWEST, max(ys.max() / N, ys.min() / N + 0.35)), 3)
