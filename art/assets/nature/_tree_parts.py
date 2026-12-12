"""Reusable high-detail tree-component engine calibrated at 50x against the OG Row 2 trees.

Native canvas coordinate space is 104x144 (exact lag-2 art-pixel density of the ~208x288 OG crops).
Reusable components shared across all Row 2 trees (and future bushes/stumps/logs):
  - `paint_grass_mound`: Organic scalloped tufted grass mound + fluffy cast shadow
  - `make_root_flare` & `make_root_tufts`: Asymmetric tapered grass-embedded root buttresses & grass clumps
  - `paint_bark_assembly`: Flow-aligned 3D bark plates, discontinuous crevices, branch-crotch AO,
    sunlit golden-ochre belly/ridge highlights, bark knots, and dappled crevice moss
  - `make_bough_clusters` & `paint_canopy_from_clusters`: Unified species-agnostic bough & canopy
    painter with automatic interior pinhole closure and hue-shifted 1px outlines
"""

from __future__ import annotations

import math
import numpy as np
from scipy.ndimage import label as nd_label

from ._botanicals import make_palmate_cluster, make_sakura_cluster
from ._common import composite_over, resolve_scale
from ._craft import stamp_pixel_sprite


def _new_canvas(w: int, h: int) -> np.ndarray:
    return np.zeros((h, w, 4), dtype=np.uint8)


def _alpha_over(dst: np.ndarray, src: np.ndarray) -> None:
    composite_over(dst, src)


