"""Shared isometric diamond ground-tile renderer for Rows 8–11 (32 tiles)."""

from __future__ import annotations

import numpy as np

from .._common import PALETTES, resolve_scale

DEFAULT_SIZE = (38, 26)


def draw_ground_tile(
    size: float | int | None = None,
    seed: int = 100,
    dirt: float = 0.0,
    pebbles: int = 0,
    flowers: str | None = None,
    flower_count: int = 0,
    flowers2: str | None = None,
    tone_shift: float = 0.0,
) -> np.ndarray:
    """Render an organic, jagged-edge isometric diamond ground tile (no harsh outline)."""
    w, h, s = resolve_scale(DEFAULT_SIZE, size)
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w, 4), np.uint8)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    cx, cy = (w - 1) * 0.5, (h - 1) * 0.5
    rx, ry = w * 0.45, h * 0.44
    dx = np.abs(xx - cx) / max(1.0, rx)
    dy = np.abs(yy - cy) / max(1.0, ry)
    diamond = dx + dy

    # Organic jagged tufted grass perimeter without stray floating pixels
    edge_jit = rng.uniform(-0.07, 0.08, (h, w))
    mask = (diamond + edge_jit) <= 1.00

    gpal = PALETTES["grass"]
    dpal = PALETTES["dirt"]
    rpal = PALETTES["rock"]

    # Smooth organic 2D blobby noise for natural meadow/dirt patches
    p1, p2 = rng.uniform(0, 6.28, 2)
    n1 = np.sin(xx * 0.24 / max(0.3, s) + p1) * np.cos(yy * 0.32 / max(0.3, s) + p2)
    n2 = np.cos((xx - yy * 0.7) * 0.30 / max(0.3, s) + p2)

    ys, xs = np.nonzero(mask)
    for y, x in zip(ys, xs):
        d_edge = diamond[y, x]
        # Darker rim along outer lower edge, brighter warm interior
        lit = 0.62 + 0.14 * n1[y, x] + 0.08 * n2[y, x] + tone_shift + rng.uniform(-0.12, 0.12)
        if d_edge > 0.78:
            lit -= 0.28 * ((d_edge - 0.78) / 0.24)
        idx = int(np.clip(round(lit * (len(gpal) - 1)), 0, len(gpal) - 1))
        out[y, x, :3] = gpal[idx]
        out[y, x, 3] = 255

        # Optional dirt / worn earth patch in the interior
        if dirt > 0.0 and d_edge < 0.76:
            dv = 0.55 - d_edge * 0.65 + 0.30 * n1[y, x] + 0.18 * n2[y, x] + rng.uniform(-0.10, 0.10)
            if dv > (1.0 - dirt):
                d_lit = 0.52 + 0.20 * n2[y, x] + rng.uniform(-0.12, 0.12)
                didx = int(np.clip(round(d_lit * (len(dpal) - 1)), 0, len(dpal) - 1))
                out[y, x, :3] = dpal[didx]

    # Small grass tufts
    for _ in range(max(4, int(7 * s))):
        tx = int(round(cx + rng.uniform(-rx * 0.55, rx * 0.55)))
        ty = int(round(cy + rng.uniform(-ry * 0.45, ry * 0.45)))
        if 1 <= tx < w - 1 and 1 <= ty < h - 1 and out[ty, tx, 3] > 0:
            out[ty, tx, :3] = gpal[1]
            out[ty - 1, tx, :3] = gpal[4]

    # Optional tiny grey pebbles
    for _ in range(pebbles):
        px = int(round(cx + rng.uniform(-rx * 0.42, rx * 0.42)))
        py = int(round(cy + rng.uniform(-ry * 0.38, ry * 0.38)))
        if 1 <= px < w - 2 and 1 <= py < h - 2:
            out[py, px, :3] = rpal[5]
            out[py, px + 1, :3] = rpal[3]
            out[py + 1, px, :3] = rpal[2]
            out[py + 1, px + 1, :3] = rpal[1]

    # Optional tiny wildflower speckles
    if flowers and flower_count > 0:
        fpal = PALETTES[flowers]
        fpal2 = PALETTES[flowers2] if flowers2 else fpal
        for i in range(flower_count):
            fx = int(round(cx + rng.uniform(-rx * 0.48, rx * 0.48)))
            fy = int(round(cy + rng.uniform(-ry * 0.42, ry * 0.42)))
            p = fpal if (i % 2 == 0) else fpal2
            if 1 <= fx < w - 2 and 1 <= fy < h - 2 and out[fy, fx, 3] > 0:
                out[fy, fx, :3] = p[-1]
                out[fy, fx + 1, :3] = p[-2]
                if rng.random() < 0.6:
                    out[fy + 1, fx, :3] = p[-2]
    return out
