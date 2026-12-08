# Game art

Pieces, tiles and cards are modelled in Blender and **rendered to 2D images** the boards draw.
That gives lit, physical-looking pieces at no GPU cost on players' phones. Nothing here is loaded
at runtime; the web only reads the renders.

```
art/
  render.py              renders one game's .blend (headless, the same every time)
  wood.py, shapes.py     the wood material and the cut-wood shapes the games' build scripts share
  textures/              source photographs (listed in LICENSES.md), not shipped
  <game>/<game>.blend    the models: one collection per asset
  <game>/manifest.json   which assets to render, through which camera, at what sizes
  LICENSES.md            where every texture came from
```

Render a game: `just art emberholm` (or `blender -b art/emberholm/emberholm.blend -P art/render.py
-- --only settlement,city`). It writes `web/static/art/<game>/<id>@<size>.webp` and
`web/src/lib/games/<game>/renders.json`, which the board reads: an asset listed there is drawn
from its render; anything else falls back to the board's own SVG glyphs.

## Modelling conventions

- **One collection per asset**, named by its id (`settlement`, `hex-forest`), at the top level. A manifest asset may name its collection with `"collection"` instead (the settlement, city and road are the `village`, `town` and `trail` collections).
- **Board units.** The asset sits on the origin, at the size it has on the board: a hex's corner
  is 1 unit from its centre (a hex is 2 units corner to corner), a settlement is about 0.45 wide.
  The manifest's `extent` is the square of board the render covers.
- **Facing.** The camera looks from −Y toward +Y: a piece's front faces −Y. Up is +Z.
- **Seat colours are not modelled.** A player's pieces (`tint: true`) are neutral white/light grey
  with all their shading; the web multiplies them by the seat colour (`--seat-N`), so every seat,
  colour-vision setting and skin works from one render. Keep a seat's _shape_ mark readable on
  the piece's top or front (the web also draws it).
- **No lights or cameras in the file.** `render.py` builds `agora.sun` and `agora.cam.*` on every
  run so every asset shares one light (soft key from the top left) and three cameras: `piece`
  (orthographic, 45° from straight down, so a house shows its front and roof), `tile` and `card` (straight down).
- **Terrain hexes are flat tiles with soft relief.** A pointy-top slab (bmesh's hexagon already is: do not rotate it) (a cream rim, a top in the
  terrain's `--eh-*` colour) with a few low, low-poly shapes hugging the rim (fir tops, clay domes,
  tufts and sheep, furrows, faceted peaks, dunes, clouds, ore crystals), seen straight down from the
  `tile` camera at extent 2.1. Keep the centre (radius ≈ 0.42) clear for the number token and the
  top spot (|x| < 0.16, 0.38 < y < 0.70) clear for the board's resource glyph; nothing stands
  tall (mountain peaks lean back like a pop-up, a little isometric), so pieces, roads and tokens read first. The mist tile's `?` is drawn by the board.
- **Standing figures have a `foot`.** The manifest's `foot` is how far below the image centre the model's origin
  (where it stands) lands; `render.py` moves the camera that much and writes it to `renders.json`, and
  `Sprite` then places the image by its foot (`x, y` is where it stands).
- **Robber** (`robber`, `tint: false`, foot 0.3): a dark hooded figure with a mask and a sack. The
  board stands it on its hex, just in front of the token (`ROBBER_FOOT`, `art.ts`), with a contact shadow.
- **Knights** (`knight-<rank>`, `tint: true`, foot 0.26; Ashfleet's guards): a standing knight cut
  from wood on a round base, the same footprint at every rank. Rank changes the whole outline: militia
  (open helm with a brim, small round shield, spear), veteran (shoulder plates, closed helm with a
  swept plume, pointed shield, sword), champion (crowned great helm, cape, tall shield, great sword),
  and the shield carries 1-3 chevrons; the board adds pips. Idle is drawn untinted (bare pale wood)
  with a seat-colour outline; active is tinted with the seat colour, on an orange glow. The seat shape
  mark sits on the front of the base. `ashfleet/Knight.svelte` draws the render, or its SVG badge
  until it loads.
- **Built from code.** Tiles and robber are made by `art/emberholm/build.py`, the settlement, city and
  road by `pieces.py` and the knights by `knights.py` beside it; `render.py` runs it first, so
  `just art emberholm` needs `emberholm.blend` only for the card and the die. The settlement, city
  and road are the shapes once modelled by hand in that file (same corners and bevels), cut from the
  shared wood.
- **Low poly, small files.** Save compressed (File ▸ Save ▸ Compress). Textures: our own, or CC0
  (e.g. Poly Haven), listed in `LICENSES.md`. No commercial game art, names or likenesses.
- **Budget.** Each game's renders stay under 400 KB in total (Marchwall, with 96 tile images at
  256 px: 1400 KB); a web test fails over it.

