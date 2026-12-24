# Motion: what just happened, told as a story

How a table shows what just happened. Quayside is the worked example
(`web/src/lib/games/quayside/story.ts`); Marchwall shows the longest chain of one move.

## Order matters more than effect

When one move sets off many things, tell them in the order they caused each other, and test that
order. Marchwall's (`games/marchwall/story.ts`): the tile falls, its follower is placed, then each
finished feature **on its own** (lit and named, points counted to everyone who scores, followers
walking home), towns before roads before priories, and only then whose turn is next. The next turn's
tile and marks wait for all of it.

## Counting points

Mainline's final count is the model (`games/mainline/closing.ts`). Say what is being counted before
any points move; show what earned them, on the table itself; then the points land on the card, the
tag and the total together; and keep a running list, so a total can be understood.

- **Points from a map** are counted player by player, the lowest total first and the winner last.
- **Points from cards** are counted kind by kind, everyone at once, side by side.
- **One thing that pays everybody** (a roll, a contract) pays them in one step.
- **A score tag says what for** (`why`: "+4 road") and never covers a name or a total:
  `design/motion/tag-place.ts` finds it a clear place beside the score, or off the card's edge.

## Holding values back

A table whose changes happen all over (Emberholm) keeps its components unaware of the story:
`games/emberholm/held.ts` (`heldView`) takes the latest view and the values the current step still
holds, and gives back the view as it stood before them. Every part then draws one plain view. Hold
_amounts_ for counts (two payouts to one player add up) and _places_ for things that move.

- **Your own small moves** (building, buying) play as asides whose step ids start `own-`: they
  never take the turn's buttons away, and your next move finishes the last one's animation (`own`). What others do, rolls, thefts and landings are scenes.
- **Bots wait for the host's table:** `useStory` reports it
  (`telling.svelte.ts`), and the room's `botHold` keeps bots still until it is done (15 s at most).
- **Captions** are short sentences of their own (`captions.ts`, at most 34 characters, tested), with
  the detail on the line under them, so they fit a phone's bar. The log keeps the full sentences.
- **Kept updates** (`prefs.keepNews`) are added with `director.whenShown`, after the story.

## Why

Players need to know what changed: who built what, who traded what, who earned how much. When
every system animated on its own (pixel effects, pulses, flights, pills, sounds), one update set
off all of them at once, and no one could follow it. Now each update is one **story**, and the
**Director** plays it one step at a time.

## Tenets

1. **One timeline.** Each update becomes one story, and the board, the card tags, the sounds and
   the caption all play from it. A table never starts its own animation beside it.
2. **One player at a time.** The steps go player by player: the players after you, in seat order,
   then you last (`othersFirst`). The acting player's card and the step's anchors are lit, and the
   rest is dimmed.
