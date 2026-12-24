"""Hedgerow's art set: 180 birds painted twelve to a sheet, cut by script.

    python3 art/kit/hedgerow.py prompts     writes prompts/hedgerow.md from hedgerow_birds.txt
    python3 art/kit/hedgerow.py build [--skin <set>]   cuts src/hedgerow/<set>/ into web/static/art/hedgerow/<set>/

A bird sheet is three rows of four square pictures with magenta between them, so nothing is cut out
of its background: `pictures` finds the rectangles, checks their number and shape, and trims each
edge. A sheet not painted yet is drawn by `hedgerow_standin.py`, so the table always has all of it.
"""

from __future__ import annotations

import json
import pathlib
import re
import sys

import numpy as np
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import hedgerow_place  # noqa: E402
import kit  # noqa: E402

PATHS = kit.paths("hedgerow")
CARD = (440, 616)  # 5 : 7, twice its size on screen
BIRD_SIZE = (560, 560)  # the card places it itself, clear of its name and words
BANDS = ["reserve-copse", "reserve-meadow", "reserve-mere"]
BAND = (1800, 300)
TOKENS = ["grub", "seed", "berry", "fish", "vole", "egg"]
NESTS = ["nest-ground", "nest-tussock", "nest-branch", "nest-hole", "nest-odd", "feeder"]
BACKS = ["back-bird", "back-study"]
STUDIES = [
    ("Mind Your Feet", "a clutch of speckled eggs in a scrape on bare ground beside a pair of walking boots"),
    ("In the Long Grass", "a cup nest of dry grass hidden deep in a tall tussock"),
    ("Up in the Branches", "a twig nest high in the fork of an oak"),
    ("Holes and Hollows", "an old tree trunk with a round nest hole, a feather caught on its rim"),
    ("Still Waters", "a mirror-calm lake at dawn with a few ducks far off among mist"),
    ("Tide Tables", "a tidal estuary with lines of bird footprints crossing the mud"),
    ("Dawn Chorus", "the first sun over a hedge full of small singing birds in silhouette"),
    ("Seed Merchants", "a heavy sunflower head and thistles spilling seed"),
    ("Hooked Bills", "a bird of prey circling over a hillside, small in a big sky"),
    ("Woodland Register", "a sunlit ride through an old wood with a carved tree trunk"),
    ("Turning Stones", "a mossy stone tipped over with beetles and worms under it"),
    ("Gleaners", "a stubble field after harvest with a few stooks of corn"),
    ("Hips and Haws", "a bramble and hawthorn branch loaded with red and black berries"),
    ("Gone Fishing", "a clear brown trout stream with fish holding in the current"),
    ("Night Shift", "a moonlit field edge with a small vole on its run through the grass"),
    ("Long Shadows", "the long shadow of a huge winged bird sliding over a green hill"),
    ("Pocket Sized", "a tiny bird's nest with an acorn and a thimble beside it for size"),
    ("Everyday Birds", "a garden fence and bird table with ordinary brown birds"),
    ("Full House", "a wide nest with four pale blue eggs seen from above"),
    ("No Fixed Address", "a skein of birds passing over fields, wood and water"),
    ("First Impressions", "a bird landing with spread wings on a gatepost"),
    ("The Winter Larder", "a hollow in an oak stuffed with acorns and hazelnuts, snow outside"),
    ("Flocks at Dusk", "a great swirling flock over reeds in an orange sunset"),
    ("Top to Bottom", "a hillside seen from the side: wood on top, meadow in the middle, lake below"),
    ("A Bit of Everything", "a naturalist's table with feathers of many kinds laid in rows"),
    ("Favourite Corner", "a worn wooden bench under a hedge with a flask and field glasses"),
]
COVER = kit.ROOT / "web/static/art/covers/hedgerow.webp"  # the home page's
SPARES = {"bird-black-redstart", "bird-sanderling"}  # painted on sheet 25, not in the deck
PLACES = kit.ROOT / "web/src/lib/games/hedgerow/bird-places.json"
WARN = 0.12  # how far a picture's shape may be from what was asked


def slug(name: str) -> str:
    return re.sub(r"[^a-z]+", "-", name.lower().replace("'", "")).strip("-")


def birds() -> list[tuple[str, list[tuple[str, str]]]]:
    """The bird sheets: where each is set, and its birds."""
    out: list[tuple[str, list[tuple[str, str]]]] = []
    for line in (HERE / "hedgerow_birds.txt").read_text().splitlines():
        if line.startswith("## "):
            out.append((line[3:], []))
        elif line and line[0] != "#":
            name, marks = line.split("|")
            out[-1][1].append((name, marks))
    return out


