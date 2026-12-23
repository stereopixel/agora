# Refitting a table

How a table is remade, in order, and what earlier refits taught. The table itself (layout, cards,
bar, trading, what just happened, checks) follows **`docs/ui-standard.md`** (M17; Quayside is the
worked example). This playbook started with Briarwood's M16 rebuild, whose art, sound and process
lessons still hold; its table and effects rules are replaced by the M17 standard (marked below).

| Standard      | Doc                | Shared code                                                                                                 |
| ------------- | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| Table and UI  | `ui-standard.md`   | `design/table/` (`TableFrame`, `YourCard`, `SeatTile`, `TurnBar`, `MarginDock`, `spotlight.svelte.ts`)      |
| What happened | `motion.md`        | `design/motion/` (`Director`, `MotionLayer`, `StoryControls`, `story.ts`)                                   |
| Art           | `art-direction.md` | `art/kit/` (generated sheets: `kit.py`, `<game>.py`, `compose_<game>.py`, `guides.py`, `prompts/<game>.md`) |
| Sound         | `audio.md`         | `lib/audio/` (`sfx`, `cue.ts` `voiceOf`/`outcomeCue`, `beds`), `web/scripts/sfx/`                           |

Every table is on it. Use this for the next game, or to remake one again.

## Don't inherit the old interface

A refit redesigns how the game is played on screen; it is not a new coat of paint. The rules
(`RULES.md`, the engine) are fixed. **Everything else is open**: which controls exist, where they
sit, what the prompts say, how many taps a move takes, what is shown and what is left out. The
current screens are evidence of what the game needs, not a design to preserve.

- **Start from the player, not the old screen.** For each decision in a turn, write down what the
  player must know, what they choose and what happens next. Then design the shortest clear way to
  show and do that. Look at the old screen after, only to catch something you missed.
- **Question every prompt, button, panel and step.** Ask whether a new player would understand it,
  whether it could be one tap fewer, and whether it earns its space. If not, change or remove it.
- **"It worked like that before" is never a reason.** Neither is "the test expects it": update
  `behaviour.ts` baselines, e2e scripts and tutorials to the better design. `compare` finds moves
  you lost by accident; it doesn't defend the old flow.
- **Quayside and Emberholm are examples, not templates.** Share the parts and tenets, and choose
  the layout and flow that suit this game.
- **List what you changed and why** in the review page, with what you'd like the user to decide.

## What players complained about, and the rule that answers it

| Complaint (Briarwood, before)                          | Rule now                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grey text on dark brown, unreadable                    | Every surface comes with its ink (`plate`/`paper`, `paper-ink`); `contrast.test.ts` checks each pair at 4.5:1 in both themes. Never put `ink-*` on a fixed-colour tile.   |
| The other players' panels were tiny with room to spare | Player cards in a rail that grows to its column; three opponents and the log fit 1440×900 without scrolling.                                                              |
| Faction cards crammed with text                        | Two faces (`FlipCard`): Play (abilities, the turn step by step, tracks) and Learn (pieces, setup, how it plays). Sticky title and tabs, "More below" while there is more. |
| Low-quality map and models                             | Painted, generated assets composed by rule on the game's own shapes; pieces stand out on seat-coloured rings.                                                             |
| Not clear what to do in each phase                     | `TurnBar` + `PhaseTrack` under the board: phases, the current phase's numbered steps, what to do in large type, every answer in the same bar.                             |
| "I can't tell 7 from 1"                                | Numbers are never in the pixel font: `num` (Inter, heavy, tabular). The pixel font is for names and headings only.                                                        |
| Cards with no art; a card that looked cut off          | Every card has an art window (a crop of the game's scene plus an emblem); scrolling surfaces say so.                                                                      |
| Synthesised beeps                                      | CC0 recordings built by recipe, 2–4 takes of anything repeated, sounds timed to effects.                                                                                  |

## How the work ran (keep this order)

1. **Record behaviour first** (`bun scripts/behaviour.ts record`). After the refit, `compare` must
   show only the differences you meant: it guards against losing a move, not against a better flow. Take screenshots of the old table for the review page.
2. **Pilot sheets before building.** Write the prompt template (`art/kit/prompts/<game>.md`, styles in `brief.py`). Give the user 4–6 pilot
   prompts inline: a building, a tree, a figure in neutral grey cloth, and two ground textures.
   Clean what comes back and compose 2–3 real tiles or regions. Publish them as an artifact page
   next to the references, and get sign-off on style and camera before the rest is painted.
3. **Layout mockup with the real data shapes**, signed off before any Svelte is written. Start
   from the shapes in `docs/ui-standard.md` ("Layouts from the mocks") and its "Lessons", which
   hold every correction from Quayside's refit. Expect corrections on density (shorter panels,
   smaller cards, one line where two were used) and on fonts. When the user sends a mock, match
   its layout and density exactly before arguing for changes.
