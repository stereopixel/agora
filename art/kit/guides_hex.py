"""Layout guides for Emberholm's land slabs (pointy-top regular hexagons): grey hexagons on magenta
for the image generator to repaint, each at the size the board draws a hex.

The island's hexes have their corner 1 unit from the centre (`maps/*.json`), so a hex is
sqrt(3) wide and 2 tall. A guide hexagon is that shape at `K` pixels per unit, flat grey: tiles have no
rim, the terrain is painted to the edge so neighbours butt together quietly. The clean
step cuts each slab at its hexagon and reports any slab painted more than 8% off.

    python3 guides_hex.py                    # writes guides/emberholm-land-N.png and hex.json
"""

from __future__ import annotations

import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

K = 400  # guide pixels per unit (one hex is 693 x 800)
W, H = 2720, 1530
MAGENTA = (255, 0, 255)
BODY, EDGE = (150, 150, 150), (40, 40, 40)
OUT = Path(__file__).parent / "guides"


def hexagon(cx: float, cy: float, r: float) -> list[tuple[float, float]]:
    """A pointy-top hexagon's six corners, clockwise from the top."""
    return [(cx + r * math.sin(a), cy - r * math.cos(a)) for a in (math.pi / 3 * i for i in range(6))]


def draw_slab(d: ImageDraw.ImageDraw, cx: float, cy: float) -> None:
    d.polygon(hexagon(cx, cy, K), fill=BODY)
    d.line(hexagon(cx, cy, K) + [hexagon(cx, cy, K)[0]], fill=EDGE, width=3)


def centres(slabs: int) -> list[tuple[float, float]]:
    """Where a guide sheet's hexagons are, left to right (guide pixels)."""
    gap = (W - slabs * math.sqrt(3) * K) / (slabs + 1)
    return [(gap * (i + 1) + math.sqrt(3) * K * (i + 0.5), H / 2) for i in range(slabs)]


def sheet(n: int, slabs: int) -> Path:
    img = Image.new("RGB", (W, H), MAGENTA)
    d = ImageDraw.Draw(img)
    for cx, cy in centres(slabs):
        draw_slab(d, cx, cy)
    OUT.mkdir(exist_ok=True)
    path = OUT / f"emberholm-land-{n}.png"
    img.save(path)
    return path


def main() -> None:
    for n, slabs in enumerate((3, 3, 3, 3, 3), 1):
        print(sheet(n, slabs))
    (OUT / "hex.json").write_text(
        json.dumps({"unit_px": K, "width_units": math.sqrt(3), "height_units": 2.0})
    )


if __name__ == "__main__":
    main()
