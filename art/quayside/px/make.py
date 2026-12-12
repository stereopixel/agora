"""Build Quayside's pixel art into web/static/art/quayside/px/ (`just px quayside [id...]`).

Renders:
- `town.png` (full painted 1970s harbour town at L=96 art px/lot, with `transform` in `index.json`)
- `tile-<trade>.seat-N.png` (all 12 trades × 8 seat colours, plus neutral base)
- `stake.seat-N.png` (owned-but-unbuilt lot marker × 8 seat colours, plus neutral base)
"""

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(ROOT), str(ROOT / "art" / "pixel"), str(HERE)]

import ground  # noqa: E402
import marks  # noqa: E402
import tiles  # noqa: E402
from publish import build, render_seated  # noqa: E402

OUT = ROOT / "web" / "static" / "art" / "quayside" / "px"
L = 96


def jobs():
    """id -> (draw(seat_hex or None), seated?)"""
    out = {}
    out["town"] = (lambda s: ground.draw(L), False)
    out["surround-town"] = (lambda s: ground.draw_surround_town(128), False)
    out["surround-sea"] = (lambda s: ground.draw_surround_sea(128), False)
    for trade in tiles.TRADES:
        out[f"tile-{trade}"] = (lambda s, t=trade: tiles.render(t, L, s), True)
    out["stake"] = (lambda s: render_seated(marks.SPRITES, "stake", s), True)
    return out


if __name__ == "__main__":
    build(OUT, jobs(), set(sys.argv[1:]))
