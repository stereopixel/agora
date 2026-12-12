"""Shared pixel-art rendering primitives, calibrated palettes, and organic wood-grain craft for medieval buildings."""

from __future__ import annotations

import math
import numpy as np
from PIL import Image


def hex_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


# Calibrated directly from 50x sampling of the two @SEVVLEAVES medieval house references.
PALETTES: dict[str, list[tuple[int, int, int]]] = {
    # House A terracotta clay roof shingles (deep plum-crimson shadow -> burnt terracotta -> sunlit salmon-clay)
    "roof_terracotta": [
        hex_rgb("#350c0e"),  # 0 deepest plum-crimson drop shadow / outline
        hex_rgb("#521819"),  # 1 dark wine-rust crevice / shadow lip
        hex_rgb("#782b22"),  # 2 shaded shingle flank / upper slope
        hex_rgb("#9e432c"),  # 3 rich base terracotta
        hex_rgb("#b8583b"),  # 4 warm sunlit terracotta belly
        hex_rgb("#cc714f"),  # 5 bright warm highlight
        hex_rgb("#df9168"),  # 6 peak sunlit curved bottom lip / ridge
    ],
    # House B warm chestnut-brown roof shingles (deep mahogany shadow -> chestnut -> golden-ochre highlight)
    "roof_ochre": [
        hex_rgb("#32100a"),  # 0 deepest mahogany-umber drop shadow / outline
        hex_rgb("#4d1e14"),  # 1 dark umber crevice / shadow lip
        hex_rgb("#6c331d"),  # 2 shaded shingle flank / upper slope
        hex_rgb("#8d4d29"),  # 3 rich base chestnut
        hex_rgb("#a86434"),  # 4 warm lit chestnut belly
        hex_rgb("#be7c45"),  # 5 warm golden-ochre highlight
        hex_rgb("#d4985e"),  # 6 peak sunlit curved bottom lip / ridge
    ],
    # Cool blue-slate roof shingles for priories, churches, and manor roofs
    "roof_slate": [
        hex_rgb("#1c202c"),  # 0 deepest indigo-slate drop shadow / outline
        hex_rgb("#2e3548"),  # 1 dark slate crevice / shadow lip
        hex_rgb("#434e66"),  # 2 shaded slate flank / upper slope
        hex_rgb("#5a6884"),  # 3 rich base slate blue
        hex_rgb("#7384a0"),  # 4 lit slate belly
        hex_rgb("#90a3be"),  # 5 cool sky-lit highlight
        hex_rgb("#b4c6de"),  # 6 peak sunlit curved bottom lip / ridge
    ],
    # Warm golden-wheat thatch roof for hamlet cottages
    "roof_thatch": [
        hex_rgb("#3a2512"),  # 0 deepest umber shadow / outline
        hex_rgb("#5d3e1e"),  # 1 dark straw crevice
        hex_rgb("#825b2d"),  # 2 shaded golden-brown straw
        hex_rgb("#a87d3f"),  # 3 rich base golden thatch
        hex_rgb("#c79d52"),  # 4 warm sunlit straw belly
        hex_rgb("#dfbc6e"),  # 5 bright wheat highlight
        hex_rgb("#f0d68e"),  # 6 peak sunlit straw ridge
    ],
    # Structural walnut/chestnut timber beams, posts, window frames, stairs (warm painterly ramp)
    "timber": [
        hex_rgb("#331810"),  # 0 soft warm dark-umber edge / crevice (NO harsh black!)
        hex_rgb("#482316"),  # 1 dark walnut shadow / deep grain fiber
        hex_rgb("#61321f"),  # 2 dark chestnut grain
        hex_rgb("#7c442a"),  # 3 mid chestnut body
        hex_rgb("#995c3a"),  # 4 lit chestnut wood
        hex_rgb("#b57850"),  # 5 warm amber grain highlight / bevel
        hex_rgb("#cf986c"),  # 6 peak sunlit edge / specular fiber
    ],
    # Warm cream plaster walls (recessed warm-taupe AO -> warm sunlit parchment)
    "plaster": [
        hex_rgb("#4d3225"),  # 0 deep crevice directly under beams
        hex_rgb("#785742"),  # 1 cast shadow / corner AO
        hex_rgb("#a38166"),  # 2 soft mid-shadow transition
        hex_rgb("#c8a883"),  # 3 shaded cream / subtle stucco mottling
        hex_rgb("#e0c49b"),  # 4 warm cream body
        hex_rgb("#efdab6"),  # 5 sunlit cream center
    ],
    # Weathered warm limestone masonry (exact OG-measured tones: espresso-brown mortar -> warm ivory highlight)
    "stone": [
        hex_rgb("#261912"),  # 0 deep warm espresso-charcoal mortar / outline
        hex_rgb("#46352c"),  # 1 soft mortar edge / deep stone shadow
        hex_rgb("#68594b"),  # 2 shadowed stone underside / crack
        hex_rgb("#8a7c69"),  # 3 dark mid weathered stone
        hex_rgb("#aea28f"),  # 4 mid warm limestone body
        hex_rgb("#d2c4b0"),  # 5 sunlit cream limestone face
        hex_rgb("#f2ead0"),  # 6 luminous warm ivory top highlight
    ],
    # Subtle cooler taupe-gray limestone for natural block-to-block variation
    "stone_cool": [
        hex_rgb("#261912"),
        hex_rgb("#423833"),
        hex_rgb("#605750"),
        hex_rgb("#80786e"),
        hex_rgb("#a0998d"),
        hex_rgb("#c2bbb0"),
        hex_rgb("#e4decb"),
    ],
    # Vertical plank doors (rich weathered burgundy-chestnut wood with warm grain)
    "door_wood": [
        hex_rgb("#220b09"),  # 0 outline / deep arch shadow
        hex_rgb("#3b1511"),  # 1 arch shadow / plank groove / dark grain
        hex_rgb("#56221a"),  # 2 dark plank body
        hex_rgb("#713324"),  # 3 mid reddish-chestnut plank
        hex_rgb("#8b4836"),  # 4 lit plank fiber
        hex_rgb("#a6634e"),  # 5 sunlit plank highlight
    ],
    # Warm dark umber/amber window glass (matches OG warm sepia-amber interior with soft sheen)
    "window_glass": [
        hex_rgb("#1c110f"),  # 0 deepest upper interior under lintel
        hex_rgb("#2b1c17"),  # 1 main dark warm glass pane
        hex_rgb("#3f2b22"),  # 2 soft diagonal reflection
        hex_rgb("#573e31"),  # 3 lower warm bounce sheen
    ],
    # Bright silver-steel iron ring knocker & barrel hoops
    "iron": [
        hex_rgb("#2a2222"),  # 0 soft dark iron shadow
        hex_rgb("#625c60"),  # 1 shaded steel
        hex_rgb("#a6a2a8"),  # 2 bright silver steel
        hex_rgb("#e4e1e6"),  # 3 crisp top-left specular glint
    ],
    # House A tapered weathered plaster chimney
    "chimney_plaster": [
        hex_rgb("#241c17"),  # 0 warm dark grey-umber outline
        hex_rgb("#483e35"),  # 1 dark shadow / soot
        hex_rgb("#736859"),  # 2 mottled moss-putty stain
        hex_rgb("#9e947f"),  # 3 mid weathered plaster
        hex_rgb("#c7bea4"),  # 4 lit plaster
        hex_rgb("#ebe3c8"),  # 5 bright coping rim
    ],
    # Painterly coral-rose window-box flowers
    "flower_pink": [
        hex_rgb("#4a1822"),  # 0 deep shadow
        hex_rgb("#8f2f3e"),  # 1 deep rose
        hex_rgb("#ca4f5e"),  # 2 mid rose
        hex_rgb("#ee7f84"),  # 3 bright coral-pink
        hex_rgb("#f9beb6"),  # 4 sunlit petal tip
    ],
    # Earthy forest/olive/sage foliage
    "foliage": [
        hex_rgb("#1a2813"),  # 0 deep pine shadow / crevice
        hex_rgb("#2c481c"),  # 1 shadow leaf
        hex_rgb("#476d27"),  # 2 mid olive-forest leaf
        hex_rgb("#6e9538"),  # 3 sunlit sage-green leaf
        hex_rgb("#9fc05a"),  # 4 warm sunlit leaf tip
    ],
    # Muted earthy terracotta clay pots
    "terracotta_pot": [
        hex_rgb("#30150d"),  # 0 outline
        hex_rgb("#6b311b"),  # 1 shadow clay
        hex_rgb("#9f4f2a"),  # 2 mid clay
        hex_rgb("#cc7746"),  # 3 lit clay rim
    ],
}


