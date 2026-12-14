# The art kit

Painted assets generated as sheets by an image generator (prompts in `BRIEF.md`), then cleaned,
cut and composed by code into game art. Marchwall is the first game on it; Briarwood's map is next.

## Steps

1. **Sheets** go in `src/<game>/sheet-NN-<name>.(png|jpeg)`: items in a row on flat magenta, or a
   square texture. `BRIEF.md` has the prompt for each, all in one camera: 45° down, turned ~20°
   right, light from the top left, dark brown ink.
2. **Clean** (`marchwall.py clean`): `kit.py` keys out the magenta and any purple painted shadow,
   unmixes the pink fringe, cuts each sheet into its items left to right (`SHEETS` names them),
   finds each item's foot point, and makes textures seamless. Writes `clean/<game>/<id>.png` and
   `kit.json` (size, foot). Items painted but unused are named `None` and not saved; files of
   assets no longer named are removed.
3. **Followers** (`followers_marchwall.py`): the grey cloth takes each seat colour, read from
   `--seat-N` in `web/src/app.css`.
4. **Compose** (`compose_marchwall.py --web`): every layout in every turn, from the engine's tile
   shapes (`web/src/lib/games/marchwall/shapes.json`).
   - Ground: grass, paving in towns, roads mapped along their centre lines, a cobbled village square.
     Shadows are laid on it.
   - Walls (sheets 28–33): each tile's whole wall is painted already bent, and pasted as one
     piece. Only 12 walls occur over all layouts and turns: a shallow cap along one side, a deep
     cap with a gate where its road ends, and a gently bowed diagonal from corner to corner, in
     each turn. `guides.py` draws each one, bent and at its tile size, as grey blocks on magenta
     (`guides/<sheet>-guide.png`). The generator repaints them (the prompts are in `BRIEF.md`).
     The clean step cuts each painted wall where its guide drew it and fits it to the guide's box.
     It reports any wall more than 8% off, to be regenerated rather than stretched.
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
