"""Build Marchwall's pixel art into web/static/art/marchwall/px/ (`just px marchwall [id...]`).

Each sprite is drawn by its own function (tile.py with town.py, church.py and hamlet.py; folk.py;
scenery.py); this only lists them. Tiles are drawn once per turn, because in 3/4 view what stands on a
tile always shows its south face, and in two layers: `tile-<layout>-<rot>` is the ground and
`tile-<layout>-<rot>-up` what stands on it, so the board can draw the lines between tiles on the
ground and under the walls and houses. Where followers stand on each turn (stands.py) goes to the
table's `stands.json`. Followers are seated (`.seat-N.png`) in
a stronger seat colour with a second dark line, so they stand off busy ground.
"""

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(ROOT / "art" / "pixel"), str(HERE)]

import folk  # noqa: E402
import stands  # noqa: E402
import scenery  # noqa: E402
import tile  # noqa: E402
from publish import build, ink_ring, render_seated, trim  # noqa: E402

OUT = ROOT / "web" / "static" / "art" / "marchwall" / "px"
STANDS = ROOT / "web" / "src" / "lib" / "games" / "marchwall" / "stands.json"
TILE = 160
LAYOUTS = [t["id"] for t in json.loads((ROOT / "web" / "src" / "lib" / "games" / "marchwall" / "tiles.json").read_text())]


def piece(name):
    def draw(seat):
        return ink_ring(trim(render_seated(folk.SPRITES, name, seat, chroma=1.3)))

    return draw


def jobs():
    """id -> (render(seat_hex or None), seated?)"""
    shapes = tile.shapes()
    out = {}
    for lay in LAYOUTS:
        for rot in range(4):
            for n, suffix in enumerate(("", "-up")):
                out[f"tile-{lay}-{rot}{suffix}"] = (
                    lambda _s, lay=lay, rot=rot, n=n: tile.layers(lay, rot, TILE, shapes[lay])[n],
                    False,
                )
    out["follower"] = (piece("follower"), True)
    out["herder"] = (piece("herder"), True)
    out["countryside"] = (lambda _s: scenery.draw(256), False)
    return out


def write_stands():
    """stands.json: {layout: [per turn {towns, roads, fields: [[x, y]], priory: [x, y] | null}]}."""
    shapes = tile.shapes()
    pt = lambda p: [float(p[0]), float(p[1])]
    out = {}
    for lay in LAYOUTS:
        out[lay] = []
        for rot in range(4):
            s = stands.stands(lay, rot, TILE, shapes[lay])
            out[lay].append({k: [pt(p) for p in s[k]] for k in ("towns", "roads", "fields")} | {"priory": pt(s["priory"]) if s["priory"] else None})
    STANDS.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(f"stands.json: {len(out)} layouts x 4 turns", flush=True)


if __name__ == "__main__":
    only = set(sys.argv[1:])
    build(OUT, jobs(), only)
    if not only or any(i.startswith("tile-") for i in only):
        write_stands()
