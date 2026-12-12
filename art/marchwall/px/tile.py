"""One Marchwall tile in pixel art, seen in 3/4: seamless periodic ground from above, and what
stands on it (limestone walls, timber-framed houses, the priory, thatched hamlets, and rich
`art/assets/nature/` trees, bushes, rocks, and flora) rising over the tile to its north.

The tile's ground is an S x S square at the bottom of the image; HEAD rows above it hold what rises
past the tile's north edge. The board draws tiles north to south, so a tile covers the one behind.

The join contract (geometry.py) makes edges meet:
- a town side is town corner to corner; its wall starts at the corners;
- a road meets its edge in the middle at a fixed width;
- everything else on an edge is meadow;
- every ground texture is periodic with period S in board orientation (zero seam across any edge);
- nothing standing crosses east, west, or south edges.
"""

from __future__ import annotations

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import numpy as np
from scipy import ndimage

from assets_bridge import (
    apply_cast_shadow,
    composite_bottom_center,
    get_nature_sprite,
    line_mask,
    periodic_noise,
    poly_mask,
    rect_mask,
)
import church
import ground_tex
import hamlet
import town as towns

SHAPES = os.path.join(HERE, "..", "..", "..", "web", "src", "lib", "games", "marchwall", "shapes.json")

# Curated `art/assets/nature/` pools for temperate medieval meadow dressing (proper miniature scale)
_TREES = ("oak_tree", "forest_tree", "pine_tree", "autumn_tree", "apple_tree", "blossom_tree", "willow_tree")
_BUSHES = ("bush_leafy", "bush_pink_flowers", "bush_white_flowers", "bush_berry", "bush_daisy", "bush_marigold", "low_shrub")
_FLORA_ROCKS = (
    "rock_small",
    "rock_tall",
    "rock_mound_moss",
    "rock_cluster_low",
    "pebbles_cluster",
    "tree_stump",
    "fallen_log",
    "clover_patch",
    "wildflowers_mixed",
    "lavender_tuft",
    "meadow_tuft",
)


def shapes():
    with open(SHAPES) as f:
        return json.load(f)


def turn(p, rot):
    """geometry.ts turnPoint: a point of the unturned 100-unit tile, turned `rot` quarters clockwise."""
    x, y = p
    for _ in range(rot % 4):
        x, y = 100 - y, x
    return (x, y)


def turned(shape, rot):
    t = lambda line: [turn(p, rot) for p in line]
    return {
        "towns": [t(l) for l in shape["towns"]],
        "walls": [t(l) for l in shape["walls"]],
        "roads": [t(l) for l in shape["roads"]],
        "village": shape["village"],
        "priory": shape["priory"],
        "banner": turn(shape["banner"], rot) if shape["banner"] else None,
    }


class Tile:
    def __init__(self, S: int):
        self.S = S
        self.k = S / 100.0
        self.HEAD = round(S * 0.5)
        self.H = S + self.HEAD

    def P(self, p):
        return (p[0] * self.k, self.HEAD + p[1] * self.k)

    def line(self, pts):
        return [self.P(p) for p in pts]


class Scene:
    """What stands on the tile, painted back to front by the y of its base into an RGBA buffer."""

    def __init__(self, T: Tile):
        self.T = T
        self.items = []

    def add(self, y: float, fn) -> None:
        self.items.append((float(y), len(self.items), fn))

    def paint(self, dst: np.ndarray) -> None:
        for _, _, fn in sorted(self.items):
            fn(dst)


def meadow_dressing(T: Tile, scene: Scene, sh: dict, blocked: np.ndarray, seed: int) -> None:
    """Populate open meadow with rich `art/assets/nature/` trees, flowering bushes, rocks, stumps,
    and wildflowers, strictly clear of roads, towns, follower spots, and tile side edges."""
    k = T.k
    S = T.S
    rng = np.random.default_rng(seed + 99)
    placed: list[tuple[float, float]] = []

    for _ in range(55):
        kind = rng.random()
        if kind < 0.34:
            name = _TREES[int(rng.integers(0, len(_TREES)))]
            h_px = max(18, int(round(rng.uniform(16.5, 21.5) * k)))
            edge_x = 13.0
        elif kind < 0.72:
            name = _BUSHES[int(rng.integers(0, len(_BUSHES)))]
            h_px = max(10, int(round(rng.uniform(8.0, 11.5) * k)))
            edge_x = 9.0
        else:
            name = _FLORA_ROCKS[int(rng.integers(0, len(_FLORA_ROCKS)))]
            h_px = max(8, int(round(rng.uniform(6.5, 9.8) * k)))
            edge_x = 8.0

        x = float(rng.uniform(edge_x, 100.0 - edge_x))
        y = float(rng.uniform(11.0, 93.0))
        px, py = T.P((x, y))
        iy = int(np.clip(py, 0, T.H - 1))
        ix = int(np.clip(px, 0, S - 1))
        if blocked[iy, ix]:
            continue
        if any(math.hypot(x - sx, y - sy) < 13.5 for sx, sy in sh["spots"]):
            continue
        if any(math.hypot(x - a, y - b) < 14.5 for a, b in placed):
            continue

        variant = int(rng.integers(0, 3))
        flip = bool(rng.random() < 0.5)
        spr = get_nature_sprite(name, height=h_px, variant=variant, flip=flip)
        half_w = spr.shape[1] / 2.0
        if px - half_w < 2.0 or px + half_w > S - 2.0:
            continue

        placed.append((x, y))
        scene.add(py, lambda dst, spr=spr, px=px, py=py: composite_bottom_center(dst, spr, px, py + 1.0, clip_x=(1, S - 1)))
        if len(placed) >= 5:
            break


