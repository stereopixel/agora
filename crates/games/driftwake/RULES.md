# Driftwake: rules spec

An original game of freelance starship crews for 1 to 5 players. Each player captains a ship,
builds an **action deck** of cards, and takes **jobs** from the Board, alone or with **allies**
who bargain for a share of the pay. The first captain to **10 Renown** at the end of a turn wins.
The mechanics follow a published deck-building game of space mercenaries exactly; the names,
the setting, the cards' names and the art are our own. Tests cite rules by number, e.g.
`// D6.4.2`. Where the reference is unclear, D14 records the reading this table uses and why.

Words: **Renown** (victory points), **Scrip** (money), **Peril** (the danger rolled on peril
dice), the **Captain** (the player whose turn it is), **jobs** (the Board's contracts),
**ambitions** (secret goals), **modules** (ship parts), **crew**, the **Yard** (where modules and
crew are bought), **Hold Dock** (a turn spent at the dock instead of on a job). The five module
makers are **Halcyon**, **Kestrel Works**, **Veil Drives**, **Marrow Arms** and **Hollins**.

## D1 Components

- **D1.1 Action cards** (the supply): 30 Reactor, 25 Thruster, 25 Shield, 20 Damage 1, 10
  Damage 2, 5 Damage 3, 15 Miss. The starting decks come out of the supply. The supply is
  finite: told to add a card the supply has run out of, you get nothing.
- **D1.2 Crew** (20): each is an action card with an ability (D7.6) and a hire cost.
- **D1.3 Modules** (37): a maker, a cost, the action cards it adds to your deck (D9.2), and an
  ability (D7.7).
- **D1.4 Jobs** (40): a kind (Rescue, Haul, Bounty or Survey), requirements (how many Reactor,
  Thruster, Shield, Damage and Crew must be played), a number of peril dice (0–4) and rewards
  (Renown, Scrip, bonus cards).
  - **D1.4.1** A Survey's main requirement is always Reactor, a Haul's Thruster, a Rescue's
    Shield and a Bounty's Damage.
- **D1.5 Ambitions** (23): secret goals, each worth 1 Renown (D10).
- **D1.6 Peril dice** (4): six faces showing 0, 0, 1, 1, 2, 2 peril.
- **D1.7 Scrip** comes from an unlimited bank.
- **D1.8 Card data:** every card's numbers are in `src/cards.rs` (generated for the web as
  `rules.json`).

## D2 Setup

- **D2.1 Decks.** Each player's action deck is 10 cards: 2 Damage 1, 3 Reactor, 2 Shield, 2
  Thruster, 1 Miss. It is shuffled into that player's **draw pile** and they draw 5 cards (their
  **hand**). Each player starts with 2 Scrip and 4 empty module sockets.
- **D2.2 Yard.** The modules are shuffled into a face-down deck and 6 are turned face up; the
  crew likewise, with 3 face up.
- **D2.3 Board.** The jobs are shuffled into a face-down deck and 8 are turned face up. A job
  with 3 or 4 peril dice turned up during setup goes back into the deck, shuffled, and is
  replaced, until 8 jobs with at most 2 dice are face up.
- **D2.4 Ambitions.** Each player is dealt 3 ambitions, keeps 2 in secret and puts the third
  under the ambition deck.
- **D2.5 First Captain.** Every player rolls all 4 peril dice; the least peril goes first.
  Players tied for least roll again until one is left.
- **D2.6** One and two players add the hired-hand deck (D12, D13).

## D3 The turn

- **D3.1** Players take turns as Captain, passing to the left (seat order). A turn has three
  phases: **Planning** (D4–D5), **Execution** (D6–D8) and **Buying** (D9), then the turn ends
  (D3.2).
- **D3.2 End of turn.**
  - **D3.2.1** The Captain discards whatever is left in their hand and draws a fresh hand (D3.3).
  - **D3.2.2** Ambitions met this turn are claimed (D10).
  - **D3.2.3** The game may end (D11).
  - **D3.2.4** The next seat to the left becomes Captain.
