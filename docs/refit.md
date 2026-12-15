# Refitting a game to the M16 standard

Briarwood was rebuilt first, because players criticised its table most. This is what that taught us,
written as a playbook so the other tables (Taproom, Marchwall, Emberholm, Quayside, Dustreach,
Driftwake, Hearts, then the site itself) can be remade in one pass. The rules themselves live in:

| Standard         | Doc                       | Shared code                                                                                           |
| ---------------- | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Table and UI     | `table-quality.md` §20–27 | `design/table/` (`SeatPanel`, `TurnBar`, `PhaseTrack`, `panel.ts`), `design/FlipCard`, `design/Sheet` |
| Art              | `art-direction.md`        | `art/kit/` (generated sheets: `kit.py`, `<game>.py`, `compose_<game>.py`, `guides.py`, `prompts/<game>.md`)    |
| Effects and dice | `fx.md`                   | `lib/fx/` (`FxPlayer`, `FxLayer`, `DiceRoll`, the `FX` registry)                                      |
| Sound            | `audio.md`                | `lib/audio/` (`sfx`, `cue.ts` `voiceOf`/`outcomeCue`, `beds`), `web/scripts/sfx/`                     |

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
2. **Quayside (paused at its look test):**
   - Restart on the kit with the decisions already made: a 1970s harbour town mixing a town
     centre and a working dock, the existing trade names, and 96-unit lots raised together on one
     block (trees and gardens on the ground).
   - Shops are tiles with a painted icon and the number needed to complete.
   - Same-owner neighbours get an outline round the whole group.
3. **Briarwood:**
   - Its map must re-lay itself to the screen size, so it can't be one painted scene. Paint the
     parts instead, then place them from `maps/*.json` at any layout:
     - a seamless woodland ground per season;
     - clearings (one per size, guided round their slot pads);
     - path pieces guided to the lengths and bends the maps use;
     - river and lake pieces, buildings, tokens and pieces.
   - Its pixel art stays until this pass is signed off.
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

## Open follow-ups from the Briarwood review

- `TurnBar` repeats much of `Prompt`. Fold `phases` into `Prompt` and retire the fork before the
  third game adopts it.
- Two colour lists are copied by hand, with comments keeping them in step:
  - the effects' material ramps (`fx/palettes.ts`) and the painted art's colours;
  - the suit ring colours (`--bw-ring-*`) and the colours Briarwood's map was painted with.
    When Briarwood moves to the kit, its build should write one palette JSON that both sides read.
- ~~Shared effect gating~~: done in Marchwall (`beatFx`, `eventsFx` in `games/beats.ts`).
- Briarwood's `Edict` has two layouts behind a flag; it should split into two components.
