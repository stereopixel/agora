"""Colossi's sheets as drawn stand-ins, laid out as the brief asks (`brief/colossi-storybook.md`), so the
cutting and the table can be built and checked before a sheet is painted. A painted sheet in
`src/colossi/<set>/` always wins. Writes `standin/colossi/` (not in git).

    python3 art/kit/standins_colossi.py
"""

from __future__ import annotations

import json
import pathlib
import re
from concurrent.futures import ProcessPoolExecutor

import cairosvg

import colossi as C

OUT = C.HERE / "standin" / "colossi"
WEB = C.ROOT / "web/src"
MAGENTA = "#FF00FF"
INK, CREAM = "#3a2417", "#fdf6e3"
SKIES = {1: ("#9fd0e6", "#f6e7c2"), 2: ("#7fb7d8", "#f7cf9b"), 3: ("#5b6fb0", "#f2a77e")}


def tokens() -> dict[str, str]:
    css = (WEB / "app.css").read_text()
    return dict(re.findall(r"--co-([\w-]+):\s*(#[0-9a-f]{6})", css))


def glyphs() -> dict[str, tuple[str, bool]]:
    src = (WEB / "lib/games/colossi/symbols.ts").read_text()
    found = re.findall(r"(\w+): \{\s*name: \[.*?glyph: \{(.*?)\bd: '([^']+)'", src, re.S)
    return {name: (d, "fill: true" in opts) for name, opts, d in found}


T, G = tokens(), glyphs()


def glyph(name: str, x: float, y: float, size: float, colour: str) -> str:
    d, solid = G[name]
    paint = f'fill="{colour}" fill-rule="evenodd"' if solid else f'fill="none" stroke="{colour}" stroke-width="2.6"'
    return f'<path d="{d}" transform="translate({x - size / 2} {y - size / 2}) scale({size / 24})" {paint}/>'


def medal(name: str, x: float, y: float, r: float, field: str, square: bool = False) -> str:
    shape = (
        lambda k, fill: f'<rect x="{x - k}" y="{y - k}" width="{2 * k}" height="{2 * k}" rx="{k * 0.3}" fill="{fill}"/>'
        if square
        else f'<circle cx="{x}" cy="{y}" r="{k}" fill="{fill}"/>'
    )
    return shape(r, INK) + shape(r * 0.94, "#c99a4b") + shape(r * 0.84, field) + glyph(name, x, y, r * 1.25, CREAM)


def svg(name: str, w: int, h: int, body: str, ground: str = MAGENTA) -> None:
    text = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="{w}" height="{h}" fill="{ground}"/>{body}</svg>'
    cairosvg.svg2png(text.encode(), write_to=str(OUT / f"{name}.png"))


def sky(uid: str, x: float, y: float, w: float, h: float, top: str, low: str) -> str:
    return (
        f'<defs><linearGradient id="{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
        f'<stop offset="1" stop-color="{low}"/></linearGradient></defs>'
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#{uid})"/>'
    )


def building(b: dict, k: int, x: float, y: float, w: float, h: float) -> str:
    """A plain scene in the building's family colour: enough to tell cards apart."""
    top, low = SKIES[b["age"]]
    seed = sum(map(ord, b["name"]))
    field = T[b["family"]]
    hill = y + h * (0.6 + seed % 7 / 60)
    peak = x + w * (0.2 + seed % 11 / 18)
    return (
        sky(f"s{k}", x, y, w, h, top, low)
        + f'<circle cx="{x + w * (0.15 + seed % 13 / 18)}" cy="{y + h * 0.24}" r="{w * 0.09}" fill="{CREAM}"/>'
        + f'<path d="M{x} {hill}L{peak} {hill - h * 0.16}L{x + w} {hill}V{y + h}H{x}z" fill="#c9a66b"/>'
        + f'<path d="M{x} {hill + h * 0.05}Q{x + w / 2} {hill - h * 0.03} {x + w} {hill + h * 0.07}V{y + h}H{x}z" fill="#a9814c"/>'
        + medal(b["family"], x + w / 2, y + h * 0.45, w * 0.3, field, True)
    )


