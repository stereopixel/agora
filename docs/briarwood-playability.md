# Briarwood: blind playtest from the UI alone

> Played on the table before its M17 refit (2026-12-22): kept for what players missed, not for how
> the screen looks now.

Two Haiku agents with no rules briefing played one 2-player table (Marquise vs Eyrie, standard
board, dealt 3) in Chrome, against the working tree. They could use only what the page showed.
The test itself changed no code; the follow-up fixes are listed next.

## Verdict

**Partly playable.** The controls work: they hosted, joined, set up and took turns with no rules
help from outside, and no action failed in a way that broke the table.

- **Marquise: playable.** About 7 turns, 19 of 30 points. Greyed actions that say why, and the
  confirm banner with a preview, carried this player.
- **Eyrie: not understandable enough.** About 8 turns, 0 points, two disgraces, then stopped on a
  third that the player could not explain. The **Disgrace** button was there, so the game was
  not locked, but nothing on screen said why the card could not be carried out.

The game was not finished: the win, the results screen and dominance were not reached.

## Status after the follow-up fixes

- **Fixed:** items 1–9 below; the rulebook gaps (legend, words, setup, a fuller Eyrie section,
  "reach" removed, the two-seat pick explained); the ambush, battle-card and mending prompts; the
  wording of a planned move; the dam set-up prompt; the waiting line (who is picking, which Edict
  column the Eyrie is on).
- **Left as is:** a move still starts at all warriors; the floating "+2" badges; the glade popup
  during confirm flows; hosting and lobby wording (shared by all games).
- **Not replayed:** no second blind playtest was run. The stuck-card and short-supply wording is
  covered by unit tests, not seen in a live game.

## Fix first (checked on screen or in code)

| #   | Problem                                                                                                                                                                                                                 | Evidence                                                                                                                                                                          | Suggestion                                                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **A recruit that can only partly happen disgraces you, with no warning.** The confirm banner promises two warriors under the Orator whatever the supply holds.                                                          | Turn 7: one warrior placed, then "Player A fell into disgrace (−3)". `draft.ts` (`edictRecruit`) takes the count from the lord only; `eyrie.rs` places what it can and disgraces. | Cap the preview at the supply and say "Only 1 warrior left: this will disgrace you (lose 3 points)", with a confirm in the warning style.                                                         |
| 2   | **A stuck Edict card gives no reason.** The prompt says "Tap a ringed glade to recruit there." and no glade is ringed.                                                                                                  | Turn 8: 0 of 20 warriors in supply, shown only as an unlabelled icon with "0/20".                                                                                                 | When the current card has no legal use, change the prompt to name the card and the cause: no warriors left, no eyrie of that suit, no enemy in a matching glade, no free slot. Point at Disgrace. |
| 3   | **The greyed column tile states the wrong reason.** "Nothing left in this column." while Fox Steel is still unresolved in it.                                                                                           | Hovered on the stuck turn; `tiles/eyrie.ts` uses that text whenever the current column has no legal action.                                                                       | Use the same cause as in 2.                                                                                                                                                                       |
| 4   | **Nothing warns at Dawn that an Edict card will fail.** The Edict only grows, so one bad card costs the turn later.                                                                                                     | Turn 5 (a Battle card with no enemy to hit) and turn 8.                                                                                                                           | While placing, mark columns that cannot be carried out as things stand ("no enemy in a Fox glade"). A hint, not a block.                                                                          |
| 5   | **The disgrace cost is unclear.** "Lose 2 points (Bird cards on the Edict)" when the only Bird cards were the two Stewards, which are not labelled as Bird. At 0 points nothing changes, but the log still says "(−2)". | Turn 5; R7.7.1 counts Stewards; the score is floored at 0.                                                                                                                        | "Lose 2 points: 2 Stewards (Bird)". At 0, say the score stays at 0.                                                                                                                               |
| 6   | **The Edict is not on the main phone view** while you resolve it: you see "Edict: Recruit" but not which card.                                                                                                          | Checked at the narrowest window Chrome allowed (about 500px, not 390px).                                                                                                          | Show the current column's cards and suits in the prompt. This helps desktop too.                                                                                                                  |
| 7   | **The Eyrie gets no crafting cue.** Crafting closes once the Edict starts, but the prompt goes straight to the first column. The Marquise gets "Craft first (tap a card), then take actions."                           | The player learned the order from a card sheet after it was too late; `words.ts`.                                                                                                 | Add "Craft first, then carry out the Edict" before the first card, when something is craftable.                                                                                                   |
| 8   | **The card sheet's button says "Play {card}"** for what is crafting. Both players misread it next to the grey reason text.                                                                                              | `games/ReadCard.svelte`; one took the disabled button for an offer, the other took the reason "Craft in your Day" for a button.                                                   | Label it "Craft" and make the disabled state and reason unmistakable.                                                                                                                             |
| 9   | **Faction boards are empty during setup**, which is when you choose a faction or lord.                                                                                                                                  | Both players saw only the player chips. `guideFor` returns nothing until the faction is seated.                                                                                   | Show goal, traits, turn and the lord table from the pick onwards.                                                                                                                                 |

