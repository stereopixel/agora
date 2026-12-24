"""The bird cards: birds.txt + facts.csv + tuning.json -> ../src/birds.rs.

    python3 -I make.py            (run in this folder)

Cost: what the bird eats, and more of it for a bigger bird. Points: what the cost is worth, less
what the power is worth over a game, plus what the simulations said (tuning.json).
"""
import csv
import json
import pathlib

here = pathlib.Path(__file__).parent
FOODS = ["grub", "seed", "berry", "fish", "vole"]
HABITATS = {"C": "Copse", "M": "Meadow", "R": "Mere"}
# What each family is mostly after, first.
FIRST = {
    "wildfowl": "seed grub fish", "waterbird": "fish grub vole seed", "wader": "grub seed fish",
    "seabird": "fish grub vole", "prey": "vole grub fish", "gamebird": "seed berry grub",
    "woodlander": "seed grub berry vole", "warbler": "grub berry seed", "thrush": "grub berry seed",
    "finch": "seed grub berry",
}
ROOM = [(1.6, 1), (2.6, 2), (4.2, 3), (5.6, 4), (8.6, 5), (99, 6)]
# Nests that are none of the four kinds: domed, floating, dug, of mud.
ODD = {
    "Long-tailed Tit", "Goldcrest", "Magpie", "Wren", "Dipper", "Swallow", "House Martin", "Kingfisher",
    "Puffin", "Storm Petrel", "Great Crested Grebe", "Little Grebe", "Chiffchaff", "Willow Warbler",
    "Bee-eater", "Sand Martin",
}
# Eats whatever there is: free to feed.
FREE = {"House Sparrow", "Dunnock", "Woodpigeon", "Mallard", "Starling", "Carrion Crow"}
# One mouthful, of either kind.
EITHER = {"warbler", "thrush", "finch"}
EITHER_MOST = 27


def cost(name, family, eats, span):
    """Foods, and whether any one of them will do."""
    if name in FREE:
        return [], False
    kinds = [k for k in FIRST[family].split() if k in eats] or eats
    if len(kinds) > 1 and family in EITHER and span <= EITHER_MOST:
        return kinds[:2], True
    n = 1 if span <= 24 else 2 if span <= 78 else 3
    if n == 1:
        return kinds[:1], False
    if n == 2:
        return ([kinds[0], "any"] if len(kinds) > 2 else (kinds * 2)[:2]), False
    if len(kinds) == 1:
        return kinds * 3, False
    return [*kinds[:2], "any" if len(kinds) > 2 else kinds[0]], False


def eff(text):
    """One effect as Rust, and what it is worth, in points, each time."""
    name, *a = text.split(":")
    n = int(a[-1]) if a and a[-1].isdigit() else 1
    food = lambda: f"Food::{a[0].capitalize()}"
    nest = lambda: f"Nest::{a[0].capitalize()}"
    home = lambda: f"Habitat::{HABITATS[a[0]]}"
    if name == "food":
        return f"Eff::Food({food()}, {n})", 0.7 * n
    if name == "any":
        return f"Eff::Any({n})", 0.9 * n
    if name == "die":
        return f"Eff::Die({n})", 0.85 * n
    if name == "dieof":
        return f"Eff::DieOf({food()})", 0.45
    if name == "alldice":
        return f"Eff::AllDice({food()})", 0.9
    if name == "storedie":
        return f"Eff::StoreDie({food()})", 0.55
    if name == "store":
        return f"Eff::Store({food()}, {n})", 1.0 * n
    if name == "egg":
        where = {"here": "Here", "any": "Any"}.get(a[0]) or f"Nest({nest()})"
        return f"Eff::Egg(Where::{where}, {n})", {"here": 0.85, "any": 1.05}.get(a[0], 0.8) * n
    if name == "each":
        return f"Eff::EggEach({nest()})", 2.2
    if name == "allegg":
        return f"Eff::AllEgg({nest()})", 0.8
    if name == "draw":
        return f"Eff::Draw({n})", 0.8 * n
    if name == "drawdrop":
        return f"Eff::DrawDrop({n})", 0.3 * n
    if name == "table":
        return "Eff::DealRound", 1.3
    if name == "roll":
        return f"Eff::Search({food()})", 0.4
    if name == "hunt":
        return f"Eff::Hunt({n})", min(0.95, 0.25 + n / 130)
    if name == "fewdie":
        return f"Eff::FewestDie({home()})", 0.5
    if name == "fewcard":
        return f"Eff::FewestDraw({home()})", 0.5
    if name == "handtuck":
        return "Eff::Swap(Give::Tuck, &Eff::Nothing)", 0.6
    simple = {
        "allfood": 0.4, "allcard": 0.4, "alldie": 0.45, "copy": 0.75, "copyhunt": 0.55, "more": 1.5,
        "study": 2.4, "move": 0.4,
    }
    rust = {
        "allfood": lambda: f"Eff::AllFood({food()})", "allcard": lambda: "Eff::AllDraw",
        "alldie": lambda: "Eff::AllDie", "copy": lambda: "Eff::Copy", "copyhunt": lambda: "Eff::CopyHunt",
        "more": lambda: "Eff::More", "study": lambda: "Eff::Study", "move": lambda: "Eff::Move",
    }
    if name == "tuck":
        return f"Eff::Tuck({n})", 1.0 * n
    return rust[name](), simple[name]