## Marchwall

`art/marchwall/geometry.py` is the one source of every tile's shapes: it checks that each layout's
meadow patches match the engine's fields, and writes `web/src/lib/games/marchwall/shapes.json`
(outlines and follower spots; `python3 art/marchwall/geometry.py`). `build.py` models all 24
layouts from the same shapes, each in four turns (`tile-<layout>-<rot>`), the two followers (a
standing wayfarer and a lying herder, both tinted) and the plants and boulders for the land round the
board (`prop-plant-N`, `prop-rock-N`). Its look is in three files loaded into `build.py`'s
namespace: `palette.py` (every colour, and the check that none is a seat colour), `look.py` (procedural stone, shingles, glow, the ink outline), `nature.py` (sunny
ground, green rosettes, crystal boulders, tufts, lanterns) and `places.py`
(roads, timber houses, walls with towers and gates, the shrine, the city banner).

The theme is fantasy: stone walls with battlements, buttresses and arrow slits; plaster-and-timber
houses with shingled roofs and lit windows; roads of patchy dirt with ruts, flagstones and kerbs;
a stone shrine under a glowing crystal; a tall violet banner with an ivory crest on every city tile that
scores extra.

**Colours.** Warm, light and soft, and never a player's: `palette.py` holds every colour and
`python3 art/marchwall/palette.py` fails if one is near a `--seat-N` colour in `app.css` in hue,
saturation and lightness (a bun test runs it). Every roof is one terracotta colour, so a city reads
as one mass; the banner is violet because no seat is; the followers carry a dark outline.

**The view.** Tiles and props are seen from the south, tilted 40 degrees off vertical (camera
`slant`, orthographic, warm key light from the south west, a bright sky). The frame is one tile wide
and `frame` times that tall; the ground square is `ground` = cos(tilt) of it, at the bottom, with
`head` of room above for what stands up. The ground is cut exactly at the tile's north edge by a
holdout wall (`agora.cut`), so it never paints over the tile to the north, which is drawn first. The
web stretches the image by 1 / `ground` to lay the ground square flat on the board
(`renders.json` carries `tilt`, `ground` and `frame`), and draws tiles north to south.

Tiles join because every edge is drawn the same way: a town side is the whole edge with walls
starting at the corners, a road meets the middle of its edge square on, meadow mottling fades to
one colour at the edges, nothing tall stands within `MARGIN` of an edge, and models run past the
edge while the camera frames exactly one tile. Two surfaces must never overlap at one height
(it renders as a dark line along the join). `/design?s=art-marchwall` lays out random legal boards.

## Briarwood

Everything is built by `art/briarwood/build.py`, which loads its parts from beside it:
`materials.py` (sawn ends, bark, earth, foliage and stone), `land.py` (clearings, groves, pines), `figures.py` (the cat, eagle
and hedgehog warriors, the otter pawn), `buildings.py` (lodge, mill, workshop, eyrie, den, ruin) and
`tokens.py` (timber, dam, unrest) and `underworld.py` (the Riverfolk and Underworld warriors, garden, citadel, market, trade post, tunnel, plot, ferry, tower, and the map props rubble, crag and reeds). Clearings carry ferns and toadstools on their bank.

The look is a physical board game: each warrior is one thick piece cut from wood, buildings are
chunky blocks, and the land is matte earth and felt so the pieces stand off it. The wood and the cut
shapes are the shared `art/wood.py` and `art/shapes.py`; the grain is a CC0 oak veneer photograph
(`art/textures/`, listed in `LICENSES.md`), turned to grey for tinted pieces: the
web multiplies them by `--seat-N`, and the clearings and woods by `--bw-*`, so dark mode and skins
need no new renders. A pale detail only shows on a darker body (`PAINT_MID`, `PAINT_DEEP`), since the
tint cannot be lighter than the seat colour. The shared sun comes from behind, so upright faces glow a
little with their own colour (`fill`). `/design?s=art-briarwood` is its look board.

## Rendering on another machine

Blender can run on a stronger machine than the one with the repo (the Blender MCP add-on listens
on that machine; Claude Code's `blender` MCP server points at it with `BLENDER_HOST`). Then the
models are built there over MCP, `render()` from `render.py` runs there (copy the sources, `wood.py`, `shapes.py` and `textures/` across, exec the file with
`AGORA_NO_MAIN` set, call `render(manifest, out)`), and the WebPs, the `renders.json` entries and the
saved `.blend` come back over the same connection into this repo. The result is the same as `just
art`: same cameras, light, seed and CPU rendering.

## Seeing them

`/design?s=art-emberholm` is the look board: every render, the player pieces in each seat colour
beside the SVG glyphs they replace. The board (`games/emberholm/Board.svelte`) draws a render
through `Sprite` once `ART` (`renders.svelte.ts`) has loaded its image, and its SVG until then.
