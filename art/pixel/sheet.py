"""Contact sheets: sprites laid out on a background at an integer zoom, for review."""
import numpy as np

from canvas import paste, up
from color import hx


def sheet(images, zoom=6, pad=4, bg="#3a4a2c", cols=None):
    """images: list of RGBA arrays. One row (or `cols` per row), bottoms aligned."""
    cols = cols or len(images)
    rows = [images[i : i + cols] for i in range(0, len(images), cols)]
    W = max(sum(im.shape[1] for im in r) + pad * (len(r) + 1) for r in rows)
    H = sum(max(im.shape[0] for im in r) + pad for r in rows) + pad
    out = np.zeros((H, W, 4), np.uint8)
    out[..., :3] = hx(bg)
    out[..., 3] = 255
    y = pad
    for r in rows:
        rh = max(im.shape[0] for im in r)
        x = pad
        for im in r:
            paste(out, im, x, y + rh - im.shape[0])
            x += im.shape[1] + pad
        y += rh + pad
    return up(out, zoom)