def rgba_canvas(w: int, h: int) -> np.ndarray:
    return np.zeros((h, w, 4), dtype=np.uint8)


def set_px(img: np.ndarray, x: int, y: int, rgb: tuple[int, int, int], alpha: int = 255):
    h, w = img.shape[:2]
    if 0 <= x < w and 0 <= y < h:
        img[y, x, :3] = rgb
        img[y, x, 3] = alpha


def fill_rect(img: np.ndarray, x0: int, y0: int, x1: int, y1: int, rgb: tuple[int, int, int], alpha: int = 255):
    h, w = img.shape[:2]
    xa, xb = max(0, x0), min(w, x1)
    ya, yb = max(0, y0), min(h, y1)
    if xa < xb and ya < yb:
        img[ya:yb, xa:xb, :3] = rgb
        img[ya:yb, xa:xb, 3] = alpha


def darken_rect(img: np.ndarray, x0: int, y0: int, x1: int, y1: int, factor: float):
    """Multiply RGB in a rectangle with a subtle warm plum-umber shadow tint without losing underlying texture."""
    h, w = img.shape[:2]
    xa, xb = max(0, x0), min(w, x1)
    ya, yb = max(0, y0), min(h, y1)
    if xa < xb and ya < yb:
        region = img[ya:yb, xa:xb]
        solid = region[..., 3] > 0
        rgb = region[..., :3].astype(np.float32)
        # Warm plum-umber shadow bias (slightly warmer red, cooler green/blue)
        tint = np.array([factor * 1.03, factor * 0.94, factor * 0.92], dtype=np.float32)
        rgb = rgb * tint
        region[..., :3] = np.where(solid[..., None], np.clip(rgb, 0, 255).astype(np.uint8), region[..., :3])


