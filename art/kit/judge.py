"""Does a set look like its own place, and does it play as well as the free one?

`python3 art/kit/judge.py <game> [<set>…]` (default: every set cleaned here) measures the cleaned
surfaces in the set's final colours (`kit.GRADE`) against the free set's. It judges colour only:
the standard's other gates need eyes (docs/art-sets.md). Exits 1 if a paid set fails.

Distances are OKLab: 0.02 is just visible, 0.10 is plainly another colour, 0.25 is worlds apart."""

from __future__ import annotations

import os
import re
import sys

import kit
import numpy as np

FREE = "storybook"
# Per game: the surface that fills most of the picture; the pairs a player must tell apart while
# tracing the board; the surfaces a seat-coloured piece stands on.
BOARDS: dict[str, dict] = {
    "marchwall": {
        "ground": "tex-grass",
        "trace": [("tex-road", "tex-grass"), ("tex-paving", "tex-grass")],
        "stand": ["tex-grass", "tex-road", "tex-paving"],
    },
    "briarwood": {
        "ground": "ground",
        "trace": [("path", "ground"), ("water", "ground"), ("path", "water")],
        "stand": ["clearing-1"],
    },
    "emberholm": {
        "ground": "sea",
        "trace": [
            ("slab-forest", "slab-pasture"),
            ("slab-fields", "slab-desert"),
            ("slab-hills", "slab-mountain"),
            ("slab-pasture", "slab-fields"),
        ],
        "stand": ["slab-forest", "slab-pasture", "slab-fields", "slab-hills", "slab-mountain"],
    },
    "quayside": {"ground": "town", "trace": [("water", "town")], "stand": ["town"]},
    "driftwake": {"ground": "surround", "trace": [("deck", "surround")], "stand": ["deck"]},
    "taproom": {"ground": "surround", "trace": [("floor", "surround")], "stand": ["floor"]},
}
APART = 0.10  # a paid set's ground from the free set's
TRACE = 0.12  # a traced pair, or as far apart as in the free set if that is less
SEAT = 0.09  # a seat colour from what it stands on, or as in the free set if that is less


def oklab(rgb: np.ndarray) -> np.ndarray:
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    lms = lin @ np.array(
        [
            [0.4122214708, 0.2119034982, 0.0883024619],
            [0.5363325363, 0.6806995451, 0.2817188376],
            [0.0514459929, 0.1073969566, 0.6299787005],
        ]
    )
    return np.cbrt(lms) @ np.array(
        [
            [0.2104542553, 1.9779984951, 0.0259040371],
            [0.7936177850, -2.4285922050, 0.7827717662],
            [-0.0040720468, 0.4505937099, -0.8086757660],
        ]
    )


def seats() -> dict[int, np.ndarray]:
    css = (kit.ROOT / "web/src/app.css").read_text()
    found = re.findall(r"--seat-(\d): *#([0-9a-f]{6})", css)
    return {
        int(n): oklab(np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]))
        for n, h in dict(reversed(found)).items()
    }


def mean(game: str, name: str, id_: str) -> np.ndarray:
    os.environ["KIT_SKIN"] = name
    img = kit.grade(kit.load(kit.paths(game, name).clean / f"{id_}.png"), id_)
    return oklab((img[..., :3] * img[..., 3:]).sum((0, 1)) / img[..., 3].sum())


def judge(game: str, name: str) -> tuple[list[str], bool]:
    board = BOARDS[game]
    at = {(s, i): mean(game, s, i) for s in {name, FREE} for i in surfaces(board)}
    gap = lambda s, a, b: float(np.linalg.norm(at[s, a] - at[s, b]))  # noqa: E731
    lines, ok = [], True

    def line(what: str, got: float, need: float | None):
        nonlocal ok
        bad = need is not None and got < need
        ok = ok and not bad
        lines.append(f"  {'FAIL' if bad else 'ok  '} {what:44} {got:.2f}" + (f" (needs {need:.2f})" if need else ""))

    if name != FREE:
        g = board["ground"]
        line("a place of its own: ground from the free set's", float(np.linalg.norm(at[name, g] - at[FREE, g])), APART)
    for a, b in board["trace"]:
        line(f"{a} on {b}", gap(name, a, b), None if name == FREE else min(TRACE, gap(FREE, a, b)))
    for surface in board["stand"]:
        near = {n: float(np.linalg.norm(c - at[name, surface])) for n, c in seats().items()}
        free = min(float(np.linalg.norm(c - at[FREE, surface])) for c in seats().values())
        worst = min(near, key=near.__getitem__)
        line(f"seat {worst}, the closest to {surface}", near[worst], None if name == FREE else min(SEAT, free))
    return lines, ok


def surfaces(board: dict) -> set[str]:
    return {board["ground"], *board["stand"], *(i for pair in board["trace"] for i in pair)}


if __name__ == "__main__":
    game, *names = sys.argv[1:]
    names = names or sorted(p.name for p in (kit.HERE / "clean" / game).iterdir())
    bad = False
    for name in names:
        lines, ok = judge(game, name)
        bad |= not ok
        print(f"{game}/{name}", *lines, sep="\n")
    sys.exit(bad)