def bird_sheet(i: int) -> str:
    """The name of the i-th sheet after the pilot: 06 to 19, then 25, which came last."""
    return f"{6 + i if i < 14 else 11 + i:02}-birds"


def sheets() -> dict[str, tuple[list[str], int]]:
    """The sheets of whole pictures: what is on each, and how many to a row."""
    pilot, *rest = birds()
    s = {"01-reserve": (BANDS, 1), "02-birds-pilot": ([f"bird-{slug(n)}" for n, _ in pilot[1]], 2)}
    s["04-backs"] = (BACKS, 2)
    for i, (_, some) in enumerate(rest):
        s[bird_sheet(i)] = ([f"bird-{slug(n)}" for n, _ in some], 4)
    ids = [f"study-{slug(n)}" for n, _ in STUDIES]
    s["20-studies"] = (ids[:12], 6)
    s["21-studies"] = (ids[12:], 7)
    s["23-twitcher"] = (["twitcher", "back-plan"], 2)
    return s


def pictures(img: np.ndarray, count: int, name: str) -> list[np.ndarray]:
    """The rectangles on a magenta sheet, row by row. A pink patch inside one does no harm: only the
    outer edge of each counts."""
    solid = ndimage.binary_opening(kit.key(img)[..., 3] > 0.5, iterations=4)
    lab, n = ndimage.label(solid)
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    if n < count:
        raise SystemExit(f"{name}: {n} pictures found, {count} expected: paint it again")
    boxes = ndimage.find_objects(lab)
    main = [boxes[i] for i in np.argsort(sizes)[::-1][:count]]
    tall = np.median([b[0].stop - b[0].start for b in main])
    top = min(b[0].start for b in main)
    main.sort(key=lambda b: (round((b[0].start - top) / tall), b[1].start))
    shapes = [(b[1].stop - b[1].start) / (b[0].stop - b[0].start) for b in main]
    for i, s in enumerate(shapes):
        if abs(s / np.median(shapes) - 1) > WARN:
            print(f"  {name}: picture {i + 1} is not shaped like the others ({s:.2f}), look at it")
    out = []
    for b in main:
        y0, y1, x0, x1 = b[0].start, b[0].stop, b[1].start, b[1].stop
        inset = max(3, round((x1 - x0) * 0.012))  # past the soft pink edge
        out.append(img[y0 + inset : y1 - inset, x0 + inset : x1 - inset, :3])
    return out


