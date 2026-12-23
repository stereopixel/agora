# Briarwood: second blind playtest, four players (2026-12-04)

> Played on the table before its M17 refit (2026-12-22): kept for what players missed, not for how
> the screen looks now.

Four Haiku agents who knew nothing of the first test or its fixes played one 4-player table
(standard board, dealt 3) in Chrome from the page alone. No code was changed. Follows
`briarwood-playability.md`.

## Verdict

**Better: a game was played to a win from the page alone.** All four factions took turns, and the
Marquise won by dominance.

|                     | Run 1 (2 players)            | Run 2 (4 players)                         |
| ------------------- | ---------------------------- | ----------------------------------------- |
| Ended               | No                           | Yes, by dominance                         |
| Turns each          | about 7–8                    | 5–6                                       |
| Marquise            | 19                           | 11 (stopped scoring on dominance)         |
| Eyrie               | 0, two disgraces, then stuck | 8, several lords used, one stall (item 2) |
| Alliance / Vagabond | not played                   | 4 / 2                                     |

The scores do not compare cleanly: different players, table size and length.

The fixes helped the Eyrie once it was moving, but **two of them are faulty** (items 1 and 2
below), and one new line is wrong (item 3).

## Status after the follow-up fixes

The text below this section describes the game as it was played.

- **Fixed:** findings 1–10, and for finding 11 the hints, the reasons on rising and stirring, the
  craft cue and the warning when stirring leaves too few supporters.
- **Cause of finding 2:** two ways to lose the Eyrie's selected column (cancelling a planned move,
  or a busy table when the step changed) and a second tap that dropped it.
- **Lowest scorers first (Vagabond 2, Alliance 4):** a Vagabond rulebook section on items, ways to
  score, characters and hostility; a step-by-step Alliance section; turn hints that say why
  nothing can be done; used and broken items labelled; warnings before hostility and outcries.
- **Smaller points fixed:** mat numbers named on the faction board, building costs captioned,
  “If your hand is empty”, ambush and mending prompts, shorter score pills, a One/All button on
  move counts, host options explained and game names whole.
- **Checked against the Law (Oct 2025):** the spec sections on victory, key actions and the four
  factions match; only the note on reach was out of date. New player text follows it.
- **Not changed:** the “still going” banner on the home page; the stale “attacks” waiting line was
  not reproduced.
- **Verified:** type check, lint, unit tests, `e2e:briarwood` (four browsers to game over), and a
  practice game for the pick preview, Edict warnings, cancel and the stuck-card prompt. Not
  replayed blind; the hostility, outcry and dominance warnings are covered by tests or code only.

## Did the earlier fixes help?

| Fix (run 1 item)                                   | Verdict                 | Evidence                                                                                                                              |
| -------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Warning before a short recruit                   | Not met                 | Nobody reported a short supply.                                                                                                       |
| 2 Reason for a stuck card                          | Not confirmed           | No complaint of an unexplained disgrace, but P2's early log was overwritten.                                                          |
| 3 True reason on the greyed tile                   | Not met / not confirmed | Not reported.                                                                                                                         |
| 4 Dawn warning for cards that can't be carried out | **Partly**              | P2 listed it among what helped, but "stuck" read as undefined, and in round 1 every choice showed a stuck line.                       |
| 5 Disgrace cost                                    | **Helped**              | P2: the "2 Bird cards … your score stays at 0" prompt listed as helpful.                                                              |
| 6 Edict cards in the prompt                        | **Partly**              | Read and used, but it keeps saying "Tap a ringed glade" when none is ringed (item 2). Phone width not exercised.                      |
| 7 Craft cue                                        | **Helped**              | P2: answered the craft-timing question on screen.                                                                                     |
| 8 "Craft" on the card button                       | **Partly**              | Nobody misread the verb. The disabled button is still too quiet (item 8).                                                             |
| 9 Faction boards and descriptions at setup         | **Did not help**        | All four hit item 1. The board button appears only after you commit.                                                                  |
| Rulebook additions                                 | **Partly**              | Setting up, A turn and Battle were named as helpful; nobody asked what suit colours mean. Vagabond terms are still missing (item 10). |
| "Reach" removed                                    | **Helped**              | Nobody asked about it.                                                                                                                |

## New findings, ranked

