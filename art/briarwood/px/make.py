"""Build Briarwood's pixel art into web/static/art/briarwood/px/ (`just px briarwood [id...]`).

Each sprite is drawn by its own function (folk.py, buildings.py, icons.py); this only renders them,
once per seat colour for sprites with seat cloth (`<id>.seat-N.png`, the colours read from
`--seat-N` in web/src/app.css), and writes `index.json` with every sprite's native size, so the
table can draw it at a whole-number scale (`PixelSprite.svelte`).
"""

import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(ROOT / "art" / "pixel"), str(HERE)]

import buildings  # noqa: E402
import folk  # noqa: E402
import icons  # noqa: E402
import items  # noqa: E402
import cardart  # noqa: E402
import tokens  # noqa: E402
import buildings_x  # noqa: E402
import folk_x  # noqa: E402
import scenery_x  # noqa: E402
from canvas import paste  # noqa: E402
from publish import build, head  # noqa: E402

OUT = ROOT / "web" / "static" / "art" / "briarwood" / "px"
MAPS = ("standard", "lake", "mountain", "frost")
# each faction's own colour, for its portrait
FACTION_SEAT = {
    "cat": "#d55e00",
    "eagle": "#2f8fcc",
    "hedgehog": "#009e73",
    "otter": "#7b8797",
    "lizard": "#c98a2a",
    "trader": "#2a8a90",
    "mole": "#b0503a",
    "crow": "#6a4a9a",
}


def painted_map(map_id):
    """A whole map's scene (no pieces: the table stands those on it), its suit plaques, and the
    transform from the map file's points to its pixels."""
    import map as mapmod

    cv, info = mapmod.draw(map_id)
    img = cv.render()
    dx, dy = mapmod.PX_LAYOUT["plaque"]
    for g in info["glades"]:
        if g.get("suit"):
            pl = mapmod.plaque(g["suit"])
            ph, pw = pl.shape[:2]
            paste(img, pl, int(g["px"] + dx - pw // 2), int(g["py"] + dy - ph))
    return img, info["transform"]


def jobs():
    """id -> (render(seat_hex or None), seated?)"""
    out = {}
    for name in folk.SPRITES:
        out[name] = (lambda s, n=name: folk.render(n, s), True)
        out[f"head-{name}"] = (lambda s, n=name: head(folk.render(n, FACTION_SEAT[n])), False)
    for name in folk_x.SPRITES:
        out[name] = (lambda s, n=name: folk_x.render(n, s), True)
        out[f"head-{name}"] = (lambda s, n=name: head(folk_x.render(n, FACTION_SEAT[n])), False)
    for name in buildings_x.SPRITES:
        out[name] = (lambda s, n=name: buildings_x.render(n, s), True)
    for name in ("sawmill", "workshop", "lodge", "roost", "den"):
        out[name] = (lambda s, n=name: buildings.render(n, s), True)
    out["timber"] = (lambda s: tokens.render("timber"), False)
    for name in ("dam", "unrest"):
        out[name] = (lambda s, n=name: tokens.render(n, s), True)
    out["ruin"] = (lambda s: buildings.render("ruin"), False)
    for suit in ("fox", "rabbit", "mouse", "bird"):
        out[f"suit-{suit}"] = (lambda s, n=suit: icons.icon(n), False)
    for suit in cardart.SUITS:
        out[f"card-{suit}"] = (lambda s, n=suit: cardart.view(n), False)
    for name in cardart.EMBLEMS:
        out[f"emblem-{name}"] = (lambda s, n=name: cardart.emblem(n), False)
    for name in items.SPRITES:
        out[f"item-{name}"] = (lambda s, n=name: items.render(n), False)
    import tile

    for m in MAPS:
        out[f"woods-tile-{m}"] = (lambda s, m=m: tile.draw(m).render(), False)
    for name in scenery_x.SPRITES:
        out[name] = (lambda s, n=name: scenery_x.render(n), False)

    import map as mapmod

    for suit in ("fox", "rabbit", "mouse"):
        out[f"plaque-{suit}"] = (lambda s, n=suit: mapmod.plaque(n), False)
    # every map; one whose suits are dealt each game (frost, lake, mountain) has no suit marks painted:
    # the table stands its suit plaques and rings on it
    for m in MAPS:
        out[f"map-{m}"] = (lambda s, m=m: painted_map(m), False)
    return out


if __name__ == "__main__":
    build(OUT, jobs(), set(sys.argv[1:]))
