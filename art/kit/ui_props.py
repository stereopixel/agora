"""A skin's interface props: `python3 art/kit/ui_props.py --skin <id>` (or `just art-ui <id>`).

Cuts `src/ui/<skin>/sheet-40-ui-props.*` (`brief.py ui <skin>`: six props in a row on magenta)
into `web/static/art/ui/<skin>/`, where the skin's table theme reads them (`--deco-*` in
`web/src/lib/design/themes.ts`):

- `pipe.webp`, a straight run made to tile left to right (its two ends cross-faded);
- `elbow-left.webp` and `elbow-right.webp`, its two ends turning down;
- `gauge.webp` and `cog.webp`;
- `bracket-tl|tr|bl|br.webp`, the corner bracket turned to each corner.

Every prop keeps the pipe's scale, so the pipe is `PIPE` pixels thick in all of them.
"""

from __future__ import annotations

import sys

import numpy as np

import kit

IDS = ["pipe", "elbow-left", "elbow-right", "gauge", "cog", "bracket-tl"]
PIPE = 64  # the pipe's thickness in the output, px: three times the bar's 22 CSS px, rounded
ROUND = 192  # the gauge, the cog and the brackets, px square at most
BLEND = 0.12  # how much of the pipe's length cross-fades to make it tile


def tileable(img: np.ndarray) -> np.ndarray:
    """A horizontal run that repeats with no seam: its last stretch faded into its first."""
    w = img.shape[1]
    k = max(2, int(w * BLEND))
    t = np.linspace(0, 1, k, dtype=np.float32)[None, :, None]
    out = img[:, : w - k].copy()
    out[:, :k] = img[:, :k] * t + img[:, w - k :] * (1 - t)
    return out


def fit(img: np.ndarray, scale: float, cap: int | None = None) -> np.ndarray:
    h, w = img.shape[:2]
    s = scale if cap is None else min(scale, cap / max(h, w))
    return kit.resize(img, max(1, round(w * s)), max(1, round(h * s)))


def build(skin: str) -> list[str]:
    src = kit.HERE / "src" / "ui" / skin
    sheet = next((p for p in sorted(src.glob("sheet-40-ui-props.*"))), None)
    if sheet is None:
        raise SystemExit(
            f"no {src}/sheet-40-ui-props.* yet: paint it from brief/ui-{skin}.md"
        )
    out = kit.ROOT / "web" / "static" / "art" / "ui" / skin
    out.mkdir(parents=True, exist_ok=True)
    parts = {
        id_: p["img"]
        for id_, p in zip(
            IDS, kit.cut(kit.key(kit.load(sheet), **kit.key_args()), len(IDS))
        )
    }
    # the pipe's height (less the cut's padding) is its thickness: every prop keeps that scale
    pipe = parts["pipe"]
    solid = np.flatnonzero((pipe[..., 3] > 0.5).any(axis=1))
    scale = PIPE / (solid[-1] - solid[0] + 1)
    pipe = pipe[solid[0] : solid[-1] + 1]
    cols = np.flatnonzero((pipe[..., 3] > 0.5).any(axis=0))
    pipe = pipe[:, cols[0] : cols[-1] + 1]
    # a few columns off each end: the generator's flat cut is rarely perfectly square
    trim = max(1, pipe.shape[1] // 40)
    written = {"pipe": fit(tileable(pipe[:, trim:-trim]), scale)}
    for id_ in ("elbow-left", "elbow-right"):
        written[id_] = fit(parts[id_], scale)
    for id_ in ("gauge", "cog"):
        written[id_] = fit(parts[id_], scale, ROUND)
    tl = fit(parts["bracket-tl"], scale, ROUND)
    written |= {
        "bracket-tl": tl,
        "bracket-tr": tl[:, ::-1],
        "bracket-bl": tl[::-1],
        "bracket-br": tl[::-1, ::-1],
    }
    for id_, img in written.items():
        kit.save(np.ascontiguousarray(img), out / f"{id_}.webp", quality=90)
        print(f"{id_:12} {img.shape[1]}x{img.shape[0]}", flush=True)
    return list(written)


if __name__ == "__main__":
    kit.args(sys.argv[1:])
    build(kit.skin())
