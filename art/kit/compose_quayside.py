"""Quayside's painted assets for the web.

Reads the cleaned kit (`art/kit/clean/quayside/<skin>/`, from `quayside.py clean`) and writes
`web/static/art/quayside/<skin>/`:

- `town.webp` (1920x1080) and `town@2x.webp` (native 2688x1512): the whole painted canal & harbour city;
- `water.webp`: seamless harbour water continuation matched to `town.webp`'s southern edge;
- `tile-<trade>.webp` & `tile-<trade>.seat-N.webp` (and `@2x`): shop tiles with seat-tinted frames;
- `stake.webp` & `stake.seat-N.webp` (and `@2x`): claim posts tinted whole per seat;
- `flag.webp` & `flag.seat-N.webp` (and `@2x`): the owned-lot symbol, tinted whole per seat;
- `shop.webp` & `shop.seat-N.webp` (and `@2x`): the built-shop symbol, tinted whole per seat;
- `tile.webp` & `tile.seat-N.webp` (and `@2x`): the tile-in-hand symbol (a sealed paper), tinted whole per seat;
- `plate.webp` (and `@2x`): completion-count number plate;
- `preview.webp`: cropped town swatch with sample shops for the look picker & store;
- `pilot.webp` (with `--pilot`): full city with sample shops, stakes & lot numbers for sign-off;
- `kit.json`: sprite sizes and foot points at 1x (`art_px`: web pixels per art pixel).

    python3 compose_quayside.py [--skin storybook] [--pilot]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402
from compose_emberholm import outlined, save  # noqa: E402
from followers_marchwall import seat_colours  # noqa: E402

ART = 2  # web pixels per art pixel at 1x
SHOP = 90  # a shop tile's width in art px: one lot (`LOT_PX = 96`) with a thin margin
PROPS = {"plate": 30}
SEAT_PROPS = {"stake": 70, "flag": 70, "shop": 62, "tile": 62}  # flag: owned lot; shop: built shop; tile: a shop tile in hand
GUIDES = Path(__file__).parent / "guides"


def tinted(a: np.ndarray, colour: np.ndarray) -> np.ndarray:
    """Tint only the grey glaze: pixels of low saturation, so the painted symbol keeps its colour."""
    rgb = a[..., :3]
    sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1e-3)
    w = np.clip(1 - sat / 0.22, 0, 1)[..., None]
    lum = rgb.mean(-1, keepdims=True)
    t = np.clip(colour * (0.35 + lum * 0.95), 0, 1)
    return np.dstack([rgb * (1 - w) + t * w, a[..., 3:]])


def resized(a: np.ndarray, h_art: float, k: int) -> Image.Image:
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), "RGBA")
    h = round(h_art * ART * k)
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.Resampling.LANCZOS)


def write(web: Path, name: str, ims: list[Image.Image], written: set[str]) -> None:
    for im, suffix in zip(ims, ("", "@2x")):
        fname = f"{name}{suffix}.webp"
        save(im, web / fname)
        written.add(fname)


def build(clean: Path, web: Path) -> tuple[dict, set[str]]:
    index = json.loads((clean / "kit.json").read_text())
    sizes: dict = {"art_px": ART}
    written: set[str] = set()

    if "town" in index:
        town = Image.open(clean / "town.png").convert("RGB")
        town_1x = town.resize((1920, round(1920 * town.height / town.width)), Image.Resampling.LANCZOS)
        save(town_1x, web / "town.webp", 88)
        save(town, web / "town@2x.webp", 90)
        written.update({"town.webp", "town@2x.webp"})

    if "town-portrait" in index:
        ptown = Image.open(clean / "town-portrait.png").convert("RGB")
        ptown_1x = ptown.resize((1080, round(1080 * ptown.height / ptown.width)), Image.Resampling.LANCZOS)
        save(ptown_1x, web / "town-portrait.webp", 88)
        save(ptown, web / "town-portrait@2x.webp", 90)
        written.update({"town-portrait.webp", "town-portrait@2x.webp"})
        sizes["has_portrait"] = True

    if "water" in index:
        water = Image.open(clean / "water.png").convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
        save(water, web / "water.webp", 84)
        written.add("water.webp")

    colours = seat_colours()
    for name, h in {**{n: SHOP for n in index if n.startswith("tile-")}, **{p: h for p, h in PROPS.items() if p in index}}.items():
        a = kit.load(clean / f"{name}.png")
        meta = index[name]
        if name.startswith("tile-"):
            write(web, name, [resized(a, h, k) for k in (1, 2)], written)
            for s, colour in enumerate(colours):
                ims = [resized(tinted(a, colour), h, k) for k in (1, 2)]
                write(web, f"{name}.seat-{s}", ims, written)
            sizes[name] = {"w": ims[0].width, "h": ims[0].height, "fx": ims[0].width / 2, "fy": ims[0].height, "seats": True}
        else:
            ims = [resized(a, h, k) for k in (1, 2)]
            write(web, name, ims, written)
            fx, fy = meta.get("foot", (a.shape[1] / 2, a.shape[0]))
            s = ims[0].height / a.shape[0]
            sizes[name] = {"w": ims[0].width, "h": ims[0].height, "fx": round(fx * s, 1), "fy": round(fy * s, 1)}

    for name, h in SEAT_PROPS.items():
        if name not in index:
            continue
        a = kit.load(clean / f"{name}.png")
        fx, fy = index[name].get("foot", (a.shape[1] / 2, a.shape[0]))
        write(web, name, [outlined(resized(a, h, k), k)[0] for k in (1, 2)], written)
        for s, colour in enumerate(colours):
            lum = a[..., :3].mean(-1, keepdims=True)
            t = np.dstack([np.clip(colour * (0.45 + lum), 0, 1), a[..., 3:]])
            ims = [outlined(resized(t, h, k), k)[0] for k in (1, 2)]
            write(web, f"{name}.seat-{s}", ims, written)
        sc = (h * ART) / a.shape[0]
        sizes[name] = {"w": round(a.shape[1] * sc), "h": h * ART, "fx": round(fx * sc, 1), "fy": round(fy * sc, 1), "seats": True}

    return sizes, written


def compose_demo(web: Path) -> Image.Image:
    """Full painted town with engraved lot seams, sample shops, and claim stakes."""
    geo = json.loads((GUIDES / "quayside-town.json").read_text())
    img = Image.open(web / "town@2x.webp").convert("RGBA")
    sx = img.width / geo["width"]
    sy = img.height / geo["height"]
    d = ImageDraw.Draw(img)
    font = ImageFont.load_default(round(sx * 0.28))

    # Subtle architectural lot seams + numbers on empty lots
    sample_shops = {
        2: ("tile-bakery", 0), 3: ("tile-bakery", 0), 6: ("tile-shipyard", 1), 7: ("tile-tavern", 1),
        19: ("tile-fishmonger", 2), 20: ("tile-fishmonger", 2), 22: ("tile-cooper", 0),
        31: ("tile-lanterns", 3), 32: ("tile-lanterns", 3), 34: ("tile-brewery", 2),
        47: ("tile-sailmaker", 0), 48: ("tile-sailmaker", 0), 49: ("tile-sailmaker", 0),
        61: ("tile-warehouse", 1), 62: ("tile-warehouse", 1), 64: ("tile-ropewalk", 3),
        75: ("tile-shipyard", 2), 76: ("tile-shipyard", 2), 79: ("tile-smokehouse", 0),
    }
    sample_stakes = {10: 0, 16: 1, 28: 2, 52: 3, 66: 0, 80: 1}

    for i, o in enumerate(geo["lotAt"]):
        x0, y0 = round(o["x"] * sx), round(o["y"] * sy)
        x1, y1 = round((o["x"] + 1) * sx), round((o["y"] + 1) * sy)
        d.rectangle((x0 + 2, y0 + 2, x1 - 2, y1 - 2), outline=(72, 54, 36, 72), width=2)
        if i not in sample_shops and i not in sample_stakes:
            d.text((round((o["x"] + 0.5) * sx), round((o["y"] + 0.52) * sy)),
                   str(i + 1), fill=(52, 38, 24, 210), font=font, anchor="mm")

    for i, (tile_name, seat) in sample_shops.items():
        o = geo["lotAt"][i]
        tw = round(sx * 0.92)
        t = Image.open(web / f"{tile_name}.seat-{seat}@2x.webp").convert("RGBA")
        t = t.resize((tw, round(t.height * tw / t.width)), Image.Resampling.LANCZOS)
        px = round((o["x"] + 0.5) * sx - t.width / 2)
        py = round((o["y"] + 0.5) * sy - t.height / 2)
        # Soft grounded shadow under the ceramic tile
        sh = Image.new("RGBA", (t.width + 16, t.height + 16), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((8, 10, t.width + 8, t.height + 10), 10, fill=(28, 18, 10, 95))
        sh = sh.filter(ImageFilter.GaussianBlur(4))
        img.alpha_composite(sh, (px - 6, py - 4))
        img.alpha_composite(t, (px, py))

    for i, seat in sample_stakes.items():
        o = geo["lotAt"][i]
        st = Image.open(web / f"stake.seat-{seat}@2x.webp").convert("RGBA")
        sh_h = round(sy * 0.72)
        st = st.resize((round(st.width * sh_h / st.height), sh_h), Image.Resampling.LANCZOS)
        img.alpha_composite(st, (round((o["x"] + 0.5) * sx - st.width / 2), round((o["y"] + 0.94) * sy - st.height)))

    return img


def main() -> None:
    paths = kit.paths("quayside")
    sizes, written = build(paths.clean, paths.web)
    if (paths.web / "town@2x.webp").exists():
        demo = compose_demo(paths.web)
        # Look-picker & store preview swatch: central canal crossing, bridges, customs & shops
        w, h = demo.size
        crop = demo.crop((round(w * 0.36), round(h * 0.28), round(w * 0.72), round(h * 0.76)))
        crop.resize((640, round(640 * crop.height / crop.width)), Image.Resampling.LANCZOS).convert("RGB").save(
            paths.web / "preview.webp", "WEBP", quality=86
        )
        written.add("preview.webp")
        if "--pilot" in sys.argv:
            demo.convert("RGB").save(paths.web / "pilot.webp", "WEBP", quality=88)
            written.add("pilot.webp")
    # Clean up obsolete webp files from the retired collage kit
    for old in paths.web.glob("*.webp"):
        if old.name not in written:
            old.unlink()
    (paths.web / "kit.json").write_text(json.dumps(sizes, indent=1, sort_keys=True) + "\n")


if __name__ == "__main__":
    main()
