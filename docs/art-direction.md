# Art direction: pixel art (M16)

Every table's art is high-resolution pixel art drawn by code, one asset per function, so each
piece can be looked at on its own, judged at 4×–8× zoom and redrawn without touching the rest.
Briarwood set the bar (signed off 2026-12-09); the other games follow when their refit comes.

## Where it lives

- `art/pixel/`: the shared kit (Python, numpy + scipy).
  - `color.py`: OKLab ramps, `ramp(base, n, lo, hi)`, hue-shifted: shadows lean cool, light warm.
  - `canvas.py`: `Canvas` holds a ramp and a tone per pixel; masks (`ellipse`, `poly`,
    `capsule`…), lighting (`dome`, `cylinder`, `plane`, light from the upper left), `fill`,
    `shift`, `local` (paint a small window of a big canvas fast), `render` (Bayer quantize,
    outline, inner lines, orphan clean-up), `save`.
  - `nature.py` (canopies, leaflets, grass, stones, ferns, shadows), `build.py` (planks,
    shingles, stone courses), `figure.py` (lit body parts with contact lines, eyes, weapons),
    `sheet.py` (contact sheets for review).
  - `publish.py`: `build(out, jobs)` renders every sprite (and once per `--seat-N` for seated
    ones) with `index.json`; `render_seated` and `seat_ramp` put a seat's colour on the cloth;
    `head` crops a portrait.
- `art/<game>/px/`: the game's assets, one function each, and `make.py`, which only lists its jobs
  (`{id: (draw(seat), seated)}`) and calls `build` into `web/static/art/<game>/px/`.
- `just px <game> [id…]` builds them (Python from nix; seconds per sprite, minutes for maps). A
  refactor of the art code must rebuild byte-identical files (`sha256sum` before and after).
- Web: `games/pixel.ts` `PxArt` reads a game's `index.json` (`new PxArt('/art/<g>/px', index)`;
  `href(id, seat)` picks the seat file), `fitScale` and `crispAt` hold the whole-pixel rules, and
  `games/PixelSprite.svelte` draws a sprite: `scale`, `fit` or `box` as an image, or `at` on an SVG
  board that called `setBoardPx`. Never build a sprite's path or scale by hand.

## Rules

1. **One pixel size per scene.** Pieces, buildings, glades and the backdrop share one density
   (no mixels: never scale one sprite 1.5× next to another at 1×). Display at whole multiples
   with `image-rendering: pixelated` (the `pixelated` utility); on small screens zoom the whole
   board (`ZoomPane`), never one sprite.
