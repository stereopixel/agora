"""Reusable high-detail botanical micro-assets calibrated at 50x magnification.

Native resolution matches the true lag-2 art-pixel density (~104x144 for full trees):
- 4 varied White 5-Petal Blossoms (`WHITE_BLOSSOM_LG/MD/TILT/SM`) with warm golden-amber centers
- Glossy Orchard Apples (`APPLE_RED_LG/MD`, `APPLE_GOLD_LG/SM`) with soft warm red-brown outlines
- Crisp 5-Petal Sakura Blossom Clusters (`make_sakura_cluster`) with peach-pink petals & coral centers
- Crisp Palmate / Star Leaf Clusters (`make_palmate_cluster`) for broadleaf & blue trees
"""

from __future__ import annotations

import numpy as np

from ._craft import compile_pixel_sprite, stamp_pixel_sprite

# ---------------------------------------------------------------------------
# 1. Varied White 5-Petal Blossoms (golden-yellow / amber centers, soft cream & cool-grey petal shade)
# ---------------------------------------------------------------------------
_BLOSSOM_PAL = {
    "W": (253, 250, 242, 255),  # sunlit pure warm-white petal tip
    "C": (242, 238, 224, 255),  # soft cream petal body
    "S": (212, 210, 198, 255),  # cool soft-grey petal underside shade
    "Y": (244, 206, 92, 255),   # bright warm golden-yellow stamen ring
    "O": (216, 152, 54, 255),   # warm golden-amber center
    "d": (176, 112, 42, 255),   # subtle warm ochre center dot
    "v": (78, 102, 50, 255),    # soft olive petal-notch shadow
    "g": (118, 144, 72, 255),   # sage-olive edge blend
}

# Large front-facing lush 5-petal bloom (13x12)
WHITE_BLOSSOM_LG = compile_pixel_sprite(
    [
        "....gWWWg....",
        "...gWWCWWg...",
        "...vWCCSWv...",
        ".gWWvSSSvWWg.",
        "gWWCSYYYSCCWg",
        ".WCSYOdOYCWW.",
        "..vSSYYSSvC..",
        "...vSSSSv....",
        "..gWCSvSCWg..",
        "..WWCWvWCWW..",
        "...WWg.gWW...",
    ],
    _BLOSSOM_PAL,
)

# Medium asymmetric / slightly tilted bloom (11x10)
WHITE_BLOSSOM_MD = compile_pixel_sprite(
    [
        "...gWWg....",
        "..gWCCWg...",
        ".gWvSSvWWg.",
        "gWCSYOYCCWg",
        ".vCSYdYCSv.",
        "..vSSSSv...",
        ".gWCSvSCWg.",
        ".gWWv.vWW..",
        "..g....g...",
    ],
    _BLOSSOM_PAL,
)

# Foreshortened / side-angled wide bloom (11x8)
WHITE_BLOSSOM_TILT = compile_pixel_sprite(
    [
        "...gWWWg...",
        ".gWvCCSvWg.",
        "gWCSYOYSCWg",
        "WCSYYdYYSWW",
        ".vSSvSvSSv.",
        "..WWv.vWW..",
        "...g...g...",
    ],
    _BLOSSOM_PAL,
)

# Small delicate outer bud/blossom (8x7)
WHITE_BLOSSOM_SM = compile_pixel_sprite(
    [
        "..gWWg..",
        "gWvCSvWg",
        "WCSYOYCW",
        ".vSSSSv.",
        ".WWvvWW.",
        "..g..g..",
    ],
    _BLOSSOM_PAL,
)

WHITE_FLOWER_LARGE = WHITE_BLOSSOM_LG
WHITE_FLOWER_MED = WHITE_BLOSSOM_MD
WHITE_FLOWER_SMALL = WHITE_BLOSSOM_SM


def stamp_white_flower(
    rgba: np.ndarray,
    ox: float,
    oy: float,
    s: float,
    kind: str = "large",
    flip_x: bool = False,
) -> None:
    if kind == "large":
        sp = WHITE_BLOSSOM_LG
    elif kind == "tilt":
        sp = WHITE_BLOSSOM_TILT
    elif kind == "med":
        sp = WHITE_BLOSSOM_MD
    else:
        sp = WHITE_BLOSSOM_SM
    stamp_pixel_sprite(rgba, sp, ox, oy, s, flip_x=flip_x)