def gates(sh: dict) -> list[tuple[tuple[float, float], str]]:
    """Where roads cross a town wall: `((wx, wy), facing)`, `facing` ('N'|'S'|'E'|'W') pointing
    toward the tile edge the road comes in from, so the gatehouse opens onto the road."""
    out = []
    on_edge = lambda p: min(p[0], p[1], 100 - p[0], 100 - p[1]) <= 0.5
    for road in sh["roads"]:
        ends = [p for p in (road[0], road[-1]) if on_edge(p)] or [road[0]]
        for line in sh["walls"]:
            best = min(((math.hypot(rx - wx, ry - wy), (wx, wy)) for rx, ry in road for wx, wy in line), default=None)
            if best and best[0] < 3.0:
                wx, wy = best[1]
                rx0, ry0 = min(ends, key=lambda p: math.hypot(p[0] - wx, p[1] - wy))
                dx, dy = rx0 - wx, ry0 - wy
                facing = ("W" if dx < 0 else "E") if abs(dx) > abs(dy) else ("N" if dy < 0 else "S")
                out.append(((wx, wy), facing))
    return out


def seed_of(layout: str, rot: int) -> int:
    return (sum(map(ord, layout)) * 7 + rot) % 9973


def fixed(T: Tile, scene: Scene, sh: dict, seed: int):
    """Add all fixed standing landmarks (walls, gates, towers, banner tower, priory, hamlet) into
    `scene`; returns `(town_full_mask, wall_px_mask, avoid_boxes)` in full `(T.H, T.S)` coordinates."""
    town = np.zeros((T.H, T.S), dtype=bool)
    for poly in sh["towns"]:
        town |= poly_mask(T.S, T.H, T.line(poly))
    town[: T.HEAD, :] = False

    wall_px = np.zeros_like(town)
    gate_pts = gates(sh)
    for line in sh["walls"]:
        wall_px |= line_mask(T.S, T.H, T.line(line), 1.0)
        line_set = [tuple(p) for p in line]
        towns.wall_run(T, scene, line, seed, [(g, f) for g, f in gate_pts if g in line_set])

    avoid = []
    if sh["banner"]:
        bx, by = T.P(sh["banner"])
        by = min(by + 8.0 * T.k, T.HEAD + T.S - 2.0)
        scene.add(by, lambda dst, bx=bx, by=by: towns.banner_tower(dst, T, bx, by, seed))
        r = 9.5 * T.k
        avoid.append((bx - r, by - r, bx + r, by + r))
    if sh["priory"]:
        church.priory(T, scene, seed)
    if sh["village"]:
        hamlet.hamlet(T, scene, sh, seed)
    return town, wall_px, avoid


def draw(layout: str, rot: int = 0, S: int = 160, shape=None) -> np.ndarray:
    """Composite RGBA of one layout at one turn: S x S ground at the bottom, HEAD rows above."""
    ground_px, up = layers(layout, rot, S, shape)
    out = up.copy()
    rows = out[-S:]
    bare = rows[..., 3] == 0
    rows[bare] = ground_px[bare]
    return out


_LAST: dict = {}


def layers(layout: str, rot: int = 0, S: int = 160, shape=None) -> tuple[np.ndarray, np.ndarray]:
    """`(ground, standing)` of one layout at one turn: `S x S` ground with cast shadows, and
    `(S + HEAD) x S` standing layer with ground rows at the bottom."""
    key = (layout, rot, S)
    if key not in _LAST:
        _LAST.clear()
        _LAST[key] = _layers(layout, rot, S, shape)
    return _LAST[key]


def _layers(layout: str, rot: int, S: int, shape) -> tuple[np.ndarray, np.ndarray]:
    from stands import stands  # noqa: E402

    sh = turned(shape or shapes()[layout], rot)
    T = Tile(S)
    seed = seed_of(layout, rot)

    st = stands(layout, rot, S, shape)
    sh["spots"] = [p for k in ("towns", "roads", "fields") for p in st[k]] + (
        [st["priory"]] if st["priory"] else []
    )

    ground_rgba, _town_g = ground_tex.paint_ground(T, sh, seed)
    scene = Scene(T)
    town, wall_px, avoid = fixed(T, scene, sh, seed)

    for p in st["towns"]:
        x, y = T.P(p)
        avoid.append((x - 8.5 * T.k, y - 5.5 * T.k, x + 8.5 * T.k, y + 26.0 * T.k))
    towns.town_houses(T, scene, town, wall_px, seed, avoid)

    road = np.zeros_like(town)
    for line in sh["roads"]:
        road |= line_mask(T.S, T.H, T.line(line), 9.5 * T.k)
    blocked = ndimage.binary_dilation(town | wall_px, iterations=int(6.5 * T.k)) | road
    if sh["priory"]:
        blocked |= rect_mask(T.S, T.H, *T.P((8, 18)), *T.P((92, 72)))
    if sh["village"]:
        blocked[:] = True
    meadow_dressing(T, scene, sh, blocked, seed)

    standing = np.zeros((T.H, S, 4), dtype=np.uint8)
    scene.paint(standing)

    # Project soft directional cast shadows down-right onto the ground layer
    apply_cast_shadow(
        ground_rgba,
        standing[..., 3],
        head=T.HEAD,
        dx=max(2, round(2.3 * T.k)),
        dy=max(1, round(1.1 * T.k)),
        strength=0.28,
        tint=(26, 22, 34),
    )

    return np.ascontiguousarray(ground_rgba), np.ascontiguousarray(standing)