## Rulebook ("How to play") gaps

- **No legend.** Suits are named but their colours and icons are not shown; nor are the ruler's
  flag, building slots, ruins, or the stat icons on the player mats (tooltips exist for those).
- **Eyrie is too thin to play from.** Missing: the four lords and where their Stewards sit, what
  disgrace costs, that Stewards count as Bird cards, that an action done only in part still
  disgraces, that recruiting needs warriors in supply, and what each eyrie scores. The faction
  board has most of this and was called the best help on the site, but was found only after
  getting stuck. Link to it from the rulebook and the prompts.
- **Setup is not covered**: the pick, the dam, the starting warriors, choosing a lord.
- **Terms used before they are explained**: crafting pieces, ambush (one sentence, in Battle),
  Edict, timber.
- **"Reach"** appears at the faction pick ("how hard a faction pushes the others") with numbers
  that mean nothing to a new player. Neither player understood it. Replace it with the one-line
  faction blurb, or add "higher reach = more presence on the board".
- At two seats, nothing says why only two factions are offered.

## Smaller points (reported, not re-checked)

- "Use your cards? Pick any battle cards to use, then Done." and the ambush prompt are not
  distinguished; declining an ambush does not say what follows.
- A move starts at all warriors in the glade and is lowered with −; "(6 of 8 there)" was hard to
  parse.
- Floating "+2", "+4" badges over the woods were not understood.
- The glade popup, otherwise called excellent, appeared during confirm flows and covered the
  prompt.
- "Save your warriors?" is only explained by its "Let them go" button.
- The Marquise set-up prompt "At the dam or next to it." does not mark which glades are next to it
  (not checked whether rings did).
- "Waiting / Factions are being chosen." next to the other player's "Turn" badge read as a
  contradiction.
- A player waiting on a stuck opponent sees only "The Eyrie Dynasties plays." with no sign of what
  they are on.
- Hosting: "Board: Standard / Frost" and "Opening hand" have no explanation, game names are cut
  off in the host dialog's tiles, and a card's "Play" button does not say it opens a table.
- "Your look" in the lobby is unexplained.

## What worked

- Greyed actions say why not.
- Every action confirms in the bottom banner with a preview of cost and points.
- Timber payment chips, the battle preview and result, the discard flow, the two-step faction and
  lord pick.
- The log grouped by turns, which let each player follow the other.
- The glade popup and the faction boards.

## Players' questions

| Question                                                     | Answered by the page?                                    |
| ------------------------------------------------------------ | -------------------------------------------------------- |
| What is "reach"?                                             | No                                                       |
| Why only two factions?                                       | No                                                       |
| What do ring colours and glade icons mean?                   | Partly: glade popup, by inference                        |
| What is an ambush card?                                      | Late: rulebook line, and the "Ambush" footer on the card |
| What do the lords do?                                        | Yes: lord card and faction board                         |
| Which Edict cards go in which column, and what do they need? | Yes: faction board; not in the prompts                   |
| Why can't my card be carried out?                            | No                                                       |
| Why was I disgraced without choosing it?                     | No                                                       |
| How many points did disgrace cost, and why?                  | Partly                                                   |
| Why is my score still 0?                                     | Partly: "0 points for 1 eyrie on the board"              |
| When can I craft?                                            | Partly: card sheet and faction board                     |

## Corrections to the agents' reports

- "The rulebook never mentions the dam or ambush": it mentions both, briefly.
- "The Marquise board is empty": only during setup (item 9).
- "Crafting is offered after the Edict": the button was disabled (item 8).
- "No dice shown for battles": a battle result popup appears; one player missed it at first.
- "Opponent's turn stalled": the other agent had stopped playing. Not a sync fault.
- "Three disgraces": the log shows two, plus the third that was pending.

## Limits of this test

- Haiku is a weak browser user and misreads small things; items under "Smaller points" rest on its
  word. It may also know the published game this follows, though neither leaned on it visibly.
- One game, one pairing. The Alliance and the Vagabond need 3 or 4 seats and were not played.
- Player A saw no game rules before playing but had to use the host flow first, and read the
  rulebook inside the game.
- No rules hints were given. Interventions: none during play. Before it, I connected a throwaway
  table to check the setup. Afterwards I opened sheets and a confirm banner on the players' tabs
  to check claims, without confirming any action.
- One agent made a stray call to an unrelated artifact tool; it was denied and had no effect.