def _fbm_grid(h: int, w: int, scale: float, seed: int, octaves: int = 2) -> np.ndarray:
    """Fast deterministic value-noise FBM in [0, 1]."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), dtype=np.float32)
    amp = 1.0
    norm = 0.0
    sc = max(1.0, float(scale))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for _ in range(octaves):
        gh = max(2, int(math.ceil(h / sc)) + 2)
        gw = max(2, int(math.ceil(w / sc)) + 2)
        grid = rng.random((gh, gw), dtype=np.float32)
        gx = xx / sc
        gy = yy / sc
        x0 = np.floor(gx).astype(np.int32)
        y0 = np.floor(gy).astype(np.int32)
        fx = gx - x0
        fy = gy - y0
        fx = fx * fx * (3.0 - 2.0 * fx)
        fy = fy * fy * (3.0 - 2.0 * fy)
        v00 = grid[y0, x0]
        v10 = grid[y0, x0 + 1]
        v01 = grid[y0 + 1, x0]
        v11 = grid[y0 + 1, x0 + 1]
        v = (v00 * (1.0 - fx) + v10 * fx) * (1.0 - fy) + (v01 * (1.0 - fx) + v11 * fx) * fy
        out += v * amp
        norm += amp
        amp *= 0.5
        sc = max(1.0, sc * 0.5)
    return out / max(1e-6, norm)


def _sample_ramp(ramp: list[tuple[int, int, int]], t: np.ndarray) -> np.ndarray:
    arr = np.asarray(ramp, dtype=np.uint8)
    idx = np.clip(np.round(t * (len(arr) - 1)).astype(np.int32), 0, len(arr) - 1)
    return arr[idx]


def _apply_pixel_outline(
    layer: np.ndarray,
    col: tuple[int, int, int],
    thickness: int = 1,
    skip_mask: np.ndarray | None = None,
) -> None:
    """Add crisp 4-connected exterior pixel outline around opaque pixels of `layer` in-place."""
    for _ in range(max(1, thickness)):
        a = layer[:, :, 3] > 128
        dil = a.copy()
        dil[1:, :] |= a[:-1, :]
        dil[:-1, :] |= a[1:, :]
        dil[:, 1:] |= a[:, :-1]
        dil[:, :-1] |= a[:, 1:]
        rim = dil & (~a)
        if skip_mask is not None:
            rim &= ~skip_mask
        layer[rim, :3] = col
        layer[rim, 3] = 255


def _fill_tiny_pinholes(layer: np.ndarray, fill_rgb: tuple[int, int, int], max_area: int = 8) -> None:
    """Close stray 1-8px enclosed transparent pinholes inside foliage without closing real sky gaps."""
    empty = layer[:, :, 3] <= 128
    labeled, n = nd_label(empty)
    if n <= 1:
        return
    border_ids = (
        set(np.unique(labeled[0, :]))
        | set(np.unique(labeled[-1, :]))
        | set(np.unique(labeled[:, 0]))
        | set(np.unique(labeled[:, -1]))
    )
    counts = np.bincount(labeled.ravel())
    for cid in range(1, n + 1):
        if cid in border_ids:
            continue
        if counts[cid] <= max_area:
            m = labeled == cid
            layer[m, :3] = fill_rgb
            layer[m, 3] = 255


# ---------------------------------------------------------------------------
# Calibrated Color Ramps (darkest crevice/shadow -> brightest sunlit highlight)
# ---------------------------------------------------------------------------
RAMPS: dict[str, list[tuple[int, int, int]]] = {
    # Ancient gnarled bark: deep plum-umber -> mossy brown -> warm ochre -> sunlit golden-cream
    "bark_ancient": [
        (38, 26, 28),
        (58, 42, 34),
        (84, 60, 40),
        (114, 84, 48),
        (150, 116, 62),
        (188, 154, 84),
        (222, 194, 114),
    ],
    # Rich dark-umber to sunlit golden-ochre bark (sakura & apple trees)
    "bark_warm": [
        (40, 26, 30),
        (64, 42, 38),
        (94, 62, 44),
        (128, 88, 54),
        (166, 122, 70),
        (202, 162, 96),
        (230, 198, 124),
    ],
    # Warm weathered olive-taupe bark (blossom_tree)
    "bark_olive": [
        (42, 32, 34),
        (64, 50, 44),
        (90, 74, 56),
        (120, 102, 72),
        (154, 134, 88),
        (188, 168, 112),
    ],
    # Cool desaturated grey-brown / weathered slate-taupe bark (blue_tree)
    "bark_cool": [
        (40, 34, 44),
        (60, 52, 58),
        (84, 74, 72),
        (112, 100, 88),
        (144, 130, 104),
        (178, 162, 124),
    ],
    # Foliage ramps
    "leaf_ancient": [
        (26, 56, 62),
        (36, 78, 72),
        (54, 104, 68),
        (82, 130, 64),
        (118, 158, 62),
        (158, 186, 68),
        (194, 212, 84),
        (220, 230, 110),
    ],
    "leaf_sakura": [
        (104, 52, 80),
        (142, 74, 106),
        (182, 104, 134),
        (214, 136, 158),
        (238, 172, 184),
        (250, 202, 208),
        (253, 228, 228),
        (255, 244, 242),
    ],
    "leaf_apple": [
        (24, 56, 58),
        (36, 82, 66),
        (54, 110, 66),
        (82, 138, 64),
        (118, 166, 64),
        (156, 192, 72),
        (190, 214, 92),
        (216, 232, 116),
    ],
    "leaf_blossom": [
        (34, 66, 52),
        (52, 90, 56),
        (78, 118, 58),
        (112, 146, 62),
        (148, 174, 68),
        (182, 200, 82),
        (208, 222, 104),
        (228, 236, 132),
    ],
    "leaf_blue": [
        (30, 56, 84),
        (42, 76, 104),
        (58, 102, 118),
        (78, 128, 126),
        (102, 152, 134),
        (128, 176, 144),
        (158, 198, 160),
        (190, 220, 184),
    ],
    "grass": [
        (28, 64, 52),
        (44, 90, 58),
        (68, 118, 60),
        (102, 148, 62),
        (140, 178, 68),
        (178, 206, 82),
        (208, 224, 108),
    ],
    "leaf_autumn": [
        (74, 40, 26),
        (112, 62, 34),
        (150, 90, 42),
        (186, 122, 52),
        (216, 156, 68),
        (238, 192, 96),
    ],
}

OUTLINES: dict[str, tuple[int, int, int]] = {
    "ancient": (32, 46, 48),
    "sakura": (86, 44, 68),
    "apple": (28, 48, 48),
    "blossom": (38, 56, 42),
    "blue": (28, 46, 68),
    "bark": (44, 30, 32),
    "bark_cool": (42, 36, 44),
}


def make_canvas_104(size: float | int | None, default_size: tuple[int, int] = (104, 144)):
    """Create canvas and scale factor relative to the 104x144 native grid."""
    w, h, s = resolve_scale(default_size, size)
    return _new_canvas(w, h), w, h, s


# ---------------------------------------------------------------------------
# Reusable Component 1: Organic Scalloped Grass Mound & Fluffy Shadow
# ---------------------------------------------------------------------------
def paint_grass_mound(
    rgba: np.ndarray,
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    s: float,
    seed: int,
    *,
    ground: bool = True,
    shadow: bool = True,
    shadow_shift: tuple[float, float] = (12.0, -3.0),
) -> None:
    """Paint an organic scalloped tufted grass mound + fluffy multi-lobe cast shadow."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rng = np.random.default_rng(seed + 101)

    if shadow:
        scx = (cx + shadow_shift[0]) * s
        scy = (cy + shadow_shift[1]) * s
        srx = rx * 0.92 * s
        sry = ry * 0.85 * s
        n_sh = _fbm_grid(H, W, scale=max(2.0, 4.5 * s), seed=seed + 91, octaves=3)
        sd = np.abs(xx - scx) / max(1.0, srx) + np.abs(yy - scy) / max(1.0, sry)
        sh_mask = (sd + (n_sh - 0.5) * 0.34) <= 0.96
        for _ in range(10):
            ang = rng.uniform(-0.85, 0.85)
            px = scx + np.cos(ang) * srx * rng.uniform(0.55, 0.95)
            py = scy + np.sin(ang) * sry * rng.uniform(0.45, 0.90)
            pr = rng.uniform(4.5, 8.5) * s
            sh_mask |= ((xx - px) ** 2 + (yy - py) ** 2) <= pr * pr
        sh_layer = np.zeros_like(rgba)
        sh_layer[sh_mask] = (148, 150, 170, 108)
        _alpha_over(rgba, sh_layer)

    if not ground:
        return

    gx, gy, grx, gry = cx * s, cy * s, rx * s, ry * s
    n1 = _fbm_grid(H, W, scale=max(2.0, 4.2 * s), seed=seed + 13, octaves=3)
    n2 = _fbm_grid(H, W, scale=max(1.2, 2.2 * s), seed=seed + 29, octaves=2)
    dist = np.abs(xx - gx) / max(1.0, grx) + np.abs(yy - gy) / max(1.0, gry)
    edge_d = dist + (n1 - 0.5) * 0.30 + (n2 - 0.5) * 0.18
    mask = edge_d <= 0.92

    for i in range(28):
        t = (i / 28.0) * 4.0
        seg = int(t)
        f = t - seg
        if seg == 0:
            u, v = f, -(1.0 - f)
        elif seg == 1:
            u, v = 1.0 - f, f
        elif seg == 2:
            u, v = -f, 1.0 - f
        else:
            u, v = -(1.0 - f), -f
        px = gx + u * grx * rng.uniform(0.84, 1.08)
        py = gy + v * gry * rng.uniform(0.84, 1.08)
        prx = rng.uniform(2.8, 5.4) * s
        pry = rng.uniform(2.2, 4.0) * s
        mask |= (((xx - px) / prx) ** 2 + ((yy - py) / pry) ** 2) <= 1.0

    lx = (xx - gx) / max(1.0, grx)
    ly = (yy - gy) / max(1.0, gry)
    # Deeper dark-emerald root/bush-contact AO pocket right beneath the plant core
    trunk_ao = np.exp(
        -(((xx - gx) / max(1.0, grx * 0.48)) ** 2 + ((yy - (gy - 2.5 * s)) / max(1.0, gry * 0.56)) ** 2)
    )
    clump_dither = (n1 - 0.5) * 0.40 + (n2 - 0.5) * 0.34
    tone = 0.52 - 0.22 * lx - 0.14 * ly + clump_dither - 0.50 * trunk_ao
    tone -= np.clip((edge_d - 0.72) * 1.1, 0.0, 0.28) * np.clip(0.5 + 0.5 * lx + 0.3 * ly, 0.25, 1.0)

    ramp = RAMPS["grass"]
    rgb = _sample_ramp(ramp, np.clip(tone, 0.0, 1.0))
    layer = np.zeros_like(rgba)
    layer[mask, :3] = rgb[mask]
    layer[mask, 3] = 255

    for _ in range(54):
        u = rng.uniform(-0.96, 0.96)
        v = rng.uniform(-0.96, 0.96)
        if abs(u) + abs(v) > 1.04:
            continue
        bx = int(round(gx + u * grx))
        by = int(round(gy + v * gry))
        bh = int(round(rng.uniform(1.8, 3.6) * s))
        lean = rng.choice([-1, 0, 1])
        c_idx = 5 if (u < 0.20 and v > -0.45) else (4 if u < 0.45 else 3)
        if abs(u) + abs(v) > 0.76 and u > 0.12:
            c_idx = 2
        tip_col = ramp[min(len(ramp) - 1, c_idx + 1)]
        mid_col = ramp[c_idx]
        sh_col = ramp[max(0, c_idx - 2)]
        if 0 <= bx < W and 0 <= by + 1 < H and layer[by + 1, bx, 3] > 0:
            layer[by + 1, bx, :3] = sh_col
        for k in range(max(1, bh)):
            px = bx + int(round(lean * k * 0.45))
            py = by - k
            if 0 <= px < W and 0 <= py < H:
                layer[py, px, :3] = tip_col if k >= bh - 1 else mid_col
                layer[py, px, 3] = 255

    _alpha_over(rgba, layer)


