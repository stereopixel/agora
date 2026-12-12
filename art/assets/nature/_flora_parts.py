"""Reusable high-detail shrub, drooping-leaf, and arching-fern/grass builders for Rows 3-4.

Built directly on top of `_tree_parts` (organic grass mounds, palmate foliage clusters, sculpted bark)
and `_botanicals` (calibrated 5-petal flowers) at true lag-2 native density (~68x72).
"""

from __future__ import annotations

import math
import numpy as np

from ._common import resolve_scale
from ._craft import stamp_pixel_sprite
from ._tree_parts import (
    OUTLINES,
    RAMPS,
    _alpha_over,
    _apply_pixel_outline,
    _fbm_grid,
    _new_canvas,
    _sample_ramp,
    make_bough_clusters,
    paint_bark_assembly,
    paint_canopy_from_clusters,
    paint_grass_mound,
)


def make_canvas_flora(size: float | int | None, default_size: tuple[int, int] = (68, 72)):
    w, h, s = resolve_scale(default_size, size)
    return _new_canvas(w, h), w, h, s


def paint_flowering_bush(
    rgba: np.ndarray,
    s: float,
    seed: int,
    *,
    cx: float = 34.0,
    mound_cy: float = 55.0,
    mound_rx: float = 28.0,
    mound_ry: float = 13.5,
    boughs: list[tuple[float, float, float, float, int, int, int]],
    backing_blobs: list[tuple[float, float, float, float, int]],
    ramp_name: str = "leaf_apple",
    outline_name: str = "apple",
    flowers: list[tuple[float, float, np.ndarray, bool]] | None = None,
    stem_top_y: float = 42.0,
    stem_base_y: float = 56.0,
    stem_width: float = 3.2,
    ground: bool = True,
    shadow: bool = True,
) -> None:
    """Unified reusable flowering/berry shrub builder shared across Row 3 bushes."""
    # 1. Organic scalloped tufted grass mound + fluffy shadow
    paint_grass_mound(
        rgba,
        cx=cx,
        cy=mound_cy,
        rx=mound_rx,
        ry=mound_ry,
        s=s,
        seed=seed,
        ground=ground,
        shadow=shadow,
        shadow_shift=(7.5, -2.0),
    )

    # 2. Dark recessed woody stem base peeking subtly from deep lower shadow crevice
    stem_segs = [
        ([(cx, stem_base_y), (cx - 0.4, (stem_base_y + stem_top_y) * 0.5), (cx, stem_top_y)], [stem_width, stem_width * 0.80, stem_width * 0.60]),
    ]
    paint_bark_assembly(
        rgba,
        stem_segs,
        "bark_warm",
        s,
        seed=seed + 19,
        canopy_shadow_y=stem_base_y + 8.0,
        root_embed_y=stem_base_y - 2.0,
        root_moss_tint=0.0,
        outline_col=OUTLINES["bark"],
    )

    # 3. Lush shingled palmate/lobed shrub foliage
    clusters = []
    for bx, by, rx, ry, sd, tb, cnt in boughs:
        clusters.extend(make_bough_clusters(bx, by, rx, ry, sd, tone_bias=tb, count=cnt))
    clusters.sort(key=lambda c: (c[3], -c[1]))

    paint_canopy_from_clusters(
        rgba,
        clusters,
        ramp_name,
        s,
        backing_blobs=backing_blobs,
        outline_col=OUTLINES[outline_name],
    )

    # 4. Crisp 5-petal flowers / berries stamped cleanly onto the foliage
    if flowers:
        for fx, fy, sprite, flip in flowers:
            sh, sw = sprite.shape[:2]
            stamp_pixel_sprite(rgba, sprite, fx - sw * 0.5, fy - sh * 0.5, s, flip_x=flip)


def _sample_bezier_pts(ctrl: list[tuple[float, float]], steps: int = 10) -> list[tuple[float, float]]:
    """Smooth quadratic/cubic Bezier interpolation so fronds arch & droop gracefully (never rigid sticks!)."""
    if len(ctrl) == 3:
        (x0, y0), (x1, y1), (x2, y2) = ctrl
        out = []
        for i in range(steps + 1):
            t = i / steps
            mt = 1.0 - t
            out.append((mt * mt * x0 + 2 * mt * t * x1 + t * t * x2, mt * mt * y0 + 2 * mt * t * y1 + t * t * y2))
        return out
    if len(ctrl) == 4:
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = ctrl
        out = []
        for i in range(steps + 1):
            t = i / steps
            mt = 1.0 - t
            x = mt**3 * x0 + 3 * mt**2 * t * x1 + 3 * mt * t**2 * x2 + t**3 * x3
            y = mt**3 * y0 + 3 * mt**2 * t * y1 + 3 * mt * t**2 * y2 + t**3 * y3
            out.append((x, y))
        return out
    return ctrl


