# Art direction (M16): painted, generated assets

Every table's art is **painted by an image generator** from prompts we keep in the repo. Code only
cleans the paintings, fits them to the game's geometry and composes them by rule. The look is a
hand-painted storybook diorama: warm palette, dark brown ink outlines, light from the top left,
seen from about 45° above (Marchwall's concept sheet is the reference).

Marchwall is the first game on the generated kit (signed off 2026-12-14). Briarwood and Quayside
still show their earlier images (last section below) until their own passes. Every other game's
refit starts on the kit.

## Who paints what (the lessons, in order of cost)

1. **The generator paints every visible object whole, including the ones that bend or join.**
   Claude can't build a good-looking object out of parts. Three rounds of Marchwall walls failed:
   - a 3D sweep wrapped in painted strips;
   - towers pasted over the joins;
   - gatehouses pasted over cuts in the wall.

   What worked was the generator painting each wall already bent, with its towers and gate.

   Code composes placement, ground textures and shadows, and nothing that should look like one
   built thing.

2. **Anything that must fit the game's geometry gets a guide.** Examples are a wall along a tile
   edge, a road, a river, a bridge, or a building on a lot.
   - A guide is grey blocks on magenta, drawn from the game's own shape data, in the board's own
     projection, at the size the tile needs.
   - The generator repaints the guide, keeping every block's place, size and curve. The clean step
     cuts each piece where its guide drew it.
   - It reports any piece more than 8% off its guide, for regenerating rather than stretching.
     Marchwall's 12 walls came back within 3%.
3. **Count the distinct shapes before prompting.** Measure every layout in every turn. Marchwall's
   96 tiles need only 12 distinct walls (3 curves × 4 turns), and only one of those curves ever
   carries a gate. A small set is cheap to paint and to review.
4. **Write the rules into the prompt as plain conditions,** not drawing instructions. For example:
   - a tower on each end, because every end is a tile corner where the next tile's wall meets
     this one;
   - one tower in the middle;
   - a gate only where a road crosses the wall, in place of the middle tower.
5. **Sizes in the prompt are relative to one named unit** ("one tower width"), with every length,
   bow and height given in it, and the same numbers drawn in the guide.

## Prompts and sheets

- **Prompts:**
  - Every prompt lives in the game's `art/kit/BRIEF.md` and is given to the user as a copy-paste
    block, never in a table.
  - Prompts share one master text: the style, the camera, the light, flat magenta `#FF00FF`, and
    no ground, cast shadow, text or smoke.
  - Each prompt then gives its own items, left to right, well apart.
- **Style reference:** attach the first good sheet to later prompts as a style reference.
- **Pilot first:** a pilot of 4–6 sheets (a building, a tree, a figure, two ground textures)
  settles the style before the rest is generated.
- **Ownership colour:** the figure is painted in flat neutral grey cloth, and code tints that cloth
  to each `--seat-N` (`followers_marchwall.py`). Nothing else may be near a seat colour.
- **Unused items:** an item painted but never used is named `None` in its sheet's list, so it isn't
  saved. A sheet with no used item is deleted, along with its prompt.

## Composing by rule

- **Placement:**
  - Everything is placed by a rule that runs over every layout and turn, never by hand.
  - The rules Marchwall needed: houses fill the town, big ones first, kept off walls and streets.
    Nothing stands in a tower or a gate. A street through each gate stays clear. Trees and meadow
    details go on open grass. Everything stands wholly inside its tile. Back-to-front order goes by
    each thing's foot.
  - Painted structures carry a per-pixel depth map from their guide, so a house stands correctly
    behind or in front of a curved wall.
- **A tile is the same at every size:**
  - Placement is decided on a fixed grid in tile units, with its own random stream (the ground's
    noise draws as many numbers as it has pixels).
  - The game's files are composed once at the largest size, and the smaller one is that image
    shrunk.
  - Zooming in must never change what stands where; Marchwall's first build did.
- **Build in parallel:** one process per tile, and one per sheet when cleaning. Marchwall's 96
  tiles in four sizes build in 1 min 40 s on 24 cores; the clean step takes 9 s.

## General rules (every game, whatever its art)

1. **Text is never in the art.** Names, numbers and card text are HTML over the art.
2. **Numbers use `num`** (Inter, heavy, tabular figures), never a display font whose 1 and 7 look
   alike.
3. **Each game's setting fills free space** (countryside round Marchwall's board, woods round
   Briarwood's): no flat colour round the board.
4. **Density:** draw at full detail and let the board scale it down. Give the board zoom and pan,
   and keep the art sharp at the largest zoom (Marchwall: a 1024 px tile, 512 px at normal zoom).
5. **Readable at a glance:** a silhouette must say what it is at the board's normal zoom. Pieces
   stand out from the ground: Marchwall's followers sit on a seat-coloured ring.

## Where it lives

- `art/kit/`:
  - `kit.py`, the shared cleaning (`key` the magenta and its pink fringe, `cut` a row of objects
    with their foot points, `resize` premultiplied, `seamless` textures);
  - `<game>.py`, a game's sheets and its clean step;
  - `compose_<game>.py`, the composer;
  - `guides.py`, the guides (Marchwall's walls). When a second game needs guides, move the
    drawing primitives (`Sheet`, boxes, towers) into a shared module and keep only the game's
    shapes per game.
- `art/kit/src/<game>/` holds the sheets, `clean/<game>/` the cleaned assets with `kit.json`, and
  `guides/` the guides, `walls.json` and the depth maps.
- `just art-<game>` runs guides, clean, tints and compose into `web/static/art/<game>/`.
- `art/kit/README.md` has Marchwall's full pipeline.

## A tile game: tiles in 3/4 view

Each layout in each turn is two images (`/art/marchwall/tiles/tile-<layout>-<rot>[-up][@2x].webp`):

- the ground, which covers the 100-unit cell exactly;
- the up layer, which reaches half a tile north and 7 units west, east and south, for the corner
  towers.

The board draws all grounds, then the seams, then the up layers north to south (`TileArt.svelte`,
`OVER`). A wall that ends on a tile corner ends in a tower centred on the corner, so the
neighbour's identical tower covers the join.

## Reviewing art

- Previews for the user are artifact pages, beside the reference images, never a local path.
- **Show:**
  - the sheets as cleaned;
  - every layout in all four turns, framed as the board frames them;
  - a zoomed-in shot of the real table, where tiles meet.
- **Check:**
  - joins between neighbouring tiles;
  - depth (in front of or behind walls);
  - nothing straddling a wall;
  - seat colours side by side;
  - that the 1× and 2× files match.

## Effects

Moments (a battle, a building, points) play as effects over the art: `docs/fx.md`. Their material
colours live in `web/src/lib/fx/palettes.ts`.

## Briarwood's and Quayside's current art

Both tables still show the images committed in `web/static/art/<game>/svg/`. The code that drew
them (`art/pixel`, `art/briarwood/px`, `art/quayside/px`, `art/assets`) was removed on 2026-12-14,
so they can't be rebuilt; both games get new art from the generated kit (`docs/refit.md`). Until
then:

- **On the web:**
  - `games/pixel.ts` `PxArt` reads a folder's `index.json`, and `href(id, seat)` picks the seat file.
  - `fitScale` and `crispAt` hold the whole-pixel rules.
  - `games/PixelSprite.svelte` draws a sprite (`scale`, `fit`, `box`, or `at` on a board that
    called `setBoardPx`).
- **Briarwood's board:**
  - The glade layout is `board/px-layout.json`.
  - The scene's `transform` maps map points to pixels (`board/px.ts`).
  - Suits dealt each game are drawn by the table, not painted.
  - What changes in play (rubble, the tower, the ferry, the Burrow) is a sprite on the scene.