- **D3.3 Hand limit.** A fresh hand is 5 cards (6 with Wide Rack). Draw effects take a hand past
  the limit freely. A hand is only refilled when a rule says so (D3.2.1, D8.4.3).
- **D3.4 Drawing.** Cards are drawn from the top of your draw pile. If it is empty, your discard
  pile (never your hand or play area) is shuffled to form a new draw pile and drawing goes on.
  With both empty, any further cards are not drawn.
- **D3.5 Discarding** puts a card face up on its owner's discard pile; it does not count toward
  requirements. Anyone may look through any discard pile (this table shows them all; D14.1).
- **D3.6 Trashing** removes a card from its owner's deck: an action card goes back to the
  supply, a crew card leaves the game. Unless a card says otherwise, it is trashed from hand.
- **D3.7 Information.** Hands, draw piles and held ambitions are secret; their sizes are public.
  No hand card may be shown before the peril dice are rolled.

## D4 Planning

- **D4.1 Swap a job.** Once per turn during Planning, the Captain may pay 1 Scrip to put a face-up
  job at the bottom of the job deck and turn up a replacement.
- **D4.2** The Captain either **chooses a job** (D4.3) or **holds dock** (D4.4).
- **D4.3 Choosing a job.** The Captain picks a face-up job and either takes it **alone**
  (D6) or **negotiates** with allies (D5).
  - **D4.3.1** The Captain may negotiate over at most two jobs per turn. If neither was
    launched, the third pick must be taken alone, or the Captain holds dock.
  - **D4.3.2** A job whose negotiation fails stays face up and may be picked again (it counts
    again toward D4.3.1).
- **D4.4 Hold Dock.** The Captain:
  1. draws 2 ambitions, keeps 1 and puts the other under the ambition deck;
  2. takes 1 Scrip;
  3. skips Execution;
  4. may replace one face-up job (to the bottom of the deck, as D4.1) for free, besides the
     paid swap;
  5. goes on to Buying. The hand is refreshed at the end of the turn (D3.2.1).

## D5 Negotiation

- **D5.1 Terms.** Terms divide the job's rewards (Renown, Scrip, bonus cards) and its peril dice
  among the Captain and the allies who join. Every reward and every die goes to exactly one of
  them; a share may be nothing.