def paint_blade_rosette(
    rgba: np.ndarray,
    blades: list[dict],
    ramp_name: str,
    s: float,
    seed: int,
    *,
    outline_col: tuple[int, int, int] = (26, 46, 40),
    cattail: tuple[tuple[float, float], tuple[float, float]] | None = None,
) -> None:
    """Paint a rosette of gracefully arching serrated fern fronds, drooping leaves, or tall grass blades."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ramp = RAMPS[ramp_name]
    n_tex = _fbm_grid(H, W, scale=max(1.2, 2.4 * s), seed=seed + 41, octaves=2)
    layer = np.zeros_like(rgba)

    for b in blades:
        pts = _sample_bezier_pts(b["pts"], steps=10)
        max_w = float(b.get("width", 4.5))
        serrated = bool(b.get("serrated", False))
        tone_bias = float(b.get("tone_bias", 0.0))
        midrib = bool(b.get("midrib", True))
        taper_pow = float(b.get("taper_pow", 0.72))
        pinnae_n = float(b.get("pinnae", 6.5))

        seg_lens = [math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
        total_len = sum(seg_lens) + 1e-6

        best_d = np.full((H, W), 1e9, dtype=np.float32)
        best_t = np.zeros((H, W), dtype=np.float32)
        best_side = np.zeros((H, W), dtype=np.float32)

        cum = 0.0
        for i in range(len(pts) - 1):
            x0, y0 = pts[i][0] * s, pts[i][1] * s
            x1, y1 = pts[i + 1][0] * s, pts[i + 1][1] * s
            dx, dy = x1 - x0, y1 - y0
            l2 = dx * dx + dy * dy + 1e-6
            u = np.clip(((xx - x0) * dx + (yy - y0) * dy) / l2, 0.0, 1.0)
            px = x0 + u * dx
            py = y0 + u * dy
            vx = xx - px
            vy = yy - py
            d = np.sqrt(vx * vx + vy * vy)

            t_glob = (cum + u * seg_lens[i]) / total_len
            # Crisp pointed leaf/frond profile: lush base-mid, tapering smoothly to a sharp 1px point at t=1!
            t_c = np.clip(t_glob, 0.0, 1.0)
            w_prof = np.power(np.sin(t_c * math.pi * 0.96 + 0.04), 0.52) * np.power(np.maximum(0.0, 1.0 - t_c), taper_pow * 0.65) * 1.55
            if serrated:
                # True angled sawtooth fern pinnae notches (NOT smooth wavy blobs!)
                frac = (t_c * pinnae_n) % 1.0
                pinna = 0.48 + 0.62 * np.where(frac < 0.72, frac / 0.72, (1.0 - frac) / 0.28)
                w_prof = w_prof * pinna
            loc_w = np.maximum(0.22 * s, max_w * s * w_prof)
            nd = d / loc_w

            side = (vx * 0.72 + vy * 0.69) / np.maximum(0.5, loc_w)
            better = nd < best_d
            best_d = np.where(better, nd, best_d)
            best_t = np.where(better, t_glob, best_t)
            best_side = np.where(better, side, best_side)
            cum += seg_lens[i]

        mask = best_d <= 1.0
        if not np.any(mask):
            continue

        # Rich dark-teal base occlusion -> deep emerald mid-blade -> sunlit chartreuse ONLY on upper spine/tips!
        base_ao = np.clip((0.46 - best_t) / 0.46, 0.0, 1.0)
        tone = 0.28 + 0.46 * np.power(best_t, 0.92) - 0.44 * base_ao - 0.24 * best_side + tone_bias + (n_tex - 0.5) * 0.14
        if midrib:
            vein = np.exp(-((best_d / 0.22) ** 2)) * np.clip((best_t - 0.16) * 1.4, 0.0, 1.0)
            tone += vein * 0.22
        if serrated:
            groove = np.clip(-np.cos(best_t * math.pi * pinnae_n * 2.0), 0.0, 1.0) * np.clip(best_d - 0.22, 0.0, 0.85)
            tone -= groove * 0.28

        rgb = _sample_ramp(ramp, np.clip(tone, 0.0, 1.0))
        b_layer = np.zeros_like(rgba)
        b_layer[mask, :3] = rgb[mask]
        b_layer[mask, 3] = 255
        # Crisp 1px dark-teal separation shadow along bottom/right edges (or full leaf separation when `separate=True`)
        if b.get("separate", False):
            _apply_pixel_outline(b_layer, ramp[0], thickness=max(1, int(round(s))))
        else:
            edge_sh = mask & (best_d > 0.68) & (best_side > -0.05)
            b_layer[edge_sh, :3] = ramp[0]
        _alpha_over(layer, b_layer)

    # Optional cattail / reed seed spike (for `grass_tuft_tall` & Row 4 `reeds`)
    if cattail is not None:
        (x0, y0), (x1, y1) = cattail
        sx0, sy0, sx1, sy1 = x0 * s, y0 * s, x1 * s, y1 * s
        dx, dy = sx1 - sx0, sy1 - sy0
        l2 = dx * dx + dy * dy + 1e-6
        u = np.clip(((xx - sx0) * dx + (yy - sy0) * dy) / l2, 0.0, 1.0)
        px, py = sx0 + u * dx, sy0 + u * dy
        d = np.sqrt((xx - px) ** 2 + (yy - py) ** 2)
        # Seed head on upper 55% of stalk, thin green stem on lower 45%
        head_r = 2.1 * s * np.sin(np.clip((u - 0.40) / 0.60, 0.0, 1.0) * math.pi)
        head_m = (u >= 0.42) & (d <= np.maximum(0.8 * s, head_r))
        stem_m = (u < 0.46) & (d <= 0.85 * s)
        side = ((xx - px) * 0.75 + (yy - py) * 0.66) / max(1.0, 2.0 * s)
        head_rgb = _sample_ramp(RAMPS["bark_warm"], np.clip(0.58 - 0.35 * side + (n_tex - 0.5) * 0.25, 0.1, 0.92))
        layer[stem_m, :3] = ramp[2]
        layer[stem_m, 3] = 255
        layer[head_m, :3] = head_rgb[head_m]
        layer[head_m, 3] = 255

    # ONE crisp hue-shifted exterior outline around the whole rosette!
    _apply_pixel_outline(layer, outline_col, thickness=max(1, int(round(s))))
    _alpha_over(rgba, layer)


def paint_lavender_spikes(
    rgba: np.ndarray,
    spikes: list[tuple[tuple[float, float], tuple[float, float], int]],
    s: float,
    seed: int = 0,
) -> None:
    """Paint tiered violet/lilac lavender flower spikes (`((x0,y0), (x1,y1), n_tiers)`)."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rng = np.random.default_rng(seed + 77)
    lav_ramp = [
        (58, 42, 108),    # deep indigo-violet shadow
        (94, 72, 158),    # rich lavender-violet
        (134, 112, 202),  # mid periwinkle-lilac
        (182, 166, 234),  # bright pastel lilac
        (228, 222, 248),  # sunlit pale lavender highlight
    ]
    layer = np.zeros_like(rgba)
    for (x0, y0), (x1, y1), n_tiers in spikes:
        for k in range(n_tiers):
            t = k / max(1, n_tiers - 1)
            cx = (x0 + (x1 - x0) * t) * s
            cy = (y0 + (y1 - y0) * t) * s
            # Delicate separated violet floret clusters (NOT chunky corn-cobs!)
            rad = (1.75 - 0.35 * t) * s
            for side_off in (-0.95, 0.95) if k < n_tiers - 1 else (0.0,):
                fx = cx + side_off * rad * 0.78 + rng.uniform(-0.25, 0.25) * s
                fy = cy + abs(side_off) * 0.30 * s
                d = np.sqrt(((xx - fx) / max(0.75, rad)) ** 2 + ((yy - fy) / max(0.75, rad * 1.10)) ** 2)
                m = d <= 1.0
                if not np.any(m):
                    continue
                lx = (xx - fx) / max(0.75, rad)
                ly = (yy - fy) / max(0.75, rad)
                tone = np.clip(0.56 - 0.36 * lx - 0.32 * ly + 0.14 * t, 0.0, 1.0)
                rgb = _sample_ramp(lav_ramp, tone)
                layer[m, :3] = rgb[m]
                layer[m, 3] = 255
    _apply_pixel_outline(layer, (42, 30, 74), thickness=max(1, int(round(s))))
    _alpha_over(rgba, layer)