# ---------------------------------------------------------------------------
# Reusable Component 2: Asymmetric Tapered Root Buttresses & Grass Clumps
# ---------------------------------------------------------------------------
def make_root_flare(
    cx: float,
    base_y: float,
    *,
    spread: float = 17.0,
    width: float = 2.9,
    seed: int = 0,
) -> list[tuple[list[tuple[float, float]], list[float]]]:
    """Generate 5 organic, asymmetric, sharply tapered root buttresses flaring from `(cx, base_y)`."""
    rng = np.random.default_rng(seed + 303)
    # 5 root directions: far-left, front-left, strong front-center, front-right, far-right
    specs = [
        (-1.00, 0.36, 1.02),
        (-0.56, 0.72, 0.90),
        (0.04, 0.92, 1.12),
        (0.62, 0.68, 0.92),
        (1.02, 0.34, 0.96),
    ]
    roots: list[tuple[list[tuple[float, float]], list[float]]] = []
    for dx_u, dy_u, w_mul in specs:
        jx = float(rng.uniform(-1.4, 1.4))
        jy = float(rng.uniform(-1.0, 1.0))
        sp = spread * float(rng.uniform(0.90, 1.08))
        # Start slightly above base_y so roots flow smoothly out of the trunk waist
        p0 = (cx + dx_u * width * 1.15, base_y - 4.5 + abs(dx_u) * 1.0)
        p1 = (cx + dx_u * sp * 0.56 + jx * 0.5, base_y + dy_u * sp * 0.44 + jy * 0.5)
        p2 = (cx + dx_u * sp + jx, base_y + dy_u * sp * 0.78 + jy)
        r0 = width * w_mul
        roots.append(([p0, p1, p2], [r0, r0 * 0.62, max(0.75, r0 * 0.28)]))
    return roots


