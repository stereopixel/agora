"""Quayside's painted parts for the web. The town re-lays itself to the screen's shape
(`svgTown.ts`), so nothing is prebuilt per layout: the table places these parts at runtime.

Reads the cleaned kit (`art/kit/clean/quayside/<skin>/`, from `quayside.py clean`) and writes
`web/static/art/quayside/<skin>/`:

- `cobble.webp`, `canal.webp`, `quay.webp`, `lot.webp`: seamless tiles (SVG patterns);
- `tile-<trade>.seat-N.webp` (and `@2x`): a shop tile, its grey frame tinted to seat N;
- `<prop>.webp` (and `@2x`): trees, boats, lamps placed on the town;
- `kit.json`: sizes and foot points, in pixels at 1x (`art_px`: web pixels per art pixel);
- `pilot.webp` (with `--pilot`): a corner of the town drawn from these parts, for sign-off.

    python3 compose_quayside.py [--skin storybook] [--pilot]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402
from compose_emberholm import outlined, save  # noqa: E402
from followers_marchwall import seat_colours  # noqa: E402

ART = 2  # web pixels per art pixel at 1x
LOT = 96  # art px across one lot (`px.ts` LOT_PX)
TILES = {"cobble": 512, "canal": 512, "quay": 512, "lot": 576, "lawn": 512, "brickwall": 512, "quaywall": 512}
SHOP = 90  # a shop tile's width in art px: a lot with a thin margin
PROPS = {"linden": 120, "barge": 100, "lamp": 80, "blossom": 110, "poplar": 140, "pollard": 100, "bush": 44,
         "tulips": 40, "bench": 34, "stall-red": 76, "stall-blue": 76, "crates": 44, "barrels": 36, "handcart": 40,
         "bicycle": 34, "bollard": 22, "fountain": 190, "crane": 180, "barge-red": 100, "rowboat": 50,
         "barge-blue": 90, "plate": 30}  # height in art px
SEAT_PROPS = {"stake": 70}  # grey, tinted whole to the seat


def tinted(a: np.ndarray, colour: np.ndarray) -> np.ndarray:
    """Tint only the grey glaze: pixels of low saturation, so the painted symbol keeps its colour."""
    rgb = a[..., :3]
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1e-3)
    w = np.clip(1 - sat / 0.22, 0, 1)[..., None]
    lum = rgb.mean(-1, keepdims=True)
    t = np.clip(colour * (0.35 + lum * 0.95), 0, 1)
    return np.dstack([rgb * (1 - w) + t * w, a[..., 3:]])


def resized(a: np.ndarray, h_art: float, k: int) -> Image.Image:
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), "RGBA")
    h = round(h_art * ART * k)
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.Resampling.LANCZOS)


def write(web: Path, name: str, ims: list[Image.Image]) -> None:
    for im, suffix in zip(ims, ("", "@2x")):
        save(im, web / f"{name}{suffix}.webp")


def build(clean: Path, web: Path) -> dict:
    index = json.loads((clean / "kit.json").read_text())
    sizes: dict = {"art_px": ART}
    for name, px in TILES.items():
        if name in index:
            save(Image.open(clean / f"{name}.png").convert("RGB").resize((px, px), Image.Resampling.LANCZOS), web / f"{name}.webp", 84)
    colours = seat_colours()
    for name, h in {**{n: SHOP for n in index if n.startswith("tile-")}, **{p: h for p, h in PROPS.items() if p in index}}.items():
        a = kit.load(clean / f"{name}.png")
        meta = index[name]
        if name.startswith("tile-"):
            write(web, name, [resized(a, h, k) for k in (1, 2)])  # the neutral frame: lists, trays
            for s, colour in enumerate(colours):
                ims = [resized(tinted(a, colour), h, k) for k in (1, 2)]
                write(web, f"{name}.seat-{s}", ims)
            sizes[name] = {"w": ims[0].width, "h": ims[0].height, "fx": ims[0].width / 2, "fy": ims[0].height, "seats": True}
        else:
            ims = [resized(a, h, k) for k in (1, 2)]
            write(web, name, ims)
            fx, fy = meta.get("foot", (a.shape[1] / 2, a.shape[0]))
            s = ims[0].height / a.shape[0]
            sizes[name] = {"w": ims[0].width, "h": ims[0].height, "fx": round(fx * s, 1), "fy": round(fy * s, 1)}
    for name, h in SEAT_PROPS.items():
        if name not in index:
            continue
        a = kit.load(clean / f"{name}.png")
        fx, fy = index[name].get("foot", (a.shape[1] / 2, a.shape[0]))
        write(web, name, [outlined(resized(a, h, k), k)[0] for k in (1, 2)])
        for s, colour in enumerate(colours):
            lum = a[..., :3].mean(-1, keepdims=True)
            t = np.dstack([np.clip(colour * (0.45 + lum), 0, 1), a[..., 3:]])
            ims = []
            for k in (1, 2):
                im, pad = outlined(resized(t, h, k), k)
                ims.append(im)
            write(web, f"{name}.seat-{s}", ims)
        sc = (h * ART) / a.shape[0]
        sizes[name] = {"w": round(a.shape[1] * sc), "h": h * ART, "fx": round(fx * sc, 1), "fy": round(fy * sc, 1), "seats": True}
    return sizes


def pilot(web: Path, sizes: dict) -> None:
    """Two blocks of lots with a cobbled lane between, a brick quay and the canal below."""
    L = LOT * ART  # 1x px per lot
    cols, rows = 9, 4
    W, H = L * (cols + 1), L * (rows + 2) + L * 2
    img = Image.new("RGBA", (W, H))

    def tiled(name: str, box: tuple[int, int, int, int]) -> None:
        t = Image.open(web / f"{name}.webp").convert("RGBA")
        x0, y0, x1, y1 = box
        for ty in range(y0, y1, t.height):
            for tx in range(x0, x1, t.width):
                img.paste(t, (tx, ty))

    qy, cy = L * (rows + 1) + L // 2, L * (rows + 1) + L // 2 + L * 2 // 3
    tiled("cobble", (0, 0, W, qy))
    tiled("quay", (0, qy, W, cy))
    tiled("canal", (0, cy, W, H))
    d = ImageDraw.Draw(img)
    d.rectangle((0, qy, W, qy + 6), fill=(60, 40, 28, 255))
    font = ImageFont.load_default(L // 4)

    def lots(x0: int, cols_: int, nums: list[int]) -> list[tuple[int, int]]:
        bx, by = x0 - 10, L // 2 - 10
        shadow = Image.new("RGBA", img.size)
        ImageDraw.Draw(shadow).rounded_rectangle((bx + 4, by + 8, bx + cols_ * L + 24, by + rows * L + 28), 14, fill=(0, 0, 0, 90))
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(6)))
        d.rounded_rectangle((bx, by, bx + cols_ * L + 20, by + rows * L + 20), 12, fill=(150, 62, 44, 255), outline=(60, 28, 20, 255), width=3)
        slab = Image.open(web / "lot.webp").convert("RGBA")
        out = []
        for r in range(rows):
            for c in range(cols_):
                x, y = x0 + c * L, L // 2 + r * L
                img.paste(slab.crop((x % 400, y % 400, x % 400 + L - 4, y % 400 + L - 4)), (x + 2, y + 2))
                d.rectangle((x + 1, y + 1, x + L - 2, y + L - 2), outline=(120, 100, 76, 255), width=2)
                out.append((x, y))
        for i, (x, y) in enumerate(out):
            d.text((x + L // 2, y + L // 2), str(nums[i % len(nums)] + i), fill=(60, 44, 28, 255), font=font, anchor="mm")
        return out

    left = lots(L // 2, 4, [1])
    right = lots(L // 2 + 5 * L, 4, [17])
    colours = seat_colours()

    def tile(name: str, seat: int, x: int, y: int) -> None:
        s = sizes[name]
        t = Image.open(web / f"{name}.seat-{seat}@2x.webp")
        t = t.resize((s["w"] * 1, s["h"] * 1), Image.Resampling.LANCZOS)
        img.alpha_composite(t, (x + L // 2 - t.width // 2, y + L - t.height - 3))

    # a few shops: owners side by side so the grouping reads
    plan = [(left, 5, "tile-bakery", 0), (left, 6, "tile-bakery", 0), (left, 9, "tile-shipyard", 1), (left, 10, "tile-tavern", 1),
            (left, 13, "tile-tavern", 2), (right, 1, "tile-shipyard", 3), (right, 2, "tile-shipyard", 3), (right, 5, "tile-bakery", 2),
            (right, 6, "tile-tavern", 0), (right, 10, "tile-tavern", 0)]
    for grid, i, name, seat in plan:
        x, y = grid[i]
        tile(name, seat, x, y)

    def prop(name: str, x: int, y: int) -> None:
        s = sizes[name]
        p = Image.open(web / f"{name}.webp").convert("RGBA")
        img.alpha_composite(p, (round(x - s["fx"]), round(y - s["fy"])))

    for y in (L * 2, L * 4):
        prop("lamp", L * 5, y)
    prop("linden", L * 5, L * 3 + 20)
    prop("barge", L * 3, cy + L)
    prop("barge", L * 7, cy + L + 24)
    img.crop((0, 0, W, H)).convert("RGB").save(web / "pilot.webp", "WEBP", quality=88)


if __name__ == "__main__":
    paths = kit.paths("quayside")
    sizes = build(paths.clean, paths.web)
    (paths.web / "kit.json").write_text(json.dumps(sizes, indent=1, sort_keys=True) + "\n")
    if "--pilot" in sys.argv:
        pilot(paths.web, sizes)
