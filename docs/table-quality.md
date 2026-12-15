# A game's table: the quality checklist

What Emberholm's table learned over its UI passes (M10.8, M10.9 and their follow-ups), written so
every game starts there. Each rule names the shared piece that does the work. Check a table
against all of it before calling it done, and again after a large change.

## Space

1. **On wide screens the board runs short of height, not width.** Opt into your mat as a
   column beside the board: `PlayerMat placement="side"` passed as `GameShell`'s `mine` while
   `sideMat` matches (`design/table/placement.svelte.ts`); narrow the rail (`railClass`) in that
   mode. The prompt stays along the bottom: leave it off the column and draw it under the board
   (`UnderBoard`, `Prompt big`). Measure the board at 1280×720 and 1440×900 before and after. A board that
   can turn (Quayside's town) picks the way that draws its spaces biggest in the box it gets
   (`boardSize` in `games/quayside/Board.svelte`), and scrolls only on phones.
   **The board takes all the free room.** Its background (Emberholm's sea) fills the whole
   stage, with no frame or desk around it, and the playing area is drawn as large as it can be
   (`fitView` in `games/fit.ts`).
   `design/table/Stage.svelte` is that stage: it takes the status, the prompt and the kept
   updates, measures them, and hands the board the room and what to keep clear of. A table of
   cards is a stage too (Driftwake scrolls its cards inside it; Hearts lays the trick and your
   hand straight on the felt, with no mat panel).
   **The setting is the game's own.** What covers the free space continues that game's board:
   Emberholm's sea round the island, Quayside's streets and rooftops round the town, Dustreach's
   dunes, Briarwood's woods, Driftwake's stars, Hearts' felt in the table skin's colour. Never lend
   one game's backdrop to another (water round a town reads as wrong).
   **No decoration that reads as information.** No place names painted on the board and no road
   markings or other lines that only decorate: space, colour and blocks separate the areas.
2. **Status floats in the board's free space, never on the playing area.** Dice, tracks and
   kept updates sit in slots of one size over the background, and the board is fitted clear of
   them (`games/emberholm/SeaHud.svelte`, `games/quayside/YearCard.svelte`; `games/fit.ts` does the
   fitting; big beats like the dice or a year's income still play mid-board).
   Choosers, forms and offers to you take the place of your hand and actions (`PlayerMat
floatIn="mat"`; in the side column, `float` does it already). The hand stays laid out
   underneath, so the mat keeps its height. The only things over the playing area are beats,
   and they take no taps (`pointer-events: none`).
3. **The table shows what you act on; Summary holds what you look up.** Costs, sizes, income
   tables and the bank go in the game's `Reference.svelte` (`GameShell aid`), never in a
   standing column beside the board. (Quayside's "Shops and their sizes" column and Emberholm's
   bank both moved there.)
4. **Yours on your mat, theirs on theirs.** Your holdings (Ashfleet's cities, Quayside's
   businesses) go in `PlayerMat aside`, not in the rail with the other players.
5. **The board never changes size mid-game.** Rows stay put (blocked, not hidden), the mat
   keeps one height per breakpoint (`Dock`), and the board's box is tagged `data-board` so the
   e2e runs fail if it moves.

## Saying what to do

6. **One "what now".** One `Prompt`: a headline that fits a 390px phone beside its button
   (about 25 characters; names go in the waiting chips, details in the hint), a hint that says
   how, the turn's `steps`, and one accent `PromptAction` (or `StagedActions`). Make the bar
   `big` and give it an `urgency` so it can't be missed (Emberholm's `urgency()`): `urgent`
   pulses until you act, `open` (a turn you can take your time over) pulses a few times and stays
   lit; neither moves under reduced motion (`games/urgency.ts`). When a turn offers several moves,
   the bar keeps the main one and the rest are action tiles, so the headline and hint still fit.
7. **One badge per state.** "Turn" or a status, not both (`OpponentMat` shows the status when
   there is one); ring a seat as awaited only when the table waits on it alone, not when
   everyone chooses in secret.
8. **Every action, all game long.** `ActionBar` tiles with their cost; a blocked one is muted
   and says why when tapped (never only in `title`); what you lack is outlined. A long list
   in the side column uses `ActionBar dense`, and a hand there lies in rows (`Hand rows`).

## Looks

9. **Colour means one thing.** One token per concept, the same everywhere (an Ashfleet track
   is its commodity's colour). No raw hex outside `app.css` and the skins catalog. Seat shapes
   are drawn only behind `prefs.seatShapes`.
10. **Things you hold look like cards.** One height per row, so a tray never jumps between
    phases (Quayside's tiles are as tall as its deeds); a card-back strip or a paper face and
    `--shadow-card` set them apart from buttons.
11. **Plan for the biggest values.** Long costs compress (one card and "×5") instead of
    overflowing; add `/design` states that reach the maximum (the last level, a full hand, six
    seats, long names).

## What just happened

12. **Changes play as beats, one at a time** (`games/beats.ts` `BeatQueue`): the dice,
    production, a fleet landing, a year's income. A big moment's card over the board is
    `design/table/BeatCard.svelte` (centred, `aria-hidden`, no taps, fades out on its own). Hold
    a hand-out long enough to follow (Emberholm's `TIMING`: 7s for production). The log stays
    the record and nothing waits on a beat. **Players may keep updates:** with `prefs.keepNews`
    (off by default) what a beat changed in anyone's holdings also queues until dismissed
    (`games/news.svelte.ts`, `design/table/NewsStack.svelte`; each game words its entries in a
    pure `games/<g>/news.ts`, and hands over skipped beats too). A game without an event list makes beats
    from the view changing (`games/quayside/beats.svelte.ts`). Add a `/design` replay that feeds
    the view before, then after (`routes/design/Replay.svelte`).
13. **Reduced motion:** every beat shows its final state at once; no lifts, tumbles or
    count-ups.
    **Sound** (not motion, so reduced motion keeps it; Settings turns it off): a game's
    `games/<g>/sounds.ts` maps public events to cues, `useSounds` plays them. A beat's sound
    starts with the beat, an event without one sounds from `eventCues`, never both. Your own
    doings are full volume, others' quieter and panned; nothing is named that the screen
    doesn't name (a theft's card); the screen always shows what the sound says.

## Interaction

14. **Pickers:** a tap cycles a card (`cyclePick`, `games/emberholm/picks.ts`); no faint ± rows.
15. **Popups act before they close.** Handlers capture plain values, never an `{@const}` that
    closing unmounts (Play in the card reader once did nothing for that reason).
16. **Taps:** at least 44px; near misses snap to the nearest legal spot (`games/board-hit.ts`).

## Hygiene and checks

17. Don't name custom classes after Tailwind utilities (`grid`, `short`, `pill`, `label`,
    `hidden`): the utility's rules apply too.
18. Screenshot every `/design` state of the game with
    `SIZES=table SCHEMES=light,dark AUDIT=1 bun scripts/shots.ts <dir> …` (1920, 1440, 1280,
    1024 and 390 wide), once more with `REDUCED=1` for the beats; the audit must be clean.
19. Run the game's e2e (the board never resizes) and its `mat.ts` tests.

## The M16 table standard

Learned from rebuilding Briarwood (the table players criticised most). The kit in
`web/src/lib/design/` does the work; `/design?s=kit-table` shows every piece. How to refit a table
to it, step by step, is `docs/refit.md`.

20. **Every surface comes with its ink.** A table's panels are `plate` (dark wood) and its
    cards and reference faces `paper` (parchment), the same in light and dark. Text on them
    uses `on-plate`, `on-plate-soft`, `on-paper`, `on-paper-soft`; never `ink-*`, never a
    theme-dependent tile inside a fixed one. The `plate` and `paper` utilities remap the theme
    tokens for everything inside, so shared buttons read on them. `design/contrast.test.ts`
    checks every surface/ink pair in both themes (AA, 4.5:1); add a pair when you add a surface.
21. **Text sizes on a table:** 0.8125rem at least for anything you read, 0.75rem only for a
    caption under a number. Numbers big (`num`: Inter, heavy, tabular), never in the pixel font.
22. **Seat panels grow into the room** (`SeatPanel`): portrait with the seat colour, name, the
    faction button (opens its card), the score big with a bar to the goal, key numbers in wells,
    the game's tracks (`TrackRow`), what they did last. The others' rail uses `compact`: three
    opponents and the log fit a 1440×900 window without scrolling.
23. **Reference cards have two faces** (`FlipCard`): Play (abilities, the turn step by step,
    tracks) and Learn (pieces, setup, how it plays). Fixed size, keyboard tabs, a 3D turn or a
    cross-fade under reduced motion.
24. **Say where the turn is, every turn** (`TurnBar` + `PhaseTrack`): the phases, the current
    phase's numbered steps, the part of the step being played, then what to do in large type,
    how to do it, and every answer in the same bar. The same data lights the step on the
    faction card.
25. **Art follows `docs/art-direction.md`:** painted pieces from the art kit, one set per skin,
    seat colour on the grey cloth, text never in the art.
26. **Moments play as pixel effects (`docs/fx.md`):** a beat starts its effects where it happened
    (`FxPlayer` on one `FxLayer`; registry ids only, from a pure `fx.ts` per game), every die is
    thrown by `DiceRoll`, colours are seat ramps or the kit's materials, whole pixels (shrinking with the art only on a
    board zoomed out past one device pixel per art pixel). Each lands on the most specific thing
    (a piece's spot, not its tile), and a table with a `Stage` mounts the layer `contained`, so
    effects pass under its panels. None
    under reduced motion or when beats hurry, and none carries what the card and log don't say.
27. **Sound is recorded and timed (`docs/audio.md`):** CC0 recordings built by recipe and
    credited in `art/audio/LICENSES.md`; one loudness per class, 2–4 takes of anything repeated.
    A sound that belongs to an effect is on the effect (`FX[id].sound`, timed to its frame) and
    `beatCues` sounds it only when effects don't play; dice clack on every strike. Yours full and
    centred, others' quieter and panned. An ambience loop and a music track (off at first) per
    game, on their own sliders, fetched only after a tap.
28. **The look is a theme (`design/themes.ts`):** panels and the rulebook read only theme tokens
    (plate and paper colours, `--plate-fill`, `--plate-frame`, `--plate-radius`, `--plate-shadow`,
    `--plate-blur`, `--font-table`, `--rule-*`); no component hard-codes a panel's radius, border,
    shadow or font. A new theme is one entry in `THEMES`; `themeStyle` refuses any other token and
    `contrast.test.ts` checks its pairs. Smoke is the default; a room skin may name its theme (`Skin.theme`, given to `GameShell` as
    `watch.theme`), and `?theme=<id>` previews another.
    A premium theme may add **props** through the `--deco-*` tokens (bar, panel, rule), drawn only by
    `table/Deco.svelte` in `TurnBar`, `SeatPanel` and `Rulebook`: they never take a click, never
    cover text or a control (check at 390 px and desktop), and their one motion (a steam puff when
    your turn starts) is off under reduced motion.
29. **The rulebook shows first** (`Rulebook`, `rulebook/*`): Play is the turn as `StepCards` and
    what scores as `PointCards`, each with a picture from the game; Learn is `Rule`s of a lead and
    at most about 40 words beside a picture, with `Callout`s for what is easy to miss, `Example`s
    with real numbers and `<details>` for the long tail. Tabs in the header, search and text size
    behind two small buttons, the contents list only from four rules up.
30. **A painted board stays smooth** (Marchwall's `Board`, `TileLayer`, `Surroundings`): the
    pictures sit on layers of their own, each moved by the camera's CSS transform (composited
    while it moves, then painted sharp), so pans, glides and anything animating over the board
    never repaint them. The ground round the board is a CSS background on a wide area in board
    units, never an SVG `<pattern>` or a screen-space background that moves. Only tiles in view
    (a screen-sized margin) are drawn, only those ever load 2x files, with hysteresis on the
    switch, and a bigger file swaps in once decoded (`design/decoded.svelte.ts`). No CSS
    `filter` on pieces drawn many times. The engine works out heavy per-move hints (Marchwall's
    previews) only in the private view of the seat that needs them.
