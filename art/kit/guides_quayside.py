"""Layout guide for Quayside's painted Dutch canal & harbour city (`sheet-18-town`).

Draws a crisp, colour-coded architectural layout guide at 2720x1530 (16:9, 100 px per board unit)
from `web/src/lib/games/quayside/map.json`, with ZERO text on the guide so the image generator
never paints letters or numbers into the town. Also writes `guides/quayside-town.json` (shared
geometry metadata) and optionally a labelled `--review` overlay showing viewport frames.

Colour key in `guides/quayside-town-guide.png`:
- Pale warm cream `#E8DFC8` with dark perimeter kerb: flat, open buildable courtyard zones (the 85
  lots; no internal gridlines on the guide so the painting never draws crooked seams — the table
  draws crisp architectural lot seams mathematically on top)
- Deep teal-blue `#2D7B8A`: East-West & North-South crossing canals and the southern harbour basin
- Warm slate-grey `#8C857B`: cobbled streets, canal walks & town lanes
- Warm terracotta/brick `#B86B4B` & `#A4583E`: narrow Dutch stepped-gable townhouses, Guildhall,
  Customs House, Net Loft warehouse, boatwright shed, Dutch brick windmill & harbour lighthouse
- Cool slate-blue `#707884`: small parish chapel roof in Chapel Hill
- Warm brick-tan `#A4846C`: Market Square paving, harbour quay promenade & wharves
- Warm ochre `#C9965B`: arched brick canal bridges, canal-mouth drawbridge & timber harbour piers
- Sage green `#6E9B5E` & leafy green `#4C7E44`: pocket gardens, street trees & eastern canal park
- Dark timber `#6E4A2E`: moored Dutch sailing ships, cargo barges, canal boats & harbour crane
- Cool stone `#5A5650`: mossy canal embankments, harbour quay wall & curved stone breakwaters

    python3 art/kit/guides_quayside.py [--review path/to/review.png]
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
MAP = json.loads((ROOT / "web/src/lib/games/quayside/map.json").read_text())
OUT = Path(__file__).parent / "guides"

# 16:9 canvas matching the generator's native 2720x1530 widescreen size: exact 100 px / board unit.
PX = 100
W_U, H_U = 27.2, 15.3
W, H = round(W_U * PX), round(H_U * PX)  # 2720 x 1530

# Canonical 3x2 city layout (one memorable harbour town at every screen size).
# Horizontal: Col 0 (4) + Merchant Street (1.1) + Col 1 (3) + Grand Canal (1.4) + Col 2 (4) = 13.5.
CORE_X0 = 6.85
COL_X = [CORE_X0, CORE_X0 + 4.0 + 1.1, CORE_X0 + 4.0 + 1.1 + 3.0 + 1.4]  # [6.85, 11.95, 16.35]
STREET_X0, STREET_X1 = CORE_X0 + 4.0, CORE_X0 + 5.1  # 10.85 .. 11.95
CANAL_X0, CANAL_X1 = COL_X[1] + 3.0, COL_X[2]  # 14.95 .. 16.35
CANAL_WX0, CANAL_WX1 = CANAL_X0 + 0.22, CANAL_X1 - 0.22  # water: 15.17 .. 16.13 (0.96 wide)

# Vertical: North edge (0.95) + North row (5) + E-W Canal (1.4) + South row (5) + Port (2.95) = 15.3.
ROW_Y = [0.95, 0.95 + 5.0 + 1.4]  # [0.95, 7.35]
CANAL_Y0, CANAL_Y1 = 5.95, 7.35
CANAL_WY0, CANAL_WY1 = CANAL_Y0 + 0.22, CANAL_Y1 - 0.22  # water: 6.17 .. 7.13 (0.96 tall)
QUAY_Y = 12.35
WALL_Y = 13.05
WATER_Y = 13.30

# Quarter index -> (col, row) in the 3x2 city.
QUARTER_POS = [(0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1)]

# Clean, unmistakable colour palette for the layout guide.
C_STREET = (140, 133, 123)
C_QUAY = (164, 132, 108)
C_WATER = (45, 123, 138)
C_WALL = (90, 86, 80)
C_LOT = (232, 223, 200)
C_KERB = (102, 92, 78)
C_BUILDING = (184, 107, 75)
C_BUILDING_ALT = (164, 88, 62)
C_BUILDING_CREAM = (198, 146, 104)
C_ROOF_SLATE = (112, 120, 132)
C_BRIDGE = (201, 150, 91)
C_PIER = (176, 132, 86)
C_GARDEN = (110, 155, 94)
C_TREE = (76, 126, 68)
C_TULIP = (196, 98, 106)
C_BOAT = (110, 74, 46)
C_DARK = (58, 46, 36)
C_FOUNTAIN = (148, 184, 194)


def pt(x: float, y: float) -> tuple[int, int]:
    return (round(x * PX), round(y * PX))


def rpx(x0: float, y0: float, x1: float, y1: float) -> tuple[int, int, int, int]:
    return (round(x0 * PX), round(y0 * PX), round(x1 * PX), round(y1 * PX))


def rect(d: ImageDraw.ImageDraw, x0: float, y0: float, x1: float, y1: float,
         fill: tuple[int, int, int], outline: tuple[int, int, int] | None = None, width: int = 2) -> None:
    d.rectangle(rpx(x0, y0, x1, y1), fill=fill, outline=outline, width=width)


def rrect(d: ImageDraw.ImageDraw, x0: float, y0: float, x1: float, y1: float, radius: float,
          fill: tuple[int, int, int], outline: tuple[int, int, int] | None = None, width: int = 2) -> None:
    d.rounded_rectangle(rpx(x0, y0, x1, y1), radius=round(radius * PX), fill=fill, outline=outline, width=width)


def ell(d: ImageDraw.ImageDraw, cx: float, cy: float, rx: float, ry: float,
        fill: tuple[int, int, int], outline: tuple[int, int, int] | None = None, width: int = 2) -> None:
    d.ellipse(rpx(cx - rx, cy - ry, cx + rx, cy + ry), fill=fill, outline=outline, width=width)


def boat(d: ImageDraw.ImageDraw, cx: float, cy: float, length: float, beam: float, angle_deg: float = 0.0) -> None:
    """Draws a realistic pointed-bow Dutch hull polygon."""
    a = math.radians(angle_deg)
    ca, sa = math.cos(a), math.sin(a)
    hl, hb = length / 2, beam / 2
    local = [
        (hl, 0.0),
        (hl * 0.55, hb * 0.85),
        (-hl * 0.65, hb),
        (-hl, hb * 0.55),
        (-hl, -hb * 0.55),
        (-hl * 0.65, -hb),
        (hl * 0.55, -hb * 0.85),
    ]
    pts = [pt(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in local]
    d.polygon(pts, fill=C_BOAT, outline=C_DARK, width=3)


def rowhouses(d: ImageDraw.ImageDraw, x0: float, y0: float, x1: float, y1: float,
              count: int, horizontal: bool = True) -> None:
    """Draws a tightly packed row of narrow Dutch stepped-gable townhouses."""
    palette = (C_BUILDING, C_BUILDING_ALT, C_BUILDING_CREAM, C_ROOF_SLATE)
    if horizontal:
        w = (x1 - x0) / count
        for i in range(count):
            inset = 0.04 if i % 2 else 0.0
            rect(d, x0 + i * w, y0 + inset, x0 + (i + 1) * w - 0.03, y1,
                 palette[i % len(palette)], outline=C_DARK, width=2)
    else:
        h = (y1 - y0) / count
        for i in range(count):
            inset = 0.04 if i % 2 else 0.0
            rect(d, x0 + inset, y0 + i * h, x1, y0 + (i + 1) * h - 0.03,
                 palette[i % len(palette)], outline=C_DARK, width=2)


def build_geometry() -> dict:
    quarters = []
    for qi, q in enumerate(MAP["quarters"]):
        col, row = QUARTER_POS[qi]
        qx, qy = COL_X[col], ROW_Y[row]
        quarters.append({
            "index": qi,
            "name": q["name"],
            "x": round(qx, 4),
            "y": round(qy, 4),
            "w": q["w"],
            "h": q["h"],
        })
    lot_at = []
    for l in MAP["lots"]:
        q_raw = MAP["quarters"][l["quarter"]]
        q = quarters[l["quarter"]]
        lot_at.append({
            "x": round(q["x"] + (l["x"] - q_raw["x"]), 4),
            "y": round(q["y"] + (l["y"] - q_raw["y"]), 4),
        })
    return {
        "pxPerUnit": PX,
        "width": W_U,
        "height": H_U,
        "core": {
            "x0": CORE_X0 - 0.2,
            "y0": ROW_Y[0] - 0.3,
            "x1": COL_X[2] + 4.0 + 0.2,
            "y1": 14.55,
        },
        "canalH": {"y0": CANAL_WY0, "y1": CANAL_WY1},
        "canalV": {"x0": CANAL_WX0, "x1": CANAL_WX1},
        "quayY": QUAY_Y,
        "wallY": WALL_Y,
        "waterY": WATER_Y,
        "quarters": quarters,
        "lotAt": lot_at,
    }


def draw_guide(geo: dict) -> Image.Image:
    img = Image.new("RGB", (W, H), C_STREET)
    d = ImageDraw.Draw(img)

    # 1. Ground zones: East canal park, Main brick quay promenade, Harbour basin, Crossing canals.
    rect(d, 20.65, 0.0, W_U, CANAL_Y0, C_GARDEN)
    rect(d, 20.75, CANAL_Y1, W_U, QUAY_Y, C_GARDEN)
    rect(d, 0.0, QUAY_Y, W_U, WALL_Y, C_QUAY, outline=C_KERB, width=2)
    rect(d, 0.0, WALL_Y, W_U, WATER_Y, C_WALL, outline=C_DARK, width=2)
    rect(d, 0.0, WATER_Y, W_U, H_U, C_WATER)

    # East-West City Canal (full width across town)
    rect(d, 0.0, CANAL_WY0 - 0.06, W_U, CANAL_WY1 + 0.06, C_WALL)
    rect(d, 0.0, CANAL_WY0, W_U, CANAL_WY1, C_WATER)

    # Grand North-South Canal (from northern edge through central crossing straight into harbour!)
    rect(d, CANAL_WX0 - 0.06, 0.0, CANAL_WX1 + 0.06, WATER_Y, C_WALL)
    rect(d, CANAL_WX0, 0.0, CANAL_WX1, H_U, C_WATER)
    rect(d, CANAL_WX0, CANAL_WY0, CANAL_WX1, CANAL_WY1, C_WATER)

    # 2. Well-spaced Arched Dutch Brick Bridges (leaving long, breathing stretches of open canal!)
    bridges = [
        # 4 bridges across East-West Canal: West Market, Merchant Lane, Lantern<->Boatyard, East Park
        (5.10, CANAL_WY0 - 0.14, 5.95, CANAL_WY1 + 0.14),
        (STREET_X0 + 0.10, CANAL_WY0 - 0.14, STREET_X1 - 0.10, CANAL_WY1 + 0.14),
        (17.85, CANAL_WY0 - 0.14, 18.70, CANAL_WY1 + 0.14),
        (21.45, CANAL_WY0 - 0.14, 22.25, CANAL_WY1 + 0.14),
        # 4 bridges across North-South Grand Canal: North edge, Old Market<->Lantern, Customs<->Boatyard, Harbour-mouth drawbridge
        (CANAL_WX0 - 0.14, 0.18, CANAL_WX1 + 0.14, 0.78),
        (CANAL_WX0 - 0.14, 2.35, CANAL_WX1 + 0.14, 3.10),
        (CANAL_WX0 - 0.14, 9.55, CANAL_WX1 + 0.14, 10.30),
        (CANAL_WX0 - 0.14, 12.38, CANAL_WX1 + 0.14, 13.02),
    ]
    for bx0, by0, bx1, by1 in bridges:
        rrect(d, bx0, by0, bx1, by1, 0.08, C_BRIDGE, outline=C_DARK, width=3)

    # 3. Working Port: Curved Stone Breakwaters, Harbour Lighthouse, 3 Timber Piers, Crane, Moored Ships
    # West stone breakwater curving into harbour
    d.polygon([pt(1.2, WALL_Y), pt(3.9, WALL_Y), pt(4.2, 13.85), pt(1.5, 13.95)],
              fill=C_WALL, outline=C_DARK, width=3)
    # East stone harbour mole & brick harbour lighthouse (tucked cleanly inside 1440 & 1920!)
    d.polygon([pt(20.95, QUAY_Y), pt(23.5, QUAY_Y), pt(23.2, 13.95), pt(20.85, 13.95)],
              fill=C_WALL, outline=C_DARK, width=3)
    ell(d, 21.85, 13.40, 0.44, 0.44, C_BUILDING, outline=C_DARK, width=3)  # Brick harbour lighthouse!

    # Three timber harbour piers jutting south into the harbour basin
    piers = [
        (7.55, WALL_Y, 8.20, 14.55),   # West Fisherman's Pier (below Net Lofts)
        (13.55, WALL_Y, 14.30, 14.65), # Central Cargo Pier (beside Customs & Canal Mouth)
        (18.60, WALL_Y, 19.25, 14.55), # East Boatyard Jetty (below Boatyard End)
    ]
    for px0, py0, px1, py1 in piers:
        rect(d, px0, py0, px1, py1, C_PIER, outline=C_DARK, width=3)

    # Stone crane-bastion jutting slightly on central quay beside central pier (clear of lot 69!)
    rrect(d, 12.60, 12.42, 13.38, 13.18, 0.06, C_BOAT, outline=C_DARK, width=3)

    # Realistic pointed-hull Dutch ships, barges & canal boats!
    boat(d, 5.55, 13.92, 1.85, 0.62, angle_deg=-5)    # West moored sailing vessel
    boat(d, 9.45, 14.00, 1.75, 0.58, angle_deg=4)     # Fishing barge by west pier
    boat(d, 11.65, 13.82, 1.35, 0.46, angle_deg=-3)   # Cargo barge along central quay
    boat(d, 16.95, 14.05, 2.05, 0.68, angle_deg=6)    # Grand Dutch tjalk sailing ship at canal mouth
    boat(d, 20.05, 13.95, 1.20, 0.44, angle_deg=-8)   # Small skiff beside east boatyard jetty
    # Canal barges gliding along the inner city canals!
    boat(d, 8.55, 6.65, 1.25, 0.36, angle_deg=0)      # E-W canal barge (between West Market & Merchant bridges)
    boat(d, 13.55, 6.65, 1.15, 0.34, angle_deg=180)   # E-W canal barge approaching central crossing
    boat(d, 15.65, 4.65, 1.20, 0.36, angle_deg=90)    # N-S Grand Canal barge heading south
    boat(d, 15.65, 11.35, 1.10, 0.34, angle_deg=90)   # N-S Grand Canal barge exiting toward harbour

    # 4. Flank Architecture: Narrow Dutch Rowhouses, West Market Square, East Curved Park & Windmill
    # North town edge: narrow Dutch stepped-gable rowhouses (clear of center YEAR pill area)
    rowhouses(d, 0.25, 0.05, 6.40, 0.84, count=8, horizontal=True)
    rowhouses(d, 7.05, 0.05, 10.65, 0.78, count=5, horizontal=True)
    rowhouses(d, 12.15, 0.05, 14.75, 0.72, count=4, horizontal=True)
    rowhouses(d, 16.55, 0.05, 20.25, 0.78, count=5, horizontal=True)

    # West Flank — North of E-W Canal: Old Town Market Square (cleanly inside 1440 & 1920!)
    rowhouses(d, 0.20, 1.15, 2.05, 5.75, count=5, horizontal=False)
    rowhouses(d, 2.25, 1.15, 4.05, 5.75, count=4, horizontal=False)  # Guildhall & West Merchant Row
    rrect(d, 4.30, 1.25, 6.55, 5.70, 0.18, C_QUAY, outline=C_KERB, width=2)
    ell(d, 5.45, 3.45, 0.56, 0.56, C_FOUNTAIN, outline=C_DARK, width=3)  # Carved stone fountain!
    # 4 striped market stalls framing the square
    for sx0, sy0, sx1, sy1 in [
        (4.55, 1.85, 5.20, 2.35), (5.70, 1.85, 6.35, 2.35),
        (4.55, 4.60, 5.20, 5.10), (5.70, 4.60, 6.35, 5.10),
    ]:
        rect(d, sx0, sy0, sx1, sy1, C_BRIDGE, outline=C_DARK, width=2)

    # West Flank — South of E-W Canal: Narrow Canal-Side Merchant Warehouses & Rowhouses
    rowhouses(d, 0.20, 7.60, 2.05, 12.10, count=5, horizontal=False)
    rowhouses(d, 2.25, 7.60, 4.10, 12.10, count=4, horizontal=False)
    rowhouses(d, 4.35, 7.60, 6.40, 12.05, count=4, horizontal=False)

    # East Flank — North of E-W Canal: Organic Canal Park, Curved Footpaths, Tulip Beds & Windmill!
    # Gently curved park walkway from East Park bridge up around the Windmill mound
    path_pts = [pt(21.85, 5.95), pt(21.45, 4.80), pt(21.85, 3.50), pt(22.45, 2.20), pt(22.10, 0.85)]
    d.line(path_pts, fill=C_QUAY, width=round(0.34 * PX), joint="curve")
    path_pts2 = [pt(20.65, 3.35), pt(21.85, 3.50), pt(23.50, 3.15), pt(25.40, 3.65)]
    d.line(path_pts2, fill=C_QUAY, width=round(0.30 * PX), joint="curve")
    # Classic Dutch Brick Windmill (cleanly inside 1440 & 1920!)
    ell(d, 21.85, 3.45, 0.66, 0.66, C_BUILDING_ALT, outline=C_DARK, width=3)
    # Colourful tulip beds in the park
    rrect(d, 20.90, 2.15, 21.55, 2.60, 0.08, C_TULIP, outline=C_DARK, width=2)
    rrect(d, 22.35, 4.30, 23.15, 4.75, 0.08, C_TULIP, outline=C_DARK, width=2)
    # Lush park trees (weeping willows & lindens)
    for tx, ty, tr in [
        (21.10, 1.35, 0.42), (22.95, 1.45, 0.48), (24.45, 1.65, 0.54),
        (21.05, 5.20, 0.42), (23.35, 5.25, 0.48), (24.90, 4.85, 0.54),
        (26.10, 2.55, 0.56), (26.20, 5.20, 0.52),
    ]:
        ell(d, tx, ty, tr, tr, C_TREE, outline=C_DARK, width=2)

    # East Flank — South of E-W Canal: Canal Cottages, Harbour Promenade & Trees
    rowhouses(d, 21.05, 7.60, 23.05, 9.20, count=3, horizontal=True)
    rowhouses(d, 23.35, 7.60, 25.85, 9.45, count=3, horizontal=True)
    for tx, ty, tr in [(21.35, 10.65, 0.45), (22.65, 10.90, 0.48), (24.45, 10.75, 0.54), (26.0, 9.9, 0.52)]:
        ell(d, tx, ty, tr, tr, C_TREE, outline=C_DARK, width=2)

    # 5. The 6 Quarters: Non-lot Neighbourhood Landmarks FIRST, then the 85 Clean Open Buildable Lots!
    # Q0 Chapel Hill (`x=6.85, y=0.95`)
    rect(d, 6.92, 1.02, 7.78, 2.88, C_ROOF_SLATE, outline=C_DARK, width=3)  # Small stone Chapel (0,0)-(0,1)
    ell(d, 10.35, 1.45, 0.34, 0.34, C_TREE, outline=C_DARK, width=2)        # Corner linden tree (3,0)
    rrect(d, 9.90, 4.02, 10.78, 5.88, 0.10, C_GARDEN, outline=C_KERB, width=2)  # Well courtyard (3,3)-(3,4)
    ell(d, 10.35, 4.55, 0.25, 0.25, C_FOUNTAIN, outline=C_DARK, width=2)    # Stone well
    ell(d, 10.35, 5.40, 0.30, 0.30, C_TREE, outline=C_DARK, width=2)        # Courtyard linden

    # Q1 Old Market (`x=11.95, y=0.95`): east canal embankment (2,2)-(2,4)
    rrect(d, 14.00, 3.00, 14.90, 5.88, 0.08, C_QUAY, outline=C_KERB, width=2)
    rect(d, 14.12, 3.18, 14.78, 3.78, C_BRIDGE, outline=C_DARK, width=2)    # Market stall 1
    rect(d, 14.12, 4.08, 14.78, 4.68, C_BRIDGE, outline=C_DARK, width=2)    # Market stall 2
    ell(d, 14.45, 5.35, 0.32, 0.32, C_TREE, outline=C_DARK, width=2)        # Canal corner tree

    # Q2 Lantern Row (`x=16.35, y=0.95`): east strip (3,0)-(3,2) + SW canal corner (0,3)-(0,4)
    rowhouses(d, 19.42, 1.02, 20.30, 3.88, count=3, horizontal=False)       # 3 narrow Dutch townhouses!
    rrect(d, 16.40, 4.02, 17.28, 5.88, 0.08, C_GARDEN, outline=C_KERB, width=2)
    rect(d, 16.48, 4.12, 17.20, 4.92, C_BUILDING_ALT, outline=C_DARK, width=2)  # Canal corner house
    ell(d, 16.85, 5.42, 0.30, 0.30, C_TREE, outline=C_DARK, width=2)

    # Q3 Net Lofts (`x=6.85, y=7.35`): SW 2x2 harbourfront corner (0,3)-(1,4)
    rrect(d, 6.90, 10.40, 8.78, 12.28, 0.10, C_QUAY, outline=C_KERB, width=2)
    rect(d, 6.98, 10.48, 8.18, 11.78, C_BUILDING_ALT, outline=C_DARK, width=3)  # Net Loft warehouse!
    ell(d, 8.46, 11.86, 0.24, 0.24, C_TREE, outline=C_DARK, width=2)

    # Q4 Customs Yard (`x=11.95, y=7.35`): NE canal corner (2,0)-(2,1) + SW harbour corner (0,4)
    rect(d, 14.02, 7.42, 14.88, 9.28, C_BUILDING, outline=C_DARK, width=3)  # Brick Customs House!
    rrect(d, 12.00, 11.42, 12.88, 12.28, 0.08, C_QUAY, outline=C_KERB, width=2)  # Cargo stack corner

    # Q5 Boatyard End (`x=16.35, y=7.35`, lots height 4): (3,3) + full waterfront row y=11.35..12.35!
    rrect(d, 16.40, 11.40, 20.30, 12.30, 0.08, C_QUAY, outline=C_KERB, width=2)
    rect(d, 19.38, 10.42, 20.28, 12.22, C_BUILDING_ALT, outline=C_DARK, width=3)  # Boatwright timber shed!
    rect(d, 17.05, 11.55, 18.85, 12.25, C_PIER, outline=C_DARK, width=2)  # Timber slipway / drydock!

    # Small street trees spaced down cobbled Merchant Street (strictly clear of lots)
    for ty in (2.3, 4.7, 8.8, 11.1):
        ell(d, (STREET_X0 + STREET_X1) / 2, ty, 0.24, 0.24, C_TREE, outline=C_DARK, width=2)

    # 6. THE 85 BUILDABLE LOTS — clean, open warm sandstone polyominoes (NO internal gridlines on
    # the guide so the generator paints smooth open paving without crooked lines!).
    lot_set = {(round(o["x"], 2), round(o["y"], 2)) for o in geo["lotAt"]}
    for o in geo["lotAt"]:
        rect(d, o["x"] - 0.04, o["y"] - 0.04, o["x"] + 1.04, o["y"] + 1.04, C_KERB)
    for o in geo["lotAt"]:
        rect(d, o["x"], o["y"], o["x"] + 1.0, o["y"] + 1.0, C_LOT)
    # Crisp outer perimeter edge around each quarter's buildable lot zone
    for o in geo["lotAt"]:
        kx, ky = round(o["x"], 2), round(o["y"], 2)
        x0, y0, x1, y1 = rpx(o["x"], o["y"], o["x"] + 1.0, o["y"] + 1.0)
        if (round(kx, 2), round(ky - 1.0, 2)) not in lot_set:
            d.line((x0, y0, x1, y0), fill=C_DARK, width=3)
        if (round(kx, 2), round(ky + 1.0, 2)) not in lot_set:
            d.line((x0, y1, x1, y1), fill=C_DARK, width=3)
        if (round(kx - 1.0, 2), round(ky, 2)) not in lot_set:
            d.line((x0, y0, x0, y1), fill=C_DARK, width=3)
        if (round(kx + 1.0, 2), round(ky, 2)) not in lot_set:
            d.line((x1, y0, x1, y1), fill=C_DARK, width=3)

    return img


def draw_review(base: Image.Image, geo: dict, out_path: Path) -> None:
    """Diagnostic review overlay: exact 85 lot grid, numbers, quarter names, and viewport frames."""
    img = base.copy()
    d = ImageDraw.Draw(img)
    font = ImageFont.load_default(24)
    qfont = ImageFont.load_default(28)
    for i, o in enumerate(geo["lotAt"]):
        x0, y0, x1, y1 = rpx(o["x"], o["y"], o["x"] + 1.0, o["y"] + 1.0)
        d.rectangle((x0, y0, x1, y1), outline=(140, 126, 104), width=1)
        d.text((round((o["x"] + 0.5) * PX), round((o["y"] + 0.5) * PX)),
               str(i + 1), fill=(40, 30, 20), font=font, anchor="mm")
    for q in geo["quarters"]:
        d.text((round((q["x"] + q["w"] / 2) * PX), round((q["y"] - 0.18) * PX)),
               q["name"], fill=(255, 255, 255), font=qfont, anchor="mm")
    c = geo["core"]
    cx = (c["x0"] + c["x1"]) / 2
    cy = (c["y0"] + c["y1"]) / 2
    ch = c["y1"] - c["y0"]
    cw = c["x1"] - c["x0"]
    frames = [
        ("Phone 390 / 1024 (1.0)", cw, cw / 1.0, (255, 80, 80)),
        ("1440x900 (1.30)", ch * 1.30, ch, (255, 220, 60)),
        ("1920x1080 (1.46)", ch * 1.46, ch, (80, 230, 255)),
    ]
    for idx, (label, fw, fh, col) in enumerate(frames):
        box = rpx(cx - fw / 2, cy - fh / 2, cx + fw / 2, cy + fh / 2)
        d.rectangle(box, outline=col, width=5)
        d.text((box[0] + 12, box[1] + 12 + idx * 32), label, fill=col, font=qfont)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path)


def build_portrait_geometry() -> dict:
    """2x3 vertical portrait city geometry (9:16, 11.7 x 20.8 board units, 130 px/unit)."""
    p_px = 130
    w_u, h_u = 11.7, 20.8
    col_x = [1.15, 6.55]  # Col 0 (4.0) + Grand N-S Canal (1.4) + Col 1 (4.0)
    row_y = [1.30, 7.30, 13.60]  # North edge (1.3) + R0 (5) + Street (1.0) + R1 (5) + Canal (1.3) + R2 (5)
    # Quarter index -> (col, row) in 2x3 portrait
    q_pos = [(0, 0), (1, 0), (0, 1), (0, 2), (1, 1), (1, 2)]
    quay_y, wall_y, water_y = 18.60, 19.25, 19.50
    quarters = []
    for qi, q in enumerate(MAP["quarters"]):
        col, row = q_pos[qi]
        qx, qy = col_x[col], row_y[row]
        quarters.append({
            "index": qi,
            "name": q["name"],
            "x": round(qx, 4),
            "y": round(qy, 4),
            "w": q["w"],
            "h": q["h"],
        })
    lot_at = []
    for l in MAP["lots"]:
        q_raw = MAP["quarters"][l["quarter"]]
        q = quarters[l["quarter"]]
        lot_at.append({
            "x": round(q["x"] + (l["x"] - q_raw["x"]), 4),
            "y": round(q["y"] + (l["y"] - q_raw["y"]), 4),
        })
    return {
        "pxPerUnit": p_px,
        "width": w_u,
        "height": h_u,
        "core": {
            "x0": round(col_x[0] - 0.18, 4),
            "y0": round(row_y[0] - 0.15, 4),
            "x1": round(col_x[1] + 4.0 + 0.18, 4),
            "y1": 20.55,
        },
        "canalH": {"y0": 12.52, "y1": 13.38},
        "canalV": {"x0": 5.37, "x1": 6.33},
        "quayY": quay_y,
        "wallY": wall_y,
        "waterY": water_y,
        "quarters": quarters,
        "lotAt": lot_at,
    }


def draw_portrait_guide(geo: dict) -> Image.Image:
    """Draws the 9:16 portrait layout guide (1521x2704) with ZERO text and identical colour key."""
    px = geo["pxPerUnit"]
    w_u, h_u = geo["width"], geo["height"]
    w_px, h_px = round(w_u * px), round(h_u * px)
    img = Image.new("RGB", (w_px, h_px), C_STREET)
    d = ImageDraw.Draw(img)

    def ppt(x: float, y: float) -> tuple[int, int]:
        return (round(x * px), round(y * px))

    def prpx(x0: float, y0: float, x1: float, y1: float) -> tuple[int, int, int, int]:
        return (round(x0 * px), round(y0 * px), round(x1 * px), round(y1 * px))

    def prect(x0: float, y0: float, x1: float, y1: float, fill: tuple[int, int, int],
              outline: tuple[int, int, int] | None = None, width: int = 2) -> None:
        d.rectangle(prpx(x0, y0, x1, y1), fill=fill, outline=outline, width=width)

    def prrect(x0: float, y0: float, x1: float, y1: float, radius: float, fill: tuple[int, int, int],
               outline: tuple[int, int, int] | None = None, width: int = 2) -> None:
        d.rounded_rectangle(prpx(x0, y0, x1, y1), radius=round(radius * px), fill=fill, outline=outline, width=width)

    def pell(cx: float, cy: float, rx: float, ry: float, fill: tuple[int, int, int],
             outline: tuple[int, int, int] | None = None, width: int = 2) -> None:
        d.ellipse(prpx(cx - rx, cy - ry, cx + rx, cy + ry), fill=fill, outline=outline, width=width)

    def pboat(cx: float, cy: float, length: float, beam: float, angle_deg: float = 0.0) -> None:
        a = math.radians(angle_deg)
        ca, sa = math.cos(a), math.sin(a)
        hl, hb = length / 2, beam / 2
        local = [
            (hl, 0.0), (hl * 0.55, hb * 0.85), (-hl * 0.65, hb), (-hl, hb * 0.55),
            (-hl, -hb * 0.55), (-hl * 0.65, -hb), (hl * 0.55, -hb * 0.85),
        ]
        d.polygon([ppt(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in local],
                  fill=C_BOAT, outline=C_DARK, width=3)

    def prow(x0: float, y0: float, x1: float, y1: float, count: int, horizontal: bool = True) -> None:
        palette = (C_BUILDING, C_BUILDING_ALT, C_BUILDING_CREAM, C_ROOF_SLATE)
        if horizontal:
            w = (x1 - x0) / count
            for i in range(count):
                inset = 0.04 if i % 2 else 0.0
                prect(x0 + i * w, y0 + inset, x0 + (i + 1) * w - 0.03, y1,
                      palette[i % len(palette)], outline=C_DARK, width=2)
        else:
            h = (y1 - y0) / count
            for i in range(count):
                inset = 0.04 if i % 2 else 0.0
                prect(x0 + inset, y0 + i * h, x1, y0 + (i + 1) * h - 0.03,
                      palette[i % len(palette)], outline=C_DARK, width=2)

    cx0, cx1 = geo["canalV"]["x0"], geo["canalV"]["x1"]  # 5.37 .. 6.33
    cy0, cy1 = geo["canalH"]["y0"], geo["canalH"]["y1"]  # 12.52 .. 13.38
    quay_y, wall_y, water_y = geo["quayY"], geo["wallY"], geo["waterY"]

    # 1. Ground zones: East Windmill Park beside Customs Yard, Harbour Quay, Wall & Basin, Crossing Canals
    prect(9.60, 7.30, w_u, 12.30, C_GARDEN)
    prect(0.0, quay_y, w_u, wall_y, C_QUAY, outline=C_KERB, width=2)
    prect(0.0, wall_y, w_u, water_y, C_WALL, outline=C_DARK, width=2)
    prect(0.0, water_y, w_u, h_u, C_WATER)

    # E-W City Canal (between Row 1 and Row 2)
    prect(0.0, cy0 - 0.06, w_u, cy1 + 0.06, C_WALL)
    prect(0.0, cy0, w_u, cy1, C_WATER)

    # Grand N-S Canal (from northern edge straight down into the harbour basin)
    prect(cx0 - 0.06, 0.0, cx1 + 0.06, water_y, C_WALL)
    prect(cx0, 0.0, cx1, h_u, C_WATER)
    prect(cx0, cy0, cx1, cy1, C_WATER)

    # 2. Arched Dutch Brick Bridges & Harbour-Mouth Drawbridge
    bridges = [
        # E-W Canal bridges (west lane & east lane)
        (2.45, cy0 - 0.14, 3.30, cy1 + 0.14),
        (8.10, cy0 - 0.14, 8.95, cy1 + 0.14),
        # Grand N-S Canal bridges (north gate, Merchant St crossing, midtown, harbour-mouth drawbridge)
        (cx0 - 0.14, 0.25, cx1 + 0.14, 0.90),
        (cx0 - 0.14, 6.42, cx1 + 0.14, 7.18),
        (cx0 - 0.14, 9.75, cx1 + 0.14, 10.45),
        (cx0 - 0.14, 15.85, cx1 + 0.14, 16.55),
        (cx0 - 0.14, quay_y + 0.03, cx1 + 0.14, wall_y - 0.02),
    ]
    for bx0, by0, bx1, by1 in bridges:
        prrect(bx0, by0, bx1, by1, 0.08, C_BRIDGE, outline=C_DARK, width=3)

    # 3. Working Port: Breakwaters, Lighthouse, 3 Timber Piers, Crane & Moored Dutch Ships
    d.polygon([ppt(0.0, wall_y), ppt(1.25, wall_y), ppt(1.35, 20.15), ppt(0.0, 20.20)],
              fill=C_WALL, outline=C_DARK, width=3)
    d.polygon([ppt(10.35, quay_y), ppt(w_u, quay_y), ppt(w_u, 20.20), ppt(10.25, 20.15)],
              fill=C_WALL, outline=C_DARK, width=3)
    pell(10.95, 19.65, 0.40, 0.40, C_BUILDING, outline=C_DARK, width=3)  # Brick harbour lighthouse

    for px0, py0, px1, py1 in [
        (2.05, wall_y, 2.65, 20.55),  # West Fisherman's Pier
        (4.35, wall_y, 4.95, 20.60),  # Central Cargo Pier
        (8.55, wall_y, 9.15, 20.55),  # East Boatyard Jetty
    ]:
        prect(px0, py0, px1, py1, C_PIER, outline=C_DARK, width=3)

    # Harbour crane on central quay beside central cargo pier
    prrect(3.45, 18.66, 4.18, 19.22, 0.06, C_BOAT, outline=C_DARK, width=3)

    # Moored ships & canal barges
    pboat(3.45, 20.12, 1.45, 0.48, angle_deg=3)
    pboat(7.25, 20.15, 1.75, 0.56, angle_deg=-5)
    pboat(9.72, 20.18, 1.00, 0.38, angle_deg=8)
    pboat(1.30, 12.95, 1.15, 0.34, angle_deg=0)
    pboat(5.85, 4.15, 1.15, 0.34, angle_deg=90)
    pboat(5.85, 11.40, 1.05, 0.32, angle_deg=90)
    pboat(5.85, 14.70, 1.10, 0.34, angle_deg=90)

    # 4. Town Perimeter: North Dutch Rowhouses (generous roof scenery behind YEAR pill), West/East flanks
    prow(0.15, 0.08, 5.05, 1.08, count=6, horizontal=True)
    prow(6.65, 0.08, 11.55, 1.08, count=6, horizontal=True)
    # West flank narrow Dutch townhouses
    prow(0.08, 1.35, 0.95, 6.25, count=5, horizontal=False)
    prow(0.08, 7.35, 0.95, 12.25, count=5, horizontal=False)
    prow(0.08, 13.65, 0.95, 18.45, count=5, horizontal=False)
    # East flank: Market Square plaza beside Old Market (Row 0), Windmill Park beside Customs Yard (Row 1), rowhouses beside Boatyard (Row 2)
    prrect(9.65, 1.35, 11.55, 6.25, 0.14, C_QUAY, outline=C_KERB, width=2)
    pell(10.60, 3.80, 0.46, 0.46, C_FOUNTAIN, outline=C_DARK, width=3)  # Carved stone fountain
    for sx0, sy0, sx1, sy1 in [(9.88, 1.85, 10.50, 2.35), (10.75, 1.85, 11.35, 2.35),
                               (9.88, 5.15, 10.50, 5.65), (10.75, 5.15, 11.35, 5.65)]:
        prect(sx0, sy0, sx1, sy1, C_BRIDGE, outline=C_DARK, width=2)
    # East Windmill Park (Row 1: x=9.60..11.70, y=7.30..12.30)
    pell(10.65, 9.75, 0.56, 0.56, C_BUILDING_ALT, outline=C_DARK, width=3)  # Dutch brick windmill
    prrect(9.85, 8.25, 10.45, 8.68, 0.08, C_TULIP, outline=C_DARK, width=2)
    prrect(10.10, 10.85, 10.85, 11.28, 0.08, C_TULIP, outline=C_DARK, width=2)
    for tx, ty, tr in [(10.95, 7.85, 0.36), (10.15, 11.80, 0.34), (11.20, 11.65, 0.38)]:
        pell(tx, ty, tr, tr, C_TREE, outline=C_DARK, width=2)
    # East rowhouses beside Boatyard End (Row 2)
    prow(10.75, 13.65, 11.62, 18.45, count=5, horizontal=False)

    # Street trees along cobbled Merchant Street (y=6.30..7.30)
    for tx in (1.75, 3.85, 7.65, 9.75):
        pell(tx, 6.80, 0.24, 0.24, C_TREE, outline=C_DARK, width=2)

    # 5. The 6 Quarters' Non-Lot Neighbourhood Landmarks (exact relative positions inside each quarter)
    # Q0 Chapel Hill (1.15, 1.30)
    prect(1.22, 1.37, 2.08, 3.23, C_ROOF_SLATE, outline=C_DARK, width=3)
    pell(4.65, 1.80, 0.32, 0.32, C_TREE, outline=C_DARK, width=2)
    prrect(4.20, 4.37, 5.08, 6.23, 0.10, C_GARDEN, outline=C_KERB, width=2)
    pell(4.65, 4.90, 0.24, 0.24, C_FOUNTAIN, outline=C_DARK, width=2)
    pell(4.65, 5.75, 0.28, 0.28, C_TREE, outline=C_DARK, width=2)

    # Q1 Old Market (6.55, 1.30): east strip (2,2)-(2,4)
    prrect(8.60, 3.35, 9.50, 6.23, 0.08, C_QUAY, outline=C_KERB, width=2)
    prect(8.72, 3.53, 9.38, 4.13, C_BRIDGE, outline=C_DARK, width=2)
    prect(8.72, 4.43, 9.38, 5.03, C_BRIDGE, outline=C_DARK, width=2)
    pell(9.05, 5.70, 0.30, 0.30, C_TREE, outline=C_DARK, width=2)

    # Q2 Lantern Row (1.15, 7.30): east strip (3,0)-(3,2) + SW corner (0,3)-(0,4)
    prow(4.22, 7.37, 5.10, 10.23, count=3, horizontal=False)
    prrect(1.20, 10.37, 2.08, 12.23, 0.08, C_GARDEN, outline=C_KERB, width=2)
    prect(1.28, 10.47, 2.00, 11.27, C_BUILDING_ALT, outline=C_DARK, width=2)
    pell(1.65, 11.77, 0.28, 0.28, C_TREE, outline=C_DARK, width=2)

    # Q4 Customs Yard (6.55, 7.30): NE corner (2,0)-(2,1) + SW corner (0,4)
    prect(8.62, 7.37, 9.48, 9.23, C_BUILDING, outline=C_DARK, width=3)
    prrect(6.60, 11.37, 7.48, 12.23, 0.08, C_QUAY, outline=C_KERB, width=2)

    # Q3 Net Lofts (1.15, 13.60): SW 2x2 harbourfront corner (0,3)-(1,4)
    prrect(1.20, 16.65, 3.08, 18.53, 0.10, C_QUAY, outline=C_KERB, width=2)
    prect(1.28, 16.73, 2.48, 18.03, C_BUILDING_ALT, outline=C_DARK, width=3)
    pell(2.76, 18.11, 0.22, 0.22, C_TREE, outline=C_DARK, width=2)

    # Q5 Boatyard End (6.55, 13.60): (3,3) + full waterfront slipway row y=17.60..18.60
    prrect(6.60, 17.65, 10.50, 18.55, 0.08, C_QUAY, outline=C_KERB, width=2)
    prect(9.58, 16.67, 10.48, 18.47, C_BUILDING_ALT, outline=C_DARK, width=3)
    prect(7.25, 17.80, 9.05, 18.50, C_PIER, outline=C_DARK, width=2)

    # 6. THE 85 BUILDABLE LOTS — flat open warm sandstone polyominoes, zero internal gridlines
    lot_set = {(round(o["x"], 2), round(o["y"], 2)) for o in geo["lotAt"]}
    for o in geo["lotAt"]:
        prect(o["x"] - 0.04, o["y"] - 0.04, o["x"] + 1.04, o["y"] + 1.04, C_KERB)
    for o in geo["lotAt"]:
        prect(o["x"], o["y"], o["x"] + 1.0, o["y"] + 1.0, C_LOT)
    for o in geo["lotAt"]:
        kx, ky = round(o["x"], 2), round(o["y"], 2)
        x0, y0, x1, y1 = prpx(o["x"], o["y"], o["x"] + 1.0, o["y"] + 1.0)
        if (round(kx, 2), round(ky - 1.0, 2)) not in lot_set:
            d.line((x0, y0, x1, y0), fill=C_DARK, width=3)
        if (round(kx, 2), round(ky + 1.0, 2)) not in lot_set:
            d.line((x0, y1, x1, y1), fill=C_DARK, width=3)
        if (round(kx - 1.0, 2), round(ky, 2)) not in lot_set:
            d.line((x0, y0, x0, y1), fill=C_DARK, width=3)
        if (round(kx + 1.0, 2), round(ky, 2)) not in lot_set:
            d.line((x1, y0, x1, y1), fill=C_DARK, width=3)

    return img


def draw_portrait_review(base: Image.Image, geo: dict, out_path: Path) -> None:
    """Diagnostic review overlay for the 9:16 portrait guide: 85 lot numbers, names & phone frame."""
    px = geo["pxPerUnit"]
    img = base.copy()
    d = ImageDraw.Draw(img)
    font = ImageFont.load_default(28)
    qfont = ImageFont.load_default(32)
    for i, o in enumerate(geo["lotAt"]):
        x0, y0 = round(o["x"] * px), round(o["y"] * px)
        x1, y1 = round((o["x"] + 1.0) * px), round((o["y"] + 1.0) * px)
        d.rectangle((x0, y0, x1, y1), outline=(140, 126, 104), width=1)
        d.text((round((o["x"] + 0.5) * px), round((o["y"] + 0.5) * px)),
               str(i + 1), fill=(40, 30, 20), font=font, anchor="mm")
    for q in geo["quarters"]:
        d.text((round((q["x"] + q["w"] / 2) * px), round((q["y"] - 0.18) * px)),
               q["name"], fill=(255, 255, 255), font=qfont, anchor="mm")
    c = geo["core"]
    cw = c["x1"] - c["x0"]
    # Width-fitted phone Stage window (390x364 -> 9.76 x 9.11 board units)
    fh = cw * (364 / 390)
    cy = (c["y0"] + c["y1"]) / 2
    box = (round(c["x0"] * px), round((cy - fh / 2) * px), round(c["x1"] * px), round((cy + fh / 2) * px))
    d.rectangle(box, outline=(255, 90, 90), width=6)
    d.text((box[0] + 16, box[1] + 16), "Phone 390x364 width-fit (~40px/lot)", fill=(255, 90, 90), font=qfont)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    geo = build_geometry()
    guide = draw_guide(geo)
    guide_path = OUT / "quayside-town-guide.png"
    guide.save(guide_path)
    (OUT / "quayside-town.json").write_text(json.dumps(geo, indent=2) + "\n")
    print(f"wrote {guide_path} ({guide.size[0]}x{guide.size[1]})")

    p_geo = build_portrait_geometry()
    p_guide = draw_portrait_guide(p_geo)
    p_path = OUT / "quayside-town-portrait-guide.png"
    p_guide.save(p_path)
    (OUT / "quayside-town-portrait.json").write_text(json.dumps(p_geo, indent=2) + "\n")
    print(f"wrote {p_path} ({p_guide.size[0]}x{p_guide.size[1]})")

    if "--review" in sys.argv:
        idx = sys.argv.index("--review")
        rev = Path(sys.argv[idx + 1])
        draw_review(guide, geo, rev)
        p_rev = rev.with_name(f"{rev.stem}-portrait{rev.suffix}")
        draw_portrait_review(p_guide, p_geo, p_rev)
        print(f"wrote {rev} & {p_rev}")


if __name__ == "__main__":
    main()
