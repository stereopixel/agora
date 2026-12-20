"""Driftwake's painted parts for the web.

Reads the cleaned kit (`art/kit/clean/driftwake/<skin>/`, from `driftwake.py clean`) and writes
`web/static/art/driftwake/<skin>/`:

- `surround.webp`, `deck.webp`: seamless space and starship deck textures;
- `card-<kind>.webp`, `card-back.webp`, `crew-<id>.webp` (and `@2x`): 2:3 card art windows;
- `contract-<kind>.webp` (and `@2x`): 16:10 contract banners;
- `maker-<id>.webp` (and `@2x`): manufacturer badges for ship parts;
- `ship-pawn.seat-N.webp` (and `@2x`): neutral-grey starship miniature tinted whole to each `--seat-N`;
- `badge-leader`, `tok-prestige`, `tok-credits`, `tok-bonus`: tokens;
- `ship-bay.webp`: top-down starship hull deck schematic;
- `kit.json`: sizes and foot points at 1x;
- `pilot.webp` (with `--pilot`): a composite look-test board from the pilot assets for sign-off.

    python3 compose_driftwake.py [--skin storybook] [--pilot]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402
from compose_emberholm import outlined, save  # noqa: E402
from followers_marchwall import seat_colours  # noqa: E402

TILES = {"surround": 512, "deck": 512}
# Target height in CSS px at 1x (`@2x` is 2x this; sized so 4K/2160p cards stay crisp)
CARD_H = 300
CONTRACT_H = 220
MAKER_H = 112
PIECE_H = {
    "badge-leader": 56,
    "tok-prestige": 44,
    "tok-credits": 44,
    "tok-bonus": 48,
    "tok-objective": 44,
}
SEAT_PIECES = {"ship-pawn": 64}


def resized(a: np.ndarray, h_px: int, k: int) -> Image.Image:
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), "RGBA")
    h = round(h_px * k)
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.Resampling.LANCZOS)


def write(web: Path, name: str, ims: list[Image.Image]) -> None:
    for im, suffix in zip(ims, ("", "@2x")):
        save(im, web / f"{name}{suffix}.webp")


def build(clean: Path, web: Path) -> dict:
    kit_file = clean / "kit.json"
    if not kit_file.exists():
        return {}
    index = json.loads(kit_file.read_text())
    web.mkdir(parents=True, exist_ok=True)
    sizes: dict = {}

    for name, px in TILES.items():
        if name in index:
            im = Image.open(clean / f"{name}.png").convert("RGB").resize((px, px), Image.Resampling.LANCZOS)
            save(im, web / f"{name}.webp", 84)
            sizes[name] = {"w": px, "h": px, "tile": True}

    if "ship-bay" in index:
        im = Image.open(clean / "ship-bay.png").convert("RGB")
        save(im, web / "ship-bay.webp", 86)
        sizes["ship-bay"] = {"w": im.width, "h": im.height, "board": True}

    for name, meta in index.items():
        if name in TILES or name in SEAT_PIECES or name == "ship-bay":
            continue
        if name.startswith("card-") or name.startswith("crew-"):
            h = CARD_H
        elif name.startswith("contract-"):
            h = CONTRACT_H
        elif name.startswith("maker-"):
            h = MAKER_H
        else:
            h = PIECE_H.get(name)
        if not h:
            continue
        a = kit.load(clean / f"{name}.png")
        ims = [resized(a, h, k) for k in (1, 2)]
        write(web, name, ims)
        fx, fy = meta.get("foot", (a.shape[1] / 2, a.shape[0]))
        sc = ims[0].height / a.shape[0]
        sizes[name] = {
            "w": ims[0].width,
            "h": ims[0].height,
            "fx": round(fx * sc, 1),
            "fy": round(fy * sc, 1),
        }

    colours = seat_colours()
    for name, h in SEAT_PIECES.items():
        if name not in index:
            continue
        a = kit.load(clean / f"{name}.png")
        fx, fy = index[name].get("foot", (a.shape[1] / 2, a.shape[0]))
        write(web, name, [outlined(resized(a, h, k), k)[0] for k in (1, 2)])
        for s, colour in enumerate(colours):
            lum = a[..., :3].mean(-1, keepdims=True)
            t = np.dstack([np.clip(colour * (0.45 + lum), 0, 1), a[..., 3:]])
            ims = [outlined(resized(t, h, k), k)[0] for k in (1, 2)]
            write(web, f"{name}.seat-{s}", ims)
        sc = h / a.shape[0]
        sizes[name] = {
            "w": round(a.shape[1] * sc),
            "h": h,
            "fx": round(fx * sc, 1),
            "fy": round(fy * sc, 1),
            "seats": True,
        }

    (web / "kit.json").write_text(json.dumps(sizes, indent=1, sort_keys=True) + "\n")
    return sizes


def compose_pilot(web: Path) -> None:
    """Composes a look-test board (`pilot.webp`) from whatever pilot assets are built."""
    W, H = 960, 580
    canvas = Image.new("RGBA", (W, H), (16, 24, 39, 255))
    sur = web / "surround.webp"
    if sur.exists():
        tile = Image.open(sur).convert("RGBA").resize((320, 320), Image.Resampling.LANCZOS)
        for y in range(0, H, tile.height):
            for x in range(0, W, tile.width):
                canvas.paste(tile, (x, y))

    # Central deck panel
    pad_x, pad_y = 48, 36
    deck_w, deck_h = W - pad_x * 2, H - pad_y * 2
    deck_f = web / "deck.webp"
    if deck_f.exists():
        dt = Image.open(deck_f).convert("RGBA").resize((256, 256), Image.Resampling.LANCZOS)
        panel = Image.new("RGBA", (deck_w, deck_h), (28, 40, 58, 255))
        for y in range(0, deck_h, dt.height):
            for x in range(0, deck_w, dt.width):
                panel.paste(dt, (x, y))
        canvas.paste(panel, (pad_x, pad_y))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([pad_x, pad_y, pad_x + deck_w, pad_y + deck_h], outline=(210, 178, 114, 180), width=2)

    # Row 1: 4 contract banners
    contracts = ["contract-rescue", "contract-haul", "contract-bounty", "contract-survey"]
    cx = pad_x + 24
    for name in contracts:
        p = web / f"{name}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            im.thumbnail((196, 124), Image.Resampling.LANCZOS)
            canvas.alpha_composite(im, (cx, pad_y + 24))
            cx += 206

    # Row 2: 4 action cards
    actions = ["card-reactor", "card-thruster", "card-shield", "card-back"]
    ax = pad_x + 24
    for name in actions:
        p = web / f"{name}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            im.thumbnail((120, 180), Image.Resampling.LANCZOS)
            canvas.alpha_composite(im, (ax, pad_y + 172))
            ax += 136

    # Right side of Row 2: tokens + 4 seat-tinted ship pawns
    tx = pad_x + 580
    ty = pad_y + 178
    for name in ("badge-leader", "tok-prestige", "tok-credits", "tok-bonus"):
        p = web / f"{name}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            canvas.alpha_composite(im, (tx, ty))
            tx += im.width + 14

    px = pad_x + 580
    py = pad_y + 260
    for s in range(4):
        p = web / f"ship-pawn.seat-{s}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            canvas.alpha_composite(im, (px, py))
            px += im.width + 12

    save(canvas.convert("RGB"), web / "pilot.webp", 88)
    print(f"wrote {web / 'pilot.webp'}")


def main() -> None:
    paths = kit.paths("driftwake")
    sizes = build(paths.clean, paths.web)
    print(f"composed {len(sizes)} assets into {paths.web}")
    if "--pilot" in sys.argv:
        compose_pilot(paths.web)


if __name__ == "__main__":
    main()
