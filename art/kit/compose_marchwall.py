"""Marchwall's tiles, composed from the clean kit (`art/kit/clean/marchwall/<skin>/`).

Each layout in each of its four turns becomes two images, the same frame `TileArt` draws:
- `<id>-<rot>.webp`, the ground, seen from above: grass, town paving, roads mapped along their
  centre lines, the village square. It covers the tile's square exactly.
- `<id>-<rot>-up.webp`, what stands on it, in the 3/4 view the kit is drawn in: houses, walls,
  trees, sorted back to front. It is half a tile taller, reaching over the tile to the north.

Where everything goes comes from `web/src/lib/games/marchwall/shapes.json` (the engine's tile
shapes), turned as `geometry.ts` turns them, so roads and walls meet the next tile exactly.
Placement is seeded by layout and turn and decided on a fixed grid in tile units, never on the
output's pixels: a tile is the same at any size, and a build is repeatable. Tiles build in
parallel, one process per core.

    python3 art/kit/compose_marchwall.py <out dir> [layout id...] [--px 512]
"""

from __future__ import annotations

import json
import math
import pathlib
import sys
import zlib
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
import kit  # noqa: E402

PATHS = kit.paths("marchwall")  # this skin's (`--skin <id>`)
CLEAN = PATHS.clean
SHAPES = json.loads((ROOT / "web/src/lib/games/marchwall/shapes.json").read_text())
GUIDES = HERE / "guides"
FRAME = 100.0
PLACE_K = 2  # pixels per tile unit of the grid placement is decided on (the same at any output size)

# How wide each standing asset is, in tile units (a tile is 100 across).
WIDTH = {
    "house-town": 22,
    "cottage": 22,
    "inn": 30,
    "tree-oak": 24,
    "tree-birch": 15,
    "tree-pine-pair": 18,
    "tree-apple": 18,
    "tree-willow": 21,
    "well": 11,
    "market-stall": 16,
    "barrels": 8,
    "cart": 12,
    "hay-cart": 14,
    "signpost": 6,
    "bush-a": 9,
    "bush-b": 9,
    "flowers": 7,
    "rock": 8,
    "standing-stone": 6,
    "log": 10,
    "haystack": 9,
    "sheep-a": 7,
    "sheep-b": 7,
    "priory-church": 40,
    "priory-garden": 24,
    "banner-tower": 21,
    # the tower on every corner where a wall ends: one painting, stamped on each, wide enough to
    # cover the wall's square-cut end (a skin painting thick walls widens it, `corner_tower_w`)
    "corner-tower": kit.tune("corner_tower_w", 11.5),
}
WALL_THICK = 4.5  # as the guides draw it
# how far from a wall's line nothing may stand: half its thickness as painted (a style that
# paints walls thicker than the guides says so in `kit.SKIN_TUNING`, `wall_thick`)
WALL_CLEAR = kit.tune("wall_thick", WALL_THICK) / 2
# A skin whose houses stand taller (chimneys, steam) spaces them further apart, so towns don't
# read as one block; a skin whose apple-tree slot is a showpiece (Steampunk's clockwork tree)
# uses it less often. 1 keeps the default placement exactly.
HOUSE_GAP = kit.tune("house_gap", 1.0)
SHOWPIECE_TREE = kit.tune("apple_tree_share", 1.0)
TOWER_R = 5.5  # wall towers, and gatehouses' towers (6.5), as the guides draw them
GATE_R = 6.5
# What a tree or bush never covers, besides roads and squares.
BUILDINGS = {"cottage-a", "cottage-b", "cottage-c", "inn", "well", "priory-church", "priory-garden"}
TOWN_PROPS = ["market-stall", "cart", "well"]
MEADOW_EXTRAS = [
    "bush-a",
    "bush-b",
    "flowers",
    "rock",
    "standing-stone",
    "log",
    "haystack",
    "sheep-a",
    "sheep-b",
    "hay-cart",
]
# thin poles that would vanish at board size: (from x, to x, down to y, as fractions of the
# sprite) and how many times wider to draw them
POLES = {"banner-tower": (0.375, 0.42, 0.233, 2.8)}
ROAD_HALF = 7.5
ROAD_FEATHER = 2.2
GRASS_SPAN = 80  # tile units one grass texture covers


def turn(p, rot):
    x, y = p
    return [(x, y), (FRAME - y, x), (FRAME - x, FRAME - y), (y, FRAME - x)][rot % 4]