4. **Build in stages**, each with its own review page: tokens and kit, the table layout, the painted
   board and sprites, then effects, then sound. Each review page says what is verified and what
   isn't.
5. **Delete the old path when the new one covers everything.** Briarwood kept its Blender renders,
   old terrain and SVG fallbacks long after the painted map covered every board; the review found
   ~600 lines that could never run. A fallback that can't be reached is dead code: remove it in
   the same refit.
6. **Review the code before calling it done.** Quayside's review found modes no caller passed,
   props given only no-ops, a dock queue nothing used, two offer cards with the same props, seat
   colours built by hand in a dozen places and a 1150-line table. Look for exports used only by
   tests, props always given one value, and the same markup twice. Split the table by concern.
7. **Finish with the checks** in "Done means" below.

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

Follow `docs/ui-standard.md`. From the M16 work, still true for every table:

- **The look is a theme, not the components** (`design/themes.ts`): a panel's fill, frame,
  corners, shadow and heading face are tokens, and so is the rulebook's page (`--rule-*`). Never
  hard-code a radius, border, shadow or font on a panel: a skin swaps the whole set.
- **Rulebook: show first, read second.** Play is the turn as `rulebook/StepCards` and what scores
  as `rulebook/PointCards`; Learn is `Rule`s of a one-line lead and at most about 40 words beside a
  picture from the game, with `Callout`s, `Example`s and `<details>` for the long tail. A game sets
  `--rb-pic` for the ground behind its pictures.
- Turn guidance: `TurnBar` with `phases` built by a pure `track.ts` (tested).

## Sound

- Move the game's pack to `web/scripts/sfx/recorded/<game>.ts`. Only the game's own moments go
  there; shared moments use `ui`.
