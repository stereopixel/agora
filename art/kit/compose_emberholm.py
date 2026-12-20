"""Emberholm's painted parts for the web: what the board places at runtime (the island is shuffled
every game, so nothing is prebuilt per layout), and the cards and rail panel the table shows.

Reads the cleaned kit (`art/kit/clean/emberholm/<skin>/`, from `emberholm.py clean`) and writes
`web/static/art/emberholm/<skin>/`:

- `land/<terrain>[-2].webp` (and `@2x`): each land hex, cut at its outline, `U` px a unit;
- `ground/<map>.webp` (and `@2x`): the sea round each base map with the painted shoreline wrapped
  round its coast as one band (by distance from the coast and angle round the island);
- `sea.webp`: the open sea, a seamless tile, for beyond the ground;
- `<piece>.seat-N.webp` for the seat pieces (`SEAT_PIECES`: settlement, city, road, Ashfleet guards, palisade, metropolises): the grey piece tinted whole to seat N's
  colour with a dark outline (ownership at a glance); the plain pieces (`PLAIN_PIECES`: robber,
  token, badge, pier, and Ashfleet's palisade in wood, fleet, Factor, Shield and event die faces);
- `cards/<name>.webp`: every card picture (resources, development, commodities, progress, backs);
- `fleet-lane.webp`: the painted sea lane behind the fleet's track (Ashfleet);
- `res-<resource>.webp`: the resource card's subject cut into a round medallion ringed in the
  resource's colour (2:1 harbours, costs); `card-<name>.webp`; `rail.webp`;
- `preview.webp`: the tile that stands for this style in the look picker and the store: three
  hexes on the sea with a settlement, a city and a road;
- `kit.json`: each piece's size and foot point, in pixels.

    python3 compose_emberholm.py [--skin storybook]
"""

from __future__ import annotations

import json
import math
import os
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402
from followers_marchwall import seat_colours  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MAPS = ROOT / "web/src/lib/games/emberholm/maps"
BASE_MAPS = ("standard", "large")
U = 256  # land pixels per map unit at 1x (a hex is sqrt(3) x 2 units)
G = 96  # ground pixels per map unit at 1x
PAD = 2.6  # ground reaches this far past the outermost corner (units)
FADE = 1.2  # its outer edge fades over this much (units) into the tiled open sea
SEA_TILE = 5  # the open sea's tile, in units (the board repeats `sea.webp` at this size)
SHORE_IN, SHORE_OUT = 0.1, 0.62  # the shore band: from under the land's edge out to sea (units)
TERRAINS = ("forest", "hills", "pasture", "fields", "mountain", "desert", "vein", "mist")  # vein, mist: Tidewild
RESOURCES = ("lumber", "brick", "wool", "grain", "ore")
RES_RING = {
    "lumber": (46, 110, 52),
    "brick": (178, 74, 44),
    "wool": (150, 196, 90),
    "grain": (226, 180, 60),
    "ore": (110, 116, 128),
    # Ashfleet's commodities, in their tokens' colours (`--eh-paper`, `--eh-cloth`, `--eh-coin`)
    "paper": (138, 106, 50),
    "cloth": (123, 74, 134),
    "coin": (47, 126, 147),
}
COMMODITIES = ("paper", "cloth", "coin")
PROGRESS = (
    "wharf", "broker", "factor", "convoy", "hoard", "levy",
    "tithe", "charter", "turncoat", "envoy", "plot", "arsonist", "informer", "rally", "alliance",
    "augury", "hoist", "mason", "surveyor", "paddies", "kiln", "quarry", "press", "pathfinders", "armourer",
)  # Ashfleet's progress cards (ASHFLEET.md A9), named as the engine names them
CARDS = (
    RESOURCES
    + ("knight", "trailblazers", "harvest", "market", "relic", "back", "back-resource")
    + COMMODITIES
    + ("back-trade", "back-politics", "back-science")
    + PROGRESS
)
GUARDS = ("militia", "veteran", "champion")
# Pieces tinted whole to each seat, and pieces kept in their painted colours.
SEAT_PIECES = ("settlement", "city", "road", *GUARDS, *(f"{g}-idle" for g in GUARDS),
               "metro-trade", "metro-politics", "metro-science", "ship")