def make_root_tufts(
    cx: float,
    base_y: float,
    *,
    spread: float = 17.0,
    seed: int = 0,
) -> list[tuple[float, float, int]]:
    """Generate organic grass-tuft positions tucked cleanly in the V-gaps BETWEEN the 5 roots."""
    rng = np.random.default_rng(seed + 409)
    # 4 inter-root V-gaps + 2 outer flanking tufts (keeps solid sunlit wood root ridges clean!)
    offsets = [
        (-1.12, 0.44, 4),  # outside far-left root
        (-0.76, 0.62, 5),  # V-gap between far-left & front-left roots
        (-0.28, 0.86, 5),  # V-gap between front-left & center roots
        (0.32, 0.84, 5),   # V-gap between center & front-right roots
        (0.80, 0.58, 4),   # V-gap between front-right & far-right roots
        (1.14, 0.42, 4),   # outside far-right root
    ]
    out: list[tuple[float, float, int]] = []
    for dx_u, dy_u, h in offsets:
        px = cx + dx_u * spread + float(rng.uniform(-0.8, 0.8))
        py = base_y + dy_u * spread * 0.78 + float(rng.uniform(-0.6, 0.6))
        out.append((px, py, h))
    return out


# ---------------------------------------------------------------------------
# Reusable Component 3: Sculpted Flow-Aligned 3D Bark Assembly
# ---------------------------------------------------------------------------
def _polyline_flow_sdf(
    xx: np.ndarray,
    yy: np.ndarray,
    pts: list[tuple[float, float]],
    radii: list[float],
    s: float,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Compute normalized distance, signed light side, flow-aligned (across, along) fiber coords,
    and local radius for an organic curved branch/trunk/root."""
    H, W = xx.shape
    best_d = np.full((H, W), 1e9, dtype=np.float32)
    best_side = np.zeros((H, W), dtype=np.float32)
    best_across = np.zeros((H, W), dtype=np.float32)
    best_along = np.zeros((H, W), dtype=np.float32)
    best_r = np.ones((H, W), dtype=np.float32)

    cum_len = 0.0
    for i in range(len(pts) - 1):
        x0, y0 = pts[i][0] * s, pts[i][1] * s
        x1, y1 = pts[i + 1][0] * s, pts[i + 1][1] * s
        r0, r1 = radii[i] * s, radii[i + 1] * s
        dx, dy = x1 - x0, y1 - y0
        seg_len = math.hypot(dx, dy) + 1e-6
        tx, ty = dx / seg_len, dy / seg_len
        # Perpendicular unit vector (points right when moving up)
        nx, ny = -ty, tx

        t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / (seg_len * seg_len), 0.0, 1.0)
        px = x0 + t * dx
        py = y0 + t * dy
        r = r0 + t * (r1 - r0)
        vx = xx - px
        vy = yy - py
        d = np.sqrt(vx * vx + vy * vy)
        norm_d = d / np.maximum(0.45, r)

        # Upper-left directional light (-0.76, -0.65)
        side = (vx * 0.76 + vy * 0.65) / np.maximum(0.45, r)
        across = (vx * nx + vy * ny) / max(0.5, s)
        along = (cum_len + t * seg_len) / max(0.5, s)

        better = norm_d < best_d
        best_d = np.where(better, norm_d, best_d)
        best_side = np.where(better, side, best_side)
        best_across = np.where(better, across, best_across)
        best_along = np.where(better, along, best_along)
        best_r = np.where(better, r, best_r)
        cum_len += seg_len

    return best_d, best_side, best_across, best_along, best_r


def paint_bark_assembly(
    rgba: np.ndarray,
    segments: list[tuple[list[tuple[float, float]], list[float]]],
    ramp_name: str,
    s: float,
    seed: int,
    *,
    moss_zones: list[tuple[float, float, float, float]] | None = None,
    knots: list[tuple[float, float, float]] | None = None,
    canopy_shadow_y: float = 78.0,
    root_embed_y: float = 115.0,
    root_moss_tint: float = 0.25,
    outline_col: tuple[int, int, int] = (44, 30, 32),
) -> None:
    """Paint rich, sculpted 3D pixel-art bark with flow-aligned wood grain, discontinuous bark plates,
    branch-crotch ambient occlusion, golden sunlit belly/ridge highlights, bark knots, and root moss."""
    H, W = rgba.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    best_d = np.full((H, W), 1e9, dtype=np.float32)
    second_d = np.full((H, W), 1e9, dtype=np.float32)
    best_side = np.zeros((H, W), dtype=np.float32)
    best_across = np.zeros((H, W), dtype=np.float32)
    best_along = np.zeros((H, W), dtype=np.float32)

    for pts, radii in segments:
        d, side, across, along, _ = _polyline_flow_sdf(xx, yy, pts, radii, s)
        is_best = d < best_d
        # Track second-nearest segment distance to detect branch-crotch & root-fork junctions!
        second_d = np.where(is_best, best_d, np.minimum(second_d, d))
        best_d = np.where(is_best, d, best_d)
        best_side = np.where(is_best, side, best_side)
        best_across = np.where(is_best, across, best_across)
        best_along = np.where(is_best, along, best_along)

    # Smooth organic union at junctions (soft-min fillet so limbs & roots flare cleanly out of trunk!)
    junction_blend = np.maximum(0.0, 1.0 - np.abs(second_d - best_d) * 1.4)
    fillet_d = best_d - 0.12 * junction_blend * np.clip(1.3 - second_d, 0.0, 1.0)

    # Craggy organic bark silhouette
    n_rough = _fbm_grid(H, W, scale=max(1.3, 3.0 * s), seed=seed + 7, octaves=2)
    mask = (fillet_d + (n_rough - 0.5) * 0.24) <= 1.0

    # Flow-aligned bark plates & discontinuous fissures (curves along branches & flares into roots!)
    n_warp = _fbm_grid(H, W, scale=max(1.4, 3.2 * s), seed=seed + 19, octaves=2)
    n_plates = _fbm_grid(H, W, scale=max(2.0, 5.5 * s), seed=seed + 37, octaves=3)
    n_micro = _fbm_grid(H, W, scale=max(1.0, 1.9 * s), seed=seed + 53, octaves=2)

    # Flowing wood fiber phase aligned perpendicular to segment direction + broken vertically into plates
    fiber_phase = best_across * 1.65 + (n_warp - 0.5) * 4.2 + np.sin(best_along * 0.22 + n_plates * 3.0) * 0.8
    plate_break = np.sin(best_along * 0.38 + n_plates * 5.0) * 0.5 + 0.5
    fiber = np.sin(fiber_phase)

    # Discontinuous dark bark crevices (only where fiber dips AND plate_break opens a crack!)
    crevice = np.where((fiber < -0.58) & (plate_break > 0.35), -0.34, 0.0)
    # Raised sunlit bark scales/plates (short organic patches, NOT unbroken vertical bars!)
    bark_plate = np.where((fiber > 0.28) & (plate_break > 0.28), 0.22, 0.0)

    # 3D directional lighting + warm sunlit golden-ochre belly & upper-limb highlight glow
    tone = 0.46 - 0.44 * best_side + crevice + bark_plate + (n_micro - 0.5) * 0.22
    # Golden sunlit highlight concentrated on upper-left bark plates & top ridges of limbs/front root
    sun_plate = np.clip((-best_side - 0.12) * 1.35, 0.0, 1.0) * np.clip(0.35 + 0.65 * plate_break, 0.0, 1.0)
    tone += sun_plate * (0.28 + 0.20 * np.clip(fiber, 0.0, 1.0))

    # Branch-crotch & root-fork crevice ambient occlusion (deep dark pocket where two limbs meet!)
    crotch_ao = np.clip(1.0 - np.abs(second_d - best_d) * 2.4, 0.0, 1.0) * np.clip(1.15 - second_d, 0.0, 1.0)
    tone -= crotch_ao * 0.24

    # Canopy cast shadow on upper trunk/crotch
    top_sh = np.clip((canopy_shadow_y * s - yy) / max(1.0, 16.0 * s), 0.0, 1.0)
    tone -= top_sh * 0.26

    # Organic bark knots / hollows (dark 2-3px dimple with a 1px sunlit lower-left lip!)
    if knots:
        for kx, ky, kr in knots:
            kd = np.sqrt(((xx - kx * s) / max(1.0, kr * s)) ** 2 + ((yy - ky * s) / max(1.0, kr * 1.35 * s)) ** 2)
            tone = np.where(kd < 0.72, tone - 0.36, tone)
            lip = (kd >= 0.72) & (kd < 1.15) & ((xx - kx * s) + (yy - ky * s) * 0.6 > 0)
            tone = np.where(lip, tone + 0.18, tone)

    # Gentle edge roll
    tone -= np.clip((fillet_d - 0.78) * 1.0, 0.0, 0.20)

    ramp = RAMPS[ramp_name]
    rgb = _sample_ramp(ramp, np.clip(tone, 0.0, 1.0))

    layer = np.zeros_like(rgba)
    layer[mask, :3] = rgb[mask]
    layer[mask, 3] = 255

    # Subtle warm olive-moss tinting ONLY on the very bottom root-tip rim (keeps sunlit root wood clean!)
    if root_moss_tint > 0.0:
        n_rm = _fbm_grid(H, W, scale=max(1.0, 2.2 * s), seed=seed + 83, octaves=2)
        seam = mask & (yy > (root_embed_y + 1.5) * s) & (n_rm > (0.86 - root_moss_tint * 0.25))
        moss_ramp = RAMPS["grass"]
        mt = np.clip(0.42 - 0.18 * best_side + (n_rm - 0.5) * 0.35, 0.16, 0.78)
        mrgb = _sample_ramp(moss_ramp, mt)
        layer[seam, :3] = mrgb[seam]

    # Optional dappled 1-3px crevice moss zones (e.g., ancient_tree central trunk cleft)
    if moss_zones:
        n_moss = _fbm_grid(H, W, scale=max(1.0, 1.8 * s), seed=seed + 71, octaves=2)
        moss_ramp = RAMPS["grass"]
        for mx, my, mrx, mry in moss_zones:
            md = np.sqrt(((xx - mx * s) / max(1.0, mrx * s)) ** 2 + ((yy - my * s) / max(1.0, mry * s)) ** 2)
            mm = mask & (md <= 1.0) & (n_moss > 0.54)
            mtone = np.clip(0.56 - 0.22 * best_side + (n_moss - 0.54) * 0.85, 0.20, 0.92)
            mrgb = _sample_ramp(moss_ramp, mtone)
            layer[mm, :3] = mrgb[mm]

    skip_outline = yy > (root_embed_y * s)
    _apply_pixel_outline(layer, outline_col, thickness=max(1, int(round(s))), skip_mask=skip_outline)
    _alpha_over(rgba, layer)


# ---------------------------------------------------------------------------
# Reusable Component 4: Unified Bough Cluster Generator & Canopy Painter
# ---------------------------------------------------------------------------
def make_bough_clusters(
    cx: float,
    cy: float,
    rx: float,
    ry: float,
    seed: int,
    *,
    tone_bias: int = 0,
    count: int = 20,
    variants: list[int] | None = None,
    layered_pad: bool = False,
) -> list[tuple[float, float, int, int, bool]]:
    """Unified reusable foliage bough cluster generator (replaces 5 duplicated per-tree helpers!).

    Args:
        layered_pad: When True (e.g. `ancient_tree`), separates underside dark-teal rim,
                     mid-body, and sunlit upper-left crown tiers for crisp horizontal pads.
        variants: Optional list of cluster sprite variant indices to sample from.
    """
    rng = np.random.default_rng(seed)
    v_ring = variants if variants is not None else [0, 1, 2, 3, 4]
    v_in = variants if variants is not None else [0, 1, 2, 3]
    pts: list[tuple[float, float, int, int, bool]] = []

    if layered_pad:
        n_bot = max(4, count // 3)
        for i in range(n_bot):
            ang = np.interp(i, [0, max(1, n_bot - 1)], [0.15 * np.pi, 0.88 * np.pi])
            px = cx + np.cos(ang) * rx * 0.86 + rng.uniform(-1.8, 1.8)
            py = cy + np.sin(ang) * ry * 0.76 + rng.uniform(-1.0, 1.5)
            ts = -1 + tone_bias - (1 if np.cos(ang) > 0.30 else 0)
            pts.append((px, py, v_ring[int(rng.integers(0, len(v_ring)))], max(-2, min(2, ts)), bool(rng.integers(0, 2))))
        n_mid = max(6, count // 2)
        for _ in range(n_mid):
            u = rng.uniform(-0.88, 0.88)
            v = rng.uniform(-0.70, 0.55)
            if u * u + v * v > 0.98:
                continue
            lit = -0.55 * u - 0.65 * v
            ts = int(round(lit * 1.4)) + tone_bias
            pts.append((cx + u * rx, cy + v * ry, v_in[int(rng.integers(0, len(v_in)))], max(-2, min(2, ts)), bool(rng.integers(0, 2))))
        n_top = max(4, count // 3)
        for i in range(n_top):
            ang = np.interp(i, [0, max(1, n_top - 1)], [1.08 * np.pi, 1.88 * np.pi])
            rad = rng.uniform(0.32, 0.86)
            ts = 1 + tone_bias + (1 if np.cos(ang) < 0.08 else 0)
            pts.append((cx + np.cos(ang) * rx * rad, cy + np.sin(ang) * ry * rad, v_in[int(rng.integers(0, len(v_in)))], max(-1, min(2, ts)), bool(rng.integers(0, 2))))
    else:
        n_ring = max(6, count // 2)
        for i in range(n_ring):
            ang = (2.0 * np.pi * i) / n_ring + rng.uniform(-0.12, 0.12)
            rad = rng.uniform(0.74, 0.98)
            px = cx + np.cos(ang) * rx * rad
            py = cy + np.sin(ang) * ry * rad
            lit = -0.46 * np.cos(ang) - 0.66 * np.sin(ang)
            ts = int(round(lit * 1.38)) + tone_bias
            pts.append((px, py, v_ring[int(rng.integers(0, len(v_ring)))], max(-2, min(2, ts)), bool(rng.integers(0, 2))))
        for _ in range(count - n_ring):
            u = rng.uniform(-0.78, 0.78)
            v = rng.uniform(-0.76, 0.70)
            if u * u + v * v > 0.85:
                continue
            lit = -0.45 * u - 0.66 * v
            ts = int(round(lit * 1.42)) + tone_bias
            pts.append((cx + u * rx, cy + v * ry, v_in[int(rng.integers(0, len(v_in)))], max(-2, min(2, ts)), bool(rng.integers(0, 2))))

    pts.sort(key=lambda c: (c[3], -c[1]))
    return pts


def paint_canopy_from_clusters(
    rgba: np.ndarray,
    clusters: list[tuple[float, float, int, int, bool]],
    ramp_name: str,
    s: float,
    *,
    kind: str = "palmate",
    backing_blobs: list[tuple[float, float, float, float, int]] | None = None,
    outline_col: tuple[int, int, int] = (28, 48, 48),
    sparkle_dots: list[tuple[float, float]] | None = None,
) -> None:
    """Paint a crisp, deeply textured foliage layer with zero stray pinholes & hue-shifted outline."""
    H, W = rgba.shape[:2]
    layer = np.zeros_like(rgba)
    ramp = RAMPS[ramp_name]

    if backing_blobs:
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        for bx, by, brx, bry, ridx in backing_blobs:
            d = ((xx - bx * s) / max(1.0, brx * s)) ** 2 + ((yy - by * s) / max(1.0, bry * s)) ** 2
            m = d <= 1.0
            col = ramp[max(0, min(len(ramp) - 1, ridx))]
            layer[m, :3] = col
            layer[m, 3] = 255

    cache: dict[tuple[int, int], np.ndarray] = {}
    builder = make_sakura_cluster if kind == "sakura" else make_palmate_cluster
    for cx, cy, variant, tone_shift, flip_x in clusters:
        key = (variant, tone_shift)
        if key not in cache:
            cache[key] = builder(ramp, variant=variant, tone_shift=tone_shift)
        sp = cache[key]
        sh, sw = sp.shape[:2]
        stamp_pixel_sprite(layer, sp, cx - sw * 0.5, cy - sh * 0.5, s, flip_x=flip_x)

    _fill_tiny_pinholes(layer, ramp[1], max_area=max(8, int(round(10 * s * s))))

    if sparkle_dots:
        hi = ramp[-1]
        for dx, dy in sparkle_dots:
            px, py = int(round(dx * s)), int(round(dy * s))
            if 0 <= px < W and 0 <= py < H and layer[py, px, 3] > 0:
                layer[py, px, :3] = hi

    _apply_pixel_outline(layer, outline_col, thickness=max(1, int(round(s))))
    _alpha_over(rgba, layer)


def paint_root_tufts_104(
    rgba: np.ndarray,
    tufts: list[tuple[float, float, int]],
    s: float,
) -> None:
    """Paint organic multi-pixel grass tuft clumps overlapping root tips & interstices."""
    H, W = rgba.shape[:2]
    ramp = RAMPS["grass"]
    for idx, (tx, ty, h_px) in enumerate(tufts):
        bx, by = int(round(tx * s)), int(round(ty * s))
        bh = max(2, int(round(h_px * s)))
        for dx in (-1, 0, 1):
            px = bx + dx
            if 0 <= px < W and 0 <= by < H:
                rgba[by, px, :3] = ramp[2]
                rgba[by, px, 3] = 255
        blades = [(-1, max(1, bh - 1), -1), (0, bh, 0), (1, max(1, bh - 2), 1)]
        for dx, bl_h, lean in blades:
            for k in range(bl_h):
                px = bx + dx + (lean if k >= bl_h - 1 and bl_h >= 3 else 0)
                py = by - k
                if 0 <= px < W and 0 <= py < H:
                    col = ramp[6] if (k == bl_h - 1 and idx % 2 == 0) else (ramp[5] if k >= bl_h - 1 else ramp[3])
                    rgba[py, px, :3] = col
                    rgba[py, px, 3] = 255
