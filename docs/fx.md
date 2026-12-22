# Effects (pixel FX), legacy

> **Legacy.** Refit tables tell what happened with the motion kit instead (`docs/motion.md`):
> one story per update, played one player at a time. Quayside has moved over; the other tables
> keep these effects until their own refit.
>
> Known gap of the legacy path: `BeatQueue` (`games/beats.ts`) plays beats over the latest view,
> so the next scene (a new hand, the next prompt) can show while the last one is still being
> told. The motion kit fixes this (the table draws the update the story tells, `docs/motion.md`
> tenet 4); a table gets it at its refit.

Every table plays its moments the same way: a pixel-art effect where it happened (a claw across
the glade of a battle, dust where something is built, a burst of gold on the scorer's panel) and
dice that tumble in and land. This is the standard. Code: `web/src/lib/fx/`. Briarwood is the
worked example (`web/src/lib/games/briarwood/fx.ts`).

Effects are **decoration**. The beat card and the log already say what happened, so an effect
never carries anything else: no number, no word, no rule.

## What it's made of

| Piece             | What it does                                                                                                                                                                            |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vendor/pixelfx/` | [pixelfx](https://github.com/patch-gg/pixelfx) (MIT): its core and only the effects we use, copied unchanged and pinned (`SOURCE.md`). Procedural pixel art, seeded, stepped at 120 Hz. |
| `effects/`        | Our own effects, in pixelfx's contract: `dice.js`, `settle.js`.                                                                                                                         |
| `fx.ts`           | The registry (`FX`): one `FxId` per effect, with its source, its fixed options, its tint, zoom and nudge. Pure. Also `FxCall`, `seedOf`, `fxScale`, `lifeOf`.                           |
| `palettes.ts`     | Colours: `seatRamp(seat)` (from the `--seat-N` token) and `MATERIALS` (the art kit's ramps).                                                                                            |
| `fx.svelte.ts`    | `FxPlayer`: plays calls on the canvas, skips everything under reduced motion or in a hidden tab, at most `MAX_LIVE` (6) at once.                                                        |
| `FxLayer.svelte`  | The one canvas per table (fixed, `aria-hidden`, no taps, under the beat card).                                                                                                          |
| `DiceRoll.svelte` | Dice thrown into a beat card, numbers as text under them.                                                                                                                               |
| `load.ts`         | Loads an effect's code when first played (a table downloads only what it plays).                                                                                                        |

## The effects

| `FxId`    | Effect                           | Use it for                           | Length          |
| --------- | -------------------------------- | ------------------------------------ | --------------- |
| `claw`    | melee/claw-swipe                 | a battle                             | 0.9 s           |
| `flurry`  | melee/dagger-flurry              | an ambush, a surprise attack         | 0.95 s          |
| `spark`   | impacts/hit-spark                | each hit or loss (staggered)         | 0.5 s           |
| `thud`    | impacts/blunt-hit                | a building wrecked, an uprising      | 0.9 s           |
| `landing` | impacts/heavy-landing (earth)    | something heavy built (a building)   | 1.6 s           |
| `poof`    | spawn/poof (woodsmoke)           | pieces gone                          | 1.6 s           |
| `burst`   | pickups/collect-burst (gold)     | points scored, on the scorer's panel | 1.35 s          |
| `beam`    | pickups/loot-beam (gold or seat) | a card crafted, a quest, dominance   | cut at 1.6 s    |
| `chest`   | pickups/chest-open               | treasure: a ruin explored            | cut at 2.6 s    |
| `blast`   | explosions/small-explosion       | a bomb                               | cut at 2.2 s    |
| `dice`    | ours (`effects/dice.js`)         | a die thrown (`DiceRoll`)            | lands at 0.78 s |
| `settle`  | ours (`effects/settle.js`)       | a tile set down (`opts.w`: its side) | 0.75 s          |

Before adding a new one, use one of these: the same moment should look the same in every game.

**Sound:** an effect can carry its sound (`FX[id].sound`: ids from the `fx` pack, each at a time on
the effect's own clock). `FxPlayer` plays it as the effect starts, scaled and panned for the seat
that acted, and `playAll` says whether effects play, so the game can sound the moment itself when
they don't. Dice clack on every strike (`dice-cues.ts`). Rules: `docs/audio.md`.

## Using them in a game

1. **Anchors.** Give what an effect lands on a `data-*` attribute the game's `fx.ts` can select
   (Briarwood: `data-fx-glade` on each glade; seats already have `data-mat-seat`). Add
   `data-fx-art="<width in art pixels>"` where the art has a pixel size, so effects match it.
   Marchwall: `data-fx-cell="x,y"` on each tile, `data-drawn` on the drawn tile, and for a scoring
   the anchors its beat draws (`Floats`): `data-fx-burst` on the feature's own spots and
   `data-fx-home` where each follower going home stands. A tile set down `settle`s (dust along its
   own edges, not a crater ring over the board); a follower sent has no pixel effect but drops in
   with a ripple in its colour, so the two never look alike.
   - **Anchor to the most specific thing:** the piece that scored, the spot a follower stands on,
     never a tile's middle when the moment is about something on it. A feature over many tiles
     bursts on a few of its spots spread across it (`burstSpots`), not on its first tiles.
   - **Scale with the art:** effects keep whole pixels while an art pixel is a device pixel or
     more, and shrink with a zoomed-out board below that (`fxScale`), so a burst never swamps the
     tile it plays on.
   - **One clock:** when an effect goes with an SVG float on the board (a follower lifting off),
     both read their time from one function (`liftAt`), never two sums that can drift.
   - An anchor a beat draws may appear a frame after the effect is asked for: `FxPlayer` waits up
     to three frames for it.
2. **A pure `fx.ts`** next to the game's `beats.ts`: `fxFor(beat)` gives a beat's `FxCall[]`;
   `fxOfEvents(events)` gives the effects for events that have no beat. Test it (`fx.test.ts`):
   every beat kind is covered, only registry ids are used, and delays stay inside the beat.
3. **Wire it** in the game's `Happenings` (`events.svelte.ts`) or beats (`beats.svelte.ts`): call
   `onFx(fxFor(beat), seed)` as a beat starts (with its sound), and `onFx(fxOfEvents(fresh), seq)`
   as events arrive. Gate both with `beatFx(speed)` and `eventsFx(fresh.length)` from
   `games/beats.ts`, the same at every table. The game's
   feeds own one `FxPlayer`; the table mounts `<FxLayer player={feeds.fx} />` once. On a table
   with a `Stage`, mount it in the stage's `fx` slot as `<FxLayer … contained />`: effects are
   clipped to the board and pass under the cards and the turn bar floating over it (Marchwall).
4. **Dice**: a roll in a beat card is `<DiceRoll dice={[{ value, seat }]} faces="d6" {still} />`
   (`still` from `BeatCard`). Never draw a die any other way.
5. **A `/design` replay** (`Replay.svelte`) for each kind of beat with an effect, and check it with
   a recording, at 390 and 1440 wide, and with reduced motion.

## Rules

- **Timing.** An effect starts with its beat and its sound and is over well before the beat ends
  (start within the first half). Stagger a series 120–200 ms. One moment, one effect (plus sparks).
- **Hurrying.** When beats pile up (`BeatQueue` plays them at half speed) their effects are
  skipped; a burst of more than `FX_BACKLOG` new events plays none. A table must never flicker.
- **Reduced motion.** No effects at all; dice show already landed. The beat card says it all.
- **Size.** Effects draw in whole device pixels (`fxScale`), never smoothed, never under one.
  On the board, one effect pixel is one art pixel (`data-fx-art`) times the effect's `zoom`;
  on a panel, one CSS pixel. Keep an effect inside what it lands on, plus a little.
- **Placement (map-referenced, never camera-referenced).** Every board effect or animation must
  track its map/world anchor live (re-measuring its DOM anchor's rect and art scale every frame, or
  rendering inside the board's transformed coordinate group). Never snapshot screen/camera
  coordinates once at start time, or panning, zooming, or camera glides will detach the effect from
  its tile or glade. pixelfx puts an effect's origin where it starts (an attacker's feet, the
  ground): use `nudge` so what matters sits on the anchor. `flip` mirrors an effect (and its nudge),
  so a swipe comes from the attacker's side.
- **Colours.** Only `seatRamp` (a seat's own colour, through the effect's `tint` option) and the
  `MATERIALS` ramps. Never raw colours in a game; a new material goes in `palettes.ts`.
- **Determinism.** A seed from the event (`seedOf`, a beat's id or `seq`), so a replay looks the
  same. Effects never use `Math.random`.
- **Budget.** At most 6 live; each under 2 ms a frame (`fx.test.ts` checks every effect draws, is
  the same for the same seed, and stays in time).
- **Layering.** The canvas is over the board and the mats and under the beat card and dialogs. It
  never takes a tap.

## Adding an effect

- **From pixelfx:** copy its file (and its category's `_lib.js`) from the pinned commit into
  `vendor/pixelfx/fx/<category>/`, list it in `SOURCE.md`, register it in `FX` with a `use`, its
  material palette and, if it loops or runs long, a `cut`. Look at it first
  (`node tools/render.mjs <id>` in a pixelfx checkout) on our ground, and check its options have
  no stock character (`meta.actor`) the board doesn't have.
- **Our own:** a file in `effects/` exporting `meta` (`size`, `origin`, `duration`, `options`) and
  `create(o)` returning `{ update(dt), draw(p) }`, drawing with the core's painter and seeded
  `Rng`, nothing at `t = duration` unless it holds (like a landed die). Add a `.d.ts` for what TS
  imports from it. `dice.js` is the example: 3D, lit from the upper left like the art, a palette
  per seat.
- Never edit the vendored files; to update pixelfx, copy a newer commit over and note it.

## Adoption checklist (per game, in its M16 refit)

- [ ] Anchors (`data-fx-*`, `data-fx-art`) on what effects land on.
- [ ] `fx.ts` + `fx.test.ts`; wired in `Happenings`; one `FxLayer`.
- [ ] Every roll through `DiceRoll` (Emberholm's `RollOverlay`, Driftwake's hazard dice, Taproom).
- [ ] `/design` replays recorded at 390 and 1440, light and dark, and with reduced motion.
- [ ] No effect carries information the card or log lacks.
