"""Publishing a game's pixel art (`just px <game>`): every sprite rendered once, plus once per seat
colour for sprites with seat cloth (`<id>.seat-N.png`, the colours read from `--seat-N` in
web/src/app.css), and `index.json` with each sprite's native size so the table draws it at a whole
scale (`PixelSprite.svelte`, `games/pixel.ts`). A game's make.py only lists its jobs.
"""

import json
import pathlib
import re

import numpy as np

from canvas import save
from color import ramp

ROOT = pathlib.Path(__file__).resolve().parents[2]


def seat_colours():
    """{seat: hex} from the site's tokens, so the art and the table agree."""
    css = (ROOT / "web" / "src" / "app.css").read_text()
    return {int(n): c for n, c in re.findall(r"--seat-(\d):\s*(#[0-9a-fA-F]{6})", css)}


def seat_ramp(hexc, chroma=1.0):
    """The cloth ramp for a seat colour: every seated sprite wears it the same way. A game whose pieces
    stand on busy ground may ask for more `chroma`, so they carry further."""
    return ramp(hexc, 7, lo=0.2, hi=0.92, shift=0.2, chroma=chroma)


def render_seated(sprites, name, seat=None, chroma=1.0):
    """A sprite from a module's `SPRITES` (canvas factories), its cloth in `seat`'s colour."""
    cv = sprites[name]()
    if seat:
        cv.ramps["cloth"] = seat_ramp(seat, chroma)
    return cv.render(outline="outer", inner={"cloth"})


def ink_ring(img, rgb=(20, 14, 20)):
    """A second, dark line round a sprite's outline, so a piece stands off busy ground."""
    out = np.pad(img, ((1, 1), (1, 1), (0, 0)))
    a2 = out[..., 3] > 0
    pad2 = np.pad(a2, 1)
    ring = ~a2 & (pad2[:-2, 1:-1] | pad2[2:, 1:-1] | pad2[1:-1, :-2] | pad2[1:-1, 2:])
    out[ring, :3] = rgb
    out[ring, 3] = 255
    return out


def trim(img):
    """Crop to the opaque pixels."""
    ys, xs = np.nonzero(img[:, :, 3])
    return img[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def head(img, rows=26):
    """A portrait: the top `rows` of a figure, trimmed."""
    return trim(np.ascontiguousarray(trim(img)[:rows]))


def build(out, jobs, only=()):
    """Render `jobs` ({id: (draw(seat_hex or None), seated)}) into `out`, keeping index entries of
    sprites not rebuilt. A draw may return (image, transform) for a scene the table places pieces on."""
    out = pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    index_path = out / "index.json"
    index = json.loads(index_path.read_text()) if index_path.exists() else {}
    seats = seat_colours()
    for id, (draw, seated) in jobs.items():
        if only and id not in only:
            continue
        if seated:
            for n, hexc in seats.items():
                save(out / f"{id}.seat-{n}.png", draw(hexc))
        img = draw(None)
        extra = {}
        if isinstance(img, tuple):
            img, extra = img[0], {"transform": img[1]}
        save(out / f"{id}.png", img)
        h, w = img.shape[:2]
        index[id] = {"w": int(w), "h": int(h), "seats": seated, **extra}
        print(f"{id}: {w}x{h}{' x8 seats' if seated else ''}", flush=True)
    index_path.write_text(json.dumps(dict(sorted(index.items())), indent="\t") + "\n")