3. **Cause, then result.** Within a step: the piece lands, then what it grew, then what it paid.
   Each player's year is one step: their businesses light together, then each pays on its own in
   one quick run, biggest first (its plaque, and the card's tag counting up by what it paid), never
   only a total. The count is heard and seen together: `countUp`
   (`audio/cue.ts`) gives the ticks, a note higher each, and the story puts a `tag` part on each
   tick's time, so the card's number rolls with them (`counted` in Quayside's `payout.ts`).
4. **The table shows what the story has reached; the wire never waits.** Each story comes with
   the update it tells, and while it plays the table draws from that update (`Director.scene`),
   not from the latest one: the board, the hands, the cards, the prompt, the "your turn" chime
   and the results. So the next scene (a new hand, the next prompt) waits for this one, and
   nothing plays over anything else. Within the story, the board shows a lot's old state
   (`Step.hold`) until its step reveals it, and Quayside holds the year until the payout ends.
   The engine, the bots and the other players never wait for it. Skip shows the latest view at
   once; when it wants a move from you it says "Skip to your turn". Far behind (more than
   `FAR_BEHIND` stories waiting), all but the newest are dropped.
   - **Scene or aside.** A story that moves the game on (a phase, the year, the turn) is a scene,
     as above. A change in a phase you can still act in (a trade between others while trading
     goes on) is an `aside`: it plays over the live view, so what you're doing stays live.
   - **An update that starts the next round.** When one update both ends a round and deals the
     next (Quayside's last build ends the year at once), the scene is the round that ended, with
     nothing to do: next round's hand and prompt wait for the story (`sceneFor` in Quayside's
     `story.ts`, pure and tested).
   - What belongs to the latest view but isn't drawn (a year's gong, the fanfare) waits with
     `Director.whenShown`. What you send, and whether the table is busy, are always live.
   - Asides need not come from an update: the table can play its own (Quayside names your colour
     with one at the start of the game). The bar's phase track follows what the step is about,
     not merely that a story plays (Quayside lights Build & earn only for build and pay steps).
5. **Said in words.** The bar's headline is the step's caption and its hint is the detail.
   `StoryControls` shows the step count, 2× and Skip, at one fixed size so the bar never moves.
6. **Nobody should have to compare the board with memory.** A piece that goes up falls in large
   from above, lands with dust, and wears a `callout` ("Ada builds a city") long enough to read.
   What a player receives stays on a `receipt` at their card, picture and amount, until
   everyone has been paid; your own is told on the thing itself (`on`: the good in your hand), so
   nothing hangs by your card as well.
   Everyone at once must still be slow enough to follow: every card lifts off its hex into a fan,
   edged in its owner's colour, and hangs until the last one up has been read; only then do they
   glide home, landing on the very place where the "+1" stays (`data-got`). Speed comes from paying
   people together, never from faster cards.
   **When one cause pays several players, pay them all in one step** (Emberholm's roll): the
   places that pay stay bright and the rest of the land steps back, everyone's cards leave a beat
   apart, and the caption says yours first with the others under it. One step a player was over ten
   seconds a roll. A change that decides the game (Ashfleet's city tracks) gets a card of
   its own over the board, then shrinks into the place that keeps it (Emberholm's `leave.ts`).
   Dice are thrown by the player who rolled, stop, say the total, and go to their corner. They are
   solid (`ThrownDice.svelte`, `dice3d.ts`: rounded, one light, no seams), the number that counts
   faces up, and the board under them stays lit (the step's `focus`).
   **A final score is counted one thing at a time** (Mainline's and Hedgerow's `closing.ts`; card games count a kind for everyone at once, Colossi's and Taproom's): a card says whose
   points, what for and the sum so far; the board then draws what earned them (`Trail.svelte`: a
   ticket's way, city by city); only then do the points land, on the card, the player's total and
   the bar together. The lowest total goes first, the winner last. The card takes the place of the
   controls nobody needs any more, so it never covers the map.
   **A turn of many parts is one scene, on the board of whoever takes it** (Hedgerow): the board
   opens on their side and stays there between the parts, so it never flips back to yours and
   forth; the row in use stays bright and the rest step back (drawn by the board itself,
   `MotionLayer`'s `dim={false}`, or the dimmer flashes between updates); a marker walks to each
   bird that works, what it gives is said beside it, and a rival's turn ends with a receipt of all it
   came to.
   **A number changes when its thing lands.** An update only brings the table as it ends, so the
   story works the events back (`games/hedgerow/before.ts`) and each step carries the view as it
   stood. Test that against sequences the engine recorded (`design_turns`), not made-up ones.
   **A card played is held up large first**, then flies to its place (`games/hedgerow/Held.svelte`).
7. **The pieces themselves move.** A shop drops onto its lot. A tile flies as its painted picture.
   Money flies as the coin symbol. No trails, no decoration that says nothing.
8. **Map-referenced.** Every anchor is a CSS selector measured again on every frame, so motion
   stays on its lot when the board pans or zooms. A piece from a lot out of view starts at the
   board's edge. On a phone the camera glides to each step's lots (`PanZoom`'s `focus`).
9. **Reduced motion.** Nothing moves: the end state shows, and the bar says the whole update in a
   line (`Story.summary`).
10. **Deterministic.** Anything varied (confetti) is seeded from the step's id, so a replay looks
    the same. "Replay what just happened" in the bar plays the last story again.

## The kit (`web/src/lib/design/motion/`)

| Piece                  | What it does                                                                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `story.ts`             | Types: a `Story` is ordered `Step`s; a step has a seat, a caption, focus anchors, held keys and timed `Part`s. Also `othersFirst`, `heldBy`, `seeded`. Pure.                                   |
| `director.svelte.ts`   | `Director`: plays stories (queued, faster when another waits), shows each one's update (`scene`), reveals held keys, runs parts and cues, Skip, 2×, Replay. One per table, made by `useStory`. |
| `MotionLayer.svelte`   | Draws the live parts over the table: focus dimming, stamps, rings, confetti, flying pieces, each seat's tag, `Receipt.svelte`, `Callout.svelte` (anchors are measured by `box.ts`).            |
| `StoryControls.svelte` | The bar's controls while a story plays.                                                                                                                                                        |

Parts: `reveal` (held keys arrive), `stamp` (an ink-ruled square on a lot), `ring` (a business
that grew), `confetti` (something completed), `fly` (a picture or symbol between anchors; a card can hang where it lifted off, `hang`, in a
fan with others, `slot`, take its time, `ms`, and be a landscape card, `wide`), `tag`
(a seat's running "+60k"; a step puts one on each tick of a count, and the last one stays), `receipt`
(what a player got: small pictures, each with a round +n, hung under their card), `callout` (who did
what, pointing at the place it happened), `board` (something the game draws in board coordinates, such as
Quayside's payout plaque) and `cue` (sounds).

**What pops up is part of the picture, not a box on it.** Words that say who did what are a
`pop-tag` (a rounded tag in that player's colour, a hairline of paper round it, a soft shadow);
something to read is a `pop-sheet` (a sheet of paper, no ink frame). Both are in `app.css`. No
ruled boxes and no hard shadows over the board.

Colours come from the seat tokens (`--seat-N`, `--seat-tag-N`, `--on-seat-N`) and the zine
tokens only.

## Speed

Players choose Slow, Normal or Fast in Settings (`prefs.speed`, `SPEEDS`), on top of the bar's 2×.
The `Director` stretches every step by it. An overlay's own CSS animations follow with one
attachment:

```svelte
<div {@attach paced}>…</div>
```

- Write every duration and delay in ms at normal speed. Never multiply by the pace in the styles or
  pass it down for them: `paced` (`design/motion/paced.svelte.ts`) sets it on everything inside.
- Judge a new animation at Normal, then at Slow and Fast. If Normal feels long, let players' parts
  overlap; don't make each piece faster (payouts got unreadable that way).

## Adopting it in a table

1. Write `story.ts` beside the table: `storyFor(was, now, names) → Story | null`, pure and
   tested (`story.test.ts`). Give the order, the captions, the held keys, the timing, and which
   stories are asides.
2. Give what motion lands on `data-*` anchors: lots, `data-mat-seat` on cards, a `.score` in
   each card, and `data-tile` / `data-hand` for pieces in hands.
3. In the table: one `useStory` (`games/story.svelte.ts`: the `Director`, with bots, tutorial and music
   waiting for it), fed from `watchChange` on the **live** view with the update
   itself (`director.play(story, {pub, priv, legal})`). Draw everything from
   `director.scene ?? live`, and build the staged state (keeping, building, trading) from it too;
   only sending and `busy` read live. The board reads `held` (old states) and `landed` (its
   drop-in); the bar shows `director.step` and `StoryControls`; add one `<MotionLayer>`. Results
   wait for `!director.playing`; sounds of the latest view go through `whenShown`.
4. Sounds that belong to a moment go in its step's `cue` part, not in a view diff.
5. Nothing moves or sounds beside the story. `tenets.test.ts` looks for what does.
6. Check: unit tests, `bun scripts/stability.ts <game>` (the bar never moves), the e2e, and a
   recording at 1280 and 390 with `REDUCED=1` shots.
