"""Seamless periodic ground textures for Marchwall tiles (`S x S` in board orientation).

Every ground surface (meadow, town cobblestones, packed-earth roads) is strictly periodic with
period `S` on both axes, so any two matching tile edges join with zero visible seam.

Palettes are drawn directly from:
- `art/assets/nature/_common.py` (`grass`, `dirt`, `flower_*`) for meadow, wildflowers, and roads
- `art/assets/buildings/stone_wall.py` (`_LIME_WARM`, `_LIME_OLIVE`) for warm limestone town cobbles
"""

from __future__ import annotations

import functools
import numpy as np
from scipy import ndimage

from assets_bridge import hash01, line_mask, periodic_noise, poly_mask

from art.assets.nature._common import PALETTES as NAT_PAL
from art.assets.buildings.stone_wall import _LIME_OLIVE, _LIME_WARM

# 7-stop warm meadow ramp derived from `art/assets/nature` grass bases (calm enough for standing
# trees/houses/followers to pop cleanly, yet lush and sunlit)
_MEADOW_RAMP = np.array(
    [
        (46, 86, 52),   # 0 deep shade hollow / blade foot
        (58, 108, 56),  # 1 cool shaded olive-green
        (74, 128, 58),  # 2 mid-dark meadow
        (92, 146, 60),  # 3 core lush meadow
        (112, 164, 64), # 4 warm sunlit meadow
        (134, 180, 70), # 5 bright sunlit glade
        (158, 198, 82), # 6 sunlit blade tip highlight
    ],
    dtype=np.uint8,
)

# 6-stop warm packed-earth road ramp derived from `art/assets/nature` dirt palette
_ROAD_RAMP = np.array(
    [
        (82, 60, 42),    # 0 deep rut / dark verge
        (108, 82, 56),   # 1 shaded earth / wheel rut
        (134, 104, 72),  # 2 mid packed earth
        (158, 128, 90),  # 3 warm sunlit earth
        (182, 152, 110), # 4 bright worn crown
        (204, 178, 136), # 5 sunlit pebble highlight
    ],
    dtype=np.uint8,
)

# Subtle wildflower colors (muted slightly so they feel woven into the meadow)
_FLOWERS = [
    (NAT_PAL["flower_yellow"][2], NAT_PAL["flower_yellow"][3]),
    (NAT_PAL["flower_purple"][2], NAT_PAL["flower_purple"][3]),
    ((228, 226, 206), (248, 246, 232)),  # tiny meadow daisy
]