def cast_sprite_shadow(
    dst: np.ndarray,
    src: np.ndarray,
    x: int,
    y: int,
    dx: int = -4,
    dy: int = 4,
    strength: float = 0.68,
    feather: int = 2,
) -> None:
    """Cast a contoured, softly feathered warm shadow of `src`'s exact alpha silhouette onto `dst`."""
    H, W = dst.shape[:2]
    sh, sw = src.shape[:2]
    alpha = (src[..., 3] > 20).astype(np.float32)
    if feather > 0:
        # Soft box-blur feather on the alpha mask so shadow edges aren't harsh boxes
        pad = feather
        padded = np.pad(alpha, pad, mode="constant", constant_values=0.0)
        acc = np.zeros_like(alpha)
        k = 2 * feather + 1
        for oy in range(k):
            for ox in range(k):
                acc += padded[oy : oy + sh, ox : ox + sw]
        mask = acc / float(k * k)
    else:
        mask = alpha

    ox0 = x + dx
    oy0 = y + dy
    x0, y0 = max(0, ox0), max(0, oy0)
    x1, y1 = min(W, ox0 + sw), min(H, oy0 + sh)
    if x0 >= x1 or y0 >= y1:
        return
    sx0, sy0 = x0 - ox0, y0 - oy0
    m = mask[sy0 : sy0 + (y1 - y0), sx0 : sx0 + (x1 - x0)]
    region = dst[y0:y1, x0:x1]
    solid = (region[..., 3] > 20).astype(np.float32)
    eff = m * solid
    # Blend toward warm plum-umber shadow multiplier
    f_r = 1.0 - eff * (1.0 - strength * 1.03)
    f_g = 1.0 - eff * (1.0 - strength * 0.94)
    f_b = 1.0 - eff * (1.0 - strength * 0.92)
    rgb = region[..., :3].astype(np.float32)
    rgb[..., 0] *= f_r
    rgb[..., 1] *= f_g
    rgb[..., 2] *= f_b
    region[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)


def composite_over(dst: np.ndarray, src: np.ndarray, x: int = 0, y: int = 0) -> np.ndarray:
    H, W = dst.shape[:2]
    h, w = src.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + w), min(H, y + h)
    if x0 >= x1 or y0 >= y1:
        return dst
    sx0, sy0 = x0 - x, y0 - y
    s = src[sy0 : sy0 + (y1 - y0), sx0 : sx0 + (x1 - x0)].astype(np.float32)
    d = dst[y0:y1, x0:x1].astype(np.float32)
    sa = s[..., 3:4] / 255.0
    da = d[..., 3:4] / 255.0
    oa = sa + da * (1.0 - sa)
    safe = np.where(oa > 1e-5, oa, 1.0)
    orgb = (s[..., :3] * sa + d[..., :3] * da * (1.0 - sa)) / safe
    dst[y0:y1, x0:x1, :3] = np.clip(orgb, 0, 255).astype(np.uint8)
    dst[y0:y1, x0:x1, 3] = np.clip(oa[..., 0] * 255.0, 0, 255).astype(np.uint8)
    return dst