- A table sounds a moment in its story step (a `cue` part, `docs/motion.md`); what belongs
  to the latest view (a year's gong, the fanfare) waits with `Director.whenShown`.
- Use `voiceOf(seat, me, seats)` for another seat's gain and pan, and `outcomeCue(won)` for the end.
  Don't write local copies.
- Give each game an ambience and 3–4 music tracks in `BEDS`, keyed by `GameId`, with stable track
  ids, played by `useStory`. Settings
  offers the track choice on its own.
- Credit every clip in `art/audio/LICENSES.md`. Renders must be byte-identical twice
  (`-fflags +bitexact`).

## Code shape that worked

- **Pure next to the table, tested:** `story.ts`, `status.ts`, `track.ts`, `sounds.ts`,
  `symbols.ts`, `board/px.ts`. Components only present; the table component is split by concern
  (Quayside: `keeping.svelte.ts`, `trade.svelte.ts`, `building.svelte.ts`).
- **Derive from primitives in Svelte:** derive the board from `pub.board`, not from `pub`, so a move
  doesn't rebuild the board and refit the view.
- **One context per board** (`setBoardPx`) instead of props threaded through every piece.
- **Build the expensive thing once:**
  - decoded ambience is cached;
  - a pack's manifest and sprite file are fetched together;
  - the audio format is worked out once.

## Two refits at once

Two tables can be worked on in one checkout: give each its own build folder and ports, and neither
stops the other's tests.

- `KIT_OUT=.svelte-kit-2` builds into another folder (`vite.config.ts`).
- `E2E_SLOT=1` (`2`, `3`…) gives an end-to-end run its own ports, the tutorials' tests too. Two
  runs on one port share a server, and the first to finish takes it down under the other.

## Done means

- `bun run check` clean; `bun run test` passes, including `tenets.test.ts`, `symbols.test.ts` and
  `contrast.test.ts`.
- `bun scripts/stability.ts <game>`: 0 shifts.
- `bun run e2e:<game>` (and its expansions and tutorial) pass with no page errors.
- `AUDIT=1` screenshots at 390, 1024, 1280, 1440 and 1920, light and dark, and with `REDUCED=1`:
  no overflow, tap targets at least 44 px, no contrast failures.
- `behaviour.ts compare` shows only the intended changes.
- The code review done (step 6): no export only a test uses, no prop always given one value, no
  component the table no longer renders.
- A review artifact with before/after, signed off; the `plan.md` row, `ui-standard.md` (if the
  standard grew) and this doc updated with anything new learned.

## Lessons by table (M16)

What each M16 refit added. The art, board and sound lessons hold; where one names `PlayerMat`,
`SeatPanel`, `FlipCard`, beats or pixel effects, it describes parts that are gone.

### What Marchwall added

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

### What Quayside added

- **Secret-score games in `SeatPanel`:** `SeatPanel` and `panelOf` now accept `score: number | string`
  plus `scoreLabel` (so your panel shows your purse while opponents show their public yearly income).
- **Split coastal surround tiles:** coastal boards pair two seamless `<pattern>` tiles
  (`surround-town` north of the quay, `surround-sea` south of it) with an extended promenade strip
  so the waterfront stays unbroken on ultrawide stages.
- **Fast large-scene Python rendering:** small standing props render on local canvases and composite
  onto the rendered RGBA scene (`render_local_prop`), avoiding full-map `distance_transform_edt`
  bottlenecks at `L = 96`.
- **Map-referenced effects everywhere (`CLAUDE.md`):** board effects and flights always
  resolve live DOM/map anchors (`data-fx-lot`, `data-mat-seat`, `data-fx-art`) rather than
  viewport-snapshotted positions, so pan and zoom never detach animations.

### What Emberholm added (base game, 2026-12-16)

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

### What Ashfleet added (2026-12-16)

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

### What Tidewild added (2026-12-16)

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

### What Briarwood's painted pass added (2026-12-17)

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

### Open follow-ups from the Briarwood review

- `TurnBar` repeats much of `Prompt`. Fold `phases` into `Prompt` and retire the fork before the
  third game adopts it.
- ~~Two colour lists copied by hand~~: gone with the painted base board (2026-12-17). The suit
  rings (`--bw-ring-*`) are drawn by the table over clearings that have no ring painted in, and
  the effects' material ramps (`fx/palettes.ts`) are generic, not matched to Briarwood's art, so
  no palette JSON was needed.
- **Set-piece sheets need a gap map.** A painted pair (two boots) has a gap inside it, so the cutter
  read it as two pictures and every item after it took its neighbour's name. `art/kit/kit.py`'s
  `cut(…, pairs=…)` joins them (`PAIRS` in `briarwood.py`); check a new sheet's cut pictures by name.
- **A tutorial step that asks for a number must insist on it.** Briarwood's Eyrie tutorial took "2 or
  more" warriors; the bar offers all of them, and a player who just confirmed could not make the
  next turn's move. `moveTarget` points at the stepper until the number is right.
- ~~Briarwood's `Edict` has two layouts behind a flag~~: split into `EdictRows` and `EdictColumns` (2026-12-17).

### What Quayside's painted pass added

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

### What Taproom added (2026-12-17)

- **Responsive painted tile grid:** replaced the fixed `724×452` `transform: scale(...)` pixelated board with a responsive `5×2` (`2×5` on phone) CSS grid of painted base/upgraded equipment tiles over a seamless honey-oak floor (`floor.webp`) and dark walnut/stone surround (`surround.webp`), keeping labels `≥ 0.8125rem` and tap targets `≥ 44px` at `390px`.
- **Direct-tap Serve & live modifiers:** affordable Market cards and unflipped tiles can be tapped directly during Serve without toggling modes first (placed dice take priority on tiles); Special Offer discounts show struck-through live prices on tiles, and the Dishwasher `+1` budget shows live on both the tile and the dice tray.
- **Stable mobile height (`e2e:taproom`):** keeping `PhaseTrack` mounted across active evening phases and `.tray` single-row (`overflow-x: auto`) on bottom placement eliminates mid-game Stage height jumps at `390×844`.
- **Complete storybook set (`just art-taproom`):** 13 sheets cleaned and composed into `web/static/art/taproom/storybook/` (3 seamless textures, 17 base/upgraded equipment tiles, 18 card portraits + card back, seat-tinted Monastery monk pawns, Counter Guest, Moon, Beer Mug, Coaster, chips, Empty Table mat); legacy `board.png` and SVG card silhouettes deleted.

**The M17 refit (2026-12-22)** replaced that table's layout, controls and effects; the painted set stayed.

- **Sell where you spend:** the market left the board for your side, one list per currency, each headed
  by what you have and what you keep overnight. A price that you can pay is lit; nothing on the board is.
- **One press for what has no choice in it:** collecting dice is "Collect all", in the order that
  pays best. It stops once when improving a tile first would pay more. Single dice can still be tapped.
- **Tap either end:** a die and then its place, or a place and then its die; a place that only one
  value fits takes it at once.
- **Count what is public:** points so far are worked out from what everyone saw, so the race shows
  all game. The engine keeps the tally (`tally.rs`) outside its state, and the goldens didn't change.
- **Check the engine's whole move list against the new controls.** Moving a die while serving is
  legal but isn't in `legal()`'s list until the die is lifted, and the first version lost it.

### What Driftwake added (2026-12-18)

- **Sci-fi storybook style slots in `brief.py`:** added `scifi_object` and `scifi_texture` to `STYLES["storybook"]` so space-opera games share the warm gouache + dark-ink storybook cohesion without affecting medieval games.
- **Complete 12-sheet storybook set (`just art-driftwake`):** 45 assets cleaned and composed into `web/static/art/driftwake/storybook/` (seamless star-chart `surround.webp` & bridge console `deck.webp`, top-down `ship-bay.webp` schematic, 7 action card windows + guild crest card back, 20 individual crew portraits, 4 contract kind banners, 5 manufacturer badges, seat-tinted `ship-pawn.seat-N`, Mission Leader badge, Prestige/Credits/Bonus tokens); legacy `Space.svelte` and `ShipButton.svelte` deleted.
- **M16 plate table, effects & rulebook:** moved to `GameShell tone="plate"`, `SeatPanel compact` with seat-tinted ship portraits and inline SVG stat glyphs, `TurnBar` + `PhaseTrack` (`track.ts`), `FxLayer contained` driven by `fxOfEvents` (`fx.ts`), `DiceRoll` (`faces="root"`, `token="--dw-hazard"`) in `BeatView`, M16 `StepCards`/`PointCards`/`Rule` rulebook, and `useBed('driftwake')`.
- **Log as top-bar overlay & centered opponent inspection (general rule):** `GameShell` now defaults `railPanels = false` so the right rail holds opponents only and the **Log** button in the top header opens a centered overlay across all games (removing redundant `Yours` and `Players` tabs). Driftwake's `ShipSheet` now opens as a spacious centered modal (`variant="center"`) with a 2×2 ship-bay grid, crew portraits, objectives, and deck breakdown instead of a narrow side drawer.

**The M17 refit (2026-12-22)** replaced that table's layout, controls and effects; the painted set stayed.

- **One scene at a time.** Contracts, the mission (or its terms) and the Armory each get the whole
  board, on tabs, so every card is big enough to read. The table turns to the scene the turn needs;
  a tab is one tap back. Use it when a game's areas are never decided on together.
- **Tap the thing, then choose.** A tapped contract offers what you can do with it in the bar. That
  replaced a row of action tiles that each asked "which contract?" next.
- **Questions sit beside what they are about** (`board/Question.svelte`): docked next to the
  contract, one row of real cards, never over your hand.
- **Every legal move must be reachable** (`turn/reach.test.ts`): the test walks each sample state's
  legal moves and fails on one that no control leads to. Copy it to the next table.
- **Keep the board lit under what it draws itself.** A story step dims everything outside its
  `focus`; thrown dice are inside the board, so a roll puts `[data-region="board"]` in its focus.
- **Lists that show amounts are keyed by place, not by picture.** One payout can hold +2 and −1 of
  the same thing, and a repeated key froze a guest's table (`design/motion/Receipt.svelte`).
- **Phones: a fixed bar and an empty hand that keeps its room**, or the board jumps mid-game.
- **Cards go on the shared `GameCard`** (docs/ui-standard.md, "A card"): a game's `CardFace` maps its
  data to name, cost, kind, text and tone, and draws no frame of its own.

### What Marchwall's M17 refit added (2026-12-22)

- **Play is one decision, so make it one step.** Tile and follower were two confirms; now the laid tile
  shows its follower spots and one button sends both. Laying it elsewhere is just another tap.
- **The order after a move is the game.** See "Order matters more than effect" in `motion.md`.
- **Your open claims are worth a list.** "You hold" says what each follower on the map would score now
  and what is missing. Nobody could keep that in their head.
- **Show whose is whose by tapping the player:** their followers light on the map; no sheet opens.
- **Delete the old path in the same change.** Once the last table left it, the legacy layout, effects,
  tutorial card and beat queue took over 160 files with them, and several tests that only guarded them.
- **The type check now rejects unused names** (`noUnusedLocals`, `noUnusedParameters`). Turning it on found 45 leftovers
  that no test or review had.
- **Look at 1024×768 too.** The side column is at its narrowest there. Emberholm's costs ran off their panel
  and rivals in Driftwake lost their names, while 390 and 1280 were both clean and the audit passed.
