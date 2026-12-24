# The table standard

How a game's table is built and shown (M17). Every table follows it once refit, so a change in the
shared code (`web/src/lib/design/`) fixes every game, and a player finds the same things in the same
places at every table. Quayside is the worked example (`web/src/lib/games/quayside/`).

Each tenet below says what the rule is, why, which shared part does the work and how it is
checked. Where a check is automatic, breaking the rule fails a test or a script. The checks are
listed together under [Checked](#checked).

All six tables are on it, and so is the code: the old layout, pixel effects and tutorial card are gone.
`tenets.test.ts` and `symbols.test.ts` hold every game with a `*Table.svelte` to it from its first day.

Related standards: `docs/motion.md` (what just happened), `docs/art-direction.md` (painted art),
`docs/audio.md` (sound), `docs/refit.md` (how a refit runs, in order).

## The shape of a table

A table renders inside `GameShell` and lays itself out with
`design/table/TableFrame.svelte`. Every region is named (`data-region`) and sized before anything
opens:

```
Wide (desktop, tablets, phone landscape)        Narrow (phone upright)
┌ me ──────┬ opponents ─────────────────┐        ┌ you │ opponent ┐  2-column grid
│ head     ├ board ─────────────────────┤        │ opp │ opp      │
│ sections │  (overlay: the dock)       │        ├ board ─────────┤
├──────────┴────────────────────────────┤        ├ sheet: tabs ───┤  one tab per section
└ bar ──────────────────────────────────┘        └ bar ───────────┘
```

- **me:** your own card (`head`) and your sections: your hand, offers and holdings, each a ruled
  card with a mono header and a note on the right ("Your tiles · 5 tiles"). On phones your card
  is the slim cell in the grid, and the sections become tabs in the thumb sheet (one height
  whatever the tab).
- **opponents:** one `SeatTile` per player, all the same height.
- **board:** the game's own setting to every edge (`design/table/Stage.svelte`). A choice in the
  making docks over its margin (`overlay`).
- **bar:** one `TurnBar`, fixed to the bottom.

## Tenets

### 1. Nothing moves when something opens

Opening a trade, a picker or another sheet tab never moves or resizes another region, and the
board never changes size during a game. Rows that come and go keep their space (blocked, not
hidden). An empty status line stays as an empty line. A card that may show a button keeps the
button's height.

- **Parts:** `TableFrame` (regions sized up front), `Stage` (the board fitted once, its box tagged
  `data-board`), `MarginDock` (a choice docks over the board instead of pushing it).
- **Checked:** `bun scripts/stability.ts <game>` measures every region through each design
  state's walks and every sheet tab, and fails on any shift. The game's e2e fails if a
  `data-board` box changes size during a full game.

### 2. One bar says what to do, and every answer sits with its question

The bar under the board says where the turn is (`PhaseTrack`), what to do in large type (a
headline of about 25 characters, which fits a 390px phone beside its button), how to do it, and
holds the answer. One main answer is solid, and at most one more sits beside it. An answer that
belongs to a choice in the making lives in that choice: Quayside's "Send to Ada" is the foot of
the offer it sends, not a second button in the bar. While a story plays, the bar's caption is the
story's step, and its controls are the step count, 2× and Skip (`StoryControls`).

- **Parts:** `design/table/TurnBar.svelte`, `design/table/PhaseTrack.svelte`,
  `design/StagedActions.svelte` (a move you can undo before it is sent),
  `design/motion/StoryControls.svelte`.
- **Checked:** `bun scripts/behaviour.ts record|compare` (what each design state offers),
  `stability.ts` (the bar's fixed height).

### 3. A player is one card; the cards in a row share one height

A player's card shows who they are, what they are doing and a few numbers on the name row: what
the board and their hand don't already show (Quayside: lots and income). Never give one number
its own box. Their face-up things sit in one row under a rule. When the row fills, the pieces
overlap more (a fan) rather than wrap, so every card keeps one height. Tapping a card only ever
shows that player (their pieces lit on the board, or their side in a sheet on phones). Acting
towards them (an offer) is its own button, never the card's tap.

Your own card puts the same few numbers on the name row ("You +130k/yr", your lots under it),
your score big on the right (the name row wraps under a tag such as "Your turn", never runs under
the score), and under a rule what you own (Quayside's businesses as two-column
chips). Your hand is a ruled card of two-column chips: the piece's picture with its plate and ×N,
then its name.

- **Parts:** `design/table/YourCard.svelte` (snippets `note` beside your name, `under` below your score, and
  what you own as `children`),
  `design/table/SeatTile.svelte` (`contents`, `actions`, `compact` on phones), the game's own row
  (`games/quayside/Opponents.svelte` fans, `games/quayside/MyBusinesses.svelte`,
  `games/quayside/Tray.svelte`).
- **Checked:** `stability.ts` (the opponents region holds its height through every walk), the
  screenshot audit (overflow).

### 4. One symbol per thing

Each object a game has (a lot you own, a shop, a tile, money) is drawn one way everywhere: on
the board, on cards, in offers, in news, in motion. A game names its objects once in
`games/<g>/symbols.ts`, on the shared `design/symbols.ts`, and draws them with `design/Sym.svelte`.
No inline glyphs and no stand-ins (a card back for a tile).

- **Checked:** `web/src/lib/games/symbols.test.ts` (no two objects drawn alike, nothing drawn
  outside `symbols.ts`).

### 5. A choice lights what it touches, where it lives

A choice in the making (a trade being composed) does not repeat the board in a form. It docks
over the board's emptiest margin (on a phone, over its lower part,
while the camera frames what it touches). What it moves is lit where that thing already is: what
leaves you is ringed in your colour, what comes to you in theirs, with a solid Give/Get tag, and
everything else in that place steps back. Never join things with lines. The dock is see-through
all over: what sits on it is half-clear with haloed letters, and only the main answer is solid.
"See board" (hold it, or hold Space) fades it away. Things already made (offers to answer, yours,
others') never grow your side of the table: on a wide screen they live in the same dock, which
appears with the first of them (with none, nothing covers the board) and × folds to a chip in its
corner. They sit folded to what they move, and one is open with its answers: the one you open,
else the first waiting on you (edged in the accent, lit on the board). On a phone they are a sheet
tab that is there for the whole phase, so the tabs never change. Nothing jumps between the dock
and your sections.

- **Parts:** `design/table/MarginDock.svelte`, `design/table/spotlight.svelte.ts` (`give` in
  your colour, `take` in theirs), the `spot-lit`, `spot-tag` and `spot-dim` utilities in
  `app.css`, `--seat-tag-N` (a seat colour deep enough for small words in `--on-seat-N`). In
  Quayside, `games/offers.svelte.ts` decides where offers show, and
  `games/quayside/OfferFold.svelte` is the one offer card (folding in the panel and the Offers
  tab, open in a player's side, `settled` when turned down).
- **Checked:** the screenshot audit (contrast of tags and text over the board, tap targets) with
  the dock open (`#click=Make an offer`); `tenets.test.ts` (the dock's buttons are half-clear and
  its solid answer drops the halo).

### 6. The board holds still where it fits

On a wide screen a board that fits is fixed: no pan, no zoom, no zoom buttons. Only phones pan
and pinch, and they show "Fit" only after you have moved away from the start. During a story on
a phone, the camera glides to each step's spot. The board's setting is the game's own (a town's
streets, never another game's sea), and nothing that only decorates reads as information (no
painted place names).

A map that **grows as you play** (Marchwall) can't fit for ever, so it is the exception: it pans and
zooms on every screen, with + − and Fit in its corner. It frames the whole map by itself, comes
closer only when the places to tap would be under 44px, and a player who has moved it is left alone
until the next thing they must see (`games/marchwall/camera.ts`).

- **No camera at all** is better still, where the board can be laid out to fit every size: Taproom's
  tavern is an HTML layout that takes the room it is given (`data-fits` on its board), so a phone
  never pans either.
- **Parts:** `design/table/PanZoom.svelte` (`still`, `focus`, `buttons`); a game's pure framing
  of what a phone's camera shows (Quayside: `framing` in `games/quayside/town.ts`).
- **Checked:** the e2e board-size check, screenshots at every size, and `tenets.test.ts` (a still
  camera has no zoom buttons).

### 7. What just happened is told as a story

Each update becomes one story, played one player at a time (the others first, you last; one cause
that pays several players pays them all at once): cause,
then result, said in words in the bar. The table shows what the story has reached, and the
game never waits for it: while a story plays, the table draws the update it tells, so the next
scene (a new hand, the next prompt, the results) waits its turn. An update that also starts the next round is
told as the round that ended (Quayside: `sceneFor` in `story.ts`, so next year's deeds wait for
the payout). Trades while trading continues are asides played over the live table. The full rules are in `docs/motion.md`.

- **Parts:** `games/story.svelte.ts` (`useStory`: the `Director`, and the bots, tutorial and music that
  wait for it), `design/motion/` (`MotionLayer`, `StoryControls`, `ReplayButton`, `story.ts`), the
  game's pure `games/<g>/story.ts`.
- **Checked:** `tenets.test.ts` (a table plays stories through `useStory` and draws from
  `director.scene`, and starts no animation or sound beside them), the game's
  `story.test.ts` and `director.test.ts`.

### 8. Colour and type come from tokens

The zine tokens set every surface and ink (`--bg`, `--surface`, `--ink`, `--rule`, the hard
shadows, one vermilion `--accent` for the main action, focus and "your turn"). Seats use
`--seat-N`, `--on-seat-N` and `--seat-tag-N`, always through `seatVar(seat, kind)` and
`litStyle(seat)` in `design/table/seats.ts` (never `var(--seat-{n % 8})` by hand), and a game's own colours are `--<game>-*` tokens,
all in `app.css`. A component never writes a hex colour. Headings are Bricolage (`font-brand`),
text Plus Jakarta, labels mono uppercase (`stamp`), numbers tabular (`num`). Text you read is at
least 0.8125rem; 0.75rem only for a caption under a number. Never name a component's class after
a utility (`grid`, `label`, `ring`…): the utility's rules would apply too.

- **Parts:** `web/src/app.css` (tokens and utilities), `design/themes.ts` (a theme sets the same tokens, "Themes and tiles" below).
- **Checked:** `web/src/lib/design/contrast.test.ts` (every text pair, 4.5:1, light and dark),
  `tenets.test.ts` (no raw hex and no utility-named class, in refit games and in `design/` and
  `screens/`, with a shrinking list of exceptions; no seat colour built by hand in a refit game
  or `design/table/`).

### 9. Everyone can use it

Every tap target is at least 44px. Text meets WCAG AA over whatever is behind it. Every control
has a name. Under reduced motion nothing moves: the end state shows and the bar says it in a
line (`app.css` cuts every CSS animation; script-driven motion checks `prefersReducedMotion`).
Light and dark both work. Seat shapes are drawn only when `prefs.seatShapes` is on.

- **Checked:** `SCHEMES=light,dark AUDIT=1 bun scripts/shots.ts …` at 390 and at 1024, 1280,
  1440 and 1920 (`SIZES=table`): a card's width changes with the window, and a row that fits at
  one width can overrun at the next. Once more with `REDUCED=1`. The audit fails on overflow, small targets, low contrast, unnamed
  buttons and CSP violations.

### 10. The end of a game says how it went

The results are a zine card: the standings counting up in seat colours and, when the game keeps
one, a chart of how it went (a line per player through the rounds, drawn in). "Look closer at the
game", a boxed button so it reads as one, opens the details in the same card: the chart large, each view the game offers (money,
income…), drag across rounds to zoom, read a round by pointing at it, players hidden or shown,
and the numbers.

- **Parts:** `screens/Results.svelte` (`trend`, `breakdown`, `look`), `design/TrendChart.svelte`
  (a line per player), `design/CountChart.svelte` (bars for the whole table: what the dice rolled,
  against how often each was likely)
  (`explore`, `fit`). The game gives its series (Quayside: `moneyTrend` and `yearRows` in `games/quayside/money.ts`).
- **Checked:** `design/trend.test.ts`, the screenshot audit on the game's finished state.

### 11. The rules show first

The header's "Play · Learn" opens the game's rulebook on the site's paper. Play is the quick
reference (the turn as step cards, what scores). Learn is short rules, each beside a picture from
the game, with callouts for what is easy to miss and examples with real numbers.

- **Parts:** `design/Rulebook.svelte`, `design/rulebook/` (`StepCards`, `PointCards`, `Rule`,
  `Callout`, `Example`), the game's `Reference.svelte` and `HowToPlay.svelte`.
- **Checked:** screenshots of the rulebook in light and dark with `AUDIT=1`.

### 12. One place for each thing

Each thing lives in one place. What you act on is on the table, and what you look up is in the
rulebook's Play page (costs, sizes, income tables). Yours is in your card, theirs in theirs.
Popups capture plain values before they close, so their buttons still act. Plan for the biggest
values (six seats, long names, a full hand): add `/design` states that reach them.

### 13. Where you can act is marked, and the mark moves

Whenever a move is yours to make on the board or in your hand, every place it can be made carries
the same mark: a dashed edge in the accent that marches slowly (about 1.2s a lap), with a light
wash on the board. When the turn asks for one thing, it shows before you start (all the empty
lots you could build on), and narrows as you choose (once a tile is picked, only the lots it fits).

When a turn lets you do several things at once and asks for none of them (Emberholm's main phase),
the board stays clean: the **buttons** that start each move wear the marching dashes and say
"Ready", and pressing one marks its places on the board. Never mark every possible move at once,
and never give each kind of move its own bright colour: both were tried and rejected. The exception
is a piece of yours that can act from where it stands (a guard): it keeps a thin, still, faint ring,
and that same ring turns the accent when you pick it (one ring, never a second over it).
A mark is about 2px on screen, so it never hides the piece or the land under it.

A piece of yours that can act is always tappable, even when it can do nothing now: its actions
show in the bar, faded, and each says why. A place you can tap but aren't
expected to (a lot during trading, outside the offer form, which starts an offer) gets only a ring
on hover and focus, so the board doesn't light up all over. What you've picked is filled solid.
Under reduced motion the dashes hold still and are drawn a little bolder.

- **Parts:** the `act-mark` utility in `app.css` (an SVG shape with `pathLength="100"`, so the
  dashes are a fixed share of any edge; `--act-w` sets the width), `design/ActMark.svelte` (the
  same edge round a card or a tile in your hand), the game's pure `games/<g>/marks.ts`, one rule
  that says per place whether it is marked, tappable or neither, so the two never drift.
- **Checked:** `games/<g>/marks.test.ts` (each phase marks what it should), `tenets.test.ts` (a
  refit game has `marks.ts` with its test and draws the shared mark).

### 14. Your colour is unmistakable

Seat colours change every game, so you never have to remember yours. Your card names it next to
"You" (a swatch and the word: "orange"), the game opens with a short step that lights your card and says it in the bar ("You are orange"), and every piece of yours on the board carries your picture in a badge in your
colour. Other players' pieces have no badge.

- **Parts:** `design/table/seats.ts` (`SEAT_COLOURS`, one name per `--seat-N`),
  `design/table/YourColour.svelte` (in `YourCard` and `SeatTile` when `you`), the game's board
  (Quayside: the `data-mine` badge in `Board.svelte`).
- **Checked:** `design/table/seats.test.ts` (a name for every seat token), `tenets.test.ts` (a
  refit game draws its own pieces with `data-mine`).

### 15. A reply to you is never only a toast

When someone answers something you did (turns your offer down, takes it, passes), it shows in
three places at once: on the thing itself where you keep it (Quayside: the offer stays in your
Offers, stamped "Turned down by Ada", with Try again and Dismiss, until you act or trading ends),
on their card for a few seconds ("No thanks", a `spot-tag` in their colour), and in its own sound.
On a phone the sheet opens on that section and its tab counts it. The toast stays for screen
readers and as a line in Talk & log.

- **Parts:** `SeatTile`'s `say` (a word on a card that takes no room), the game's state
  (Quayside: `trade.refused`, `RefusedOffer.svelte`, `fateOf` in `table.logic.ts`).
- **Checked:** `games/quayside/table.logic.test.ts` (which vanished offers count as turned down),
  `bun scripts/stability.ts <game>` (the tag and the stamped card move nothing).

### 16. Sound fits the action, and amounts climb

Each moment has a sound made for what it is in the game's world (Quayside: a deed is paper and a
stamp, a shop is a wooden sign and hammer taps, an offer is the shop door's bell), never the
shared card and chip clips (`piece.place`, `card.flip`, `chip.*`). Money
or points counted in play a run of ticks: more ticks for more (one per unit, at most 12), each a
note higher up a major pentatonic scale, and a till or chime at the end of a big sum. The number
on the card rolls up with the ticks, so you hear and see the same climb.

- **Parts:** `audio/cue.ts` (`countUp`), the game's recorded pack
  (`web/scripts/sfx/recorded/<g>.ts`, `docs/audio.md`), the story's `tag` parts for the roll.
- **Checked:** `audio/cue.test.ts` (more ticks and higher notes for more), `tenets.test.ts` (no
  casino clips in a refit game, and its `story.ts` counts with `countUp`).

### 17. The tutorial speaks beside the action, and waits for the story

A tutorial step's card sits next to what the step is about, with a pointer, on the side that
covers nothing in play: not the target, the places you can act (`act-mark`), what is lit, an open
offer, the trade panel or the bar. Your side of the table and the rivals' cards are covered only
when nothing near is free; failing that, the card goes over the middle of the board. Nothing is
dimmed: the board's own marks say where to act. While a story plays the card shrinks to one line,
a "watch" step ends only when the story does, and scripted rivals wait. On a phone the camera
frames the lot a step points at, and a target below the sheet's fold scrolls into view.

- **Parts:** `tutorial/Anchored.svelte` (`Callout`, the ring),
  `tutorial/place.ts` (where the card goes, pure), `tutorial/keep.ts` (what it keeps clear), and
  the table's stories (`useStory` reports them). A table can mark
  more it must not cover with `data-tut-keep`. `docs/tutorials.md` has the rest.
- **Checked:** `tutorial/place.test.ts`, `tenets.test.ts` (every table's stories go through `useStory`), and `e2e:<g>-tutorial` (the card never overlaps its target, measured once it has glided to its
  place).

## Layouts from the mocks

The user drew or mocked each of these during Quayside's refit. A new table copies their shape
with its own pieces. Sizes are for a wide screen; phones keep 44px taps.

**An opponent's card** (`SeatTile`, the compact opponent bar mock). One head row, then one row
of what they hold, under a hairline:

```
┌──────────────────────────────────────────────────┐  2px seat-coloured edge, 12px radius
│ [crest] Basil  16 lots  [1 offer]      [⇄ Offer] │  crest 32px square; name bold 12–13px;
│         +130k/yr                                 │  stats mono 10–11px; income in --good
├╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┤  hairline
│ [t₄][t₅][t₅][t₆][t₆]…                           │  32px tiles: plate number bottom right,
└──────────────────────────────────────────────────┘  ×N top left; a full row fans, never wraps
```

Only what the board and their hand don't show goes on the head (lots and income, not shop or
tile counts, not progress like "Cooper 2/4"). The offer badge sits by the name, and Offer is its
own button at the right end, full height on a phone's compact card.

**Your card** (`YourCard`, the player-area sketch). Who and what you're worth, then what
you own, then your hand in its own ruled card:

```
┌ You ■ orange      423k ┐   name row: "You", your colour, income; it wraps, never under the score
│ +130k/yr  ⚑ 16 lots     │
├ YOUR BUSINESSES  3 active┤   mono header, a note on the right
│ [Bakery 3/4 +40k][Cooper 2/4 +20k]   two-column chips: picture, name, size, what it pays
│ [7 single shops      +70k]
└─────────────────────────┘
┌ YOUR TILES      5 tiles ┐   a ruled card of two-column chips: picture with plate and ×N, name;
│ [Sailmaker][Fishmonger GIVE]        no "Yours 1/3": the board and the chips already say it
└─────────────────────────┘
```

On a phone your card is the slim cell in the grid and the sections are the sheet's tabs.

**The offers panel** (`MarginDock` with `OfferFold`, the multi-offer mock). Shown over the
board's right margin only while there is an offer; × folds it to a chip in its corner:

```
┌ Offers (2)          👁 See board  × ┐   header: title, count pill, See board, ×
│ ┌ ● Basil offers anyone  [43s] ⌄ ┐  │   folded: seat dot, who to whom, timer pill, chevron
│ │ GET ⚑ Lot 24 · Tavern ⇄ GIVE ◇5 +30k│   one line: what each side moves, cut short, no wrap
│ └─────────────────────────────────┘  │
│ ┏ ● Your offer to anyone [43s] ⌃ ┓  │   open: 2px ink edge (accent when it waits on you)
│ ┃ ┌ GIVE ◇3      →     GET 5,000 ┐ ┃  │   the exchange strip, one ruled box
│ ┃ Pick who gets it                 ┃  │
│ ┃ [● Ada   ready        ✓ Trade]   ┃  │   a row per taker, its answer at the end
│ ┃ Declined: Basil       [Withdraw] ┃  │   one footer row: what happened, then the action
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛  │
└──────────────────────────────────────┘
```

One card is open at a time (opening one folds the other). Cards have no fill of their own, like
the offer form's parts: only the chips and the main answer are filled, so the board shows
through. The panel is dense on a wide screen (rows about 30px, mouse-sized buttons). On a phone
the same cards sit in the Offers tab at 44px.

**The results** (`Results`). A zine card on the paper: standings counting up in seat colours,
then the chart of how the game went drawing itself in, then a boxed "Look closer at the game"
that opens the chart large in the same card.

### A card (from the Magic card they sent)

Every painted card in every game is `design/GameCard.svelte`. A game's `CardFace` only fills it in.

```
┌──────────────────────┐  one dark edge, 3px, the same in every game
│┌ ◆ Name ────── cost ┐│  name bar: suit or kind, name, what it costs or ×n
│└────────────────────┘│
│      the painting    │  fills the card to its edge, behind everything
│┌ Kind ─────── worth ┐│  type line, with its symbol, points or dice
│└┬──────────────────┬┘│
│ │ all it does      │ │  half-clear box, grows upward, never cut off
└─┴──────────────────┴─┘
```

- The game's colour tints the plates and their hairlines, never the outer edge.
- The painting is drawn 3% past the edge, since painted cards rarely end cleanly at theirs.
- Smaller, it drops plates and never cuts letters: under 8.25rem wide the type line goes, under
  5.3rem the text goes (tap to read it), under 4.25rem only the name is left. `keep` holds a box of
  symbols that reads at any size (a Taproom guest's die and pay).
- In a fan, leave the text out: a neighbour covers half of it.

## Lessons

What the user corrected, table by table, as rules, each held by a tenet above:

| Lesson                                                                                                                                                                                                                                                                                                                                                | Why                                                                                                                                                            | Tenet |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| No zoom or pan on a board that fits a wide screen; only phones move the map.                                                                                                                                                                                                                                                                          | A fixed board is easier to read; zoom buttons were noise.                                                                                                      | 6     |
| A see-through panel is see-through all over; only its main answer is solid.                                                                                                                                                                                                                                                                           | Opaque parts on a clear panel hid the board and looked off.                                                                                                    | 5     |
| No glow behind text on a solid fill.                                                                                                                                                                                                                                                                                                                  | The halo blurred "Your side" when that tab was selected, and "You get" when stylesheets loaded in another order: `MarginDock` leaves solid grounds out itself. | 5, 9  |
| An outline sits outside what it frames, never over it.                                                                                                                                                                                                                                                                                                | A white outline over tiles made them look broken.                                                                                                              | 3     |
| No predictions ("After this trade: +10,000").                                                                                                                                                                                                                                                                                                         | They depend on moves still to come and are easy to get wrong.                                                                                                  | 12    |
| A thing has one home and never moves between two.                                                                                                                                                                                                                                                                                                     | Offers jumping between the panel and your side confused.                                                                                                       | 5, 12 |
| Your side never resizes for something that comes and goes.                                                                                                                                                                                                                                                                                            | Offers growing your sidebar moved everything under them.                                                                                                       | 1     |
| Name a control for what it does ("See board", not "Peek").                                                                                                                                                                                                                                                                                            | "Peek" didn't say what it did.                                                                                                                                 | 9     |
| Closing an overlay (rules, a sheet) never asks to leave the table.                                                                                                                                                                                                                                                                                    | Clicking outside the rules asked "Leave the table?".                                                                                                           | 12    |
| A secondary action that matters is a boxed button, not bare text.                                                                                                                                                                                                                                                                                     | "Look closer at the game" didn't stand out.                                                                                                                    | 10    |
| One story at a time; the next scene waits for it.                                                                                                                                                                                                                                                                                                     | Next year's deeds showed during the payout.                                                                                                                    | 7     |
| No trails between places; each business pays as its own step.                                                                                                                                                                                                                                                                                         | Trails cluttered the board; one total told nothing.                                                                                                            | 7     |
| One roll pays everyone at once.                                                                                                                                                                                                                                                                                                                       | A step for each player was over ten seconds a roll.                                                                                                            | 7     |
| What pops up over the board has no ruled box: `pop-tag`, `pop-sheet`.                                                                                                                                                                                                                                                                                 | Framed labels over the board were ugly.                                                                                                                        | 7     |
| Your side fits a tablet on its side (1024×768) without a scroll; what can be pressed stays 44px.                                                                                                                                                                                                                                                      | Half the cards were out of sight under the actions.                                                                                                            | 1, 9  |
| Sounds belong to the game's world, and climb with the amount.                                                                                                                                                                                                                                                                                         | Casino chips suited no action in a harbour town.                                                                                                               | 16    |
| Your colour is named, and your pieces wear your badge.                                                                                                                                                                                                                                                                                                | Colours change every game, and players forgot theirs.                                                                                                          | 14    |
| A hand over its limit turns red, and every hand with a limit says it ("5 / 4 max").                                                                                                                                                                                                                                                                   | A player over the limit wasn't warned.                                                                                                                         | 13    |
| Several actions open at once: light the buttons, mark the board only once one is pressed.                                                                                                                                                                                                                                                             | Every spot marked at once was overwhelming, in any colour.                                                                                                     | 13    |
| The button that starts your turn (Roll) is the biggest in the bar.                                                                                                                                                                                                                                                                                    | It was small and easy to miss.                                                                                                                                 | 5     |
| Every place you can act is marked, and the mark moves.                                                                                                                                                                                                                                                                                                | Static dashes were hard to spot at a glance.                                                                                                                   | 13    |
| A refusal shows on the offer, on their card and in sound.                                                                                                                                                                                                                                                                                             | A toast saying an offer was turned down was easy to miss.                                                                                                      | 15    |
| The tutorial card sits beside the action, never on it, and waits for stories.                                                                                                                                                                                                                                                                         | A corner card was far from what it described.                                                                                                                  | 17    |
| No redundant labels ("Yours 1/3"), no stat boxes for one number, no progress chips on opponents.                                                                                                                                                                                                                                                      | They took space and attention from what mattered.                                                                                                              | 3     |
| A card says what it does on the card itself; opening it shows the same card, larger.                                                                                                                                                                                                                                                                  | A panel of text beside the card split one thing in two.                                                                                                        | 4     |
| A good is its painted card wherever there is room for one (hand, trade, costs), not a coin.                                                                                                                                                                                                                                                           | The small coins wasted the square and hid the art.                                                                                                             | 4     |
| A cost shows the actual cards to pay, big enough to count; ones you lack are softly greyed.                                                                                                                                                                                                                                                           | Tiny, very faint coins hid the cost from new players.                                                                                                          | 3     |
| Mockups and sketches come before building, and every part ends in a review page.                                                                                                                                                                                                                                                                      | Each part was agreed from a mock first.                                                                                                                        | —     |
| A piece going up falls in, and a label says who built what.                                                                                                                                                                                                                                                                                           | Without comparing boards, nobody saw what had changed.                                                                                                         | 7     |
| What a player receives stays by their card (picture, amount, name) until all are paid.                                                                                                                                                                                                                                                                | Cards flew past; who got what, and how much, was lost.                                                                                                         | 7     |
| A change that decides the game gets its own moment over the board.                                                                                                                                                                                                                                                                                    | A city track going up was only a number changing.                                                                                                              | 7     |
| Cards share one frame across games, on the art to its edge: name and cost, type, a half-clear text box.                                                                                                                                                                                                                                               | Each game had its own border, and none fitted its painting.                                                                                                    | 4, 8  |
| A player's sheet is wide enough not to scroll on a desktop, and see-through like the trade panel.                                                                                                                                                                                                                                                     | It scrolled on a screen with room to spare.                                                                                                                    | 1, 8  |
| When anything in a group will do, one edge runs round the group.                                                                                                                                                                                                                                                                                      | Eight marked contracts are noise; none marked is a riddle.                                                                                                     | 13    |
| Every overlay is in the table's theme, a player's sheet too (`PlayerSheet`).                                                                                                                                                                                                                                                                          | It still opened in the old look.                                                                                                                               | 8     |
| A second tap on anything picked puts it back, planned cards too.                                                                                                                                                                                                                                                                                      | A card added to the Edict stayed picked however often it was tapped.                                                                                           | 2     |
| Cards lie side by side where there is room; a fan is for phones (`GameCard`'s `alone`).                                                                                                                                                                                                                                                               | A clumped hand on a wide screen hid the cards for nothing.                                                                                                     | 3     |
| Everything pressable now has the one moving mark; once one is chosen, the others hold still.                                                                                                                                                                                                                                                          | Actions, cards and rows gave no sign that they could be pressed.                                                                                               | 13    |
| While a place is asked for, the rest of the board is veiled.                                                                                                                                                                                                                                                                                          | Marks alone were lost on a busy painting.                                                                                                                      | 13    |
| A place can be tapped first: it lists what can be done there.                                                                                                                                                                                                                                                                                         | Players look at the board before the buttons.                                                                                                                  | 5     |
| Only this step's actions show; later ones are not greyed among them.                                                                                                                                                                                                                                                                                  | A wall of greyed buttons hid the two that worked.                                                                                                              | 13    |
| A player's own board is its controls: a track, a minister, a price is the button for itself.                                                                                                                                                                                                                                                          | Boards and buttons said the same thing twice, and neither had room.                                                                                            | 12    |
| Something that can be used several ways is tapped first, then asks which.                                                                                                                                                                                                                                                                             | Tapping a card again to cycle its uses was guesswork.                                                                                                          | 5     |
| A map is laid out for the stage it is on, and nothing that grows covers a road.                                                                                                                                                                                                                                                                       | One fixed shape left bare sides, and trees hid the paths.                                                                                                      | 6     |
| What is on your card is its own button (an Edict row, a building track), never repeated beside it.                                                                                                                                                                                                                                                    | The same thing stood in three places.                                                                                                                          | 12    |
| Every way to spend a turn stands in one place, on the thing itself (the cards, the ticket pile, the piece you build), each with the same mark. The bar then only says what is going on.                                                                                                                                                               | Marked cards beside a plain Build button read as "take a card"; a pile here and its button in the bar were two places for one action.                          | 5, 13 |
| Nothing you can't press wears a mark or sits inside one.                                                                                                                                                                                                                                                                                              | A count of tickets inside the marked edge looked like a button.                                                                                                | 13    |
| A turn that is one of several actions is ONE panel, “Choose one action”: a boxed choice each, OR between them, a moving edge round each you may do (never one round the whole panel), the picked one with the accent edge and a full dot; cards stay painted cards with the name on the art; one that can’t be taken back gets its own button inside. | A strip, then separate panels, both left it unclear that you do only one of them. The user’s mock settled it (`games/mainline/Turn.svelte`).                   | 1     |
| Every opponent sits in one row of equal cards, as they sit round the table, tagged with what they are to you; no player gets a tall box while another is a pill.                                                                                                                                                                                      | Two boxes were mostly empty, and the fourth player looked like an afterthought.                                                                                |       |
| What a picked card can be used for always stands in the bar, greyed until a card is picked, each with its price or why not.                                                                                                                                                                                                                           | A hint in words left players guessing that a card could be sold or buried.                                                                                     |       |
| Figures by a name are the pieces themselves, small, not line icons.                                                                                                                                                                                                                                                                                   | Outline symbols said nothing about the game.                                                                                                                   | 2     |
| Something you can't afford still opens, and shows what is missing as empty places in its colour.                                                                                                                                                                                                                                                      | A route that did nothing when tapped taught nothing.                                                                                                           | 3, 13 |
| A move with a gamble in it says the gamble before you pay, with what you would have left.                                                                                                                                                                                                                                                             | Tunnels cost more than their picture says.                                                                                                                     | 12    |
| How far the end is, and who leads each race for a bonus, always stand on the table.                                                                                                                                                                                                                                                                   | Nobody could tell when the game would end or who had the longest line.                                                                                         | 3     |
| The board after the game says what each piece scored, player by player.                                                                                                                                                                                                                                                                               | A total doesn't show what won.                                                                                                                                 | 12    |
| Picked is a filled box with a tick, never only a darker shade.                                                                                                                                                                                                                                                                                        | Chosen tickets looked like the others.                                                                                                                         | 2     |
| Names on a board never lie over its tracks, and tapping a name taps its place.                                                                                                                                                                                                                                                                        | City names were drawn across the routes.                                                                                                                       | 6     |
| A board that can show another player's things carries a band in its owner's colour, always in the same place, with the way back to yours in it (Hedgerow's `Band.svelte`).                                                                                                                                                                            | It wasn't clear when the view had switched to someone else's board.                                                                                            | 3     |
| What a turn can be stands in the bar, all of it, always, in the colours of the places it uses; each says what it gives now, or why it can't be done (`Actions.svelte` in Hedgerow, `Deeds.svelte` in Colossi).                                                                                                                                        | Actions looked like passive text on the board.                                                                                                                 | 2     |
| Things everyone shares are separate panels, each with its name; your own things are one tight panel with no gaps.                                                                                                                                                                                                                                     | One row held a deck, dice and goals with nothing between them.                                                                                                 | 3     |
| A card you can't play says what it still needs, on the card.                                                                                                                                                                                                                                                                                          | The hand didn't say why nothing could be done.                                                                                                                 | 13    |

## Pop-ups: what opens over a table

Every one of them, by what it is for. If a new one fits none of these, it is probably a line in the
bar.

| It is…                           | It looks like…                                                                                                                               | Example                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **An event** (a story step)      | The real card or piece, large, with a stamp or a `pop-tag` on it. No box round it, and nothing said twice: the bar has the words.            | Driftwake's contract stamped Done; Marchwall's "Fits nowhere" |
| **An amount** landing on someone | A `pop-tag` pill in their colour, on the thing that earned it.                                                                               | Quayside's payouts                                            |
| **A thing to read** by a spot    | `pop-sheet`: paper, a few words, beside the spot and never on it.                                                                            | Marchwall's note on a feature                                 |
| **A choice between things**      | The things themselves, drawn as on the board, not a list of their names.                                                                     | Briarwood's losses; Taproom's bonus cards                     |
| **A choice about a place**       | `MarginDock` with `beside` set to that place: the panel goes to the other side when it would cover it.                                       | Briarwood's losses in a glade                                 |
| **Cards to look through**        | A centred `Sheet size="l"` with every card whole in a grid, so nothing opens a second time. Several piles share one sheet under `SheetTabs`. | Briarwood's and Driftwake's piles                             |
| **A player's side**              | `PlayerSheet` in a glass `Sheet`, wide enough on a computer to need no scrolling (two columns if it must).                                   | Driftwake's ship                                              |
| **A scene** (a rare, big moment) | A painted scene over the board, acted by the game's own pieces.                                                                              | Emberholm's fleet landing                                     |

- **Handlers read before they clear.** A `{@const}` in the markup is worked out again when what it
  reads changes, so `peek = null; trade.start(s)` sends nothing. Act first, then close.
- **Pieces keep their size.** A row of painted pieces in a button needs `h-auto!`: the button's
  fixed height lets them spill over the next one.
- **Checked:** `tenets.test.ts` ("a handler never clears…"); the rest by looking, at 390, 1024 and
  1280 (`/design?s=…`).

## Themes and tiles

A game's look is two choices, each with a free default: the **tiles** (the painted set: `slot: 'style'`)
and the **theme** (the table's paper, ink, accent, corners and heading face: `slot: 'theme'`). A
player equips either without the other. One purchase unlocks both: a theme names the tiles it is
sold with (`item` in `skins/catalog.ts`). Only Marchwall has a second theme today: Facet comes with
Low poly, Brass with Steampunk.

- **A theme is one entry in `design/themes.ts`** and sets only tokens, each as a light and a dark
  value, so every theme has both modes. `themeStyle` drops any other token and `contrast.test.ts`
  checks its text pairs in both.
- **No part hard-codes what a theme owns:** a panel's radius, rule, shadow or heading face.
- **Props** (Brass's pipe, gauges and brackets) are the `--deco-*` tokens, drawn only by
  `design/table/Deco.svelte`. They never take a tap or cover a word: check 390px and desktop.
- **Seat colours, "your turn" and warnings keep their meaning** in every theme.
- **Try one:** `?skin=<id>&theme=<id>` on a practice table.

## A painted board stays smooth

Pictures sit on layers of their own and the camera moves them with one CSS transform (painted sharp
again when it stops), so nothing over the board repaints them. The ground around is a CSS background
in board units. Only what is in view is drawn and only that ever loads a 2x file, swapped in once it
is decoded. No CSS `filter` on a piece drawn many times. (Marchwall: `Board.svelte`, `TileLayer.svelte`.)

## Shared or the game's own

Shared parts hold what a player must find the same everywhere: where things are, the one bar, whose
turn it is, how a story plays, how a card reads. What a game shows inside them is its own.

- **Pass a snippet, not another option.** The old shared player card had 27 options, most used by one
  game, and each new one risked the other five. `YourCard` has the frame and three places to fill.
- **A part used by one game lives in that game's folder** until a second one needs it.
- **Shared tests check rules, not looks:** nothing moves, text is readable, taps are big enough,
  stories wait their turn. How a game looks is tested in its own folder, so changing one game can't
  fail another's test.

## Shared parts

| Part                                                                             | What it is for                                                                                            |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `screens/GameShell.svelte`                                                       | The frame round every table: top bar (back asks before leaving), rulebook, settings, panels.              |
| `design/table/TableFrame.svelte`                                                 | The regions (me, opponents, board, overlay, bar) and the phone sheet.                                     |
| `design/table/Stage.svelte`                                                      | The board's stage: the setting to every edge, the board fitted once, the `dock` slot.                     |
| `design/GameCard.svelte`                                                         | A painted card, the same in every game ("A card" above).                                                  |
| `design/table/PlayerSheet.svelte`                                                | A player's side opened from their card: points by source, what they hold and its limits, what they built. |
| `design/motion/Receipt.svelte`, `design/motion/Callout.svelte`                   | What a player got, hung under their card; who did what, pointing at the place.                            |
| `design/SheetTabs.svelte`                                                        | One sheet with several piles or players: a tab each, with its count and colour.                           |
| `pop-tag`, `pop-sheet` (`app.css`)                                               | Everything that pops up over a board: words in a player's colour; something to read.                      |
| `lowSide` (`design/table/placement.svelte.ts`)                                   | A tablet on its side or a low window: your side sits closer together (`max-height: 820px` in the styles). |
| `design/table/PanZoom.svelte`                                                    | The camera: still on wide screens, pan and pinch on phones, `focus` for a story or a trade.               |
| `design/table/YourCard.svelte`                                                   | Your own card: the frame, your colour, turn and score; each game writes its own line under the score.     |
| `games/story.svelte.ts`                                                          | `useStory`: one `Director`, with the bots, the tutorial and the music waiting for it.                     |
| `games/OffersChip.svelte`                                                        | The trade panel folded away, for games with trading.                                                      |
| `design/table/SeatTile.svelte`                                                   | Another player's card (`contents` row, `actions`, `compact` on phones).                                   |
| `design/table/TurnBar.svelte`                                                    | The one bar: `PhaseTrack`, headline, hint, the answer, urgency on the edge.                               |
| `design/table/MarginDock.svelte`                                                 | A choice docked over the board: see-through, "See board", × and a `foot` for its answer.                  |
| `design/table/spotlight.svelte.ts`                                               | What a choice touches, lit where it lives (`give`, `take`, `hover`).                                      |
| `design/table/seats.ts`, `YourColour.svelte`                                     | Seat colour names, `seatVar` and `litStyle`; your colour named on your card.                              |
| `design/ActMark.svelte`, `act-mark`                                              | The marching dashed edge on every place you can act.                                                      |
| `design/OfferTimer.svelte`                                                       | How long an offer has left (`pill` in a folding card's head).                                             |
| `design/motion/director.svelte.ts`                                               | Plays the stories, shows each one's update (`scene`), holds keys until their step.                        |
| `design/motion/MotionLayer.svelte`                                               | Draws the story's parts (stamps, rings, confetti, flying pieces, tags) anchored to the board.             |
| `design/symbols.ts`, `design/Sym.svelte`                                         | One drawing per object.                                                                                   |
| `design/TrendChart.svelte`, `design/CountChart.svelte`, `screens/Results.svelte` | The end of the game and its charts.                                                                       |
| `design/Rulebook.svelte`, `design/rulebook/`                                     | The rules, Play and Learn.                                                                                |
| `design/StagedActions.svelte`                                                    | A move you build up and confirm, with Undo.                                                               |
| `design/PartnerPicker.svelte`                                                    | Picking who a trade is with.                                                                              |
| `games/sounds.svelte.ts`, `notify/`                                              | The "your turn" chime and the move notification, both from `useSounds({ myTurn })`.                       |
| `design/NotifyAsk.svelte`, `service-worker.ts`                                   | The one-time ask to turn move notifications on; opening the table from one.                               |
| `tutorial/Anchored.svelte`, `place.ts`, `keep.ts`                                | The tutorial card beside the action, keeping clear of what is in play.                                    |

A table reports `myTurn` only once its story has been told (Quayside reads the scene, so its turn
comes after the payout). That one edge plays the chime and, for a player away from an online table
with move notifications on, shows "It's your move"; the next edge closes it. No table writes its
own notification.

`/design` shows every state of every game from real seeded games (`routes/design/`), and is where
each screen is checked.

## Making a game's table

The engine side is `docs/architecture/adding-a-game.md`. Work in parts, and agree on the look of
each with a mockup or sketch before building it. Each part ends in a review page of screenshots,
and the user's corrections become rules here ([Lessons](#lessons)). The table, in order:

1. **States first.** Dump real design states from a seeded game (`DUMP_VIEWS=1 cargo test -p
game_<g> --test sim design_views`) and add them to `/design`, including the extremes (most
   seats, a full hand, long names).
2. **Symbols.** Name every object once in `games/<g>/symbols.ts` from the game's art set.
3. **Layout.** `GameShell` and `TableFrame`: your card and sections,
   the opponents' cards, the board on its `Stage`, the bar. Keep the table component small and put
   each concern in its own file (Quayside: `keeping.svelte.ts`, `trade.svelte.ts`,
   `building.svelte.ts`, `offers.svelte.ts`, `status.ts`, `lights.ts`, `marks.ts`, `money.ts`).
   Copy the shapes in [Layouts from the mocks](#layouts-from-the-mocks). Pure logic sits beside it with colocated tests.
4. **Answers.** Every move from the legal actions, said in the bar, one main answer solid; a
   choice in the making in a `MarginDock` with the spotlight. Every place a move can be made is
   marked (`marks.ts`, `act-mark`), your pieces carry your badge, and a reply to you shows on
   the thing, on their card and in sound.
5. **Story.** `games/<g>/story.ts` from two views (pure, tested), one `useStory`, everything drawn
   from `director.scene ?? live` (`docs/motion.md`). Sounds from the game's own recorded pack,
   amounts with `countUp`.
6. **Tutorial.** If the game has one, each step's text names places as the table shows them now.
7. **Rules and results.** `Reference.svelte` (Play) and `HowToPlay.svelte` (Learn); a `trend`
   for the results if the game has rounds.
8. **Checks.** Everything under [Checked](#checked), then a review page of screenshots at 390 and
   desktop, light and dark (an artifact page, never a local path).

## Checked

| Tenet             | Check                                                                                  | Run (from `web/`, dev server up for the scripts)                                                   |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1 Nothing moves   | Region boxes through every walk and sheet tab                                          | `bun scripts/stability.ts <game>` (`JOBS`, `SIZES`)                                                |
| 1, 6 Board size   | The `data-board` box over a whole game                                                 | `bun run e2e:<game>`                                                                               |
| 2 One bar         | What each state offers, before and after a change                                      | `bun scripts/behaviour.ts record` then `compare`                                                   |
| 4 One symbol      | No two objects alike, none drawn outside `symbols.ts`                                  | `bun test src/lib/games/symbols.test.ts`                                                           |
| 5, 6 Dock, camera | The dock half-clear with a solid answer; a still camera has no buttons                 | `bun test src/lib/games/tenets.test.ts`                                                            |
| 7 Story           | `useStory`, `director.scene`, nothing beside it                                        | `bun test src/lib/games/tenets.test.ts`                                                            |
| 4, 8 Cards        | Every painted card goes through `GameCard`                                             | `bun test src/lib/games/tenets.test.ts`                                                            |
| 8 Tokens          | Text pairs at 4.5:1; no raw hex, no utility-named classes, seat colours via `seats.ts` | `bun test src/lib/design/contrast.test.ts src/lib/games/tenets.test.ts`                            |
| 9 Everyone        | Overflow, targets, contrast, names, CSP                                                | `SCHEMES=light,dark AUDIT=1 bun scripts/shots.ts <dir> <paths>`, again with `REDUCED=1`            |
| 13 Marked         | Each phase marks what it should; the shared mark is used                               | `bun test src/lib/games/<g>/marks.test.ts src/lib/games/tenets.test.ts`                            |
| 14 Your colour    | A name for every seat; your pieces drawn as yours                                      | `bun test src/lib/design/table/seats.test.ts src/lib/games/tenets.test.ts`                         |
| 15 Replies        | Which vanished offers were turned down; nothing moves                                  | `bun test src/lib/games/quayside/table.logic.test.ts`, `bun scripts/stability.ts <g>`              |
| 16 Sound          | Ticks climb with the amount; no casino clips                                           | `bun test src/lib/audio/cue.test.ts src/lib/games/tenets.test.ts`                                  |
| 17 Tutorial       | The card's place; waits for stories, never on its target                               | `bun test src/lib/tutorial/place.test.ts src/lib/games/tenets.test.ts`, `bun run e2e:<g>-tutorial` |
| Docs              | Every file this doc, `docs/motion.md` and `CLAUDE.md` name exists                      | `bun test src/lib/games/tenets.test.ts`                                                            |

`bun run test` runs every unit test in parallel (about three minutes), and `bun run check` is the
full type check.