def cover(img: np.ndarray, w: int, h: int, low: float = 0.35) -> np.ndarray:
    """Fills w x h, losing sides evenly, and more from the foot than the head."""
    ih, iw = img.shape[:2]
    if iw / ih > w / h:
        cw = round(ih * w / h)
        img = img[:, (iw - cw) // 2 : (iw - cw) // 2 + cw]
    else:
        ch = round(iw * h / w)
        y = round((ih - ch) * low)
        img = img[y : y + ch]
    return kit.resize(np.dstack([img, np.ones(img.shape[:2], np.float32)]), w, h)


def source(sheet: str) -> np.ndarray:
    found = sorted(PATHS.src.glob(f"sheet-{sheet}.*"))
    if found:
        return kit.load(found[0])
    import hedgerow_standin

    print(f"  {sheet}: not painted yet, drawn")
    return hedgerow_standin.sheet(sheet)


def both(img: np.ndarray, id_: str) -> None:
    """The picture for sharp screens, and at half that."""
    h, w = img.shape[:2]
    kit.save(img, PATHS.web / f"{id_}@2x.webp", 84)
    kit.save(kit.resize(img, w // 2, h // 2), PATHS.web / f"{id_}.webp", 84)


def build() -> None:
    PATHS.web.mkdir(parents=True, exist_ok=True)
    for old in PATHS.web.glob("*.webp"):
        old.unlink()
    skin = PATHS.web.name
    where: dict[str, tuple[float, float]] = {}
    for name, (ids, _) in sheets().items():
        for id_, pic in zip(ids, pictures(source(name), len(ids), name)):
            if id_ in SPARES:
                continue
            size = BAND if id_ in BANDS else BIRD_SIZE if id_.startswith("bird-") else CARD
            both(cover(pic, *size), id_)
            if id_.startswith("bird-"):
                small = cover(pic, hedgerow_place.N, hedgerow_place.N)
                where[id_[5:]] = hedgerow_place.place(small, id_[5:], skin)
    places = json.loads(PLACES.read_text()) if PLACES.exists() else {}
    text = json.dumps({**places, skin: dict(sorted(where.items()))}, indent="\t")
    PLACES.write_text(re.sub(r"\[\s+([\d.]+),\s+([\d.]+)\s+\]", r"[\1, \2]", text) + "\n")
    for name, ids in {"03-tokens": TOKENS, "22-nests": NESTS}.items():
        for id_, piece in zip(ids, kit.cut(kit.key(source(name)), len(ids))):
            h, w = piece["img"].shape[:2]
            by = 192 / max(w, h)
            both(kit.resize(piece["img"], round(w * by), round(h * by)), id_)
    ground = kit.seamless(source("05-table"), 1024)
    both(np.dstack([ground, np.ones(ground.shape[:2], np.float32)]), "ground")
    both(cover(source("02-birds-pilot"), 480, 320), "preview")
    kit.save(cover(source("24-cover"), 1600, 900), COVER, 82)
    print("hedgerow:", len(list(PATHS.web.glob("*@2x.webp"))), "pictures")


SQUARE = "an exact square"
UPRIGHT = "an upright rectangle 2 units wide and 3 units tall"
PICTURES = (
    "<<plate>>. {n} separate pictures in {rows}, each {shape} with square corners, all exactly "
    "the same size, in straight rows and columns with an even gap between them, not touching. Each is painted edge to edge, with no frame, no border and no rounded "
    "corners. Perfectly flat solid magenta #FF00FF between and around them. No text, no letters, no "
    "numbers, no labels."
)
BIRD = (
    "Every picture shows ONE bird, whole, not cut off, in the upper middle: the top tenth is plain soft "
    "background, the bird's head is about a quarter down from the top, its body just above the middle, "
    "and its feet no lower than two thirds down; it takes up about two thirds of the width, seen from the "
    "side. The lowest third is quiet and simple (grass, water, soft leaves), because words are printed "
    "there. Long-necked and long-legged birds are painted smaller, so that they fit the same way. Each is a real species, true to life as in a good field guide: "
    "the right colours, bill, legs and shape. The setting is soft and pale behind a crisp bird"
)


def write_prompts() -> None:
    old = (HERE / "prompts" / "hedgerow.md").read_text()
    keep = {b.split("\n", 1)[0].strip(): b for b in re.split(r"(?m)^(?=sheet-\d)", old) if b.strip()}
    for (place, some), name in zip(birds(), ["02-birds-pilot", *map(bird_sheet, range(15))]):
        n = len(some)
        rows = "one row of two" if n == 2 else "three rows of four"
        like = "" if n == 2 else ", matching the attached style reference (`sheet-02-birds-pilot`)"
        text = PICTURES.format(n=n, rows=rows, shape=SQUARE).replace("<<plate>>.", f"<<plate>>{like}.")
        where = ". Each is set where its own line says. " if place == "each its own" else f". Every picture is set at the same place: {place}. " if n > 2 else f": {place}. "
        items = "; ".join(f"{i + 1}. {b}: {m}" for i, (b, m) in enumerate(some))
        order = "" if n == 2 else "In order, left to right, top row first: "
        keep[f"sheet-{name}"] = f"sheet-{name}\n\n{text} {BIRD}{where}{order}{items}.\n\n"
    for name, some in (("20-studies", STUDIES[:12]), ("21-studies", STUDIES[12:])):
        rows = "two rows of six" if len(some) == 12 else "two rows of seven"
        text = PICTURES.format(n=len(some), rows=rows, shape=UPRIGHT).replace(
            "<<plate>>.", "<<plate>>, matching the attached style reference (`sheet-02-birds-pilot`)."
        )
        items = "; ".join(f"{i + 1}. {what}" for i, (_, what) in enumerate(some))
        keep[f"sheet-{name}"] = (
            f"sheet-{name}\n\n{text} Each has one clear subject in its upper half, easy to know at a small "
            f"size, and a quiet lowest third, because words are printed there. No people. In order, left "
            f"to right, top row first: {items}.\n\n"
        )
    (HERE / "prompts" / "hedgerow.md").write_text("".join(keep[k] for k in sorted(keep)).rstrip() + "\n")
    print(len(keep), "sheets")


if __name__ == "__main__":
    write_prompts() if "prompts" in sys.argv else build()
