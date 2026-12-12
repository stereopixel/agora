"""High-detail weathered medieval limestone ashlar wall & arch frame (2x native detail, fine 1px mortar)."""

from __future__ import annotations

import math
import numpy as np

from ._common import hex_rgb, rgba_canvas, scale_nearest, set_px

DEFAULT_SIZE = (160, 88)

# Three cohesive warm limestone block ramps sampled from OG House A & B at 50x:
_RAMP_CREAM = [
    hex_rgb("#352820"),  # 0 deep crevice
    hex_rgb("#524438"),  # 1 soft warm mortar / deep bevel
    hex_rgb("#736556"),  # 2 stone bottom bevel shadow
    hex_rgb("#948673"),  # 3 shaded mid stone
    hex_rgb("#b7aa96"),  # 4 mid warm limestone
    hex_rgb("#d8ccb7"),  # 5 lit cream limestone
    hex_rgb("#f1e9d2"),  # 6 sunlit ivory top bevel
]

_RAMP_WARM = [
    hex_rgb("#352820"),  # 0
    hex_rgb("#544335"),  # 1
    hex_rgb("#756352"),  # 2
    hex_rgb("#96856e"),  # 3
    hex_rgb("#b4a58e"),  # 4
    hex_rgb("#d2c4ac"),  # 5
    hex_rgb("#ebe1c7"),  # 6
]

_RAMP_TAUPE = [
    hex_rgb("#352820"),  # 0
    hex_rgb("#4d423a"),  # 1
    hex_rgb("#6b6056"),  # 2
    hex_rgb("#897f73"),  # 3
    hex_rgb("#a89f92"),  # 4
    hex_rgb("#c7bfb0"),  # 5
    hex_rgb("#e2dcc9"),  # 6
]

# 8-stop aliases shared with chimney.py cobblestone masonry
_LIME_WARM = [_RAMP_WARM[0], _RAMP_WARM[1], _RAMP_WARM[2], _RAMP_WARM[3], _RAMP_WARM[4], _RAMP_WARM[5], _RAMP_CREAM[5], _RAMP_CREAM[6]]
_LIME_OLIVE = [_RAMP_TAUPE[0], _RAMP_TAUPE[1], _RAMP_TAUPE[2], _RAMP_TAUPE[3], _RAMP_TAUPE[4], _RAMP_TAUPE[5], _RAMP_WARM[5], _RAMP_TAUPE[6]]

# Smooth warm plum-umber under-eave shadow ramp
_RAMP_SHADOW = [
    hex_rgb("#24130f"),  # 0
    hex_rgb("#3a221c"),  # 1
    hex_rgb("#52372f"),  # 2
    hex_rgb("#6c4f44"),  # 3
    hex_rgb("#876b5e"),  # 4
    hex_rgb("#a58b7b"),  # 5
    hex_rgb("#c2aa97"),  # 6
]

_MORTAR_H = hex_rgb("#4c3e33")       # delicate 1px warm olive-taupe horizontal mortar
_MORTAR_V = hex_rgb("#615346")       # slightly softer vertical mortar joint
_MORTAR_JUNC = hex_rgb("#392d24")    # subtle T-junction crevice
_OUTER_EDGE = hex_rgb("#2a1d16")     # crisp architectural border


def _blend_rgb(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(round(a[0] * (1.0 - t) + b[0] * t)),
        int(round(a[1] * (1.0 - t) + b[1] * t)),
        int(round(a[2] * (1.0 - t) + b[2] * t)),
    )