@functools.lru_cache(maxsize=8)
def _base_meadow(S: int) -> np.ndarray:
    """Strictly periodic S x S lush meadow ground (RGBA uint8), cached across all 96 tiles."""
    big = periodic_noise(S, S / 3.0, seed=11, octaves=3)
    med = periodic_noise(S, S / 7.0, seed=17, octaves=2)
    fine = periodic_noise(S, S / 16.0, seed=23, octaves=2)

    yy, xx = np.mgrid[0:S, 0:S]
    # Soft rolling sunlit glades + gentle organic micro-variation (no harsh Bayer checkerboard)
    tone = 2.95 + 1.35 * big + 0.45 * med + 0.25 * fine
    # Subtle 2x2 ordered micro-dither only on tone transitions
    bayer = np.array([[0.0, 0.5], [0.75, 0.25]], dtype=np.float32) - 0.375
    tone_q = np.clip(np.round(tone + bayer[yy % 2, xx % 2] * 0.35), 1, 5).astype(np.int32)

    rgb = _MEADOW_RAMP[tone_q].copy()

    # Periodic layered grass-blade tufts (3-blade organic fans inspired by our nature asset grass bases)
    # Placed on a periodic lattice with jitter so every tuft wraps seamlessly mod S!
    cell = 8
    n_cells = max(1, S // cell)
    for cy in range(n_cells):
        for cx in range(n_cells):
            h = hash01(cx, cy, 101)
            if h > 0.62:
                continue
            jx = int(hash01(cx, cy, 103) * cell)
            jy = int(hash01(cx, cy, 107) * cell)
            bx = (cx * cell + jx) % S
            by = (cy * cell + jy) % S
            local_t = int(tone_q[by, bx])
            tip_t = min(6, local_t + 1 + (1 if h < 0.22 else 0))
            foot_t = max(0, local_t - 1)
            # Small 2-3 blade tuft (wrapping mod S)
            rgb[by % S, bx % S] = _MEADOW_RAMP[foot_t]
            rgb[(by - 1) % S, bx % S] = _MEADOW_RAMP[tip_t]
            if h < 0.38:
                rgb[(by - 1) % S, (bx - 1) % S] = _MEADOW_RAMP[min(6, local_t + 1)]
                rgb[by % S, (bx + 1) % S] = _MEADOW_RAMP[foot_t]
                rgb[(by - 1) % S, (bx + 1) % S] = _MEADOW_RAMP[tip_t]
            if h < 0.16:
                rgb[(by - 2) % S, bx % S] = _MEADOW_RAMP[min(6, tip_t + 1)]

    # Delicate periodic clover & wildflower specks (sparse, harmonious, wrapped mod S)
    for cy in range(n_cells):
        for cx in range(n_cells):
            h = hash01(cx, cy, 211)
            if h > 0.085:
                continue
            fx = (cx * cell + int(hash01(cx, cy, 223) * cell)) % S
            fy = (cy * cell + int(hash01(cx, cy, 227) * cell)) % S
            # Prefer sunlit patches for tiny wildflowers
            if big[fy, fx] < -0.25:
                continue
            col_mid, col_hi = _FLOWERS[int(h * 1000) % len(_FLOWERS)]
            rgb[fy, fx] = col_hi
            rgb[fy, (fx + 1) % S] = col_mid
            rgb[(fy + 1) % S, fx] = _MEADOW_RAMP[1]

    out = np.zeros((S, S, 4), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = 255
    return out


@functools.lru_cache(maxsize=8)
def _base_cobbles(S: int) -> np.ndarray:
    """Strictly periodic S x S warm hand-chiseled limestone cobblestones (RGBA uint8)."""
    # Choose course height & stone width that divide S cleanly for 100% periodic wrap
    bh = 8 if S % 8 == 0 else 6
    bw = 10 if S % 10 == 0 else 8
    n_rows = S // bh
    n_cols = S // bw

    fine = periodic_noise(S, S / 18.0, seed=41, octaves=2)
    warm_n = periodic_noise(S, S / 6.0, seed=43, octaves=2)

    # Muted warm limestone cobble ramps (slightly calmer than vertical walls so buildings pop)
    warm_ramp = np.array(_LIME_WARM, dtype=np.float32) * 0.88 + np.array([14, 11, 8], dtype=np.float32) * 0.12
    olive_ramp = np.array(_LIME_OLIVE, dtype=np.float32) * 0.88 + np.array([12, 11, 8], dtype=np.float32) * 0.12
    warm_ramp = np.clip(np.round(warm_ramp), 0, 255).astype(np.uint8)
    olive_ramp = np.clip(np.round(olive_ramp), 0, 255).astype(np.uint8)
    mortar_rgb = np.array([86, 74, 62], dtype=np.uint8)  # soft warm olive-taupe mortar (never black)
    moss_rgb = np.array([76, 108, 56], dtype=np.uint8)

    rgb = np.empty((S, S, 3), dtype=np.uint8)
    rgb[:] = mortar_rgb

    for r in range(n_rows):
        y0 = r * bh
        stagger = (bw // 2) if (r % 2 == 1) else 0
        for c in range(n_cols):
            # Periodic stone ID
            h = hash01(c, r, 307)
            use_olive = (h > 0.56) or (warm_n[y0 % S, (c * bw + stagger) % S] < -0.18)
            ramp = olive_ramp if use_olive else warm_ramp
            base_tone = 3 + (1 if h < 0.35 else (0 if h < 0.72 else -1))

            for dy in range(bh):
                py = (y0 + dy) % S
                for dx in range(bw):
                    px = (c * bw + stagger + dx) % S
                    # 1px soft mortar on bottom and right edges + hand-chiseled rounded corners
                    if dy == bh - 1 or dx == bw - 1:
                        continue
                    if (dy == 0 and dx == 0) or (dy == 0 and dx == bw - 2) or (dy == bh - 2 and dx == 0) or (dy == bh - 2 and dx == bw - 2):
                        # Soft bevel corner in dark stone instead of stark mortar hole
                        rgb[py, px] = ramp[max(1, base_tone - 1)]
                        continue
                    # Top-left sunlit bevel, bottom-right shaded lip
                    t = base_tone
                    if dy == 0 or dx == 0:
                        t = min(6, base_tone + 1)
                    elif dy == bh - 2 or dx == bw - 2:
                        t = max(1, base_tone - 1)
                    # Subtle micro-grain inside stone
                    if fine[py, px] > 0.32:
                        t = min(6, t + 1)
                    elif fine[py, px] < -0.34:
                        t = max(1, t - 1)
                    rgb[py, px] = ramp[t]

    # Subtle occasional moss specks in mortar joints (wrapped mod S)
    yy, xx = np.mgrid[0:S, 0:S]
    is_mortar = np.all(rgb == mortar_rgb, axis=-1)
    moss = is_mortar & (hash01(xx, yy, 331) < 0.06) & (warm_n < 0.1)
    rgb[moss] = moss_rgb

    out = np.zeros((S, S, 4), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = 255
    return out


def paint_plaza_mask(T, seed: int) -> np.ndarray:
    """Organic worn dirt square at a village's crossroads (S x S boolean mask)."""
    k = T.k
    cx, cy = 50.0 * k, 50.0 * k
    rng = np.random.default_rng(seed + 17)
    ang = np.linspace(0.0, 2.0 * np.pi, 48, endpoint=False)
    wob = np.zeros_like(ang)
    for f, a in ((2, 1.1), (3, 0.9), (5, 0.6), (7, 0.35)):
        wob += a * np.sin(f * ang + rng.uniform(0.0, 2.0 * np.pi))
    r = (19.5 + wob) * k
    pts = [(cx + float(np.cos(t) * rr), cy + float(np.sin(t) * rr * 0.92)) for t, rr in zip(ang, r)]
    return poly_mask(T.S, T.S, pts)


def paint_ground(T, sh: dict, seed: int) -> tuple[np.ndarray, np.ndarray]:
    """Render the S x S seamless ground layer (meadow, town cobbles, roads, village plaza).

    Returns `(ground_rgba, town_mask_ground)` where `ground_rgba` is `(S, S, 4)` uint8 and
    `town_mask_ground` is `(S, S)` bool.
    """
    S = T.S
    k = T.k
    ground = _base_meadow(S).copy()
    fine = periodic_noise(S, S / 16.0, seed=29, octaves=2)
    yy, xx = np.mgrid[0:S, 0:S]

    # 1. Town cobblestone ground (strictly periodic mod S)
    town = np.zeros((S, S), dtype=bool)
    for poly in sh["towns"]:
        pts = [(p[0] * k, p[1] * k) for p in poly]
        town |= poly_mask(S, S, pts)

    if town.any():
        cobbles = _base_cobbles(S)
        ground[town] = cobbles[town]
        # Subtle warm AO along town interior wall boundary (only along actual wall lines, NOT open town edges!)
        wall_near = np.zeros((S, S), dtype=bool)
        for line in sh["walls"]:
            pts = [(p[0] * k, p[1] * k) for p in line]
            wall_near |= line_mask(S, S, pts, 4.5 * k)
        ao = town & wall_near
        if ao.any():
            px = ground[ao, :3].astype(np.float32)
            ground[ao, :3] = np.clip(np.round(px * 0.84 + np.array([34, 24, 22]) * 0.16), 0, 255).astype(np.uint8)

    # 2. Village plaza mask (roads stop at it)
    plaza = paint_plaza_mask(T, seed) if sh["village"] else np.zeros((S, S), dtype=bool)

    # 3. Packed-earth roads (exact join width r = 6.4 * k, periodic texture mod S)
    r = 6.4 * k
    if sh["roads"]:
        verge_all = np.zeros((S, S), dtype=bool)
        bed_all = np.zeros((S, S), dtype=bool)
        rut_all = np.zeros((S, S), dtype=bool)
        edge_all = np.zeros((S, S), dtype=bool)
        crown_all = np.zeros((S, S), dtype=bool)
        for road in sh["roads"]:
            pts = [(p[0] * k, p[1] * k) for p in road]
            m_verge = line_mask(S, S, pts, r + 1.5)
            m_bed = line_mask(S, S, pts, r)
            m_rut = line_mask(S, S, pts, r * 0.62) & ~line_mask(S, S, pts, r * 0.40)
            m_edge = m_bed & ~line_mask(S, S, pts, r - 1.1)
            m_crown = line_mask(S, S, pts, r * 0.14)
            verge_all |= m_verge
            bed_all |= m_bed
            rut_all |= m_rut
            edge_all |= m_edge
            crown_all |= m_crown

        verge = verge_all & ~bed_all & ~town & ~plaza
        bed = bed_all & ~town & ~plaza
        # Soft shaded meadow verge framing the road
        if verge.any():
            px = ground[verge, :3].astype(np.float32)
            ground[verge, :3] = np.clip(np.round(px * 0.82 + np.array([42, 52, 32]) * 0.18), 0, 255).astype(np.uint8)

        # Packed earth roadbed (periodic mod S)
        if bed.any():
            rtone = 2.6 + 0.9 * fine
            rtone = np.where(rut_all, rtone - 0.85, rtone)
            rtone = np.where(edge_all, rtone - 0.65, rtone)
            # Subtle periodic pebbles
            peb_hi = hash01(xx, yy, 401) < 0.025
            peb_lo = hash01(xx, yy, 409) < 0.022
            rtone = np.where(peb_hi, rtone + 1.3, rtone)
            rtone = np.where(peb_lo, rtone - 0.9, rtone)
            rq = np.clip(np.round(rtone), 0, 5).astype(np.int32)
            ground[bed, :3] = _ROAD_RAMP[rq[bed]]

            # Sparse periodic grass crown tufts along center of road
            crown_tufts = bed & crown_all & (hash01(xx, yy // 2, 419) < 0.36)
            if crown_tufts.any():
                ground[crown_tufts, :3] = _MEADOW_RAMP[2]
                crown_hi = crown_tufts & (hash01(xx, yy, 421) < 0.45)
                ground[crown_hi, :3] = _MEADOW_RAMP[4]

    # 4. Village plaza (packed earth + worn cobble center + rim ruts + grassy verge)
    if sh["village"] and plaza.any():
        cx, cy = 50.0 * k, 50.0 * k
        d = np.hypot(xx - cx, yy - cy) / (19.5 * k)
        ptone = 3.3 - 1.2 * d + 0.75 * fine
        peb_hi = hash01(xx, yy, seed + 4) < 0.028
        peb_lo = hash01(xx, yy, seed + 5) < 0.022
        ptone = np.where(peb_hi, ptone + 1.1, ptone)
        ptone = np.where(peb_lo, ptone - 0.85, ptone)
        pq = np.clip(np.round(ptone), 0, 5).astype(np.int32)
        ground[plaza, :3] = _ROAD_RAMP[pq[plaza]]

        # Soft grassy tufts near plaza rim
        tufts = plaza & (d > 0.62) & (hash01(xx // 2, yy // 2, seed + 6) < 0.06)
        ground[tufts, :3] = _MEADOW_RAMP[2]

        # Shaded meadow verge around plaza
        verge = ndimage.binary_dilation(plaza, iterations=2) & ~plaza & ~town
        if verge.any():
            px = ground[verge, :3].astype(np.float32)
            ground[verge, :3] = np.clip(np.round(px * 0.84 + np.array([42, 52, 32]) * 0.16), 0, 255).astype(np.uint8)

    return ground, town