GIVE = {"tuck": ("Give::Tuck", 0.0), "egg": ("Give::Egg", 1.0), "any": ("Give::Any", 0.7)}
WATCH = {"play": 1.4, "lay": 2.4, "hunt": 1.6, "takes": 1.4}


def power(text):
    if text == "-":
        return "Power::None", 0.0
    when, _, what = text.partition(" ")
    if when == "watches":
        on, what = what.split(" ")
        kind, _, of = on.partition(":")
        on = {
            "play": lambda: f"On::Play(Habitat::{HABITATS[of]})", "lay": lambda: "On::Lay",
            "hunt": lambda: "On::Hunt", "takes": lambda: f"On::Takes(Food::{of.capitalize()})",
        }[kind]()
        rust, v = eff(what)
        # A guest in another bird's nest (H8.17).
        rust = rust.replace("Where::Nest", "Where::Other")
        return f"Power::Watches({on}, {rust})", v * WATCH[kind]
    if what.startswith("swap:"):
        give, get = what[5:].split(">")
        rust, v = eff(get)
        g, loss = GIVE.get(give) or (f"Give::Food(Food::{give.capitalize()})", 0.6)
        rust, v = f"Eff::Swap({g}, &{rust})", max(0.25, v - loss)
    else:
        rust, v = eff(what)
    return (f"Power::Arrives({rust})", v) if when == "arrives" else (f"Power::Calls({rust})", v * 3.2)


def main():
    facts = {r["species"]: r for r in csv.DictReader(open(here / "facts.csv"))}
    tuning = json.loads((here / "tuning.json").read_text())
    out = []
    for line in open(here / "birds.txt"):
        if line.startswith("#") or not line.strip():
            continue
        sci, name, family, homes, does = line.strip().split(";")
        f = facts[sci]
        span = int(f["wingspan"])
        paid, either = cost(name, family, f["eats"].split(), span)
        rust, worth = power(does)
        meals = 0.8 if either else len(paid)
        points = 3.1 + 1.3 * meals - 0.25 * (len(homes) - 1) - 0.75 * worth
        points = max(0, min(9, round(points + tuning.get(name, 0))))
        nest = {"G": "Ground", "H": "Hole", "O": "Branch", "C": "Branch", "N": "None"}[f["nest"][0]]
        nest = "Odd" if name in ODD else "Tussock" if f["nest"] == "GC" else nest
        room = next(r for most, r in ROOM if float(f["clutch"]) <= most) if nest != "None" else 0
        eats = [paid.count(k) for k in [*FOODS, "any"]]
        lives = ", ".join(str("CMR".index(h)) for h in homes)
        out.append(
            f'    Bird {{ name: "{name}", latin: "{sci}", family: Family::{family.capitalize()}, '
            f"homes: &[{lives}], cost: Cost {{ food: {eats}, either: {str(either).lower()} }}, "
            f"points: {points}, nest: Nest::{nest}, room: {room}, span: {span}, power: {rust} }},"
        )
    head = f"""//! Generated by data/make.py: don't edit. What the birds are is in data/birds.txt.
use crate::cards::{{Bird, Eff, Family, Give, Nest, On, Power, Where}};
use crate::rules::{{Cost, Food, Habitat}};

#[rustfmt::skip]
pub const BIRDS: [Bird; {len(out)}] = [
"""
    (here / "../src/birds.rs").write_text(head + "\n".join(out) + "\n];\n")
    print(len(out), "birds")


main()