def wall_key(line) -> str:
    """What tells walls apart: both ends and the middle, rounded (ends in either order). The
    guides name each painted wall by it, and the composer finds a tile's wall by it."""
    a, b = sorted([tuple(round(v) for v in line[0]), tuple(round(v) for v in line[-1])])
    m = tuple(round(v) for v in line[len(line) // 2])
    return f"{a}-{b}-{m}"


class Kit:
    def __init__(self):
        self.index = json.loads((CLEAN / "kit.json").read_text())
        self.cache: dict = {}
        self.walls = {
            g["key"]: wid
            for wid, g in json.loads((GUIDES / "walls.json").read_text()).items()
        }

    def img(self, id_):
        if id_ not in self.cache:
            img = kit.grade(kit.load(CLEAN / f"{id_}.png"), id_)
            if id_ in POLES:
                img = thicken_pole(img, *POLES[id_])
            self.cache[id_] = img
        return self.cache[id_]

    def sprite(self, id_, width_px, flip=False):
        """`id_` scaled to `width_px` wide, with its foot point; `flip` mirrors it."""
        # keyed by the width drawn, and everything below follows from that width alone: a key
        # coarser than the width would hand later callers the first caller's size, which depends
        # on the order jobs reach a worker, and a rebuild would differ
        w = max(1, round(width_px))
        key = (id_, w, flip)
        if key not in self.cache:
            src = self.img(id_)
            s = w / src.shape[1]
            h = max(1, round(src.shape[0] * s))
            fx, fy = self.index[id_]["foot"]
            img = kit.resize(src, w, h)
            if flip:
                img, fx = img[:, ::-1].copy(), src.shape[1] - fx
            self.cache[key] = (img, (fx * s, fy * s))
        return self.cache[key]


def thicken_pole(img, x0f, x1f, y1f, factor):
    """Widen the pole standing in columns x0f..x1f above y1f, about its own middle, so it still
    reads when the sprite is shrunk to the board. Only the pole's own dark wood is widened."""
    img = img.copy()
    h, w = img.shape[:2]
    x0, x1, y1 = int(x0f * w), int(x1f * w), int(y1f * h)
    for y in range(y1):
        row = img[y, x0:x1]
        lum = row[:, :3] @ np.array([0.3, 0.59, 0.11], np.float32)
        wood = (row[:, 3] > 0.5) & (lum < 0.55) & (row[:, 2] < row[:, 0] + 0.02)
        xs = np.flatnonzero(wood)
        if len(xs) < 2:
            continue
        c, half = (xs[0] + xs[-1]) / 2, (xs[-1] - xs[0] + 1) / 2
        src = row.copy()
        for x in range(int(c - half * factor), int(c + half * factor) + 1):
            if 0 <= x < x1 - x0 and src[x, 3] < 0.5 or 0 <= x < x1 - x0 and not wood[x]:
                sx = int(round(c + (x - c) / factor))
                if 0 <= sx < x1 - x0 and wood[sx]:
                    img[y, x0 + x] = src[sx]
    return img


def crossings(wall, roads):
    """Where `roads` cross the (dense) `wall`: [(arc length along the wall, point, wall direction,
    road direction)]."""
    arc = np.r_[0, np.cumsum(np.hypot(*np.diff(wall, axis=0).T))]
    out = []
    for road in roads:
        road = np.asarray(road, float)
        for q, q2 in zip(road, road[1:]):
            sv = q2 - q
            for i in range(len(wall) - 1):
                p, r = wall[i], wall[i + 1] - wall[i]
                den = r[0] * sv[1] - r[1] * sv[0]
                if abs(den) < 1e-9:
                    continue
                qp = q - p
                u = (qp[0] * sv[1] - qp[1] * sv[0]) / den
                v = (qp[0] * r[1] - qp[1] * r[0]) / den
                if 0 <= u <= 1 and 0 <= v < 1:
                    out.append(
                        (
                            arc[i] + u * (arc[i + 1] - arc[i]),
                            p + u * r,
                            r,
                            sv / max(np.hypot(*sv), 1e-9),
                        )
                    )
    return out


def poly_mask(rings, T, ss=3):
    """Anti-aliased even-odd fill of `rings` (tile units) at T px."""
    im = Image.new("L", (T * ss, T * ss), 0)
    d = ImageDraw.Draw(im)
    k = T * ss / FRAME
    for r in rings:
        layer = Image.new("L", im.size, 0)
        ImageDraw.Draw(layer).polygon([(x * k, y * k) for x, y in r], fill=255)
        im = Image.fromarray(np.bitwise_xor(np.asarray(im), np.asarray(layer)))
    return np.asarray(im.resize((T, T), Image.Resampling.BOX), np.float32) / 255.0


def tile_tex(tex, T, span):
    """`tex` (square) tiled over a T-px square so one copy spans `span` tile units."""
    n = max(8, round(T * span / FRAME))
    small = kit.resize(
        np.dstack([tex[..., :3], np.ones(tex.shape[:2], np.float32)]), n, n
    )[..., :3]
    reps = math.ceil(T / n) + 1
    return np.tile(small, (reps, reps, 1))[:T, :T]


def densify(line, step=0.5):
    pts = [np.array(line[0], float)]
    for a, b in zip(line, line[1:]):
        a, b = np.array(a, float), np.array(b, float)
        n = max(1, int(np.linalg.norm(b - a) / step))
        for i in range(1, n + 1):
            pts.append(a + (b - a) * i / n)
    return np.array(pts)


def road_layer(lines, tex, T, rng):
    """Roads drawn along their centre lines: the road texture's cross-section runs across each
    road and its length along it, with a soft, slightly ragged verge."""
    k = T / FRAME
    yy, xx = np.mgrid[0:T, 0:T].astype(np.float32)
    P = np.stack([(xx + 0.5) / k, (yy + 0.5) / k], -1).reshape(-1, 2)
    best_d = np.full(len(P), 1e9, np.float32)
    best_u = np.zeros(len(P), np.float32)
    best_v = np.zeros(len(P), np.float32)
    for line in lines:
        pts = densify(line)
        seg = np.diff(pts, axis=0)
        arc = np.concatenate([[0], np.cumsum(np.linalg.norm(seg, axis=1))])
        tan = np.vstack([seg, seg[-1:]])
        tan /= np.linalg.norm(tan, axis=1, keepdims=True)
        d, i = cKDTree(pts).query(P)
        side = np.sign(
            (P[:, 0] - pts[i, 0]) * tan[i, 1] - (P[:, 1] - pts[i, 1]) * tan[i, 0]
        )
        # a point past a road's open end is no part of it (roads end at a tile's edge or centre)
        closer = d < best_d
        best_d = np.where(closer, d, best_d)
        best_u = np.where(closer, side * d, best_u)
        best_v = np.where(closer, arc[i], best_v)
    best_d = best_d.reshape(T, T)
    noise = (
        ndimage.gaussian_filter(rng.standard_normal((T, T)).astype(np.float32), T / 90)
        * kit.tune("road_rag", 18)
    )
    edge = ROAD_HALF + noise
    alpha = np.clip((edge - best_d) / ROAD_FEATHER + 0.5, 0, 1)
    # sample: across = the texture's middle 70%, along = one texture per 60 units
    th, tw = tex.shape[:2]
    u = (best_u.reshape(T, T) / (ROAD_HALF * 2) * 0.7 + 0.5) * (tw - 1)
    v = (best_v.reshape(T, T) / 60.0 % 1.0) * (th - 1)
    rgb = np.dstack(
        [
            ndimage.map_coordinates(tex[..., c], [v, u], order=1, mode="wrap")
            for c in range(3)
        ]
    )
    verge = np.clip((edge + 3.5 - best_d) / 3.5, 0, 1) * (1 - alpha)
    return rgb, alpha, verge


def paste(dst, src, x, y, zbuf=None, d=0.0):
    """Alpha-composite `src` onto `dst` with its top-left at (x, y), clipped. With `zbuf`, `src`
    stands at depth `d`: over what is farther, under what is nearer, per pixel (only the walls
    write `zbuf`; sprites among themselves go in painter's order)."""
    h, w = src.shape[:2]
    x0, y0 = int(round(x)), int(round(y))
    sx0, sy0 = max(0, -x0), max(0, -y0)
    dx0, dy0 = max(0, x0), max(0, y0)
    dx1, dy1 = min(dst.shape[1], x0 + w), min(dst.shape[0], y0 + h)
    if dx1 <= dx0 or dy1 <= dy0:
        return
    s = src[sy0 : sy0 + dy1 - dy0, sx0 : sx0 + dx1 - dx0]
    e = dst[dy0:dy1, dx0:dx1]
    top, bot = s, e
    if zbuf is not None:
        front = (zbuf[dy0:dy1, dx0:dx1] <= d)[..., None]
        top, bot = np.where(front, s, e), np.where(front, e, s)
    ta, ba = top[..., 3:4], bot[..., 3:4]
    oa = ta + ba * (1 - ta)
    e[..., :3] = np.where(
        oa > 1e-5,
        (top[..., :3] * ta + bot[..., :3] * ba * (1 - ta)) / np.maximum(oa, 1e-5),
        0,
    )
    e[..., 3:4] = oa


# tile units the up layer reaches past the tile's west, east and south sides, for the towers on its
# corners (TileArt draws it there, `UP_OVER` in px.ts); it reaches half a tile past the north side.
UP_LEFT = UP_RIGHT = UP_BOTTOM = 12
SUN = (
    0.32,
    -0.12,
)  # a point z high casts its shadow this far along the ground, per unit of z
SHADOW = 0.55


def cast(shade, img, x, y, foot_px):
    """A sprite's shadow on the ground: each pixel `h` above its foot line lands SUN * h away
    from the foot line, so the shadow starts at the base and leans off to the lower right."""
    a = img[..., 3]
    ys, xs = np.nonzero(a > 0.4)
    if not len(ys):
        return
    T = shade.shape[0]
    h = np.maximum(foot_px - (ys + y), 0)
    # the silhouette laid down on the ground behind and to the right: squashed toward the
    # foot line and leaned right, so it fills the hidden footprint and shows past the side wall
    sx = (xs + x + SUN[0] * h).astype(int)
    sy = (foot_px - 0.42 * h).astype(int)
    ok = (sx >= 0) & (sx < T) & (sy >= 0) & (sy < T)
    shade[sy[ok], sx[ok]] = np.maximum(shade[sy[ok], sx[ok]], 0.85)
    # occlusion: the lowest part of the sprite darkens the ground just round its base
    base = ys > ys.max() - 0.3 * (ys.max() - ys.min())
    bx, by = (xs[base] + x).astype(int), (ys[base] + y + 2).astype(int)
    ok = (bx >= 0) & (bx < T) & (by >= 0) & (by < T)
    shade[by[ok], bx[ok]] = 1
    # contact: a dark line where each column of the sprite meets the ground
    cols = np.unique(xs)
    low = np.array([ys[xs == c].max() for c in cols])
    for dy in range(0, 3):
        yy = (low + y + dy).astype(int)
        xx = (cols + x).astype(int)
        ok = (xx >= 0) & (xx < T) & (yy >= 0) & (yy < T)
        shade[yy[ok], xx[ok]] = 1


def place_masks(towns, roads, village):
    """Where things may stand, on the fixed placement grid (PLACE_K px a unit): inside the town
    off its walls and streets, and open meadow clear of towns and roads. Drawn from the shapes
    alone, so placement never depends on the output's size."""
    G = int(FRAME * PLACE_K)
    town = poly_mask(towns, G) > 0.5 if towns else np.zeros((G, G), bool)
    im = Image.new("L", (G, G), 0)
    d = ImageDraw.Draw(im)
    for r in roads:
        d.line(
            [(x * PLACE_K, y * PLACE_K) for x, y in r],
            fill=255,
            width=round(2 * ROAD_HALF * PLACE_K),
        )
    if village:
        c, r = FRAME / 2 * PLACE_K, 15 * PLACE_K
        d.ellipse([c - r, c - r, c + r, c + r], fill=255)
    road = np.asarray(im) > 0
    # what a tree's crown may not hang over, nor a bush lie on: the road or square and its verge
    keep_clear = ndimage.binary_dilation(road, iterations=PLACE_K)
    inner = ndimage.binary_erosion(town, iterations=3 * PLACE_K, border_value=1)
    inner &= ~ndimage.binary_dilation(road, iterations=4 * PLACE_K)
    open_ground = ~town & ~ndimage.binary_dilation(road, iterations=5 * PLACE_K)
    return inner, open_ground, keep_clear


def compose(id_, rot, T, K):
    shape = SHAPES[id_]
    # two streams: the ground's noise draws as many numbers as it has pixels, so placement has
    # its own, or a tile would change with its size
    rng = np.random.default_rng(zlib.crc32(f"{id_}:{rot}".encode()))
    ground_rng = np.random.default_rng(zlib.crc32(f"{id_}:{rot}:ground".encode()))
    k = T / FRAME
    t = lambda p: turn(p, rot)  # noqa: E731
    towns = [[t(p) for p in r] for r in shape["towns"]]
    walls = [[t(p) for p in w] for w in shape["walls"]]
    roads = [[t(p) for p in r] for r in shape["roads"]]

    # ---- ground
    grass = tile_tex(K.img("tex-grass"), T, GRASS_SPAN)
    ground = grass.copy()
    town = poly_mask(towns, T) if towns else np.zeros((T, T), np.float32)
    if towns:
        # town ground: worn paving slabs, a little darker than the sheet so houses stand out
        paving = tile_tex(K.img("tex-paving"), T, kit.tune("paving_span", 34)) * 0.92
        ground = ground * (1 - town[..., None]) + paving * town[..., None]
    if roads:
        rgb, road_a, verge = road_layer(roads, K.img("tex-road"), T, ground_rng)
        ground *= (1 - 0.22 * verge)[..., None]
        ground = ground * (1 - road_a[..., None]) + rgb * road_a[..., None]
    if shape["village"]:
        yy, xx = np.mgrid[0:T, 0:T].astype(np.float32)
        ang = np.arctan2(yy - T / 2, xx - T / 2)
        r = (
            15
            + 1.4 * np.sin(ang * 5 + ground_rng.uniform(0, 6))
            + 0.9 * np.sin(ang * 9 + ground_rng.uniform(0, 6))
        )
        dist = np.hypot(xx - T / 2, yy - T / 2) / k
        sq = np.clip((r - dist) / 1.5 + 0.5, 0, 1)
        cobble = tile_tex(K.img("tex-cobble"), T, 26) * 0.95
        ground = ground * (1 - sq[..., None]) + cobble * sq[..., None]
    ground_img = np.dstack([np.clip(ground, 0, 1), np.ones((T, T), np.float32)])

    # ---- what stands (the up layer: half a tile more above the tile, a little on the other sides)
    top = T // 2
    left, right, bottom = (round(v * k) for v in (UP_LEFT, UP_RIGHT, UP_BOTTOM))
    H = T + top + bottom
    up = np.zeros((H, T + left + right, 4), np.float32)
    zbuf = np.full(up.shape[:2], -1e9, np.float32)
    items = []  # (foot y in tile units, sprite, its top-left in px)

    # walls: each painted whole, bent along its tile's wall line (guides.py), pasted where its
    # guide drew it; its guide's depth lets houses and trees stand behind or in front of it
    wall_ground = []  # (ground x, ground y, height) of every wall pixel, for its shadow
    for w in walls:
        wid = K.walls[wall_key(w)]
        bx0, by0, bx1, by1 = K.index[wid]["box"]
        x0, y0 = round(bx0 * k) + left, round(by0 * k) + top
        ww, wh = round((bx1 - bx0) * k), round((by1 - by0) * k)
        img = kit.resize(K.img(wid), ww, wh)
        dep = np.load(GUIDES / f"{wid}-depth.npy")
        dep = dep[(np.arange(wh) * dep.shape[0] / wh).astype(int)][
            :, (np.arange(ww) * dep.shape[1] / ww).astype(int)
        ]
        paste(up, img, x0, y0)
        solid = img[..., 3] > 0.5
        # a style may paint its wall thicker than the guide drew it: its pixels past the guide's
        # take the depth of the nearest guide pixel, so what stands behind them is still hidden
        known = dep > -1e8
        if known.any() and (solid & ~known).any():
            _, (iy, ix) = ndimage.distance_transform_edt(~known, return_indices=True)
            dep = np.where(known, dep, dep[iy, ix])
        assert x0 >= 0 and y0 >= 0 and x0 + ww <= up.shape[1] and y0 + wh <= up.shape[0], (
            f"{wid} reaches past the up layer: widen UP_LEFT/UP_RIGHT/UP_BOTTOM"
        )
        region = zbuf[y0 : y0 + wh, x0 : x0 + ww]
        region[solid] = np.maximum(region[solid], dep[solid])
        ys, xs = np.nonzero(solid & (dep > -1e8))
        gy = dep[ys, xs]
        wall_ground.append(
            np.stack([(xs + x0 - left) / k, gy, gy - (ys + y0 - top) / k], 1)
        )

    taken: list = []

    def free(x, y, r):
        return all(math.hypot(x - a, y - b) > r + rb for a, b, rb in taken)

    wall_cloud = (
        np.concatenate([densify(w, 0.5) for w in walls]) if walls else np.zeros((0, 2))
    )

    # where houses, the church and the well are drawn, so no tree hides one
    buildings = np.zeros((int(FRAME * PLACE_K),) * 2, bool)

    def fits(asset, x, y, width):
        """The rules every standing thing keeps: wholly inside the tile (no part over the next
        tile, above or to the side), and clear of every wall by the wall's half thickness plus
        its own half width, so nothing stands in or straddles a wall."""
        src = K.index[asset]
        tall = width * src["h"] / src["w"]
        # the banner tower may rise into the room above the tile, like a wall top
        if (
            y - tall < (1 - FRAME / 2 if asset == "banner-tower" else 1)
            or y > FRAME - 1
            or x - width / 2 < 1
            or x + width / 2 > FRAME - 1
        ):
            return False
        if len(wall_cloud):
            d = np.min(np.hypot(wall_cloud[:, 0] - x, wall_cloud[:, 1] - y))
            if d < WALL_CLEAR + width * 0.42 + 1:
                return False
        return True

    def drawn(asset, x, y, width, flip):
        """Where a picture's solid pixels fall on the placement grid."""
        img, (fx, fy) = K.sprite(asset, width * PLACE_K, flip)
        ys, xs = np.nonzero(img[..., 3] > 0.4)
        xs = np.round(xs + x * PLACE_K - fx).astype(int)
        ys = np.round(ys + y * PLACE_K - fy).astype(int)
        ok = (xs >= 0) & (ys >= 0) & (xs < buildings.shape[1]) & (ys < buildings.shape[0])
        return ys[ok], xs[ok]

    def place(asset, x, y, width, flip=None, clear=None):
        """Stands `asset` at (x, y) if it fits; with `clear`, only if no part of its picture (not
        just its foot) falls on that mask."""
        if not fits(asset, x, y, width):
            return False
        if flip is None:
            flip = bool(rng.random() < 0.5)
        if clear is not None and clear[drawn(asset, x, y, width, flip)].any():
            return False
        if asset in BUILDINGS:
            buildings[drawn(asset, x, y, width, flip)] = True
        img, (fx, fy) = K.sprite(asset, width * k, flip)
        items.append((y, img, x * k - fx + left, y * k - fy + top))
        taken.append((x, y, width * 0.45))
        return True

    # nothing stands in a wall's towers or gatehouse, nor on the street through the gate; the
    # corner towers are stamped over everything, so what stands keeps well clear of them
    corner_r = WIDTH["corner-tower"] / 2 + 2
    for w in walls:
        dense = densify(w, 0.5)
        hits = crossings(dense, roads)
        for x, y in (dense[0], dense[-1]):
            taken.append((x, y, corner_r))
        if not hits:
            x, y = dense[len(dense) // 2]
            taken.append((x, y, TOWER_R + 1))
        for _, (cx, cy), _, rd in hits[:1]:
            taken.append(
                (cx, cy, 3 * GATE_R)
            )  # the gatehouse and its towers, with room round them
            for sgn in (1, -1):
                for step in (10, 18):
                    taken.append((cx + rd[0] * sgn * step, cy + rd[1] * sgn * step, 7))

    # the banner tower where the engine puts the shield, before the houses so it always fits
    if shape["banner"]:
        bx, by = t(shape["banner"])
        for dy in (6, 10, 2, 14, -2):
            if place("banner-tower", bx, by + dy, WIDTH["banner-tower"], flip=False):
                taken.append(
                    (bx, by + dy + 11, 13)
                )  # a clear patch in front, so no house hides the shield
                break
        else:
            print(f"  no room for the banner tower on {id_} {rot}")

    inner, open_ground, keep_clear = place_masks(towns, roads, shape["village"])

    def on(mask, x, y):
        return mask[
            min(int(y * PLACE_K), mask.shape[0] - 1),
            min(int(x * PLACE_K), mask.shape[1] - 1),
        ]

    # houses inside the town, kept off its walls and streets but not off the tile's sides (the
    # town goes on)
    if towns:
        # a house turns with the street: along a wall running across the view it shows its long
        # side, along one running up the view its gable end, and a slanted wall gets either
        gable, side = ["house-town-a", "house-town-b"], ["house-town-c", "house-town-d"]
        wall_pts = [(densify(w, 1.0), np.diff(densify(w, 1.0), axis=0)) for w in walls]

        def facing(x, y):
            best = None
            for pts, seg in wall_pts:
                i = int(np.argmin(np.hypot(pts[:-1, 0] - x, pts[:-1, 1] - y)))
                d = math.hypot(pts[i, 0] - x, pts[i, 1] - y)
                if best is None or d < best[0]:
                    best = (d, seg[i])
            if best is None:
                return gable + side
            dx, dy = abs(best[1][0]), abs(best[1][1])
            return side if dx > 1.7 * dy else gable if dy > 1.7 * dx else gable + side

        cand = [(x, y) for y in np.arange(6, 98, 3.0) for x in np.arange(6, 96, 3.0)]
        # big houses first, then smaller ones into the gaps, then market stalls, carts and
        # barrels where no house fits (low things can stand nearer the tile's top)
        for size in (1.0, 0.82, 0.66):
            rng.shuffle(cand)
            for x, y in cand:
                if not on(inner, x, y):
                    continue
                w = WIDTH["house-town"] * size * rng.uniform(0.93, 1.05)
                if free(x, y, 0.55 * w * HOUSE_GAP):
                    pool = facing(x, y)
                    place(pool[rng.integers(len(pool))], x, y, w)
        rng.shuffle(cand)
        for x, y in cand:
            if not on(inner, x, y):
                continue
            prop = TOWN_PROPS[rng.integers(len(TOWN_PROPS))]
            if free(x, y, 0.6 * WIDTH[prop]):
                place(prop, x, y, WIDTH[prop])

    # the priory: church in the middle, its herb garden beside it
    if shape["priory"]:
        place("priory-church", 46, 66, WIDTH["priory-church"], flip=False)
        for gx, gy in ((80, 30), (22, 30), (82, 86), (18, 88)):
            if place("priory-garden", gx, gy, WIDTH["priory-garden"], flip=False):
                break

    # the village: cottages round the square, in the corners between the roads
    if shape["village"]:
        corners = [(-1, -1), (1, -1), (-1, 1), (1, 1)]
        rng.shuffle(corners)
        cottages = ["cottage-a", "cottage-b", "cottage-c", "inn"]
        rng.shuffle(cottages)
        for (sx, sy), c in zip(corners, cottages):
            x, y = 50 + sx * 21, 50 + sy * 17 + 6
            place(c, x, y, WIDTH["inn" if c == "inn" else "cottage"])
        place("well", 50, 52, WIDTH["well"])

    # trees in the meadow, clear of roads, towns and what already stands: the whole picture, crown
    # and all, since a tree south of a road would otherwise hide it
    keep_clear = keep_clear | buildings
    trees = ["tree-oak", "tree-birch", "tree-pine-pair", "tree-apple", "tree-willow"]
    want = int(rng.integers(2, 5))
    for _ in range(900):
        if want == 0:
            break
        x, y = rng.uniform(10, 90), rng.uniform(14, 96)
        if not on(open_ground, x, y) or not free(x, y, 9):
            continue
        tr = trees[rng.integers(len(trees))]
        if tr == "tree-apple" and SHOWPIECE_TREE < 1 and rng.random() > SHOWPIECE_TREE:
            tr = "tree-oak"
        if place(tr, x, y, WIDTH[tr] * rng.uniform(0.85, 1.1), clear=keep_clear):
            want -= 1

    # a few low things about the meadow: bushes, flowers, stones, a haystack, sheep
    want = int(rng.integers(1, 4))
    for _ in range(200):
        if want == 0:
            break
        x, y = rng.uniform(8, 92), rng.uniform(10, 96)
        if not on(open_ground, x, y) or not free(x, y, 6):
            continue
        ex = MEADOW_EXTRAS[rng.integers(len(MEADOW_EXTRAS))]
        if place(ex, x, y, WIDTH[ex] * rng.uniform(0.9, 1.1), clear=keep_clear):
            want -= 1

    # back to front by where each stands down the tile (so a pennant flying right stays over the
    # roofs behind it); each sprite sorted against the wall per pixel
    shade = np.zeros((T, T), np.float32)
    items.sort(key=lambda it: it[0])
    for d, img, x, y in items:
        paste(up, img, x, y, zbuf, d)
        cast(shade, img, x - left, y - top, d * k)
    # the next tile knows nothing of these shadows: fade them out before the edge, where they would
    # stop in a straight line
    away = np.minimum(np.arange(T), np.arange(T)[::-1]) / k
    shade *= np.clip(np.minimum(away[:, None], away[None, :]) / 9, 0, 1).astype(np.float32)
    # the corner towers, last and over everything: a wall never paints its end towers, and the
    # same tower picture stands on each corner where a wall ends, so where tiles meet, every
    # tile draws the same pixels in the same place and the corner reads as one tower
    if "corner-tower" in K.index:
        img, (fx, fy) = K.sprite("corner-tower", WIDTH["corner-tower"] * k, False)
        for c in sorted({tuple(e) for w in walls for e in (w[0], w[-1])}):
            x, y = c[0] * k - fx + left, (c[1] + TOWER_R) * k - fy + top
            h, w_ = img.shape[:2]
            assert x >= 0 and y >= 0 and x + w_ <= up.shape[1] and y + h <= up.shape[0], (
                "the corner tower reaches past the up layer: widen UP_LEFT/UP_RIGHT/UP_BOTTOM"
            )
            paste(up, img, x, y)
            cast(shade, img, x - left, y - top, (c[1] + TOWER_R) * k)
    # the wall's shadow: every wall pixel thrown down along the light from where it stands
    gx, gy, z = np.concatenate(wall_ground).T if wall_ground else np.zeros((3, 0))
    gx, gy, z = gx[z > 0.2], gy[z > 0.2], z[z > 0.2]
    sx = ((gx + SUN[0] * z) * k).astype(int)
    sy = ((gy + SUN[1] * z) * k).astype(int)
    ok = (sx >= 0) & (sx < T) & (sy >= 0) & (sy < T)
    wall_sh = np.zeros((T, T), np.float32)
    wall_sh[sy[ok], sx[ok]] = 1
    wall_sh = ndimage.binary_closing(wall_sh > 0, iterations=max(1, int(k))).astype(
        np.float32
    )
    shade = ndimage.grey_closing(shade, size=max(3, int(1.5 * k)))
    shade = np.maximum(shade, wall_sh)
    shade = 0.6 * ndimage.gaussian_filter(
        shade, max(1.0, 0.6 * k)
    ) + 0.4 * ndimage.gaussian_filter(shade, max(1.0, 1.8 * k))
    ground_img[..., :3] *= 1 - SHADOW * np.clip(shade, 0, 1)[..., None]
    return ground_img, up


_K = None  # each worker's kit, loaded once


# The tile that stands for a skin in the look picker and the store (`preview.webp`).
PREVIEW = "tile-town-corner-banner-0"


def standing(ground, up):
    """A tile standing on its own: its up layer over its ground, as the board draws them."""
    t = ground.shape[0]
    ox, oy = round(t * UP_LEFT / FRAME), round(t * 0.5)
    img = np.zeros(up.shape, np.float32)
    img[oy : oy + t, ox : ox + t, :3] = ground[..., :3]
    img[oy : oy + t, ox : ox + t, 3] = 1
    a = up[..., 3:4]
    img[..., :3] = up[..., :3] * a + img[..., :3] * (1 - a)
    img[..., 3:4] = a + img[..., 3:4] * (1 - a)
    rows = np.flatnonzero(img[..., 3].max(1) > 0.02)
    return img[rows[0] : rows[-1] + 1]


def build(job):
    """One layout in one turn: composed and saved. `web` composes once at 2x and shrinks that for
    1x, so both sizes are the very same image."""
    global _K
    if _K is None:
        _K = Kit()
    id_, rot, T, out, web = job
    name = f"tile-{id_}-{rot}"
    if web:
        g, u = compose(id_, rot, 1024, _K)
        g1 = kit.resize(g, 512, 512)
        u1 = kit.resize(u, round(u.shape[1] / 2), round(u.shape[0] / 2))
        # the 2x files are only loaded zoomed in, where fine grain matters least
        kit.save(g1[..., :3], out / f"{name}.webp", quality=80)
        kit.save(u1, out / f"{name}-up.webp", quality=85)
        kit.save(g[..., :3], out / f"{name}@2x.webp", quality=66)
        kit.save(u, out / f"{name}-up@2x.webp", quality=76)
        if name == PREVIEW:
            kit.save(standing(g1, u1), out.parent / "preview.webp", quality=85)
    else:
        g, u = compose(id_, rot, T, _K)
        kit.save(g, out / f"{name}.png")
        kit.save(u, out / f"{name}-up.png")
    return name


LAND_SPAN = 800  # tile units one countryside picture covers (`Surroundings.svelte`'s SIZE)


def countryside(px: int = 2048, patches: int = 13) -> np.ndarray:
    """The land round the board: the tiles' grass, a little duller so placed tiles stand out.

    One grass texture is smaller than a tile, so repeating it alone shows a grid. Here every patch
    of a loose, wrapping lattice shows the grass from its own random offset, and broad soft light
    and dark lies over it. The whole wraps, and repeats only every `LAND_SPAN`."""
    rng = np.random.default_rng(7)
    n = round(px * GRASS_SPAN / LAND_SPAN)
    grass = kit.resize(Kit().img("tex-grass"), n, n)[..., :3]
    yy, xx = np.mgrid[0:px, 0:px]

    def waves(cycles: int, count: int) -> np.ndarray:
        """Smooth wrapping noise, about -1..1."""
        out = np.zeros((px, px), np.float32)
        for _ in range(count):
            fx, fy = rng.integers(-cycles, cycles + 1, 2)
            out += np.sin(2 * np.pi * (fx * xx + fy * yy) / px + rng.uniform(0, 2 * np.pi))
        return out / np.sqrt(count)

    # patch borders wander, so no straight edge shows
    step = px / patches
    wx, wy = xx + waves(24, 14) * step * 0.14, yy + waves(24, 14) * step * 0.14
    total = np.zeros((px, px), np.float32)
    land = np.zeros((px, px, 3), np.float32)
    for i in range(patches):
        for j in range(patches):
            cx, cy = (np.array([i, j]) + rng.uniform(0.15, 0.85, 2)) * step
            dx = (wx - cx + px / 2) % px - px / 2
            dy = (wy - cy + px / 2) % px - px / 2
            w = np.exp(-(dx * dx + dy * dy) / (0.16 * step * step)).astype(np.float32)
            near = w > 1e-6
            ox, oy = rng.integers(0, n, 2)
            # sharp weights: where two patches meet, one soon wins, so the blades stay crisp
            w3 = w[near] ** 3
            land[near] += grass[(yy[near] + oy) % n, (xx[near] + ox) % n] * w3[:, None]
            total[near] += w3
    land /= np.maximum(total, 1e-20)[..., None]
    grey = land.mean(-1, keepdims=True)
    shade = 1 + 0.028 * waves(4, 9)
    return np.clip((land * 0.78 + grey * 0.22) * 0.8 * shade[..., None], 0, 1)


def main():
    """`<out> [ids] [--px N] [--skin S]` writes PNGs for review; `--web` writes the game's WebP set
    (1x at 512 and 2x at 1024 per layout and turn) into web/static/art/marchwall/<skin>/tiles."""
    argv = sys.argv[1:]
    web = "--web" in argv
    T = int(argv[argv.index("--px") + 1]) if "--px" in argv else 512
    args = kit.args(argv, ("--px", "--skin"))
    out = PATHS.web / "tiles" if web else pathlib.Path(args.pop(0))
    ids = args or list(SHAPES)
    if web:
        kit.save(countryside(), out.parent / "countryside.webp", quality=72)
        if "--land" in argv:  # only the land round the board
            return
    jobs = [(id_, rot, T, out, web) for id_ in ids for rot in range(4)]
    with Pool(kit.workers(len(jobs))) as pool:
        for name in pool.imap_unordered(build, jobs):
            print(name, flush=True)


if __name__ == "__main__":
    main()