def make_bush_flower(
    petal_hi: tuple[int, int, int],
    petal_mid: tuple[int, int, int],
    petal_sh: tuple[int, int, int],
    center_hi: tuple[int, int, int] = (248, 206, 76),
    center_lo: tuple[int, int, int] = (206, 134, 44),
    notch: tuple[int, int, int] = (28, 54, 42),
    kind: str = "med",
) -> np.ndarray:
    """Bold, plump lag-2 5-petal bush/meadow flower sprite (11x10 / 9x9 / 7x7) with crisp contrast."""
    pal = {
        "W": (*petal_hi, 255),
        "C": (*petal_mid, 255),
        "S": (*petal_sh, 255),
        "Y": (*center_hi, 255),
        "O": (*center_lo, 255),
        "v": (*notch, 255),
    }
    if kind == "large":
        return compile_pixel_sprite(
            [
                "....vWWv...",
                "...vWWWWv..",
                ".vWvCCCCvWv",
                "vWWCCYYCCWW",
                "WWCCYOOYCCW",
                ".vCSSYYSSv.",
                "..vSSvvSSv.",
                ".vWWCvCWWv.",
                ".vWWv.vWWv.",
                "..vv...vv..",
            ],
            pal,
        )
    if kind == "small":
        return compile_pixel_sprite(
            [
                "..vWWv.",
                ".vWCCWv",
                "WWCYYCW",
                ".vSOOSv",
                ".vWvvWv",
            ],
            pal,
        )
    return compile_pixel_sprite(
        [
            "...vWWv..",
            "..vWCCWv.",
            "vWvCCCCvW",
            "WWCCYYCCW",
            ".vCSOOSCv",
            "..vSvvSv.",
            ".vWWvvWWv",
            "..vv..vv.",
        ],
        pal,
    )


def make_colored_flower(
    petal_hi: tuple[int, int, int],
    petal_mid: tuple[int, int, int],
    petal_sh: tuple[int, int, int],
    center: tuple[int, int, int] = (232, 178, 68),
    size_kind: str = "small",
) -> np.ndarray:
    """Generate a reusable bush/meadow flower sprite in any species color."""
    pal = {
        "W": (*petal_hi, 255),
        "C": (*petal_mid, 255),
        "G": (*petal_sh, 255),
        "O": (*center, 255),
    }
    if size_kind == "med":
        return compile_pixel_sprite(
            [
                "..WC..",
                "W.CG.W",
                "WCOWCW",
                ".GCGC.",
                ".W..W.",
            ],
            pal,
        )
    return compile_pixel_sprite(
        [
            ".W.W.",
            "WCOCW",
            ".GCG.",
            ".W.W.",
        ],
        pal,
    )


# ---------------------------------------------------------------------------
# 2. Glossy Orchard Apples (softer warm red-brown outlines, smooth red-to-gold gradient)
# ---------------------------------------------------------------------------
_APPLE_RED_PAL = {
    "k": (76, 32, 32, 255),     # soft dark red-brown contour (NOT harsh black!)
    "u": (118, 48, 36, 255),    # warm rust top rim
    "s": (82, 42, 28, 255),     # tiny warm stem dimple
    "m": (136, 44, 46, 255),    # rich maroon lower shadow
    "D": (184, 58, 46, 255),    # deep vermilion shade
    "R": (224, 82, 46, 255),    # bright orchard red-vermilion
    "O": (242, 138, 60, 255),   # warm tangerine transition
    "Y": (252, 206, 114, 255),  # creamy butter-gold highlight
    "H": (255, 240, 182, 255),  # crisp top-left specular dot
}

APPLE_RED_LG = compile_pixel_sprite(
    [
        "..uukskuu..",
        ".uOORsRRRu.",
        "kOYOOORRRDk",
        "kOHYOORRRDk",
        "kOYYOORRRDk",
        "kOORRRRRDDk",
        "kDRRRRRDDmk",
        ".kDRRRDDmk.",
        "..kDDmmmk..",
        "...kkkkk...",
    ],
    _APPLE_RED_PAL,
)

APPLE_RED_MD = compile_pixel_sprite(
    [
        "..uusssu..",
        ".uOYORRRu.",
        "kOHYORRRDk",
        "kOORRRRRDk",
        "kDRRRRRDmk",
        ".kDRRRDmk.",
        "..kDmmmk..",
        "...kkkk...",
    ],
    _APPLE_RED_PAL,
)

_APPLE_GOLD_PAL = {
    "k": (82, 42, 30, 255),     # soft warm umber contour
    "u": (132, 72, 38, 255),
    "s": (88, 48, 26, 255),
    "m": (152, 58, 42, 255),
    "D": (198, 86, 46, 255),
    "R": (232, 128, 52, 255),
    "O": (246, 178, 72, 255),
    "Y": (252, 224, 124, 255),
    "H": (255, 246, 192, 255),
}

APPLE_GOLD_LG = compile_pixel_sprite(
    [
        "..uuksuu..",
        ".uOOsOORu.",
        "kOYYYOORRk",
        "kOHYYOORRk",
        "kOYYOORRDk",
        "kOORRRDDmk",
        ".kDRRRDmk.",
        "..kDmmmk..",
        "...kkkk...",
    ],
    _APPLE_GOLD_PAL,
)

APPLE_GOLD_SM = compile_pixel_sprite(
    [
        "..uusu..",
        ".uYYORu.",
        "kHYYORDk",
        "kYOORRDk",
        ".kRRDmk.",
        "..kmmk..",
        "...kk...",
    ],
    _APPLE_GOLD_PAL,
)

