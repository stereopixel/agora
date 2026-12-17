"""Layout guides for Briarwood's clearings: a grey disc per slot count on magenta, with the
building pads where the table stands buildings, for the image generator to repaint.

Where things stand in a glade comes from the table's `px-layout.json` (art pixels from the glade's
centre, `rPx` to the ring). A guide draws that at `K` guide pixels per art pixel: the clearing
reaches `CLEAR` times the ring, and each pad is an ellipse `PAD` art pixels across, centred on its
slot. The clean step cuts each clearing at its disc and reports one painted more than 8% off.

    python3 guides_glade.py          # writes guides/briarwood-clearings.png and clearing.json
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
LAYOUT = json.loads((ROOT / "web/src/lib/games/briarwood/board/px-layout.json").read_text())
K = 5  # guide pixels per art pixel
CLEAR = 1.07  # the clearing radius, in rings
PAD = (18, 10.5)  # a building pad's half-width and half-height, art pixels
SLOTS = (1, 2, 3)  # every map's glades have 1-3 slots
W, H = 2600, 1000
MAGENTA = (255, 0, 255)
BODY, PADS, EDGE = (150, 150, 150), (95, 95, 95), (40, 40, 40)
OUT = Path(__file__).parent / "guides"


def radius() -> float:
    """A clearing's radius, guide pixels."""
    return LAYOUT["rPx"] * CLEAR * K


def centres(n: int = len(SLOTS)) -> list[tuple[float, float]]:
    """Where the guide's clearings are, left to right (guide pixels)."""
    d = 2 * radius()
    gap = (W - n * d) / (n + 1)
    return [(gap * (i + 1) + d * (i + 0.5), H / 2) for i in range(n)]


def pads(slots: int, cx: float, cy: float) -> list[tuple[float, float, float, float]]:
    """A clearing's pads as boxes (guide pixels)."""
    return [
        (cx + (x - PAD[0]) * K, cy + (y - PAD[1]) * K, cx + (x + PAD[0]) * K, cy + (y + PAD[1]) * K)
        for x, y in LAYOUT["slots"][str(slots)]
    ]


def main() -> None:
    img = Image.new("RGB", (W, H), MAGENTA)
    d = ImageDraw.Draw(img)
    r = radius()
    for slots, (cx, cy) in zip(SLOTS, centres()):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=BODY, outline=EDGE, width=3)
        for box in pads(slots, cx, cy):
            d.ellipse(box, fill=PADS, outline=EDGE, width=3)
    OUT.mkdir(exist_ok=True)
    img.save(OUT / "briarwood-clearings.png")
    (OUT / "clearing.json").write_text(json.dumps({"k": K, "clear": CLEAR, "radius_px": r}))
    print(OUT / "briarwood-clearings.png")


if __name__ == "__main__":
    main()
