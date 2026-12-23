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
  - Every prompt lives in the game's template `art/kit/prompts/<game>.md` and is given to the
    user as a copy-paste block, never in a table. `just art-brief <game> <skin>` writes the
    ready-to-paste brief for one skin (`art/kit/brief/<game>-<skin>.md`).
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

## A set worth buying

A paid set must be its own place at playing size and play as well as the free one. The gates, the order
of work and what to change in each game are in **`docs/art-sets.md`**; `just art-judge <game>` measures the
colours. A set's colours can be changed after painting, per part, in `kit.GRADE`.

## Skins: the same sheets in another style

A skin is one whole art set and a table theme, for the room (everyone at the table sees it).

- **Prompts:** the template leaves the style as `<<object>>`, `<<wall>>` and `<<texture>>`;
  `STYLES` in `art/kit/brief.py` fills them per skin. Everything else is shared: the items, their
  order and count, the camera, the light, the magenta ground and the grey follower cloth, so the
  clean and compose steps cut and place a new skin's sheets exactly as the default's.
- **Building:** every kit script takes `--skin <id>` (`kit.paths`): sheets in
  `art/kit/src/<game>/<skin>/`, game files in `web/static/art/<game>/<skin>/`. `just art-<game>
<skin>` builds one. Guides are shared: shapes don't depend on style. A style that keys badly
  gets its own thresholds in `kit.SKIN_TUNING`, never a fork of the scripts.
- **One object where tiles meet:** every wall ends on a tile corner, where the next tile's wall
  ends too. Two paintings of one tower never match, however well placed, so a wall is painted
  with no towers on its ends (cut square at the corner) and one corner tower (sheet 22) is
  painted on its own. The composer stamps that same picture over every wall end, so tiles
  meeting at a corner draw the same pixels there. Anything else that two tiles would share
  follows the same rule. Check the corners on a played board (joined towns, every skin).
- **Publishing and caching:** built sets are never committed. `just art-publish <game>/<set>`
  uploads one to the art bucket under its content hash and pins it in
  `web/src/lib/skins/art-sets.json`; commit that file (docs/deploy.md, "Painted art"). A deployed
  site loads `<ART_ORIGIN>/<game>/<set>/<hash>/…`, which browsers keep for good; the dev server
  loads `web/static/art/<game>/<set>/` with a `?v=` of its local hash. New art builds its URLs
  from `artRoot` plus `artVersion` (`skins/art.ts`), which handle both.
  Thicker painted walls also need `wall_thick` (tile units), so houses and trees keep clear of
  the wall as painted, not as guided; and painted wall pixels past the guide take the nearest
  guide pixel's depth, so what stands behind them stays hidden.
- **The clean step looks 300 px past each guide box,** so a wall painted larger than its guide
  keeps its end towers; it reports how far off each wall is.
- **A premium skin changes what things are, not only their style** (Steampunk): the template
  marks each sheet's subject, and the walls' material, tower and gate wording, as
  `[[key|default]]` slots, and `SUBJECTS[game][skin]` in `brief.py` fills them (`sheet-NN-name/key`
  for one sheet, `key` for all). Rules: the same item count and order, about the same size and
  footprint, the grey follower cloth (and no other grey: steel the seat colour shouldn't take is
  brass or dark), and only _solid_ effects: steam is opaque ink-outlined curls, never see-through
  wisps, which keep a magenta fringe. Taller or showier art is evened out in `kit.SKIN_TUNING`, not
  by repainting: `house_gap` (town spacing), `apple_tree_share` (a showpiece tree used less) and
  `<texture>_gain` (a dark ground lightened). Unpainted sheets get `kit.PLACEHOLDER` stand-ins
  (another skin's asset, tinted, marked `placeholder` in `kit.json`) until the sheet arrives.
- **A premium skin's theme carries props** (Brass: the pipe on the turn bar, gauges on seat
  panels, rulebook brackets), painted on their own sheet (`prompts/ui.md`, `brief.py ui <skin>`,
  sheet 40) and cut by `just art-ui <skin>` into `web/static/art/ui/<skin>/`. Props belong to the
  theme, so any game whose skin names it gets them. Until the sheet is painted the theme draws
  them in CSS (`BRASS_ART_READY` in `design/themes.ts`). Art that reaches past the pipe (the
  elbows bending down) sets `--deco-bar-box`, the bar's taller box; the pipe keeps `--deco-bar-h`.
- **Pilot per skin:** the same pilot sheets as a new game, signed off on a preview board before the
  rest is painted. Check readability at board zoom: a style may never hide roads, walls or seats.
- **In the catalog** (`web/src/lib/skins/catalog.ts`): a room slot `style` whose skins name their
  `art` (the folder) and `theme` (`design/themes.ts`). The table reads both from `GameTable`
  (`watch.art`, `watch.theme`) and loads pictures through `useArt` (`skins/art.ts`), so only the
  shown set is fetched. Each set has a `preview.webp`, the picker's and store's swatch.
