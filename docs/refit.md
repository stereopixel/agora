# Refitting a game to the M16 standard

Briarwood was rebuilt first, because players criticised its table most. This is what that taught us,
written as a playbook so the other tables (Taproom, Marchwall, Emberholm, Quayside, Dustreach,
Driftwake, Hearts, then the site itself) can be remade in one pass. The rules themselves live in:

| Standard         | Doc                       | Shared code                                                                                                 |
| ---------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Table and UI     | `table-quality.md` §20–27 | `design/table/` (`SeatPanel`, `TurnBar`, `PhaseTrack`, `panel.ts`), `design/FlipCard`, `design/Sheet`       |
| Art              | `art-direction.md`        | `art/kit/` (generated sheets: `kit.py`, `<game>.py`, `compose_<game>.py`, `guides.py`, `prompts/<game>.md`) |
| Effects and dice | `fx.md`                   | `lib/fx/` (`FxPlayer`, `FxLayer`, `DiceRoll`, the `FX` registry)                                            |
| Sound            | `audio.md`                | `lib/audio/` (`sfx`, `cue.ts` `voiceOf`/`outcomeCue`, `beds`), `web/scripts/sfx/`                           |

## What players complained about, and the rule that answers it

| Complaint (Briarwood, before)                          | Rule now                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grey text on dark brown, unreadable                    | Every surface comes with its ink (`plate`/`paper`, `paper-ink`); `contrast.test.ts` checks each pair at 4.5:1 in both themes. Never put `ink-*` on a fixed-colour tile.   |
| The other players' panels were tiny with room to spare | `SeatPanel compact` in a rail that grows to its column; three opponents and the log fit 1440×900 without scrolling.                                                       |
| Faction cards crammed with text                        | Two faces (`FlipCard`): Play (abilities, the turn step by step, tracks) and Learn (pieces, setup, how it plays). Sticky title and tabs, "More below" while there is more. |
| Low-quality map and models                             | Painted, generated assets composed by rule on the game's own shapes; pieces stand out on seat-coloured rings.                                                             |
| Not clear what to do in each phase                     | `TurnBar` + `PhaseTrack` under the board: phases, the current phase's numbered steps, what to do in large type, every answer in the same bar.                             |
| "I can't tell 7 from 1"                                | Numbers are never in the pixel font: `num` (Inter, heavy, tabular). The pixel font is for names and headings only.                                                        |
| Cards with no art; a card that looked cut off          | Every card has an art window (a crop of the game's scene plus an emblem); scrolling surfaces say so.                                                                      |
| Synthesised beeps                                      | CC0 recordings built by recipe, 2–4 takes of anything repeated, sounds timed to effects.                                                                                  |

## How the work ran (keep this order)

1. **Record behaviour first** (`bun scripts/behaviour.ts record`). After the refit, `compare` must
   show only the differences you meant. Take screenshots of the old table for the review page.
2. **Pilot sheets before building.** Write the prompt template (`art/kit/prompts/<game>.md`, styles in `brief.py`). Give the user 4–6 pilot
   prompts inline: a building, a tree, a figure in neutral grey cloth, and two ground textures.
   Clean what comes back and compose 2–3 real tiles or regions. Publish them as an artifact page
   next to the references, and get sign-off on style and camera before the rest is painted.
3. **Layout mockup with the real data shapes**, signed off before any Svelte is written. Expect
   corrections on density (shorter panels, smaller cards) and on fonts.
4. **Build in stages**, each with its own review page: tokens and kit, the table layout, the painted
   board and sprites, then effects, then sound. Each review page says what is verified and what
   isn't.
5. **Delete the old path when the new one covers everything.** Briarwood kept its Blender renders,
   old terrain and SVG fallbacks long after the painted map covered every board; the review found
   ~600 lines that could never run. A fallback that can't be reached is dead code: remove it in
   the same refit.
6. **Finish with the checks** in "Done means" below.

## Art

The full rules are in `art-direction.md`. In short:

- **The generator paints; code fits and places.** Never build a structure (a wall, a gate, a
  bridge, a building) out of parts in code. Marchwall's walls took three rejected rounds that way,
  and one generated round with guides.
- **Measure, then guide:**
  - Enumerate the distinct shapes the game needs from its own shape data, over every layout and
    turn.
  - Draw a guide for each (grey on magenta, in the board's projection, at its tile size).
  - Prompt with the rules as conditions: where towers go, when a gate is needed, sizes in one
    named unit.
  - The clean step cuts at the guide's box and flags anything more than 8% off.
- **Pieces:** paint them in neutral grey cloth, and tint per `--seat-N` in code.
- **Placement:**
  - Place everything by rule over all layouts and turns.
  - Decide placement on a fixed grid with its own random stream, and compose once at the largest
    size, so a tile never changes with zoom.
  - Build in parallel.
- **Delete as you go:** retire unused sheets and items (named `None`), with their prompts. The
  clean step removes assets no longer named.

## Moving every game to generated art

Each game's refit follows "How the work ran" with the art steps above. In order:

1. **Taproom, Emberholm, Dustreach, Driftwake, Hearts:**
   - Brief the setting and list the assets: board or table surface, pieces per seat in grey
     cloth, buildings and tokens, cards' art windows, and the surround that fills free space.
   - Enumerate any geometry-bound pieces (hex edges, roads, rivers, card frames) and guide them.
2. **Quayside:** done, a Dutch canal town (see "What Quayside's painted pass added"). Shops stay
   square tiles with one symbol each and the number needed to complete; same-owner neighbours get
   an outline round the whole group.
3. **Briarwood:**
   - Its map must re-lay itself to the screen size, so it can't be one painted scene. Paint the
     parts instead, then place them from `maps/*.json` at any layout:
     - a seamless woodland ground per season;
     - clearings (one per size, guided round their slot pads);
     - path pieces guided to the lengths and bends the maps use;
     - river and lake pieces, buildings, tokens and pieces.
   - Briarwood is done, expansions included (see "What Briarwood's painted pass added"); its old
     SVG sprites and terrain are gone.
4. **The site shell** (home, lobby, store) last, from the same style sheets.

## Table and UI

- Wrap the table in `GameShell tone="plate"`. Panels are plates, reference cards paper. Use the
  `on-*` inks only; for a new surface add its pair to `contrast.test.ts`.
- **The look is a theme, not the components** (`design/themes.ts`): a panel's fill, frame,
  corners, shadow, blur and heading face are tokens (`--plate-fill`, `--plate-frame`,
  `--plate-radius`, `--plate-shadow`, `--plate-blur`, `--font-table`), and so is the rulebook's page
  (`--rule-*`). Smoke (smoked glass, a thin light frame) is the default; `?theme=paper` or
  `?theme=slate` previews the others. Never hard-code a radius, border, shadow or font on a panel:
  a skin will swap the whole set.
- **Rulebook: show first, read second.** The Play page is the turn as `rulebook/StepCards` (a
  picture, a name and one line each, the step being played lit) and what scores as
  `rulebook/PointCards` (a picture, the points large, the end-of-game value under a line). The
  Learn page is `Rule`s, each a one-line lead, at most about 40 words and a picture from the game;
  what is easy to miss goes in a `Callout`, worked numbers in an `Example`, the long tail in a
  `<details>`. A game sets `--rb-pic` for the ground behind its pictures (Marchwall: its meadow).
- Sizes: 0.8125rem at least for anything read, 0.75rem only for a caption under a number (§21).
- Seat panels: `<SeatPanel {...panelOf(mat, hide)} … />` from the game's `mat.ts`. `hide` holds the
  stats a track or the reference card already shows.
- **Faction or role reference:** `FlipCard` inside a `Sheet`. The Sheet's padding is exposed as
  `--sheet-pad`, so the card's sticky header needs no per-game offset.
- Turn guidance: `TurnBar` with `phases` built by a pure `track.ts` (tested), and the same data
  lights the step on the reference card.
- Phones (390 px): opponents as large chips, the board in the middle, the same bar, your panel
  folded to one line that slides up.

## Effects

- Mark where effects land (`data-fx-glade`, `data-fx-art` for the art pixel size there,
  `data-mat-seat`). Then write a pure `games/<g>/fx.ts`, mapping beats and events to `FxCall`s,
  with a test.
- Anchor each effect to the most specific thing (a piece's spot, not its tile's middle), share one
  clock with any SVG float it goes with, and mount the layer `contained` in the `Stage` so effects
  pass under the panels (`docs/fx.md`).
- Use registry effects; don't add new ones per game. Every die goes through `DiceRoll`.
- None under reduced motion, none when beats hurry (`speed < 1`), none for a backlog of events
  (Briarwood's `FX_BACKLOG`). An effect never says what the card and log don't.

## Sound

- Move the game's pack to `web/scripts/sfx/recorded/<game>.ts`. Only the game's own moments go
  there; shared moments use `ui` and `fx`.
- `beatCues(beat, me, seats, effects)` drops whatever the effects sound already. When an effect's
  anchor is off screen, the player still plays the effect's sound.
- Use `voiceOf(seat, me, seats)` for another seat's gain and pan, and `outcomeCue(won)` for the end.
  Don't write local copies.
- Give each game an ambience and 3–4 music tracks in `BEDS`, keyed by `GameId`, with stable track
  ids, and call `useBed(game, () => beatUp)`. Settings offers the track choice on its own.
- Credit every clip in `art/audio/LICENSES.md`. Renders must be byte-identical twice
  (`-fflags +bitexact`).

## Code shape that worked

- **Pure next to the table, tested:** `track.ts`, `fx.ts`, `sounds.ts`, `panel.ts`, `learn.ts`,
  `board/px.ts`. Components only present.
- **Derive from primitives in Svelte:** derive the board from `pub.board`, not from `pub`, so a move
  doesn't rebuild the board and refit the view.
- **One context per board** (`setBoardPx`) instead of props threaded through every piece.
- **Build the expensive thing once:**
  - decoded ambience is cached;
  - a pack's manifest and sprite file are fetched together;
  - the effects canvas is released when idle;
  - the audio format is worked out once.

## Done means

- `bun run check` clean; the game's tests, `contrast.test.ts`, `src/lib/fx`, `src/lib/audio` pass.
- `bun run e2e:<game>` (and its expansions) pass with no page errors.
- `AUDIT=1` screenshots at 390, 1024, 1280, 1440 and 1920, light and dark, reduced motion: no
  overflow, tap targets at least 44 px, no contrast failures.
- `behaviour.ts compare` shows only the intended changes.
- A review artifact with before/after, signed off; `plan.md` M16 row and this doc updated with
  anything new learned.

## What Marchwall added

- **A board that grows all game wants the width.** `GameShell rail={false}` drops the side rail:
  the panels open in a sheet from header buttons at every width. Players float small over the
  board's top corners (`Stage status` at full width takes taps only on what it draws), and the drawn
  tile, whoever drew it, sits left of the turn bar, never in a player's panel.
- **Tile games:** the 3/4-view recipe in `docs/art-direction.md` (ground and up layer per turn,
  north-to-south drawing, corner towers in the up layer's 7-unit overhang).
- **Fonts must stay files.** Vite inlined the small pixel font as a `data:` URL, which the CSP
  (`font-src 'self'`) blocks in a build; `vite.config.ts` keeps fonts out of `assetsInlineLimit`.
  `e2e` logs it as a console error: read the console lines, not only PASS.
- **Show the look test's open seams to the user** (round 1 had none); three look-test rounds were
  needed before the art matched Briarwood, so budget for them.
- **From the first review of the finished table** (each now a rule for tile games):
  - Players count tiles: keep a thin line between them, on the ground under what stands (two
    sprites a tile, `art-direction.md`).
  - Mark who just played on the board itself: the newest tile wears its placer's colour.
  - Place pieces from the drawing, not the flat shapes: a knight on the town's edge or a herder on
    a wall reads wrong (the composer's placement rules).
  - A choice of spots needs to tell its kinds apart at a glance: a symbol per kind on each glowing
    spot, and the spots of a monk and a traveller well apart.
  - Two different moves never share an effect: a tile `settle`s, a follower drops with a ripple.
    Keep effects to the size of what moved.
  - Beats short enough that scoring follows the move: 650 ms a tile, 750 ms a follower, 1.3 s
    plus 0.7 s a scoring seat.
  - At game over the board pulls back to show all of it for the final count.
  - Tapping a player's panel picks out their pieces (`SeatPanel onshow`, shared).

## What Quayside added

- **Secret-score games in `SeatPanel`:** `SeatPanel` and `panelOf` now accept `score: number | string`
  plus `scoreLabel` (so your panel shows your purse while opponents show their public yearly income).
- **Split coastal surround tiles:** coastal boards pair two seamless `<pattern>` tiles
  (`surround-town` north of the quay, `surround-sea` south of it) with an extended promenade strip
  so the waterfront stays unbroken on ultrawide stages.
- **Fast large-scene Python rendering:** small standing props render on local canvases and composite
  onto the rendered RGBA scene (`render_local_prop`), avoiding full-map `distance_transform_edt`
  bottlenecks at `L = 96`.
- **Map-referenced effects everywhere (`CLAUDE.md`, `docs/fx.md`):** board effects and flights always
  resolve live DOM/map anchors (`data-fx-lot`, `data-mat-seat`, `data-fx-art`) rather than
  viewport-snapshotted positions, so pan and zoom never detach animations.

## What Emberholm added (base game, 2026-12-16)

- **Parts placed at runtime:** the island is shuffled every game, so nothing is prebuilt per
  layout. The kit paints whole parts (a hex per terrain in two versions, pieces, harbour badge,
  pier, token, cards, rail panel) and `compose_emberholm.py` writes them with a `kit.json` of foot
  points; `PaintedIsland` places them from `maps/*.json`. Which painting a hex shows comes from its
  index (`variantOf`), never from chance at render time. Only the sea and shoreline round each base
  map are prebuilt (`ground/<map>.webp`).
- **Legibility over decoration:** game state must read at a glance. Tiles have no rims (a faint
  line between hexes), every building and road is tinted whole to its seat with a dark outline,
  roads cover only the middle of a side so corners keep a gap, and harbours are two equal piers
  from the corners they serve to a badge (2:1 as the resource's round picture). The user rejected
  two rounds before this; ask for the generator's whole object in one neutral grey and tint in code.
- **Rulebook pictures from the board's parts:** `HexThumb` draws one painted hex with its token and
  pieces (pieces at 1.35×, so they read small); `Token` is shared with the board. A rulebook picture
  never needs its own art.
- **Effects from events, quiet:** `fxOfEvents` maps the game's events to effects on the painted
  parts (`data-fx-hex`, `-corner`, `-side`) and the seats' panels; they carry `quiet` because the
  game already sounds those events with its own cues (`FxCall.quiet`).
- **Dice in a colour token:** `DiceRoll` takes `token` (a CSS colour, `--die-yellow`) and `pip` per
  die, so a game's dice need no seat colour.
- **Expansions wait for their stage:** an expansion map keeps the old board and its Blender renders
  (`renders.json`) until its own refit; delete them then, not before. Emberholm's were deleted once
  Tidewild was painted (2026-12-16).
- **A global `.art` leaked from the shop** (`ItemArt.svelte`) and put a shadowed box beside every
  rulebook picture on phones. Scope `:global` rules to a class of your own.

## What Ashfleet added (2026-12-16)

- **An expansion is pieces on the same board:** Ashfleet plays on the base maps, so its pieces go
  on `PaintedIsland` (`ash` prop) and its old layer (`AshLayer`) steps aside when `geo.painted`.
  The old drawing stays only for Ashfleet on Tidewild's sea maps, until that stage.
- **A ring around a piece is drawn in two halves:** the palisade's back stakes go behind the city
  and its front stakes in front (`PALISADE_SPLIT`), so the city stands inside it. Tint such a ring
  to wood, not the seat: one colour merges the ring and the piece.
- **Idle shows in the pose, not a filter:** a guard stands when active and sits when idle, two
  paintings of one piece, so the state reads without greying anything out.
- **Shared symbols are asked for by name:** the event die's track faces repeat the progress card
  backs' emblems, so the prompt names them and the generator is given the backs' sheet.
- **The background key only removes shadow that touches the background:** deep purple paint was
  taken for shadow and punched holes in Trade art (`kit.key`; shared, so re-run a game's clean
  step before trusting its old output).
- **Plates own their soft fills too:** `plate-ink` now sets `--danger-soft` and `--danger-ink`, not
  only `--danger`; a page's pale fill under a plate's pale ink was unreadable (the hand-limit pill,
  minus pips). Game tokens such as `--ash-danger` don't follow plates: use `--danger` on a table.

## What Tidewild added (2026-12-16)

- **A shoreline for land known only in play:** Tidewild's land is drawn from pools and revealed
  from the mist, so a baked ground can't hold its shore. One `halo.webp` (the painted shore strip
  wrapped round one hex, fading to clear) lies under every land hex; neighbours' halos fall under
  the land, so islands of any shape get a coast. Base maps keep their baked ground.
- **Once every map is painted, delete the drawn board whole:** the `painted` switch, `AshLayer`,
  `Knight`, `BoardDefs`, the Blender renders and the pipeline that made them (`art/render.py`,
  `wood.py`, `shapes.py`, `just art`) all went in one pass. Staged moves (ghosts) became
  see-through painted pieces too, so nothing on the board is a glyph any more.
- **Scenario spots read at a glance:** a spot shows its state in the picture (a keep fallen, kin
  gone, the works at its highest stage) plus a count where it keeps one. A faded picture on a
  busy tile disappears (the works' foundation on a mountain): show the first stage at full
  strength instead.
- **One list per page, not one per expansion:** the Play page's points and costs come from
  `reference.ts` (`pointsFor`, `buildsFor`) for whichever expansions are on, each item naming its
  picture, instead of a copy of the page per expansion.

## What Briarwood's painted pass added (2026-12-17)

- **A reshaping map needs parts, not a scene.** The board spreads and stretches its glades to the
  screen (`board/shape.ts`), so it keeps its geometry (`geometry.ts`: footpaths, river, lake) and
  swaps flat colours for painted parts: tiles as SVG patterns, a painted clearing per slot count,
  scenery scattered clear of glades, paths and water (`woods.ts`).
- **Guide the one part that carries a layout.** The clearings were repainted from a guide
  (`guides_glade.py`) so each pad sits where `px-layout.json` stands a building; clean cuts them
  at the guide's discs, so the pad can't drift, and reports a painting more than 8% off.
- **One painter for every board.** The lake is a polygon of the water tile; the Mountain only
  swaps in its own ground and stone path and its own scenery pool. Rubble and tunnels are drawn by
  the same component, so the old terrain code, its sprites and the SVG folder were deleted.
- **Sprites keep their layout size.** Painted pieces were cut to the height the baked sprite took
  in its layout, so nothing moved; sizes now come from `kit.json` alone.
- **Check every board and every piece.** The dam (a base Marquise piece) and the Alliance den were
  missed in the base sheets and only found when the expansion list was checked against the old
  sprite index; list the old ids against the painted ones before calling a pass done.
- **Record, then compare.** Six of 144 behaviour records differ, all at 390px where the action
  row's "More" button groups a different number of actions; checked against the old record.
- **Split on the way.** `Edict.svelte` became `EdictRows` and `EdictColumns` with shared helpers
  in `edict.ts`.

## Open follow-ups from the Briarwood review

- `TurnBar` repeats much of `Prompt`. Fold `phases` into `Prompt` and retire the fork before the
  third game adopts it.
- ~~Two colour lists copied by hand~~: gone with the painted base board (2026-12-17). The suit
  rings (`--bw-ring-*`) are drawn by the table over clearings that have no ring painted in, and
  the effects' material ramps (`fx/palettes.ts`) are generic, not matched to Briarwood's art, so
  no palette JSON was needed.
- ~~Shared effect gating~~: done in Marchwall (`beatFx`, `eventsFx` in `games/beats.ts`).
- ~~Briarwood's `Edict` has two layouts behind a flag~~: split into `EdictRows` and `EdictColumns` (2026-12-17).

## What Quayside's painted pass added

- **Theme:** replaced the 1970s harbour town with a Dutch canal town: cobbled lanes, sandstone
  lots in brick-edged blocks, a brick quay and wall, and the canal below. Shops were kept as
  square tiles (not buildings) so a trade and a run of neighbours read at a glance.
- **Shop tiles:** a Delft-style glazed tile per trade, each its own colour field and symbol; the
  plain grey frame takes the seat colour (`tinted` in `compose_quayside.py`: only low-saturation
  pixels), so the symbol keeps its colour. The number needed to complete is a painted plate with
  the number drawn in code, so one picture serves every count.
- **Town:** `town.ts` holds geometry only (rectangles in lots), `townScenery.ts` places props by
  rule with a fixed seed, `PaintedTown.svelte` fills them with patterns and images. The layout,
  `lotAt` and taps are unchanged.
- **One set:** `quayside/storybook`, built by `just art-quayside`; `kit.json` is tracked.

## What Taproom added (2026-12-17)

- **Responsive painted tile grid:** replaced the fixed `724×452` `transform: scale(...)` pixelated board with a responsive `5×2` (`2×5` on phone) CSS grid of painted base/upgraded equipment tiles over a seamless honey-oak floor (`floor.webp`) and dark walnut/stone surround (`surround.webp`), keeping labels `≥ 0.8125rem` and tap targets `≥ 44px` at `390px`.
- **Direct-tap Serve & live modifiers:** affordable Market cards and unflipped tiles can be tapped directly during Serve without toggling modes first (placed dice take priority on tiles); Special Offer discounts show struck-through live prices on tiles, and the Dishwasher `+1` budget shows live on both the tile and the dice tray.
- **Stable mobile height (`e2e:taproom`):** keeping `PhaseTrack` mounted across active evening phases and `.tray` single-row (`overflow-x: auto`) on bottom placement eliminates mid-game Stage height jumps at `390×844`.
- **Complete storybook set (`just art-taproom`):** 13 sheets cleaned and composed into `web/static/art/taproom/storybook/` (3 seamless textures, 17 base/upgraded equipment tiles, 18 card portraits + card back, seat-tinted Monastery monk pawns, Counter Guest, Moon, Beer Mug, Coaster, chips, Empty Table mat); legacy `board.png` and SVG card silhouettes deleted.

## What Driftwake added (2026-12-18)

- **Sci-fi storybook style slots in `brief.py`:** added `scifi_object` and `scifi_texture` to `STYLES["storybook"]` so space-opera games share the warm gouache + dark-ink storybook cohesion without affecting medieval games.
- **Complete 12-sheet storybook set (`just art-driftwake`):** 45 assets cleaned and composed into `web/static/art/driftwake/storybook/` (seamless star-chart `surround.webp` & bridge console `deck.webp`, top-down `ship-bay.webp` schematic, 7 action card windows + guild crest card back, 20 individual crew portraits, 4 contract kind banners, 5 manufacturer badges, seat-tinted `ship-pawn.seat-N`, Mission Leader badge, Prestige/Credits/Bonus tokens); legacy `Space.svelte` and `ShipButton.svelte` deleted.
- **M16 plate table, effects & rulebook:** moved to `GameShell tone="plate"`, `SeatPanel compact` with seat-tinted ship portraits and inline SVG stat glyphs, `TurnBar` + `PhaseTrack` (`track.ts`), `FxLayer contained` driven by `fxOfEvents` (`fx.ts`), `DiceRoll` (`faces="root"`, `token="--dw-hazard"`) in `BeatView`, M16 `StepCards`/`PointCards`/`Rule` rulebook, and `useBed('driftwake')`.
- **Log as top-bar overlay & centered opponent inspection (general rule):** `GameShell` now defaults `railPanels = false` so the right rail holds opponents only and the **Log** button in the top header opens a centered overlay across all games (removing redundant `Yours` and `Players` tabs). Driftwake's `ShipSheet` now opens as a spacious centered modal (`variant="center"`) with a 2×2 ship-bay grid, crew portraits, objectives, and deck breakdown instead of a narrow side drawer.
