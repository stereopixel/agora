"""Taproom's painted parts for the web.

Reads the cleaned kit (`art/kit/clean/taproom/<skin>/`, from `taproom.py clean`) and writes
`web/static/art/taproom/<skin>/`:

- `floor.webp`, `surround.webp`, `monastery.webp`: seamless textures;
- `tile-<name>.webp` (and `@2x`): base and upgraded tavern equipment tiles;
- `card-<name>.webp` (and `@2x`): 2:3 card art windows and card back;
- `monk.seat-N.webp` (and `@2x`): neutral-grey Monastery marker tinted whole to each `--seat-N`;
- `counter-guest`, `moon`, `mug`, `coaster`, `chip-*`, `table-empty`: tokens and chips;
- `kit.json`: sizes and foot points at 1x;
- `pilot.webp` (with `--pilot`): a composite look-test board from the pilot assets for sign-off.

    python3 compose_taproom.py [--skin storybook] [--pilot]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402
from compose_emberholm import outlined, save  # noqa: E402
from followers_marchwall import seat_colours  # noqa: E402

TILES = {"floor": 512, "surround": 512, "monastery": 512}
# Target height in CSS px at 1x (`@2x` is 2x this)
TILE_H = 180
CARD_H = 450  # 1x; @2x (900) is the painted master's native size
PIECE_H = {
    "counter-guest": 72,
    "moon": 64,
    "mug": 64,
    "coaster": 160,
    "chip-thaler": 40,
    "chip-beer": 40,
    "chip-vp": 40,
    "chip-denied": 40,
    "table-empty": 150,
}
SEAT_PIECES = {"monk": 64}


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

    for name in ("tavern-board", "monastery-board"):
        if name in index:
            im = Image.open(clean / f"{name}.png").convert("RGB")
            save(im, web / f"{name}.webp", 86)
            sizes[name] = {"w": im.width, "h": im.height, "board": True}

    for name, meta in index.items():
        if name in TILES or name in SEAT_PIECES or name in ("tavern-board", "monastery-board"):
            continue
        h = TILE_H if name.startswith("tile-") else CARD_H if name.startswith("card-") else PIECE_H.get(name)
        if not h:
            continue
        a = kit.load(clean / f"{name}.png")
        ims = [resized(a, h, k) for k in (1, 2)]
        write(web, name, ims)
        fx, fy = meta.get("foot", (a.shape[1] / 2, a.shape[0]))
        sc = ims[0].height / a.shape[0]
        sizes[name] = {"w": ims[0].width, "h": ims[0].height, "fx": round(fx * sc, 1), "fy": round(fy * sc, 1)}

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
    W, H = 960, 560
    canvas = Image.new("RGBA", (W, H), (42, 28, 19, 255))
    surround = web / "surround.webp"
    if surround.exists():
        tile = Image.open(surround).convert("RGBA")
        for y in range(0, H, tile.height):
            for x in range(0, W, tile.width):
                canvas.paste(tile, (x, y))
    floor = web / "floor.webp"
    if floor.exists():
        tile = Image.open(floor).convert("RGBA")
        board = Image.new("RGBA", (W - 64, H - 64))
        for y in range(0, board.height, tile.height):
            for x in range(0, board.width, tile.width):
                board.paste(tile, (x, y))
        canvas.paste(board, (32, 32))

    # Row 1: pilot cards
    x = 56
    for card in ("card-regular2", "card-guest-wealthy", "card-noble", "card-back"):
        p = web / f"{card}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            canvas.alpha_composite(im, (x, 56))
            x += im.width + 20

    # Row 2: pilot equipment tiles (base vs upgraded)
    x = 56
    for tname in ("tile-cashbox", "tile-cashbox-up", "tile-brewer", "tile-brewer-up"):
        p = web / f"{tname}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            canvas.alpha_composite(im, (x, 270))
            x += im.width + 20

    # Right column: seat-tinted monk pawns + pieces
    y = 64
    for piece in ("monk.seat-0", "monk.seat-1", "monk.seat-2", "counter-guest", "moon", "mug"):
        p = web / f"{piece}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            canvas.alpha_composite(im, (W - im.width - 56, y))
            y += im.height + 12

    save(canvas.convert("RGB"), web / "pilot.webp", 88)
    print(f"wrote {web / 'pilot.webp'}", flush=True)


if __name__ == "__main__":
    kit.args(sys.argv[1:])
    paths = kit.paths("taproom")
    build(paths.clean, paths.web)
    if "--pilot" in sys.argv[1:]:
        compose_pilot(paths.web)