# Painted grey but owned by nobody's colour: tinted once to plain wood (a palisade: the city inside
# it already says whose it is, and one colour would blur the two together).
WOOD = {"palisade": np.array([0.62, 0.44, 0.27], np.float32)}
PLAIN_PIECES = ("palisade", "robber", "token", "badge", "pier", "fleet", "factor", "shield",
                "event-ship", "event-trade", "event-politics", "event-science",
                # Tidewild: the corsair, and the goal scenarios' spots (T14-T17)
                "corsair", "kin", "loom", "keep", "keep-taken", *(f"works-{i}" for i in range(1, 6)))
PIECES = {  # px tall at 1x
    "settlement": 120, "city": 150, "road": 64,
    "militia": 120, "veteran": 120, "champion": 120,
    "militia-idle": 96, "veteran-idle": 96, "champion-idle": 96,
    "palisade": 100, "metro-trade": 180, "metro-politics": 180, "metro-science": 180,
    "fleet": 150, "factor": 120, "shield": 100,
    "event-ship": 96, "event-trade": 96, "event-politics": 96, "event-science": 96,
    "ship": 110, "corsair": 150, "kin": 96, "loom": 120, "keep": 150, "keep-taken": 131,
    # the works' five stages, at one scale (painted side by side at one size)
    "works-1": 76, "works-2": 96, "works-3": 128, "works-4": 169, "works-5": 199,
}
INK = (24 / 255, 16 / 255, 10 / 255)


def paths():
    p = kit.paths("emberholm")
    return p.clean, p.web


def img(clean: Path, name: str) -> Image.Image:
    return Image.open(clean / f"{name}.png").convert("RGBA")


def save(im: Image.Image, path: Path, q: int = 86) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, "WEBP", quality=q, method=6)


def hexagon(cx: float, cy: float, r: float) -> list[tuple[float, float]]:
    return [(cx + r * math.sin(a), cy - r * math.cos(a)) for a in (math.pi / 3 * i for i in range(6))]


# ---- land ----


def land(job: tuple[Path, Path, str]) -> str:
    clean, web, name = job
    for k, suffix in ((1, ""), (2, "@2x")):
        w, h = round(math.sqrt(3) * U * k), 2 * U * k
        im = img(clean, f"slab-{name}").resize((w, h), Image.Resampling.LANCZOS)
        m = Image.new("L", (w * 2, h * 2), 0)
        ImageDraw.Draw(m).polygon(hexagon(w, h, h * 1.004), fill=255)
        im.putalpha(m.resize((w, h), Image.Resampling.LANCZOS))
        save(im, web / "land" / f"{name}{suffix}.webp")
    return name


# ---- the ground: sea and shoreline round a map ----


