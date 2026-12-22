# Motion: what just happened, told as a story

How a refit table shows what just happened. Quayside is the worked example
(`web/src/lib/games/quayside/story.ts`). Tables not yet refit still play pixel effects
(`docs/fx.md`, legacy) until their refit moves them here.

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
   Each business pays as its own step (its plaque, its coin, the card's tag counting up by what it
   paid), never as one total per player.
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
   - What belongs to the latest view but isn't drawn (a year's gong, the fanfare) waits with
     `Director.whenShown`. What you send, and whether the table is busy, are always live.
5. **Said in words.** The bar's headline is the step's caption and its hint is the detail.
   `StoryControls` shows the step count, 2× and Skip, at one fixed size so the bar never moves.
6. **The pieces themselves move.** A shop drops onto its lot. A tile flies as its painted picture.
   Money flies as the coin symbol. No trails, no decoration that says nothing.
7. **Map-referenced.** Every anchor is a CSS selector measured again on every frame, so motion
   stays on its lot when the board pans or zooms. A piece from a lot out of view starts at the
   board's edge. On a phone the camera glides to each step's lots (`PanZoom`'s `focus`).
8. **Reduced motion.** Nothing moves: the end state shows, and the bar says the whole update in a
   line (`Story.summary`).
9. **Deterministic.** Anything varied (confetti) is seeded from the step's id, so a replay looks
   the same. "Replay what just happened" in the bar plays the last story again.

## The kit (`web/src/lib/design/motion/`)

| Piece                  | What it does                                                                                                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `story.ts`             | Types: a `Story` is ordered `Step`s; a step has a seat, a caption, focus anchors, held keys and timed `Part`s. Also `othersFirst`, `heldBy`, `seeded`. Pure.               |
| `director.svelte.ts`   | `Director`: plays stories (queued, faster when another waits), shows each one's update (`scene`), reveals held keys, runs parts and cues, Skip, 2×, Replay. One per table. |
| `MotionLayer.svelte`   | Draws the live parts over the table: focus dimming, stamps, rings, confetti, flying pieces, each seat's tag over its score.                                                |
| `StoryControls.svelte` | The bar's controls while a story plays.                                                                                                                                    |

Parts: `reveal` (held keys arrive), `stamp` (an ink-ruled square on a lot), `ring` (a business
that grew), `confetti` (something completed), `fly` (a picture or symbol between anchors), `tag`
(a seat's running "+60k"), `board` (something the game draws in board coordinates, such as
Quayside's payout plaque) and `cue` (sounds).

Colours come from the seat tokens (`--seat-N`, `--seat-tag-N`, `--on-seat-N`) and the zine
tokens only.

## Adopting it in a table

1. Write `story.ts` beside the table: `storyFor(was, now, names) → Story | null`, pure and
   tested (`story.test.ts`). Give the order, the captions, the held keys, the timing, and which
   stories are asides.
2. Give what motion lands on `data-*` anchors: lots, `data-mat-seat` on cards, a `.score` in
   each card, and `data-tile` / `data-hand` for pieces in hands.
3. In the table: one `Director`, fed from `watchChange` on the **live** view with the update
   itself (`director.play(story, {pub, priv, legal})`). Draw everything from
   `director.scene ?? live`, and build the staged state (keeping, building, trading) from it too;
   only sending and `busy` read live. The board reads `held` (old states) and `landed` (its
   drop-in); the bar shows `director.step` and `StoryControls`; add one `<MotionLayer>`. Results
   wait for `!director.playing`; sounds of the latest view go through `whenShown`.
4. Sounds that belong to a moment go in its step's `cue` part, not in a view diff.
5. Remove the table's `FxPlayer`/`FxLayer`, its own flights and its change pulses.
6. Check: unit tests, `bun scripts/stability.ts <game>` (the bar never moves), the e2e, and a
   recording at 1280 and 390 with `REDUCED=1` shots.