- **Before launch every skin is open to everyone** (`everySkinOpen` in `web/src/lib/skins/resolve.ts`): the lobby and Settings offer every style. Set it to false when sales open.
- **Reviewing a paid style locally:** in dev, `/room?practice=1&game=<g>&skin=<skin id>` shows it as if owned (add `&bot=1` and `#play150` in `shots.ts` for a played board).
- **Who sees what:** the table's creator dresses it. A player may see it in another style they
  own or that is free, in Settings ("Table style"): kept in this browser, never sent.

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
- `art/kit/src/<game>/<skin>/` holds the sheets, `clean/<game>/<skin>/` the cleaned assets with
  `kit.json`, and `guides/` the guides, `walls.json` and the depth maps (shared by every skin).
- `art/kit/prompts/<game>.md` is the prompt template, `brief.py` its styles.
- `just art-<game> <skin>` runs guides, clean, tints and compose into
  `web/static/art/<game>/<skin>/` (the default skin is `storybook`). The build is repeatable: two
  runs give the same files. `just art-publish <game>/<skin>` then ships it.
- `art/kit/README.md` has Marchwall's full pipeline.

## A tile game: tiles in 3/4 view

Each layout in each turn is two images (`/art/marchwall/tiles/tile-<layout>-<rot>[-up][@2x].webp`):

- the ground, which covers the 100-unit cell exactly;
- the up layer, which reaches half a tile north and 7 units west, east and south, for the corner
  towers.

The board draws all grounds, then the seams, then the up layers north to south (`TileArt.svelte`,
`OVER`). A wall that ends on a tile corner ends in a tower centred on the corner, so the
neighbour's identical tower covers the join.

## A random island: parts placed at runtime (Emberholm)

Emberholm's island is shuffled every game, so nothing is prebuilt per layout: the board places
painted parts from `maps/*.json` (hexes, corners, sides, coast, landings). Signed off after three
rounds; the rules the user held it to:

1. **Ownership at a glance.** Settlements, cities and roads are painted in plain grey all over and
   tinted _whole_ to the seat colour, with a dark outline. Never tint only a roof or a banner:
   shared white walls hide who owns what.
2. **Quiet tiles.** No painted rim or bevel: terrain runs to the hex edge (guide hexes are flat
   grey) and a thin dark outline is drawn between hexes. Standing things on a tile stay small and
   clear of corners and side middles, where pieces go, and leave the centre for the number token.
3. **Pieces never overlap.** A road covers about 60% of its side, centred, so each corner keeps a
   gap for its building.
4. **One shoreline.** The painted shore strip is wrapped round the whole island as one band
   (sampled by distance from the coast and angle round the island), never one piece per side.
   Where the land is only known in play (Tidewild's pools and mist), the same strip is wrapped
   round one hex as a halo that fades to clear, and laid under every land hex.
5. **Harbours** are two piers of equal length from the side's two corners to a badge set straight
   out from the side's middle. A 3:1 badge shows "3:1"; a 2:1 badge shows the resource card's
   subject cut into a round medallion, ringed in the resource's colour, with a "2:1" tag.

Sheets: `art/kit/prompts/emberholm.md` (land on hex guides from `guides_hex.py`, pieces, road
bar and token, sea, shore strip, harbour pier and badge, resource and development cards, the left
rail panel; Ashfleet's guards, city works, fleet, die faces and cards; Tidewild's vein and mist
tiles, ship, corsair, kin, loom, keeps and the works' five stages). Clean step:
`art/kit/emberholm.py`.

6. **Spots show their state in the picture.** A goal spot's painting changes with the game (a keep
   fallen, kin gone home, the works at its highest stage), with a count beside it where it keeps
   one. Never fade a spot to show it's unused: faded art vanishes on a busy tile.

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

## Motion

Moments (a battle, a building, points) are told by the Director over the art: `docs/motion.md`.

## Briarwood's painted base game

The base game (standard and frost boards, the four base factions, items, suits, cards) is on the
kit (2026-12-17); see `art/kit/README.md`. The board reshapes to the screen, so its parts are
painted and placed at runtime: seamless ground, path and water tiles as SVG patterns, painted
clearings with the slot pads baked where `px-layout.json` stands buildings, and scenery. Suit rings
are drawn by the table over the clearings (suits are dealt each game), so no colour list has to
match the painted art. The expansions (Riverfolk and Underworld) are still the baked SVG sprites.

## Quayside's painted town

Quayside is on the kit (2026-12-17), a Dutch canal town; see `art/kit/README.md` and "What
Quayside's painted pass added" in `docs/refit.md`. The town re-lays itself to the screen, so its
parts are painted and placed at runtime: seamless cobble, lot, lawn, brick, quay-wall and canal
textures as SVG patterns, twelve square shop tiles (symbol on a colour field, grey frame tinted
per seat), the claim post, a number plate and props.

How the town is put together (`town.ts`, `townScenery.ts`, `PaintedTown.svelte`), so its parts
meet in one scene:

- each quarter, the town square and the park is one raised block: a kerbed top, a brick face and
  one soft shadow on the lane, light from the top left;
- lots are sandstone pavers whose paving lines up with their block, one repeat per lot; gardens
  are lawn that runs on between neighbouring garden cells;
- every prop has one size per kind (`SCALE`) and stands on a contact shadow; props only stand
  where they hide no lot (their own garden, a lane, the quay, the water);
- lindens line the lanes between blocks, a lamp stands at each block corner, boats moor against
  the quay wall so they show above the bottom bar.