- **D5.2** Only what is printed on the job can be negotiated: never Renown, cards or Scrip a
  player already owns, and never anything that depends on what happens later (no "a Scrip per
  Shield you play").
- **D5.3 Who joins.** The Captain invites whom they like and may refuse anyone. Several allies
  may join one job. A player may join for no reward at all.
- **D5.4 Proposals.** Anyone may propose terms; each proposal names the Captain and at least one
  ally. Every player named must accept it; any of them may turn it down, which ends it. The
  Captain launches the job on a proposal everyone named has accepted.
- **D5.5 Binding.** Once launched, terms are binding: rewards are paid by them whether or not an
  ally helped. Promises about cards are not binding, and players may say anything about their
  hands (truthful or not) but may not show cards.
- **D5.6 Failed negotiation.** The Captain may give up on a negotiation (D4.3.1, D4.3.2) or take
  the job alone instead.
- **D5.7 Locking.** Terms are locked and no one else may join once the dice are rolled.

## D6 Execution

- **D6.1 Participants** are the Captain and the allies of the launched job; alone, just the
  Captain. **Allies** are the participants other than the Captain, except on modules: there an
  "ally" is any other participant (the Captain included, when an ally owns the module).
- **D6.2 Peril.** Each participant rolls the dice the terms gave them (alone, the Captain rolls
  every die). The peril on a player's dice **targets them**; "dice targeting you" are the dice
  you actually rolled.
- **D6.3 Start of the job.** After the dice are rolled and before any card is played,
  start-of-job abilities happen (D7.7), each participant's own.
- **D6.4 Actions.** Every participant starts with 1 Action. Playing an action card costs 1 Action.
  - **D6.4.1** With no Actions left you may not play a card that costs one, even one that would
    give Actions. You may still play cards and use abilities that cost no Action.
  - **D6.4.2** Running out of cards is never helped by drawing: you draw only when an effect says.
  - **D6.4.3** Benefits of a card (Actions, cards, blocking) go to the player who played it,
    unless its text names allies or all players.
- **D6.5 Who plays when.** The Captain decides the order of play. In this table the Captain sets
  an order when launching, and the **floor** passes along it: whoever holds the floor plays
  cards and uses abilities until they pass. A player who has passed is skipped until something
  gives them cards or Actions. Execution ends when every participant has passed (D14.3).
- **D6.6 Playing is optional.** Nobody must play a card, and players may keep playing after the
  requirements are met. A played card resolves fully (a Thruster's draw is not optional);
  "may" and "optional" parts of a text are the player's choice.
- **D6.7 Played cards** stay in the player's play area until the job ends; they never return to
  the draw pile mid-job.

## D7 Cards

- **D7.1 Reactor:** +2 Actions; counts as 1 Reactor.
- **D7.2 Thruster:** draw 2 cards; counts as 1 Thruster.
- **D7.3 Shield:** blocks 1 of your peril; counts as 1 Shield.
- **D7.4 Damage 1, 2, 3:** count as that much Damage; no other effect.
- **D7.5 Miss:** no effect and counts toward nothing, except for abilities that use it.
- **D7.6 Crew** count as 1 Crew when played (every play counts, D7.8.3) and their ability
  happens.
  - **D7.6.1** A crew card "played as" another card also counts as that card, for everything
    (requirements, "first" effects, ambitions), and as Crew.
  - **D7.6.2** Playing a crew card means doing its ability; parts that can't be done are skipped
    and the rest still happens. An ability written as one step ("trash a card and add a
    Reactor") does nothing if its first part can't be done; separate sentences are separate
    steps.
  - The crew table (D7.9) gives each ability.
- **D7.7 Modules.** Installed modules work for their owner on every job they take part in,
  Captain or ally, and only during Execution. Using an ability costs no Action unless it says
  "as 1 Action". Abilities are optional; start-of-job ones must be decided at the start.
  - **D7.7.1** An ability that can be used (it says "as 1 Action", or "discard"/"trash" to get
    something) may be used again and again, unless it says once per job.
  - **D7.7.2** A lasting reduction ("requirement for X is 1 less") applies once per job.
  - **D7.7.3** "First [card]" is the first of that kind you play on the job, including cards
    played as that kind.
  - The module table (D7.10) gives each ability.
- **D7.8 Requirements.**
  - **D7.8.1** A job succeeds when, for each requirement, the cards played toward it (by all
    participants) reach the printed number less any reductions. A requirement can be reduced to
    zero.
  - **D7.8.2** "Subtract N from any one requirement" reduces one requirement of the player's
    choice by N, chosen when played.
  - **D7.8.3** A card played again (by retrieval or Mirror Bay) counts and reduces again.
  - **D7.8.4** Discarding a card as a cost never counts toward a requirement; a card "played as"
    something does.
  - **D7.8.5** Peril dice are not requirements; only blocking reduces peril.

### D7.9 Crew

`*` marks a step that may be skipped. Cost in Scrip.

| Crew | Maker | Cost | Ability |
|---|---|---|---|
| Cipher | Hollins | 3 | Play as a Shield. Re-roll any of your peril dice* (not one whose peril was negated by Bastion-7). |
| Orla Fenn | Kestrel | 3 | +3 Actions. The Reactor requirement is 1 less. |
| Bastion-7 | Hollins | 3 | Negate the peril of one of your dice; play as Damage equal to the peril negated (not a Damage card). |
| Relay-4 | Veil | 2 | Retrieve a crew card from your play area or discard pile into your hand (not itself; you must if you can). +1 Action. |
| Hob Darrow | Hollins | 2 | Negate 1 of your peril. The Shield requirement is 1 less. +1 Card or +1 Action (choose). |
| Jax Tallow | Marrow | 3 | Play as Damage 4. Trash the top card of your draw pile (D3.4 refills it first; nothing if both piles are empty). |
| Sable Quint | Marrow | 4 | Play as Damage 3. +1 Action. |
| Pell Ostrin | Veil | 2 | +2 Cards. Trash 1 card from your hand*. |
| Admiral Vos | Marrow | 3 | All participants' Damage cards count 1 more (stacking with each play of Vos). +1 Action. |
| Tamsin Rook | Kestrel | 3 | Look at the next 3 cards of your draw pile (refilling it as D3.4 if short); play 1 of them without an Action and discard the rest. +1 Action. |
| Nim Halvard | Kestrel | 2 | Trash a card from your hand and add a Reactor to your discard pile (one step). +1 Action. |
| Brisa Kolt | Halcyon | 4 | Trash a card from your hand. Subtract 2 from any one requirement. +1 Action. |
| Dace Ferrow | Halcyon | 4 | Subtract 2 from any one requirement. |
| Wren Ashby | Veil | 3 | Discard any number of cards and draw as many. +1 Action. |
| Ines Marlow | Veil | 3 | +3 Cards. The Thruster requirement is 1 less. |
| Cobb Varga | Marrow | 3 | +2 Cards. If either is a Damage card, play one of them without an Action as Damage 5. |
| Tess Hallam | Hollins | 3 | Negate 2 of your peril, or the Shield requirement is 2 less (choose). |
| Mira Selk | Halcyon | 4 | Subtract 1 from any one requirement. +1 Card and +1 Action. |
| Ruck Dunmore | Marrow | 2 | Play as Damage 2 or as a Shield (choose). |
| Lio Brand | Veil | 2 | Search your draw pile (refilling it as D3.4 if empty) for any card and play it without an Action; then shuffle your draw pile. |

- **D7.9.1** Negating peril blocks it; it can't block an ally's peril.
- **D7.9.2** Admiral Vos adds to Damage cards (Damage 1, 2, 3) played by any participant, before
  or after him; not to cards played as Damage, nor to ability damage.
- **D7.9.3** Cobb Varga's Damage 5 must be one of the two cards he drew, and must be a Damage
  card.

### D7.10 Modules

Cards added (D9.2) in brackets: R Reactor, T Thruster, S Shield, D1/D2/D3 Damage, M Miss.

| Module | Maker | Cost | Adds | Ability |
|---|---|---|---|---|
| Sponge Coil | Veil | 3 | R | Start: +1 Card if you have no Reactor in hand. |
| Kick Core | Kestrel | 4 | R | Your first Reactor gives 1 more Action. |
| Ward Shell | Veil | 2 | S | Start: +1 Card if you have no Shield in hand. |
| Shroud Field | Hollins | 5 | — | Roll 1 fewer peril die (if you choose). |
| Spare Bridge | Kestrel | 6 | — | Start every job with +1 Action. |
| Shade Battery | Kestrel | 4 | D2 | As 1 Action: discard a Damage 1 and a Damage 2 to deal 5 Damage. |
| Patch Wall | Hollins | 3 | S | As 1 Action: discard any 2 cards to play as a Shield. |
| Double Ward | Hollins | 4 | S | Your first Shield counts as 2 Shields (2 toward the requirement, 2 blocked). |
| Echo Plate | Kestrel | 3 | S | Play your first Shield without an Action. |
| Bolt Vanes | Veil | 3 | T | Start: +1 Card if you have no Thruster in hand. |
| Wide Rack | Veil | 6 | — | Your hand limit is 6. |
| Tow Fins | Veil | 2 | T | Start: your allies draw 1 card each. |
| Overcharge Cell | Marrow | 3 | R | As 1 Action: play a Damage 1 as a Damage 3, then add a Miss to your discard pile. |
| Phase Cell | Marrow | 3 | R | If you play 2 or more Reactors, the Damage requirement is 1 less (once). |
| Loader Cell | Marrow | 3 | R R | Play your first Damage card without an Action. |
| Jump Cell | Marrow | 5 | T | Draw 2 cards when you play your first Damage card. |
| Slug Driver | Marrow | 3 | D1 D1 M | Trash a Damage 1 from your hand: the Damage requirement is 3 less. |
| Long Rail | Marrow | 3 | D2 M | The Damage requirement is 2 less if you play no Shield. |
| Twin Turrets | Marrow | 2 | D1 D1 | As 1 Action: discard 2 Damage 1 to deal 4 Damage. |
| Quad Beam | Marrow | 4 | D3 | Start: +2 Cards if you have no Damage card in hand. |
| Relay Stack | Veil | 4 | T T | Once per job: discard up to 3 cards; each ally draws that many. |
| Talon Mount | Kestrel | 3 | D2 M | Every participant may play one Damage 1 without an Action. |
| Storm Lens | Veil | 4 | S S | Start: +1 Card per peril die targeting you. |
| Pulse Feed | Kestrel | 2 | R | Your allies start with +1 Action. |
| Twin Press | Kestrel | 3 | T | As 1 Action: discard 2 of the same card to play as a Shield, Thruster, Reactor or Damage 1. |
| Blue Valve | Kestrel | 3 | R | The Reactor requirement is 1 less. |
| Hive Rack | Kestrel | 4 | D2 M | Discard a Damage 1 from your hand: +2 Actions. |
| Graft Hull | Hollins | 3 | S | Once per job: trash a card from your hand to block 1 of your peril. |
| Mirror Bay | Halcyon | 6 | — | Once per job: play a crew card from your play area again (it costs an Action). |
| Iron Prow | Halcyon | 6 | S S | Each Shield you play also makes the Damage requirement 1 less. |
| Spinner Gun | Halcyon | 5 | D3 M | The Damage requirement is 1 less. |
| Drain Coil | Halcyon | 5 | R R | Start: +1 Action for each ally. |
| Chaser | Halcyon | 6 | T T | Once per job: discard up to 3 cards, then draw that many. |
| Quantum Ram | Halcyon | 7 | D3 M | Once per job: play a Damage 1 as a Damage 3. |
| Bulwark | Hollins | 3 | S | The Shield requirement is 1 less. |
| Pair Vanes | Veil | 3 | T | The Thruster requirement is 1 less. |
| Lead Vanes | Veil | 3 | T | As Captain, start: +1 Card. |

- **D7.10.1 "If you have no X in hand"** looks at the hand you start the job with, before any
  start-of-job draw. This table checks it later: claiming it is a promise about those cards
  that is tested when they are shown (D14.4).
- **D7.10.2** Free plays (Echo Plate, Loader Cell, Talon Mount) also apply to cards played as
  that kind, but only one "free" applies to one card.
- **D7.10.3** Overcharge Cell and Quantum Ram need a real Damage 1. The card is then a Damage 3
  card played (Jump Cell triggers), not a Damage 1 (Quantum Ram doesn't apply to an Overcharge
  card, and vice versa). With no Miss left in the supply you add nothing.
- **D7.10.4** Double Ward's two Shields both count for effects about Shields (Iron Prow: 2
  less), but it is one Shield card for ambitions.
- **D7.10.5** Shade Battery and Twin Turrets deal fixed Damage: not Damage cards, so Admiral Vos
  and Jump Cell ignore them; ambitions counting Damage do count it.
- **D7.10.6** Patch Wall's and Twin Press's results are cards played as that kind (D7.6.1):
  they count for "first" effects and against ambitions that forbid playing that kind.
- **D7.10.7** Shroud Field may skip one of your dice; with one die, you roll none. It can't
  undo a die after rolling.
- **D7.10.8** Graft Hull needs unblocked peril to block.
- **D7.10.9** Storm Lens draws once, for the dice you rolled; re-rolls don't draw again.

## D8 Completing a job

- **D8.1 Success** (D7.8.1) is decided when Execution ends.
- **D8.2 Rewards.** On success each participant takes their share:
  - Renown on the track;
  - Scrip from the bank;
  - bonus cards: for each, choose the crew deck or the module deck, then draw all of them at
    once from the top; keep or discard each. A kept crew goes to your discard pile; a kept
    module is installed (D9.3, with its cards, D9.2). A discarded one goes under its deck.
  - Bonus cards can't be used on the job that gave them.
- **D8.3 Peril.** Success or not, every participant loses 1 Renown per peril on their dice not
  blocked. Renown never goes below 0.
- **D8.4 Clean-up.**
  1. Every participant discards their play area and their whole hand.
  2. The job goes to the job discard pile and a replacement is turned up.
  3. Every ally draws a fresh hand. The Captain goes on to Buying.
- **D8.5 Failure** gives no rewards and has no other cost (peril still counts).
- **D8.6 Empty decks.** The moment the job deck runs out, the job discard pile is shuffled to form
  it again (so a job put under an empty deck never comes straight back). An empty module or
  crew deck simply leaves gaps in the Yard.

## D9 Buying

- **D9.1** Only the Captain buys, as much as their Scrip allows: face-up modules and crew.
  Bought cards are replaced from their deck at once.
- **D9.2 Modules add cards.** A module's added cards come from the supply into its owner's
  discard pile, however the module was gained.
- **D9.3 Sockets.** A ship has 4 module sockets. Installing a fifth module removes one installed
  module from the game (its added cards stay in the deck).
- **D9.4 Crew** go to the buyer's discard pile.
- **D9.5 Swap the Yard.** Once per turn the Captain may pay 1 Scrip to put one face-up module or
  crew under its deck and turn up a replacement.
- **D9.6** Then the turn ends (D3.2).

## D10 Ambitions

- **D10.1** An ambition is claimed by showing it on the turn its condition is met; it gives
  1 Renown and is then out of play. Forgotten, it must be met again.
- **D10.2** Ambitions are claimed at the end of the turn (D3.2.2), after Renown lost to peril,
  which they are not affected by. Any player may claim, Captain or not.
- **D10.3** Ambitions count only their owner's own cards and doings. An **ally**, for ambitions,
  is a participant other than the Captain.
- **D10.4** A job **alone** is one with no allies and no hired hands (D12).
- **D10.5** "Have" module ambitions need the modules installed together, and are met only on a
  turn in which you install one of them.
- **D10.6** The ambitions:

| Ambition | Condition |
|---|---|
| Daring | Complete a job with 2 or more peril dice targeting you. |
| Broadside | Play at least 5 Damage on one job. |
| Overdrive | Play at least 4 Reactors on one job. |
| Bare Hull | Complete a Rescue without playing a Shield. |
| Lean Run | Complete a Haul without playing a Thruster. |
| Hands Off | Complete a Bounty without playing a Damage card. |
| Patchwork | Have a Marrow, a Hollins, a Kestrel and a Veil module installed. |
| Lone Gun | Complete a Bounty alone. |
| Marrow Loyalist | Have 3 Marrow modules installed. |
| Deep Pockets | Have 8 or more Scrip at the end of your turn as Captain. |
| Full Muster | Play at least 3 Crew on one job. |
| Kestrel Loyalist | Have 3 Kestrel modules installed. |
| Solo Haul | Complete a Haul alone. |
| Afterburn | Play at least 3 Thrusters on one job. |
| Turncoat | Fail a job as an ally. |
| Pathfinder | Complete a Survey alone. |
| Hold the Line | Play at least 3 Shields on one job. |
| Halcyon Loyalist | Have 2 Halcyon modules installed. |
| Veil Loyalist | Have 3 Veil modules installed. |
| Hollins Loyalist | Have 3 Hollins modules installed. |
| Refit | Replace a module when you already have 4 installed. |
| Grand Fleet | Complete a job with every other player as an ally. |
| Lone Rescuer | Complete a Rescue alone. |

- **D10.6.1** Played cards counted by an ambition include cards played as that kind (D7.6.1);
  Damage counts every point the player dealt (cards, play-as, abilities, Admiral Vos), not
  reductions.
- **D10.6.2** An ambition may be met on a failed job unless it asks to complete one.

## D11 The end

- **D11.1** At the end of any turn, after ambitions, a player with 10 or more Renown wins.
- **D11.2** If several have 10 or more, the one with the highest **net worth** wins: the costs of
  their installed modules and owned crew plus their Scrip. Players still tied share the win.
- **D11.3** Renown may pass 10 during a turn; only the end of the turn counts.

## D12 Hired hands (two players)

- **D12.1 The hired-hand deck:** 2 Damage 1, 1 Damage 2, 3 Reactor, 3 Shield, 3 Thruster (from
  the supply) and 3 random crew, shuffled. 5 are dealt face up beside it.
- **D12.2** Only the Captain may hire, during Execution, without an Action. A hired hand is
  paid out of the Captain's own share of the job's rewards: a crew card costs 1 Renown; an
  action card costs 1 Scrip plus 1 for each hired hand already used this round. The Captain may
  never owe more than their share; the debt is taken from the share when rewards are paid, and
  nothing is owed if the job fails (D14.6).
- **D12.3** A hired action card only reduces the requirement of its kind by its value: it gives
  no Actions, draws or blocking. A hired crew counts as 1 Crew and its ability happens as if the
  Captain had played it.
- **D12.4** Each hired hand can be used once. The same 5 stay out until both players have had a
  turn; then they are discarded and 5 more are dealt. An empty deck is its discard pile
  shuffled. A crew card is not discarded: it goes under the crew deck and the top crew card goes
  into the hired-hand discard pile instead.
- **D12.5** Two-player jobs are otherwise played as D4–D9, and the race is still to 10 Renown.

## D13 Solo

- **D13.1** One player is Captain every round for 10 rounds, with the hired-hand deck (D12); its
  row is redealt after every round.
- **D13.2** An ambition that mentions allies means hired hands: "alone" means without them;
  Turncoat is failing a job on which you hired hands; Grand Fleet is completing one on which you
  did.
- **D13.3** Modules that mention allies (Tow Fins, Pulse Feed, Relay Stack, Drain Coil) may be
  put under the module deck for free from the Yard during Buying.
- **D13.4** The host may take the 4-dice jobs out of the deck.
- **D13.5 Score** at the end: 10 per Renown (no limit) + Scrip + the costs of installed modules
  and owned crew. Ranks: under 100 Deckhand, 100–149 Mate, 150–199 Captain, 200–249
  Commodore, 250 and up Legend.

## D14 This table

- **D14.1 Discard piles** are shown to everyone (the reference lets anyone look through them).
- **D14.2 Proposals.** A player may author at most 8 proposals per job negotiation.
- **D14.3 The floor (D6.5).** The Captain orders the participants at launch; the floor starts
  with the first and passes to the next in order who hasn't passed, wrapping around. The
  Captain, passing, may hand the floor to any participant still playing. A participant who
  gains cards or Actions from another's effect is playing again.
- **D14.4 Promises about hidden cards.** "No X in hand" (D7.10.1) and "neither drawn card is a
  Damage card" (Cobb Varga) are claims about specific cards. Every participant's hand is shown
  when it is discarded at clean-up (D8.4), so each claim is checked within the job. A false one
  forfeits the game.
- **D14.5 Printed cards win over the rulebook's pictures.** The rulebook's illustrations show
  early numbers in places: its worked example has the two-requirement bounty job needing 2
  Damage (the card needs 3), its Daring ambition asks for 3 dice (the card: 2), and one picture
  makes Jax Tallow Damage 5 (the card: Damage 4).
- **D14.6 Hired hands on a failed job** cost nothing: they are paid from rewards, and a failed
  job has none.
- **D14.7 Two ambitions about the same turn** may both be claimed; an ambition card is single use.
- **D14.8 Ending a two-player round:** a round is two turns, one each (D12.4).
- **D14.9 Unclear order.** When the order of simultaneous things matters, the Captain's
  participant order decides.
- **D14.10 Bastion-7** negates the chosen die whole and deals its face as Damage; Shields played
  before or after still block the peril of the other dice.
- **D14.11 Rulings** from the publisher's answers to players are part of these rules where they
  settle a question (D7.7.1, D7.10.x, D8.2, D10.3–D10.5).