def _hash(a: int, b: int, seed: int) -> float:
    n = (a * 374761393 + b * 668265263 + seed * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535.0


def draw_stone_wall(
    w: int = 160,
    h: int = 88,
    seed: int = 11,
    top_shadow: int = 16,
    bottom_outline: bool = True,
    side_outline: bool = False,
    course_heights: tuple[int, ...] | None = None,
) -> np.ndarray:
    """Render high-detail medieval limestone ashlar masonry with fine 1px mortar and smooth 6-shade block bevels.

    At 2x native resolution (e.g. 218x78 for House A), each course is 9-11px tall (8-10px stone face + 1px mortar),
    giving every stone hand-chiseled rounded corners, horizontal sedimentary veins, subtle erosion pits,
    hairline cracks, and silky feathered warm plum-umber under-eave AO.
    """
    img = rgba_canvas(w, h)
    rng = np.random.default_rng(seed)

    img[:, :, :3] = _MORTAR_H
    img[:, :, 3] = 255

    # Build dressed ashlar courses (9-11px pitch -> 8-10px stone face + delicate 1px mortar)
    courses: list[tuple[int, int]] = []
    y = 0
    row_idx = 0
    while y < h - 2:
        if course_heights is not None:
            pitch = course_heights[row_idx % len(course_heights)]
        else:
            pitch = int(rng.choice([9, 10, 10, 11, 10]))
        face_h = max(4, pitch - 1)
        if y + face_h >= h - 1:
            face_h = max(4, h - 1 - y)
        if face_h >= 3:
            courses.append((y, face_h))
        y += face_h + 1
        row_idx += 1

    prev_joints: set[int] = set()
    ramps = (_RAMP_CREAM, _RAMP_WARM, _RAMP_TAUPE)

    for r_i, (cy, face_h) in enumerate(courses):
        row_tone = float(rng.choice([-0.32, 0.0, 0.0, 0.25])) if r_i > 0 else 0.0
        x = 1 if side_outline else 0
        first_w = int(rng.integers(12, 24)) if (r_i % 2 == 1) else int(rng.integers(20, 34))
        curr_joints: set[int] = set()
        b_i = 0

        while x < w - (1 if side_outline else 0):
            if b_i == 0:
                bw = first_w
            else:
                if rng.random() < 0.24:
                    bw = int(rng.integers(10, 16))
                else:
                    bw = int(rng.integers(18, 36))

            end_x = x + bw
            if any((end_x + d) in prev_joints for d in (-2, -1, 0, 1, 2)):
                bw = max(10, bw + int(rng.choice([-4, 4])))

            max_x = w - (1 if side_outline else 0)
            if x + bw >= max_x - 6:
                bw = max_x - x
            if bw < 5:
                break

            ramp = ramps[int(rng.choice([0, 0, 1, 1, 2]))]
            blk_shift = float(rng.choice([-0.45, -0.18, 0.0, 0.0, 0.20, 0.42])) + row_tone
            # Subtle organic chiseled edge chips & internal weathering features
            chip_tl = bw >= 12 and rng.random() < 0.35
            chip_tr = bw >= 12 and rng.random() < 0.35
            chip_bl = bw >= 14 and rng.random() < 0.22
            chip_br = bw >= 14 and rng.random() < 0.28
            crack_x = int(rng.integers(4, bw - 4)) if (bw >= 18 and rng.random() < 0.32) else -1
            pit_x = int(rng.integers(4, bw - 4)) if (bw >= 14 and face_h >= 7 and rng.random() < 0.35) else -1
            pit_y = int(rng.integers(2, max(3, face_h - 2)))

            for dy in range(face_h):
                py = cy + dy
                if py >= h:
                    break
                v_rel = dy / max(1.0, face_h - 1.0)  # 0 (top sunlit bevel) -> 1 (bottom shaded bevel)

                for lx in range(bw):
                    px = x + lx
                    if px >= w:
                        break

                    # Delicate hand-chiseled corner rounding (1px corners pull slightly into mortar)
                    if dy == 0 and lx == 0 and chip_tl:
                        set_px(img, px, py, _MORTAR_V)
                        continue
                    if dy == 0 and lx == bw - 1 and chip_tr:
                        set_px(img, px, py, _MORTAR_V)
                        continue
                    if dy == face_h - 1 and lx == 0 and chip_bl:
                        set_px(img, px, py, _MORTAR_V)
                        continue
                    if dy == face_h - 1 and lx == bw - 1 and chip_br:
                        set_px(img, px, py, _MORTAR_V)
                        continue

                    # Smooth 6-shade vertical & beveled stone profile across 8-10px face height:
                    if dy == 0:
                        base = 5.95  # crisp sunlit ivory top lip
                    elif dy == 1:
                        base = 5.45  # soft cream upper bevel
                    elif dy == face_h - 1:
                        base = 2.35  # deep underside bevel shadow
                    elif dy == face_h - 2:
                        base = 3.25  # soft lower roll
                    else:
                        # Smooth warm gradient across stone belly
                        base = 5.05 - v_rel * 1.45

                    # Soft rounded left/right stone shoulders (1-2px gentle roll-off)
                    if lx == 0:
                        base -= 0.75 if dy == 0 else 0.55
                    elif lx == 1 and dy == 0:
                        base -= 0.25
                    elif lx == bw - 1:
                        base -= 1.05 if dy > 0 else 0.85
                    elif lx == bw - 2:
                        base -= 0.45 if dy >= face_h - 2 else 0.25

                    # Gentle sunlit gradient across block width (warmer left-center -> cooler right)
                    u_rel = lx / max(1.0, bw - 1.0)
                    base += (0.28 - u_rel * 0.48)

                    # Fine horizontal sedimentary stone grain & organic mottled patina
                    h_vein = _hash(px // 4, py, seed + r_i * 23 + b_i * 11)
                    h_mottle = _hash(px // 3, py // 2, seed + 89)
                    h_speck = _hash(px, py, seed + 173)
                    if h_vein < 0.22:
                        base -= 0.42
                    elif h_vein > 0.80:
                        base += 0.35
                    if h_mottle < 0.20:
                        base -= 0.35
                    elif h_mottle > 0.84:
                        base += 0.28
                    if h_speck < 0.08:
                        base -= 0.35

                    # Subtle branching hairline crack
                    if crack_x >= 0:
                        cx_drift = crack_x + (1 if dy >= face_h // 2 else 0)
                        if lx == cx_drift and dy >= face_h - 4:
                            base -= 1.35

                    # Tiny weathered surface pit (2x1 recessed pocket)
                    if pit_x >= 0 and dy == pit_y and (lx == pit_x or lx == pit_x + 1):
                        base -= 1.15
                    elif pit_x >= 0 and dy == pit_y + 1 and lx == pit_x:
                        base += 0.35  # catchlight on lower lip of pit

                    idx = max(1, min(6, int(round(base + blk_shift))))
                    col = ramp[idx]

                    # Silky warm plum-umber under-eave AO gradient across top 1.5–2 courses
                    if top_shadow > 0:
                        eff_sh = top_shadow + math.sin(px * 0.14 + seed) * 1.1
                        if py < eff_sh + 6.0:
                            t_sh = 1.0 - max(0.0, (py - (eff_sh - 7.0)) / 13.0)
                            t_sh = max(0.0, min(1.0, t_sh))
                            col = _blend_rgb(col, _RAMP_SHADOW[idx], t_sh * 0.90)

                    set_px(img, px, py, col)

            # Delicate 1px vertical mortar joint
            jx = x + bw
            if jx < max_x:
                curr_joints.add(jx)
                for dy in range(face_h):
                    py = cy + dy
                    if py < h:
                        mcol = _MORTAR_JUNC if (dy == 0 or dy == face_h - 1) else _MORTAR_V
                        if top_shadow > 0 and py < top_shadow + 4:
                            t_sh = max(0.0, min(1.0, 1.0 - (py / max(1.0, top_shadow + 4.0))))
                            mcol = _blend_rgb(mcol, _RAMP_SHADOW[1], t_sh * 0.85)
                        set_px(img, jx, py, mcol)

            x = jx + 1
            b_i += 1

        # Delicate 1px horizontal mortar line
        my = cy + face_h
        if my < h:
            for px in range(w):
                mcol = _MORTAR_JUNC if (px in curr_joints or px in prev_joints) else _MORTAR_H
                if top_shadow > 0 and my < top_shadow + 4:
                    t_sh = max(0.0, min(1.0, 1.0 - (my / max(1.0, top_shadow + 4.0))))
                    mcol = _blend_rgb(mcol, _RAMP_SHADOW[0], t_sh * 0.85)
                set_px(img, px, my, mcol)

        prev_joints = curr_joints

    if bottom_outline:
        for px in range(w):
            set_px(img, px, h - 1, _OUTER_EDGE)
    if side_outline:
        for py in range(h):
            set_px(img, 0, py, _OUTER_EDGE)
            set_px(img, w - 1, py, _OUTER_EDGE)

    return img


def draw_stone_arch_frame(
    w: int = 68,
    h: int = 76,
    inner_w: int = 44,
    inner_h: int = 60,
    pointed: bool = False,
    seed: int = 23,
) -> np.ndarray:
    """Render a smoothly fitted high-detail warm limestone arch surround with finely beveled radial voussoirs."""
    img = rgba_canvas(w, h)
    ramps = (_RAMP_CREAM, _RAMP_WARM, _RAMP_TAUPE)

    cx = w / 2.0
    jamb_w = max(4, (w - inner_w) // 2)
    ix0 = jamb_w
    ix1 = ix0 + inner_w
    spring_y = h - inner_h + (inner_w // 2 if not pointed else inner_w // 2 + 4)
    outer_r = inner_w / 2.0 + jamb_w
    inner_r = inner_w / 2.0

    for y in range(h):
        for x in range(w):
            dx = x + 0.5 - cx
            if y < spring_y:
                dy = spring_y - (y + 0.5)
                if pointed:
                    off = inner_w * 0.24
                    d = max(math.hypot(dx + off, dy), math.hypot(dx - off, dy))
                    in_r = inner_r + off
                    out_r = outer_r + off
                else:
                    d = math.hypot(dx, dy)
                    in_r = inner_r
                    out_r = outer_r

                if in_r <= d <= out_r:
                    if d >= out_r - 1.0:
                        set_px(img, x, y, _MORTAR_H)
                    elif d <= in_r + 1.0:
                        set_px(img, x, y, _MORTAR_JUNC)
                    else:
                        ang = math.atan2(dy, dx)
                        seg_f = (ang / math.pi) * 11.0
                        seg = int(seg_f)
                        frac = seg_f - seg
                        if frac < 0.09:
                            set_px(img, x, y, _MORTAR_V)
                        else:
                            ramp = ramps[(seg + seed) % len(ramps)]
                            rad_t = (d - in_r) / max(1.0, out_r - in_r)
                            # Smooth beveled limestone voussoir
                            if rad_t > 0.78:
                                base = 5.8
                            elif rad_t > 0.45:
                                base = 4.9
                            elif rad_t > 0.18:
                                base = 3.9
                            else:
                                base = 2.9
                            base += 0.45 if ang > math.pi * 0.45 else -0.45
                            if _hash(x // 2, y // 2, seed + seg * 13) < 0.20:
                                base -= 0.45
                            set_px(img, x, y, ramp[max(2, min(6, int(round(base))))])
            else:
                in_left = 0 <= x < ix0
                in_right = ix1 <= x < w
                if in_left or in_right:
                    lx = x if in_left else x - ix1
                    if y == h - 1:
                        set_px(img, x, y, _OUTER_EDGE)
                    elif (in_left and lx == 0) or (in_right and lx == jamb_w - 1):
                        set_px(img, x, y, _MORTAR_H)
                    elif (in_left and lx == jamb_w - 1) or (in_right and lx == 0):
                        set_px(img, x, y, _MORTAR_JUNC)
                    else:
                        row = (y - spring_y) // 9
                        ry = (y - spring_y) % 9
                        if ry == 8:
                            set_px(img, x, y, _MORTAR_H)
                        else:
                            ramp = ramps[(row + (0 if in_left else 1) + seed) % len(ramps)]
                            v_t = ry / 7.0
                            base = 5.85 if ry == 0 else (5.2 - v_t * 2.1)
                            if _hash(x // 2, y, seed + 77) < 0.20:
                                base -= 0.40
                            set_px(img, x, y, ramp[max(2, min(6, int(round(base))))])

    return img


def draw(size: float | int | None = None, seed: int = 11) -> np.ndarray:
    img = draw_stone_wall(*DEFAULT_SIZE, seed=seed)
    return scale_nearest(img, size)
