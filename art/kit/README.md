# The art kit

Painted assets generated as sheets by an image generator (prompts: `prompts/<game>.md`, one brief per skin from `brief.py`), then cleaned,
cut and composed by code into game art. Marchwall, Emberholm, Briarwood and Quayside are on it.

## Steps

1. **Sheets** go in `src/<game>/<skin>/sheet-NN-<name>.(png|jpeg)`: items in a row on flat magenta, or a
   square texture. `brief/<game>-<skin>.md` has the prompt for each (`just art-brief marchwall <skin>`),
   all in one camera: 45° down, turned ~20° right, light from the top left; only the style differs
   per skin. Every script takes `--skin <id>` (default `storybook`), and `just art-marchwall <skin>`
   builds one skin into `web/static/art/marchwall/<skin>/`.
   A skin may also change what each item is (`SUBJECTS` in `brief.py`, filling the template's
   `[[key|default]]` slots). Interface props for a skin's theme are their own sheet,
   `src/ui/<skin>/sheet-40-ui-props.*` (`brief.py ui <skin>`), cut by `ui_props.py` (`just art-ui
   <skin>`) into `web/static/art/ui/<skin>/`.
2. **Clean** (`marchwall.py clean`): `kit.py` keys out the magenta and any purple painted shadow,
   unmixes the pink fringe, cuts each sheet into its items left to right (`SHEETS` names them),
   finds each item's foot point, and makes textures seamless. Writes `clean/<game>/<skin>/<id>.png` and
   `kit.json` (size, foot). Items painted but unused are named `None` and not saved; files of
   assets no longer named are removed. A skin in `kit.PLACEHOLDER` gets every asset it still lacks from
   another skin, tinted and marked `placeholder`, so it builds before all its sheets are painted.
3. **Followers** (`followers_marchwall.py`): the grey cloth takes each seat colour, read from
   `--seat-N` in `web/src/app.css`.
4. **Compose** (`compose_marchwall.py --web`): every layout in every turn, plus `preview.webp` (one
   tile standing, the skin's swatch in the look picker and store), from the engine's tile
   shapes (`web/src/lib/games/marchwall/shapes.json`).
   - Ground: grass, paving in towns, roads mapped along their centre lines, a cobbled village square.
     Shadows are laid on it.
   - Walls (sheets 28–33): each tile's whole wall is painted already bent, and pasted as one
     piece. Only 12 walls occur over all layouts and turns: a shallow cap along one side, a deep
     cap with a gate where its road ends, and a gently bowed diagonal from corner to corner, in
     each turn. `guides.py` draws each one, bent and at its tile size, as grey blocks on magenta
     (`guides/<sheet>-guide.png`). The generator repaints them (the prompts are in the brief).
     A wall has no towers on its ends: it stops square at the tile corner, and the composer stamps
     the one painted corner tower (sheet 22) over every wall end, so tiles meeting at a corner draw
     the same tower there. The clean step cuts each painted wall where its guide drew it and fits
     it to the guide's box. It reports any wall more than 8% off, to be regenerated rather than
     stretched.
     - The composer finds a tile's wall by `wall_key` (its ends and middle), pastes it at its box,
       and sorts houses and trees against it per pixel by its guide's depth map
       (`guides/<wall>-depth.npy`).
     - Rules: a tower on each end (always a tile corner, where the next tile's wall meets it and
       the two towers coincide), and one in the middle; a gate only where a road crosses a wall,
       in place of the middle tower. Nothing stands in a tower or gate, nor on the street through
       the gate.
     - The up layer reaches 7 units past the tile's west, east and south sides for the corner
       towers (`UP_LEFT`/`UP_RIGHT`/`UP_BOTTOM`; `OVER` in `TileArt.svelte`).
   - The banner tower (shield towns): sheet 21 as painted; its thin flag pole is widened
     (`POLES`) so it survives being shrunk to the board.
   - Sprites are drawn back to front by where they stand down the tile; only walls sort per pixel.
   - A tile is the same at every size. Placement is decided on a fixed grid in tile units
     (`PLACE_K`, `place_masks`), with its own random stream. The game's 1024 px file is composed
     once, and its 512 px file is that image shrunk.
   - Tiles build in parallel and sheets clean in parallel, one process per job, leaving two cores free (`kit.workers`). A full
     `just art-marchwall` takes about 1 min 40 s on 24 cores.
   - Sprites: houses (filling the town in two sizes, then a few stalls and carts), cottages and a
     well in villages, the priory, the shield, trees and meadow details. Rules: each stands wholly
     inside its tile and clear of every wall. Placement is seeded by layout and turn, so a rebuild
     is the same.

`just art-marchwall` runs the guides and all three steps. Output: `web/static/art/marchwall/{tiles,followers}/` and
`countryside.webp`.

## Adding an asset

Add its sheet, name its items in `SHEETS`, give it a width in tile units in the composer's
`WIDTH`, and place it by a rule (never by hand), so every layout and turn gets it.

## Briarwood (2026-12-17)

The woods re-lay themselves to the screen, so nothing is painted per map. The kit paints parts
and the table places them (`board/PaintedWoods.svelte`, `woods.ts`, `woodsArt.ts`):

- Seamless tiles: ground (summer, winter), path, water (sheets 01 to 04).
- Three clearings, one per slot count, repainted from a guide (`guides_glade.py`) so each pad sits
  where `board/px-layout.json` stands a building (sheet 05). Clean cuts them at the guide's discs
  and reports any painted more than 8% off.
- Scenery (sheet 06), pieces tinted to the seat from grey (sheets 07 to 10), item icons, suit
  badges, faction portraits, card views and emblems (sheets 11 to 15), the board's marks (a ruler's banner and the warrior count tinted to the seat, the number plate, the timber count; sheet 16) and the mouse badge repainted on a yellow field (sheet 17, replacing sheet 12's).

`just art-briarwood [skin]` guides, cleans and composes, and writes `pilot.webp` (the standard map
drawn from the parts, for the look sign-off). `compose_briarwood.py` sizes each part in art
pixels (`PIECES`, `PLAIN`); small icons keep the size the old sprites took in their layouts.
Sheets 18 to 24 are the Riverfolk and Underworld: their warriors, buildings, tokens and portraits,
the mountain's ground and stone path, and the willow, pine and crag; the lake reuses the water tile.
Publish with `just art-publish briarwood/storybook`.

## Quayside (2026-12-17)

`just art-quayside` cleans sheets 01-17 (`quayside.py`) and composes them (`compose_quayside.py`)
into `web/static/art/quayside/storybook/`: seamless textures (cobble, canal, quay, lot, lawn,
brickwall, quaywall), the twelve shop tiles in a neutral and eight seat versions (only the grey
frame is tinted), the claim post (tinted whole), the number plate and the props, plus `kit.json`
(sizes at 1x, `art_px` web pixels per art pixel) and `pilot.webp`. The town is placed at runtime
(`web/src/lib/games/quayside/town.ts`, `PaintedTown.svelte`).