def ground(job: tuple[Path, Path, str]) -> str:
    clean, web, name = job
    m = json.loads((MAPS / f"{name}.json").read_text())
    xs = [c["x"] for c in m["corners"]]
    ys = [c["y"] for c in m["corners"]]
    x0, y0 = min(xs) - PAD, min(ys) - PAD
    wu, hu = max(xs) - min(xs) + 2 * PAD, max(ys) - min(ys) + 2 * PAD
    sea = img(clean, "sea").convert("RGB")
    shore = np.asarray(img(clean, "shore").convert("RGB"), np.float32) / 255
    for k, suffix in ((1, ""), (2, "@2x")):
        px = G * k
        W, H = round(wu * px), round(hu * px)
        P = lambda x, y: ((x - x0) * px, (y - y0) * px)  # noqa: E731

        def tiled(t: int, rot: int) -> Image.Image:
            s = sea.resize((t, t), Image.Resampling.LANCZOS).rotate(rot)
            c = Image.new("RGB", (W, H))
            for j in range(0, H, t):
                for i in range(0, W, t):
                    c.paste(s, (i, j))
            return c

        # the sea at two scales, the second turned, so its repeat doesn't show
        canvas = np.asarray(Image.blend(tiled(int(px * SEA_TILE), 0), tiled(int(px * 3.3), 90), 0.5), np.float32) / 255
        mask = Image.new("L", (W, H), 0)
        md = ImageDraw.Draw(mask)
        for h in m["hexes"]:
            md.polygon(hexagon(*P(h["x"], h["y"]), px * 1.004), fill=255)
        inside = np.asarray(mask) > 127
        dist = ndimage.distance_transform_edt(~inside) - ndimage.distance_transform_edt(inside)
        SH, SW = shore.shape[:2]
        din, dout = SHORE_IN * px, SHORE_OUT * px
        v = np.clip((dist + din) / (din + dout), 0, 1) * (SH - 1)
        cy, cx = np.mean(np.nonzero(inside), axis=1)
        yy, xx = np.mgrid[0:H, 0:W]
        u = (np.arctan2(yy - cy, xx - cx) * max(W, H) * 0.42 / ((din + dout) / SH)) % SW
        band = np.dstack([ndimage.map_coordinates(shore[..., c], [v, u], order=1, mode="wrap") for c in range(3)])
        a = np.clip((dout * 1.15 - dist) / (dout * 0.35), 0, 1)[..., None]
        out = canvas * (1 - a) + band * a
        # the picture's own edges fade out over the tiled open sea beneath it (`sea.webp`)
        f = FADE * px
        edge = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy))
        alpha = np.clip(edge / f, 0, 1)[..., None]
        rgba = np.dstack([out, alpha])
        save(Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), "RGBA"), web / "ground" / f"{name}{suffix}.webp", 82)
    return name


def halo(clean: Path, web: Path) -> None:
    """The shoreline round one land hex, for maps whose land isn't known until play (Tidewild's
    are drawn from pools and revealed from the mist): sand, surf and shallows fading into the open
    sea. The board lays one under every land hex; where hexes meet their halos lie under the land."""
    shore = np.asarray(img(clean, "shore").convert("RGB"), np.float32) / 255
    SH, SW = shore.shape[:2]
    R = 1 + SHORE_OUT * 1.2  # the picture's half-height, in units
    for k, suffix in ((1, ""), (2, "@2x")):
        px = G * k
        W = H = round(2 * R * px)
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).polygon(hexagon(W / 2, H / 2, px * 1.004), fill=255)
        inside = np.asarray(mask) > 127
        dist = ndimage.distance_transform_edt(~inside) - ndimage.distance_transform_edt(inside)
        din, dout = SHORE_IN * px, SHORE_OUT * px
        v = np.clip((dist + din) / (din + dout), 0, 1) * (SH - 1)
        yy, xx = np.mgrid[0:H, 0:W]
        u = (np.arctan2(yy - H / 2, xx - W / 2) / (2 * math.pi) + 0.5) * SW
        band = np.dstack([ndimage.map_coordinates(shore[..., c], [v, u], order=1, mode="wrap") for c in range(3)])
        # narrower and softer than a baked ground's: neighbouring halos overlap in the sea
        a = (np.clip((dout * 0.9 - dist) / (dout * 0.5), 0, 1) ** 1.5)[..., None]
        rgba = np.dstack([band, a])
        save(Image.fromarray((np.clip(rgba, 0, 1) * 255).astype(np.uint8), "RGBA"), web / f"halo{suffix}.webp", 82)


# ---- pieces, tinted whole per seat ----


def outlined(a: Image.Image, px: int) -> tuple[Image.Image, int]:
    pad = px + 2
    big = Image.new("RGBA", (a.width + 2 * pad, a.height + 2 * pad), (0, 0, 0, 0))
    alpha = Image.new("L", big.size, 0)
    alpha.paste(a.split()[3], (pad, pad))
    ink = Image.new("RGBA", big.size, tuple(int(c * 255) for c in INK) + (255,))
    ink.putalpha(alpha.filter(ImageFilter.MaxFilter(2 * px + 1)))
    big.alpha_composite(ink)
    big.alpha_composite(a, (pad, pad))
    return big, pad


