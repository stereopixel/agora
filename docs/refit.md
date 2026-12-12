# Refitting a game to the M16 standard

Briarwood was rebuilt first, because players criticised its table most. This is what that taught us,
written as a playbook so the other tables (Taproom, Marchwall, Emberholm, Quayside, Dustreach,
Driftwake, Hearts, then the site itself) can be remade in one pass. The rules themselves live in:

| Standard         | Doc                       | Shared code                                                                                           |
| ---------------- | ------------------------- | ----------------------------------------------------------------------------------------------------- |
| Table and UI     | `table-quality.md` §20–27 | `design/table/` (`SeatPanel`, `TurnBar`, `PhaseTrack`, `panel.ts`), `design/FlipCard`, `design/Sheet` |
| Pixel art        | `art-direction.md`        | `art/pixel/` (Python kit, `publish.py`), `games/pixel.ts`, `games/PixelSprite.svelte`                 |
| Effects and dice | `fx.md`                   | `lib/fx/` (`FxPlayer`, `FxLayer`, `DiceRoll`, the `FX` registry)                                      |
| Sound            | `audio.md`                | `lib/audio/` (`sfx`, `cue.ts` `voiceOf`/`outcomeCue`, `beds`), `web/scripts/sfx/`                     |

## What players complained about, and the rule that answers it

| Complaint (Briarwood, before)                          | Rule now                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grey text on dark brown, unreadable                    | Every surface comes with its ink (`plate`/`paper`, `paper-ink`); `contrast.test.ts` checks each pair at 4.5:1 in both themes. Never put `ink-*` on a fixed-colour tile.   |
| The other players' panels were tiny with room to spare | `SeatPanel compact` in a rail that grows to its column; three opponents and the log fit 1440×900 without scrolling.                                                       |
| Faction cards crammed with text                        | Two faces (`FlipCard`): Play (abilities, the turn step by step, tracks) and Learn (pieces, setup, how it plays). Sticky title and tabs, "More below" while there is more. |
| Low-quality map and models                             | One painted pixel scene per map, pieces as sprites at the scene's pixel size.                                                                                             |
| Not clear what to do in each phase                     | `TurnBar` + `PhaseTrack` under the board: phases, the current phase's numbered steps, what to do in large type, every answer in the same bar.                             |
| "I can't tell 7 from 1"                                | Numbers are never in the pixel font: `num` (Inter, heavy, tabular). The pixel font is for names and headings only.                                                        |
| Cards with no art; a card that looked cut off          | Every card has an art window (a crop of the game's scene plus an emblem); scrolling surfaces say so.                                                                      |
| Synthesised beeps                                      | CC0 recordings built by recipe, 2–4 takes of anything repeated, sounds timed to effects.                                                                                  |

## How the work ran (keep this order)

1. **Record behaviour first** (`bun scripts/behaviour.ts record`). After the refit, `compare` must
   show only the differences you meant. Take screenshots of the old table for the review page.
2. **Look test before building.** Draw a handful of assets (the scene, 3–4 pieces in two seat
   colours, a card) and publish them as an artifact page next to the references. Ask for sign-off on
   pixel density and direction. Resolution was the user's first correction: figures ~40 art px
   tall and buildings ~50, not 18–20.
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

- Draw with `art/pixel` and keep one function per asset in `art/<game>/px/`. `make.py` lists jobs
  only; `publish.build` does seats, the index and saving. Don't copy Briarwood's `make.py` body.
- Seated sprites use the `cloth` ramp, and `render_seated` swaps in each seat's colour.
- Light from the upper left; outlines take the material's own darkest tone. Text is never in the art.
- Every sprite is drawn through `PixelSprite` from the game's `PxArt`:
  - `scale` or `fit` (the largest whole scale in a box) in HTML;
  - `at` on an SVG board that called `setBoardPx({ unit, crisp: crispAt(zoom * unit) })`.
  - A hand-built `.seat-N.png` path or a hand-computed scale is a review finding.
- Pieces take a `seat` number, never a colour string to be parsed back.
- **Painted boards:** paint the scene from the same map data the engine uses, and export its
  `transform` so the table puts pieces where the painter put clearings. Surround it with a seamless
  tile out to every edge. Anything that changes in play is a sprite on top, never painted in.
- After refactoring the art code, rebuild and check every PNG is byte-identical.

## Table and UI

- Wrap the table in `GameShell tone="plate"`. Panels are plates, reference cards paper. Use the
  `on-*` inks only; for a new surface add its pair to `contrast.test.ts`.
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
- **Tile games:** the 3/4-view recipe in `docs/art-direction.md` (per-turn sprites, seamless edges,
  north-to-south drawing). Retune the camera so its usual zoom is a whole art scale (Marchwall:
  `ZOOM_USUAL` 1.6 = one screen pixel per art pixel at 160 px a tile).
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
    a wall reads wrong (`stands.py`).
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
  - the effects' material ramps (`fx/palettes.ts`) and `art/pixel/color.py`;
  - the suit ring colours (`--bw-ring-*`) and `map.py`.
    `just px` should emit one palette JSON that both sides read.
- ~~Shared effect gating~~: done in Marchwall (`beatFx`, `eventsFx` in `games/beats.ts`).
- Briarwood's `Edict` has two layouts behind a flag; it should split into two components.