| #   | Problem                                                                                                                                                                                                                                  | Evidence                                                                                                                                                                                                                                                                                    | Suggestion                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | **Picking a faction or character shows nothing to check.** The prompt says "Check it below, then confirm." and there is nothing below on desktop. The description added after run 1 is never shown there.                                | All four players. Reproduced on a practice table. `MyMat.svelte` draws the choice's card only in the narrow-screen chooser.                                                                                                                                                                 | Show the card with the choices in the side column, and a "read the board" link.      |
| 2   | **The Eyrie prompt says "Tap a ringed glade" while no action is selected**, so nothing is ringed and Disgrace is greyed. P2 took it for a lock and stopped. Introduced by the run 1 fix.                                                 | On screen: the Build tile was available but not selected; one click ringed glades 6 and 7. Likely cause: `planner.svelte.ts` clears the selected column whenever the table is briefly busy and restores it only on a new move. P2 also reported tiles needing two presses (not reproduced). | Restore the Edict column after any clear; when none is selected, say "Press Build".  |
| 3   | **"Two players: Marquise or Eyrie." in a four-player game** once two factions remain. Introduced by the run 1 fix.                                                                                                                       | Reported by P2; `words.ts` counts the picks left, not the seats.                                                                                                                                                                                                                            | Count seats.                                                                         |
| 4   | **A dominance win ends with "First to 30 points"** at 11 points, with no reason given.                                                                                                                                                   | All four players; seen on screen. `BriarwoodTable.svelte` passes that rule always.                                                                                                                                                                                                          | Name the way it was won: "Ruled three Mouse glades at Dawn".                         |
| 5   | **Playing a dominance card does not say when it wins.** Not at once, but at your next Dawn, and you stop scoring.                                                                                                                        | P3 expected an immediate win. Card text in `data.ts` has neither; the sheet's button plays it in one tap.                                                                                                                                                                                   | Put both on the card and confirm before playing.                                     |
| 6   | **A Vagabond attack that turns a faction hostile is not warned.** It then cripples movement.                                                                                                                                             | P4; the battle preview in `draft.ts` has no standing line.                                                                                                                                                                                                                                  | Warn in the preview, with what hostility costs.                                      |
| 7   | **Moving or battling into unrest costs a card, unannounced.**                                                                                                                                                                            | P2 lost their only card.                                                                                                                                                                                                                                                                    | Add "The Alliance will take a matching card" to the preview.                         |
| 8   | **A card that can't be crafted still looks pressable** on some cards; tapping does nothing.                                                                                                                                              | P4 (Seed Sack), P2 (Hidden Pack after "Edict done").                                                                                                                                                                                                                                        | Stronger disabled style; put the reason on the button's side of the sheet.           |
| 9   | **A battle can show 0 hits each and still remove a warrior.**                                                                                                                                                                            | P3. Most likely the Marshal's extra hit (R7.8.3), which the popup doesn't name.                                                                                                                                                                                                             | Show extra hits and their source.                                                    |
| 10  | **Vagabond: characters, quests and items are not in the rulebook; ready and exhausted items look alike.**                                                                                                                                | P4.                                                                                                                                                                                                                                                                                         | A fuller section; a clear exhausted mark.                                            |
| 11  | **Alliance: the stir-then-craft loop is hard to discover.** Turns were lost with no unrest; ringed glades give no reason; crafting is found only by tapping a card; spending a supporter doesn't warn you lose the pair for an uprising. | P1.                                                                                                                                                                                                                                                                                         | A first-turns hint, a reason on the rings, the craft cue the Marquise and Eyrie get. |

## Smaller, reported and not re-checked

- Mat stat icons unlabelled; P1–P3 did not find their tooltips.
- A "+N" pill hides the total score.
- Timber costs "0 1 2 3 3 4" and "Scores what the track uncovers" were unclear.
- "Empty hand: With no cards, draw one" read as "your hand is emptied". Say "If your hand is empty".
- "Save your warriors?" doesn't say the cards can be tapped.
- An ambush is offered when you have no warriors in the glade, with no word on what it would do.
- "Finding a new host" paused play and dropped a planned move (see limits).
- A stepper needs one press per warrior to lower a large move.
- Hosting: board and opening-hand options unexplained, game names cut off, an old table's
  "still going" banner puzzled the host.

## What worked

Confirm banners with cost and score, the battle preview, timber chips, tooltips on cards, quests
and tracks, "No uprising now / Your supporters don't match", the discard flow, the faction boards
after the pick, the log.

## Interventions and limits

- **One intervention in play:** P2's Build button was selected for them (item 2); no move sent.
  P1 and P2 were also asked to keep playing past six turns so the others could finish.
- **The working tree changed during the game.** Other work edited Briarwood's renders, `app.css`,
  `log.ts`, `TurnLog.svelte` and `SidePanel.svelte`, and the dev server reloaded pages several
  times (about 10:05, 10:18, 10:31, 10:38). This may explain "Finding a new host" and may have
  triggered item 2, whose prompt is wrong whatever cleared the selection.
- Haiku misreads small things; anything under "Smaller" rests on its word. One game, short.
- P2's log of rounds 1–6 was overwritten by its last report; its findings come from the reports.
- Not exercised: phone width, the Frost board, a short-supply recruit, a 30-point finish.