def piece(job: tuple[Path, Path, str, int, np.ndarray | None]) -> tuple[str, dict]:
    """One piece for one seat: the whole grey sprite in the seat colour, its shading kept."""
    clean, web, name, seat, colour = job
    meta = json.loads((clean / "kit.json").read_text())[name]
    src = kit.load(clean / f"{name}.png")
    tint = colour if colour is not None else WOOD.get(name)
    if tint is not None:
        lum = src[..., :3].mean(-1, keepdims=True)
        src = np.dstack([np.clip(tint * (0.45 + lum), 0, 1), src[..., 3:]])
    a = Image.fromarray((np.clip(src, 0, 1) * 255).astype(np.uint8), "RGBA")
    info: dict = {}
    for k, suffix in ((1, ""), (2, "@2x")):
        h = PIECES.get(name, 160) * k
        s = h / a.height
        im = a.resize((round(a.width * s), h), Image.Resampling.LANCZOS)
        im, pad = outlined(im, 2 * k)
        fx, fy = meta.get("foot", (a.width / 2, a.height))
        info = {"w": im.width // k, "h": im.height // k, "fx": round((fx * s + pad) / k, 1), "fy": round((fy * s + pad) / k, 1)}
        if name == "palisade":
            # a ring a city stands in: the board draws the rows above its open middle behind the
            # city and the rest in front, so the front stakes cross the city's foot
            solid = np.asarray(im)[..., 3] > 20
            ys = np.nonzero(ndimage.binary_fill_holes(solid) & ~solid)[0]
            info["split"] = round((ys.min() + ys.max()) / 2 / k, 1)
        tag = f".seat-{seat}" if colour is not None else ""
        save(im, web / f"{name}{tag}{suffix}.webp")
    return name, info


# ---- harbour medallions, cards, the rail ----


def medallion(clean: Path, web: Path, r: str) -> None:
    c = img(clean, f"card-{r}")
    w, h = c.size
    side = int(w * 0.86)
    cy = int(h * 0.56)
    c = c.crop(((w - side) // 2, cy - side // 2, (w + side) // 2, cy + side // 2))
    for k, suffix in ((1, ""), (2, "@2x")):
        m = 112 * k
        inner = c.resize((m, m), Image.Resampling.LANCZOS)
        disc = Image.new("L", (m * 4, m * 4), 0)
        ImageDraw.Draw(disc).ellipse([0, 0, m * 4 - 1, m * 4 - 1], fill=255)
        inner.putalpha(disc.resize((m, m), Image.Resampling.LANCZOS))
        ring = 8 * k
        out = Image.new("RGBA", (m + 2 * ring, m + 2 * ring), (0, 0, 0, 0))
        ImageDraw.Draw(out).ellipse([0, 0, out.width - 1, out.height - 1], fill=RES_RING[r] + (255,))
        out.alpha_composite(inner, (ring, ring))
        save(out, web / f"res-{r}{suffix}.webp")


def card(clean: Path, web: Path, name: str) -> None:
    c = img(clean, f"card-{name}").convert("RGB")
    for k, suffix in ((1, ""), (2, "@2x")):
        h = 360 * k  # 720 px at @2x: close to the painted masters' native height
        save(c.resize((round(c.width * h / c.height), h), Image.Resampling.LANCZOS), web / "cards" / f"{name}{suffix}.webp", 84)


def preview(web: Path, sizes: dict) -> None:
    """Three hexes meeting at a corner, on the sea: a road and settlement (seat 0) and a city (seat 1)
    two corners away, as the distance rule allows."""
    S, u = 512, 120  # canvas px, px a unit
    out = Image.open(web / "sea.webp").convert("RGBA").resize((S, S))
    w, h = round(math.sqrt(3) * u), 2 * u
    cx, cy = S / 2, S / 2 + 0.2 * u
    # three pointy-top hexes round the corner (cx, cy): above it, and down-left and down-right
    for t, (dx, dy) in (("fields", (0, -1)), ("forest", (-math.sqrt(3) / 2, 0.5)), ("hills", (math.sqrt(3) / 2, 0.5))):
        hx = Image.open(web / "land" / f"{t}.webp").convert("RGBA").resize((w, h), Image.Resampling.LANCZOS)
        out.alpha_composite(hx, (round(cx + dx * u - w / 2), round(cy + dy * u - h / 2)))

    def put(name: str, x: float, y: float, width: float, angle: float = 0) -> None:
        im = Image.open(web / f"{name}.webp").convert("RGBA")
        k = width * u / im.width
        im = im.resize((round(im.width * k), round(im.height * k)), Image.Resampling.LANCZOS)
        if angle:
            im = im.rotate(angle, expand=True, resample=Image.Resampling.BICUBIC)
            out.alpha_composite(im, (round(x - im.width / 2), round(y - im.height / 2)))
            return
        m = sizes[name.split(".")[0]]
        out.alpha_composite(im, (round(x - m["fx"] * k), round(y - m["fy"] * k)))

    # the road along the side from the corner up the forest/fields edge, then the buildings
    put("road.seat-0", cx - math.sqrt(3) / 4 * u, cy - 0.25 * u, 0.62, angle=-30)
    put("settlement.seat-0", cx - math.sqrt(3) / 2 * u, cy - 0.5 * u + 0.14 * u, 0.55)
    put("city.seat-1", cx + math.sqrt(3) / 2 * u, cy - 0.5 * u + 0.14 * u, 0.7)
    save(out.convert("RGB"), web / "preview.webp", 85)


def main() -> None:
    kit.args(sys.argv[1:])
    clean, web = paths()
    have = {p.stem for p in clean.glob("*.png")}
    lands = [t for t in TERRAINS if f"slab-{t}" in have] + [f"{t}-2" for t in TERRAINS if f"slab-{t}-2" in have]
    seats = seat_colours()
    jobs_piece = [(clean, web, n, s, seats[s]) for n in SEAT_PIECES if n in have for s in range(len(seats))]
    jobs_piece += [(clean, web, n, 0, None) for n in PLAIN_PIECES if n in have]
    workers = max(1, (os.cpu_count() or 3) - 2)
    with Pool(workers) as pool:
        for n in pool.imap_unordered(land, [(clean, web, t) for t in lands]):
            print("land", n, flush=True)
        for n in pool.imap_unordered(ground, [(clean, web, m) for m in BASE_MAPS]):
            print("ground", n, flush=True)
        sizes = dict(pool.map(piece, jobs_piece))
    for r in RESOURCES + COMMODITIES:
        if f"card-{r}" in have:
            medallion(clean, web, r)
    for c in CARDS:
        if f"card-{c}" in have:
            card(clean, web, c)
    sea = img(clean, "sea").convert("RGB")
    save(sea.resize((512, 512), Image.Resampling.LANCZOS), web / "sea.webp", 82)
    rail = img(clean, "rail").convert("RGB")
    save(rail.resize((512, 1024), Image.Resampling.LANCZOS), web / "rail.webp", 82)
    if "fleet-lane" in have:  # behind the fleet's track (Ashfleet)
        lane = img(clean, "fleet-lane").convert("RGB")
        for k, suffix in ((1, ""), (2, "@2x")):
            save(lane.resize((512 * k, 64 * k), Image.Resampling.LANCZOS), web / f"fleet-lane{suffix}.webp", 82)
    halo(clean, web)
    preview(web, sizes)
    variants = sorted(t.removesuffix("-2") for t in lands if t.endswith("-2"))
    (web / "kit.json").write_text(
        json.dumps(
            {"unit": U, "ground": {"unit": G, "pad": PAD}, "pieces": sizes, "variants": variants},
            indent=1,
            sort_keys=True,
        )
        + "\n"
    )
    print("wrote", web)


if __name__ == "__main__":
    main()