2. **Sizes (Briarwood's, the reference):** a character about 40 px tall (44×48 canvas), a
   building about 50 px, a clearing 70 px radius, a suit icon 13–15 px, a card 64×90 with a
   30 px art window, a portrait 26 px tall (a figure's head).
   **Every game draws at this density**, whatever its board size: a piece or a tile's icon
   40–56 px, a board cell (a lot, a tile, a space) 96–160 px (Marchwall 160 a tile, Quayside 96
   a lot). Never lower the density so a big board fits a screen at 1×; draw it at full density,
   let it show smoothed when fitted (`crispAt`), and give the board zoom and pan so the pixels
   show crisp. A look test below this density isn't worth showing: Quayside's first round at 48
   px a lot was turned down for it.
3. **Ramps, not colours.** Every surface is a ramp of 6–9 steps; a sprite uses a few ramps
   (aim for at most ~24 colours). Light comes from the upper left: a lit rim on top-left edges,
   core shadow and a cast shadow on the ground at the lower right.
4. **Outlines are selective:** a dark outline in the sprite's own hue (never pure black),
   lighter on the lit side; inner lines only where two parts meet (arm over body).
5. **Seat colour is a palette swap.** Anything that shows ownership (a tunic, a roof, a pennant)
   uses the neutral `cloth` ramp; `make.py` renders it once per `--seat-N` as
   `<id>.seat-N.png`. Nothing else in a sprite may be close to a seat colour.
6. **Read at a glance.** A silhouette must say what it is at 1×: check the 1× contact sheet,
   not only the zoom. Faces get eyes with a glint; weapons and tools read as their shape.
7. **Dither sparingly:** ordered (Bayer) dither for gradients on big surfaces, none on small
   sprites' edges. No orphan pixels (`render` removes them).
8. **Text is never in the art.** Names, numbers and card text are HTML over the art, so they stay
   sharp and translatable; the art leaves room for them (a card's name bar, a glade's badge).
9. **Fonts:** Pixelify Sans (`font-pixel`, OFL) for names and headings on tables only.
   **Numbers are never in the pixel font** (its 1 and 7 look alike): they use the `num` utility
   (Inter, heavy, tabular figures).
10. **Each game's setting fills free space** (woods for Briarwood): the board's art runs to the
    edges of the stage, no flat colour around it.

## A painted board

A board can be one painted scene with the pieces stood on it (Briarwood's standard map:
`art/briarwood/px/map.py`, drawn from the same `maps/*.json` the game uses).

- **One layout file, read by both sides.** `web/src/lib/games/<g>/board/px-layout.json` says
  where things stand in a clearing (slot pads, warriors, tokens, the suit plaque) in art pixels.
  The painter paints the pads there; the table stands pieces there. Change it, rebuild the map.
- **The scene's transform** (`index.json` → `transform`) maps a map point to its pixel, so the
  table moves its clearings onto the painted ones (`board/px.ts` `pxBoard`). Board units stay as
  everywhere else; one art pixel is `R / rPx` units.
- **The surround is a seamless tile** (`tile.py`: what crosses an edge is painted again on the
  other side; only common colours, so the repeat doesn't show), filled out to the stage's edges,
  one per map in its own season (`woods-tile-<map>`).
- **Each map has its setting** (`map.py` `SEASONS`): ramps swapped over the woods and a mix of
  trees (the Frost snowy, the Mountain rocky with crags, the Lake round one body of water).
- **Suits dealt each game** (Lake, Mountain, Frost) are not painted: `transform.suits` is false and
  the table draws the ring (`--bw-ring-<suit>`, the painter's colours) and the plaque sprite.
- **What changes in play is a sprite on the scene**, never painted in: rubble on a closed path
  (at the path's painted midpoint, `transform.mids`), the Pass tower, the ferry, the Burrow under
  the map with its tunnels.
- **Pieces:** every piece is a sprite in its seat's colours (`Piece.svelte`: a board name mapped
  to its sprite id, then `PixelSprite at`). The board calls `setBoardPx({ unit, crisp })`: sprites
  are drawn at the scene's pixel size, and below one screen pixel per art pixel (`crispAt`) the
  whole scene is smoothed instead of dropping pixels.

## A tile game: tiles in 3/4 view

Marchwall's board is laid tile by tile, so each tile is its own pair of sprites (`art/marchwall/px/`,
per layout per turn: `tile-<layout>-<rot>` the ground and `tile-<layout>-<rot>-up` what stands on
it, 24 × 4 × 2).

- **The view.** The ground is seen from above; what stands on it (walls, houses, the priory) shows
  its south front and rises over the tile to the north. A sprite is `TILE` (160) wide and 1.5 ×
  that tall: the ground square at the bottom, half a tile of room above. The table lays the ground
  square on its 100-unit cell and draws tiles north to south (`TileArt.svelte`, `px.ts` `UNIT`).
- **Two layers, so the lines between tiles show.** Players count tiles, so a thin dark line parts
  them. It goes on the ground and under what stands: the board draws every ground, then the lines
  (and the newest tile's ring in its placer's colour), then every standing layer north to south.
  A line drawn over finished sprites would cut through walls that rise into the tile behind.
- **Drawn per turn, not rotated.** The shapes (`shapes.json`, from `geometry.py`) are turned first,
  then the buildings are drawn upright facing south, so a turned tile never shows a roof sideways.
- **Edges join without a seam.** Ground texture is periodic noise with the tile's own period, so any
  two tiles' textures meet; roads meet the middle of an edge square on; walls start at the corners;
  nothing that stands crosses a side edge. The seam-check board is `/design?s=art-marchwall`.
- **One scene per tile.** Everything standing is added with the y of its base and painted back to
  front on its own canvas, outlined, then cast its shadow (down and right) before it goes over the
  ground.
- **Where pieces stand is picked from the drawing** (`stands.py` → `stands.json`), per turn, not
  from the flat shapes: what stands hides different ground at each turn. A knight stands in the
  middle of the town (the houses leave it a lane), a herder on field nothing hides (never on a wall),
  a traveller on the open road, a monk at the church door, cloister or churchyard (the one farthest
  from the road's spot). Spots are 24 units apart where the ground allows, never under 18 (58 px at
  the zoom followers are sent at). Near a tile's south edge is avoided: a neighbour may rise over it.
- **Ownership pops.** Followers are about 40 px tall (like Briarwood's pieces), in a more saturated
  seat ramp with a second dark outline (`publish.py` `render_seated(chroma=…)`, `ink_ring`), and
  the table draws a ring in the seat's colour under each.
- **The surround** is a seamless `countryside` tile, darker than the board, repeated to every edge.

## Reviewing an asset

- Build it, then make a contact sheet at 1× and 6× (`sheet.py`) on the colour it will sit on.
- Check: the silhouette at 1×, the light direction, the outline, the seat swap (render two seat
  colours side by side), no colour near a seat colour where it isn't ownership.
- Previews for the user are artifact pages, beside the reference images, never a local path.

## Effects

Moments (a battle, a building, points) play as pixel effects over the art: `docs/fx.md`. Their
material colours live in `web/src/lib/fx/palettes.ts`, taken from this kit's ramps
(`art/pixel/color.py`); a new material is added in both.