def monument(m: dict, k: int, night: bool, x: float, y: float, w: float, h: float) -> str:
    top, low = ("#0e1b45", "#3b3f7d") if night else ("#8cc7e4", "#f8e6bd")
    stone = ["#8f8a9f", "#7d7893", "#6c6886", "#e0b04a"] if night else ["#d9b57c", "#cfa56a", "#c3955a", "#e7bd4d"]
    body = sky(f"m{k}{night}", x, y, w, h, top, low)
    for i in range(4):
        ww = w * (0.9 - i * 0.17)
        yy = y + h * (0.76 - i * 0.24)
        cx = x + w / 2
        body += f'<rect x="{cx - ww / 2}" y="{yy}" width="{ww}" height="{h * 0.25}" fill="{stone[i]}" stroke="{INK}" stroke-width="5"/>'
        for j in range(5 - i):
            px = cx - ww / 2 + ww * (j + 0.5) / (5 - i)
            body += f'<rect x="{px - 14}" y="{yy + h * 0.07}" width="28" height="{h * 0.18}" rx="14" fill="{"#ffd873" if night else INK}"/>'
    return body + medal(C.GOODS[m["good"]], x + w / 2, y + h * 0.1, w * 0.08, T["good-" + C.GOODS[m["good"]]])


def one(sheet: C.Sheet) -> None:
    rules = json.loads((WEB / "lib/games/colossi/rules.json").read_text())
    kind = sheet.kind
    if kind == "ground":
        slabs = "".join(
            f'<rect x="{x * 512 + 5}" y="{y * 512 + 5}" width="502" height="502" rx="12" fill="{"#e9dcbf" if (x * 3 + y * 5) % 4 else "#e3d4b3"}"/>'
            for x in range(4)
            for y in range(4)
        )
        return svg(sheet.name, 2048, 2048, slabs, "#d9c8a4")
    if kind == "goods":
        body = "".join(medal(n, 190 + i * 384, 640, 165, T[f"good-{n}"]) for i, n in enumerate(sheet.items))
        return svg(sheet.name, 2688, 1280, body)
    if kind == "marks":
        fields = {"coin": T["coin"], "point": T["laurel"], "strength": T["war"], "stage": "#a4552b", "victory": "#b3261e", "chain": "#6b5a3a"}
        body = ""
        for i, n in enumerate(sheet.items):
            field = fields.get(n) or T.get(n) or T["learning"]
            body += medal(n, 256 + i % 4 * 512, 256 + i // 4 * 512, 205, field, n in C.FAMILIES)
        return svg(sheet.name, 2048, 2048, body)
    if kind == "backs":
        body = ""
        for i, c in enumerate(("#a4552b", "#1b6f7a", "#573a86")):
            x = 90 + i * 860
            body += f'<rect x="{x}" y="130" width="780" height="1092" fill="{c}"/><rect x="{x + 45}" y="175" width="690" height="1002" fill="none" stroke="#e0b04a" stroke-width="12"/>'
            body += "".join(f'<rect x="{x + 390 - 190 + t * 55}" y="{760 - t * 120}" width="{380 - t * 110}" height="110" fill="{CREAM}"/>' for t in range(i + 1))
        return svg(sheet.name, 2688, 1344, body)
    if kind == "monument":
        m = next(m for m in rules["monuments"] if m["id"] == sheet.items[0])
        body = "".join(monument(m, 0, night, 110 + night * 1234, 40, 1074, 1432) for night in (False, True))
        return svg(sheet.name, 2528, 1512, body)
    of = {b["name"]: b for b in rules["buildings"]}
    body = "".join(
        building(of[n], i, 24 + i % 4 * 505, 14 + i // 4 * 676, 480, 640) for i, n in enumerate(sheet.items)
    )
    svg(sheet.name, 2048, 2048, body)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(one, C.SHEETS))
    print("stand-ins:", len(C.SHEETS), "sheets in", OUT.relative_to(C.ROOT))