def _hash2(ix: int, iy: int, seed: int) -> float:
    n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def paint_wood_grain(
    img: np.ndarray,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    orientation: str = "horizontal",
    palette: str = "timber",
    seed: int = 1,
    outline: bool = True,
    end_ao: bool = True,
    tone_shift: int = 0,
) -> None:
    """Paint rich, organic pixel-art wood grain onto a timber beam, post, plank, or sill.

    Features:
    - Cylindrical bevel shading (warm sunlit highlight on top/left, deep shadow on bottom/right)
    - Discontinuous elongated fibrous grain streaks (both dark walnut fibers and warm amber highlights)
    - Subtle wavy grain flow & occasional tiny knots
    - Optional 1px deep espresso outline and end-joint ambient occlusion
    """
    pal = PALETTES[palette]
    max_i = len(pal) - 1
    w = x1 - x0
    h = y1 - y0
    if w <= 0 or h <= 0:
        return

    rng = np.random.default_rng(seed)
    # Pre-generate 1-2 subtle knot positions along the length
    length = w if orientation == "horizontal" else h
    thick = h if orientation == "horizontal" else w
    n_knots = max(1, length // 26)
    knots = [(rng.uniform(4, max(5, length - 4)), rng.uniform(1.0, max(1.5, thick - 2.0))) for _ in range(n_knots)]

    for dy in range(h):
        for dx in range(w):
            # 1px outer outline
            if outline and (dx == 0 or dx == w - 1 or dy == 0 or dy == h - 1):
                set_px(img, x0 + dx, y0 + dy, pal[0])
                continue

            if orientation == "horizontal":
                u, v = dx, dy
                u_len, v_len = w, h
            else:
                u, v = dy, dx
                u_len, v_len = h, w

            # Inner coordinate across thickness (0 = sunlit top/left, 1 = shadowed bottom/right)
            inner_v = max(1, v_len - (2 if outline else 0))
            v_rel = (v - (1 if outline else 0)) / max(1.0, inner_v - 1.0) if inner_v > 1 else 0.35

            # Smooth cylindrical bevel profile across 8-12px wood thickness
            if v_rel <= 0.16:
                base = 4.9  # warm sunlit top/left bevel
            elif v_rel <= 0.36:
                base = 4.2
            elif v_rel <= 0.64:
                base = 3.4  # rich chestnut body
            elif v_rel <= 0.84:
                base = 2.4
            else:
                base = 1.6  # deep shadowed underside

            # Fine organic wavy longitudinal wood grain (1px wide fibers flowing along u)
            wave = math.sin(u * 0.12 + seed * 0.7) * 0.75 + math.sin(u * 0.05 + v * 0.45) * 0.55
            vf = v + wave

            # Multi-scale discontinuous fiber streaks (1px thin, 7..13px long along grain)
            seg_len = 8 if (int(round(vf)) + seed) % 2 == 0 else 12
            u_cell = (u + int(round(vf)) * 5) // seg_len
            v_lane = int(round(vf))
            h_fiber = _hash2(u_cell, v_lane, seed + 17)
            h_sub = _hash2((u + v_lane * 3) // 4, v_lane, seed + 41)
            h_fine = _hash2(u // 2, v, seed + 53)

            grain_delta = 0.0
            if h_fiber < 0.24:
                grain_delta -= 1.05  # crisp 1px dark walnut grain line
            elif h_fiber < 0.42:
                grain_delta -= 0.45
            elif h_fiber > 0.78:
                grain_delta += 0.85  # warm sunlit wood fiber catching light
            elif h_fiber > 0.64:
                grain_delta += 0.35

            if h_sub < 0.20:
                grain_delta -= 0.45
            elif h_sub > 0.82:
                grain_delta += 0.40

            if h_fine < 0.12:
                grain_delta -= 0.25
            elif h_fine > 0.90:
                grain_delta += 0.25

            # Subtle organic knot & whorl
            for ku, kv in knots:
                du = (u - ku) / 4.8
                dv = (v - kv) / 1.6
                d2 = du * du + dv * dv
                if d2 < 0.45:
                    grain_delta -= 1.35
                elif d2 < 1.2:
                    grain_delta += 0.45

            # Soft end-joint ambient occlusion (darkens 2-3px where beam/post meets a joint)
            ao = 0.0
            if end_ao and u_len >= 12:
                dist_end = min(u - (1 if outline else 0), (u_len - (2 if outline else 1)) - u)
                if dist_end <= 0:
                    ao = -1.15
                elif dist_end == 1:
                    ao = -0.65
                elif dist_end == 2:
                    ao = -0.25

            idx = int(round(base + grain_delta + ao + tone_shift))
            idx = max(1, min(max_i, idx))
            set_px(img, x0 + dx, y0 + dy, pal[idx])


def scale_nearest(img: np.ndarray, size: float | int | None) -> np.ndarray:
    """Scale an RGBA pixel-art sprite cleanly using nearest-neighbor when size is requested."""
    if size is None or isinstance(size, bool):
        return img
    h, w = img.shape[:2]
    if isinstance(size, int) and size >= 8:
        scale = size / h
        nw, nh = max(8, round(w * scale)), size
    else:
        scale = float(size)
        if abs(scale - 1.0) < 1e-4:
            return img
        nw, nh = max(8, round(w * scale)), max(8, round(h * scale))
    pil = Image.fromarray(img, "RGBA").resize((nw, nh), Image.NEAREST)
    return np.array(pil, dtype=np.uint8)