APPLE_LARGE = APPLE_RED_LG
APPLE_MED = APPLE_RED_MD
APPLE_GOLD = APPLE_GOLD_LG


def stamp_apple(
    rgba: np.ndarray,
    ox: float,
    oy: float,
    s: float,
    kind: str = "large",
    flip_x: bool = False,
) -> None:
    if kind == "large":
        sp = APPLE_RED_LG
    elif kind == "med":
        sp = APPLE_RED_MD
    elif kind == "gold":
        sp = APPLE_GOLD_LG
    else:
        sp = APPLE_GOLD_SM
    stamp_pixel_sprite(rgba, sp, ox, oy, s, flip_x=flip_x)


# ---------------------------------------------------------------------------
# 3. Palmate / Star Leaf Clusters (crisp radiating 5-6 lobed star rosettes + lobed sprays)
# ---------------------------------------------------------------------------
_PALMATE_PATTERNS: list[list[str]] = [
    # 0: Crisp 5-lobed radiating star rosette (13x11) — signature blue_tree & broadleaf motif
    [
        ".....454.....",
        "....45544....",
        ".45.34443.45.",
        "4554235324544",
        ".34432423443.",
        "..233454332..",
        ".34322322343.",
        "3443112113432",
        ".23210101232.",
        "..110...011..",
    ],
    # 1: 4-fingered asymmetric upward palmate spray (11x10)
    [
        "....454....",
        "...45543...",
        ".453444345.",
        "45432442443",
        ".343243232.",
        "..2333332..",
        ".332121232.",
        ".221010122.",
        "..10...01..",
    ],
    # 2: 3-lobe lush broadleaf fan (11x9)
    [
        "...4554....",
        "..455443...",
        ".444433344.",
        "45433333443",
        ".343222332.",
        "..2321222..",
        "..1210121..",
        "...10.01...",
    ],
    # 3: Compact 5-point star rosette (9x8)
    [
        "...454...",
        ".4534345.",
        "454242443",
        ".3323232.",
        ".2312132.",
        "..10001..",
    ],
    # 4: Wide drooping lower-edge leaf spray (12x9)
    [
        "..454..454..",
        ".4544344543.",
        "34433234432.",
        ".2332123321.",
        "..221012210.",
        ".2321001221.",
        "..110..011..",
    ],
]


def make_palmate_cluster(
    ramp: list[tuple[int, int, int]],
    variant: int = 0,
    tone_shift: int = 0,
) -> np.ndarray:
    """Compile a crisp palmate/star leaf cluster sprite from a 7- or 8-step RGB ramp."""
    n = len(ramp)
    pal: dict[str, tuple[int, int, int, int]] = {}
    for d in range(6):
        idx = max(0, min(n - 1, d + tone_shift))
        r, g, b = ramp[idx]
        pal[str(d)] = (r, g, b, 255)
    pat = _PALMATE_PATTERNS[variant % len(_PALMATE_PATTERNS)]
    return compile_pixel_sprite(pat, pal)


# ---------------------------------------------------------------------------
# 4. Crisp 5-Petal Sakura Blossom Clusters (pale peach-pink petals + warm coral centers!)
# ---------------------------------------------------------------------------
# Digits 0..5 map to ramp; 'c' = warm coral-pink blossom center
_SAKURA_PATTERNS: list[list[str]] = [
    # 0: Twin 5-petal sakura blossoms (13x11)
    [
        "...454.......",
        ".4545445.....",
        "4554c455445..",
        ".34454345544.",
        "..233223c443.",
        ".34431234432.",
        "3454c212332..",
        ".2343211221..",
        "..12210110...",
    ],
    # 1: Crisp 5-petal single sakura bloom (10x9)
    [
        "...454....",
        ".4535345..",
        "4554c4554.",
        ".3445443..",
        "..23232...",
        ".3431234..",
        ".2321123..",
        "..11001...",
    ],
    # 2: Airy edge 5-petal sakura sprig (9x8)
    [
        "...454...",
        ".4535345.",
        "4543c3443",
        ".3323233.",
        "..22122..",
        "..11011..",
    ],
    # 3: Small delicate blossom bud (7x6)
    [
        "..454..",
        ".45c54.",
        "4434343",
        ".32123.",
        "..111..",
    ],
]


def make_sakura_cluster(
    ramp: list[tuple[int, int, int]],
    variant: int = 0,
    tone_shift: int = 0,
) -> np.ndarray:
    """Compile a crisp 5-petal sakura blossom cluster with warm coral-pink flower centers."""
    n = len(ramp)
    pal: dict[str, tuple[int, int, int, int]] = {}
    for d in range(6):
        idx = max(0, min(n - 1, d + tone_shift))
        r, g, b = ramp[idx]
        pal[str(d)] = (r, g, b, 255)
    # Warm coral-rose blossom center
    pal["c"] = (224, 114, 128, 255) if tone_shift >= 0 else (182, 84, 108, 255)
    pat = _SAKURA_PATTERNS[variant % len(_SAKURA_PATTERNS)]
    return compile_pixel_sprite(pat, pal)
