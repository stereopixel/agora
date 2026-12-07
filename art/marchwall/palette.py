"""Marchwall's colours: every colour the art uses, in one place, and the check that keeps them off the
players' colours.

    python3 art/marchwall/palette.py          # lists any colour too close to a seat colour; exits 1

Scenery is warm, light and soft, never a seat colour: the followers are the strong colours (and the
banner, which is ivory so it stands out by light, not hue). A colour passes if it is grey enough
(HSV saturation at most `MAX_SAT`), or dark enough to read as ink, or at least `MIN_HUE` degrees
of hue from every seat colour in `web/src/app.css` (`--seat-N`).

Loaded by build.py into its namespace before the other parts, so its names are theirs (`GROUND`,
`ROOF`, ...); it needs no bpy, so the check runs anywhere.
"""

import colorsys
import pathlib
import re
import sys

# a scenery colour clashes with a seat colour when it is near it in hue AND in strength:
# within MIN_HUE degrees of hue, within SAT_GAP of saturation and within VAL_GAP of lightness.
# Seats are strong mid-tones, so warm, light, softer scenery stays clear of them.
MAX_DARK = 0.22  # a value this low is ink, whatever its hue
MIN_HUE = 30.0
SAT_GAP = 0.18
VAL_GAP = 0.2

# the land: sunny light grass (the first colour is the flat one the mottling fades to at every edge)
GROUND = ("#abc06e", "#9fb564", "#b9cd7f", "#a5ba69")
# roads: cream sand, a shade darker in the ruts, a warm grey verge
DIRT = ("#f1e1b4", "#e8d6a6", "#f6e9c4")
RUT = "#d8c592"
VERGE = ("#c4bf92", "#b8b384", "#cdc89e")
FLAG = "#e2d3a8"  # flagstones laid in the road
PEBBLE = "#cfc3a4"
# towns
FLOOR = ("#e0cfae", "#d6c4a1", "#e8d9bb")
COBBLE = "#c4b190"
SQUARE = "#dcc98e"  # the village green
YARD = "#d3cc9a"  # the shrine's yard
# stone: warm sandstone
WALL = ("#cdbda3", "#dacbb2", "#c4b49a")
WALLCAP = ("#e6d9c2", "#efe4d0")
PLINTH = ("#a39379", "#b3a389")
FOOTING = ("#b5a68c", "#c4b79d", "#d0c4ab")
SHRINE = ("#d8ccb8", "#e6dccb", "#c8bba5")
MORTAR = "#6a5a48"
SLIT = "#4a3c30"
# houses: cream plaster, timber, one terracotta roof colour (a city reads as one mass); shades differ in value only
PLASTER = ("#f7ecd5", "#f1e4c9", "#ebdcbe")
BEAM = "#5e4636"
DOOR = "#4e3a2c"
SHUTTER = "#dcc3a0"
ROOF = "#f2ad8c"
SLATE = "#5e5c68"  # the shrine's roof
def _shade(h, k):
    c = [int(h[i : i + 2], 16) * k for i in (1, 3, 5)]
    return "#" + "".join(f"{min(255, round(v)):02x}" for v in c)


ROOFS = tuple(_shade(ROOF, k) for k in (1.0, 0.95, 0.98, 0.96, 0.97))
POST = "#5e4636"
# growth: dusty terracotta, mauve and sage rosettes (base, middle, tip of the leaf); greige boulders
PLANTS = (
    ("#6f9a55", "#8fb86e", "#b4d58f"),
    ("#789e5e", "#98bd76", "#bcd99a"),
    ("#6a9363", "#8db57f", "#b0d0a0"),
)
ROCKS = ("#d2c6b0", "#c2b49c", "#ded3be", "#b8aa92")
BLADES = ("#8fb35a", "#b9c46a", "#e0c880")
STALK = "#f3ead8"
# light: pale and barely coloured, so it is never mistaken for a seat
GLOW = "#fff0cc"  # veins, crystals, caps, shrine pillars
LAMP = "#f3e3c4"  # windows, slits, lanterns
INK = "#6a4a36"  # the outline round things
# the city banner: royal violet (no seat is violet), ivory crest, deep violet trim
BANNER = "#7b45c9"
CREST = "#fff4d8"
TRIM = "#2e1a52"
RING = "#fff4d8"
GEM = "#fffaf0"


def colours():
    """Every colour above, by name: a string or a tuple of them."""
    return {k: v for k, v in globals().items() if k.isupper() and isinstance(v, (str, tuple)) and not k.startswith("MAX") and not k.startswith("MIN")}


def flat():
    for name, v in colours().items():
        for i, c in enumerate([v] if isinstance(v, str) else v):
            if isinstance(c, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", c):
                yield (name if isinstance(v, str) else f"{name}[{i}]"), c


def hsv(h):
    r, g, b = (int(h[i : i + 2], 16) / 255 for i in (1, 3, 5))
    hh, s, v = colorsys.rgb_to_hsv(r, g, b)
    return hh * 360, s, v


def seats(css=None):
    css = css or (pathlib.Path(__file__).resolve().parents[2] / "web" / "src" / "app.css")
    return {int(n): c for n, c in re.findall(r"--seat-(\d):\s*(#[0-9a-fA-F]{6})", pathlib.Path(css).read_text())}


def problems(seat_colours=None):
    """Colours that are saturated, not dark, and within `MIN_HUE` of a seat colour."""
    seat_colours = seat_colours or seats()
    out = []
    for name, c in flat():
        h, s, v = hsv(c)
        if v <= MAX_DARK or s < 0.12:  # ink, or grey/cream: no hue to speak of
            continue
        for n, sc in seat_colours.items():
            sh, ss, sv = hsv(sc)
            d = abs(h - sh)
            d = min(d, 360 - d)
            if d < MIN_HUE and abs(s - ss) < SAT_GAP and abs(v - sv) < VAL_GAP:
                out.append(f"{name} {c} (hue {h:.0f}, sat {s:.2f}, val {v:.2f}) is too near seat {n} {sc}")
    return out


if __name__ == "__main__":
    bad = problems()
    n = len(list(flat()))
    for line in bad:
        print(line)
    print(f"{n} colours checked against {len(seats())} seat colours: {len(bad)} too close")
    sys.exit(1 if bad else 0)
