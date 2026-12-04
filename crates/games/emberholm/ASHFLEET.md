# Emberholm · Ashfleet: rules spec

**Ashfleet** is a rules expansion for Emberholm: a *mode* the host picks when opening a table, not
a different game. Raiders sail for the island while its settlers grow cities into centres of
trade, government and learning and raise guards to hold the coast. The first to 13 points on
their own turn wins.

Ashfleet uses every rule in `RULES.md` except where this file says otherwise. Tests cite these
rules as `A<n>` (`tests/ashfleet.rs`). Code: `src/ashfleet/` (the tables in `rules.rs`), picked
by `Config::ashfleet` (`src/modules.rs`). How an expansion plugs into a game: `docs/expansions.md`.

## A1 Components
- **A1.1** Everything from the edition the table size picks (R1.1: the standard island for 3–4,
  the large one for 5–6), **except the development deck** (R1.7): Ashfleet has no development
  cards, no largest watch (R7.3) and no buying cards (R8.1).
- **A1.2** **Commodities**, three new goods made only by cities: *paper* (from forests),
  *cloth* (from pastures) and *coin* (from mountains). 12 of each at 3–4 players, 18 of each at
  5–6 (A12). Commodities are cards like resources: they sit face up in the bank, travel in your
  hand, count toward the hand limit (A4.2), can be stolen by the robber and traded with players.
- **A1.3** What one building takes when its hex's number is rolled:

  | Terrain | Settlement | City |
  |---|---|---|
  | Forest | 1 lumber | 1 lumber + 1 paper |
  | Pasture | 1 wool | 1 wool + 1 cloth |
  | Mountain | 1 ore | 1 ore + 1 coin |
  | Hills | 1 brick | 2 brick |
  | Fields | 1 grain | 2 grain |

  The bank shortage rule (R4.2) applies to each good.
- **A1.4** **Trading commodities with the bank:** 4 of one commodity buy any one good; an open
  landing (3:1) works for commodities too; a resource's 2:1 landing does not. Resources buy
  commodities at your usual rates.
- **A1.5** Per player: 2 militia, 2 veterans and 2 champions (A5), 3 palisades (A4.2) and the
  three improvement tracks (A3). On the table: three progress decks of 18 cards (A8), the
  Shield cards (6 at 3–4 players, 8 at 5–6; A6.4), the Factor (A9.1) and the fleet's track of 7
  steps (A6.1).

## A2 Setting up and rolling
- **A2.1** Each turn starts with **three dice**: the two production dice and the **event die**,
  whose six faces are three ships and the gates of the three tracks (Trade, Politics, Science).
- **A2.2** The event die is resolved first. A ship moves the fleet one step (A6.1). A gate lets
  every player whose level on that track is at least (the red production die − 1) draw the top
  card of that track's deck, in turn order starting with the player on turn. (Level 1 draws on a
  red 1 or 2, level 5 on anything.)
- **A2.3** Then production (A1.3), then the seven (A2.5).
- **A2.4** The opening (R2.5) is the same, but each player's **second placement is a city**,
  which takes one card from each hex around it (resources only).
- **A2.5** On a 7, everyone over their hand limit (A4.2) discards half, as in R4.3; then the
  robber moves (R4.4), but only once the fleet has landed for the first time (A6.6).

## A3 Improvements
- **A3.1** Three **tracks**, five levels each: **Trade** (paid in cloth), **Politics** (coin)
  and **Science** (paper). Level *n* costs *n* of the track's commodity.
- **A3.2** You need at least one city to improve; a player who loses their last city keeps their
  levels but can't add to them until they have a city again.
- **A3.3** Level 3 of a track gives its ability for the rest of the game:
  - **Exchange** (Trade): trade 2 of one commodity for any one good at the bank.
  - **Bastion** (Politics): veterans may be promoted to champions (A5.2).
  - **Cistern** (Science): when a roll that isn't a 7 gives you nothing, take one resource of your
    choice from the bank.
- **A3.4** **Metropolises.** The first player to reach level 4 of a track puts that track's metropolis
  on one of their cities (worth 2 more points; it can't be pillaged). A player who reaches level 5
  before the holder does takes the metropolis onto one of their own cities; a holder at level 5
  keeps it for good. A city holds one metropolis. Levels 4 and 5 need a city that could take one.

## A4 Building
- **A4.1** Costs: palisade 2 brick; guard 1 wool + 1 ore; promotion 1 wool + 1 ore;
  activation 1 grain. Roads, settlements and cities cost what they always did (R6.1).
- **A4.2** A **palisade** goes under one of your cities (one per city, three at most) and raises
  your hand limit by 2. A city pillaged by the fleet loses its palisade.

## A5 Guards
- **A5.1** Guards stand on corners: militia (strength 1), veteran (2) and champion (3), two of
  each per player. A guard ignores the distance rule but blocks the corner: nobody builds there
  and rivals' roads don't run through it (including for the longest road, R7.2).
- **A5.2** **Raise** a militia on an empty corner joined to one of your roads; it starts
  *idle*. **Promote** a guard one rank (once per guard per turn, keeping its state); promoting
  to champion needs Bastion (A3.3).
- **A5.3** **Activate** an idle guard for 1 grain. A guard activated this turn can't act this
  turn. Acting makes a guard idle again; it can be activated again the same turn but not act
  twice.
- **A5.4** An active guard may **move** along your roads to an empty corner, passing only
  corners with your own pieces or none. Or it may **displace** a weaker rival guard it can reach
  that way: the rival's owner moves theirs along their own roads to an empty corner (it is
  removed if there is none) and yours takes its place.
- **A5.5** An active guard next to the robber's hex may **chase** it: move the robber and steal as
  in R4.4 (not before the first landing, A6.6).

## A6 The Ashfleet
- **A6.1** The fleet starts at sea and moves one step on each ship rolled. On its 7th step it
  lands and attacks.
- **A6.2** The fleet's strength is the number of cities on the island (metropolises included); the
  island's is the total strength of every active guard.
- **A6.3** **The fleet wins** when it is stronger. Among the players with a city that can be
  pillaged (not a metropolis), those with the least active guard strength each lose one city of
  their choice: it becomes a settlement.
- **A6.4** **The island holds** otherwise. The single player with the most active guard
  strength takes a Shield (1 point). Players tied for the most each draw a progress card from
  the deck of their choice, in turn order. If the Shields have run out, the strongest player
  draws a card instead (our ruling). Nobody gains anything when nobody had a guard up (our
  ruling too).
- **A6.5** Either way, every guard goes idle and the fleet returns to sea.
- **A6.6** Until the fleet has landed once, the robber stays on its desert: no robber after a 7,
  no chasing, no Tithe.

## A7 Answers
- **A7.1** Some events need other players' choices (a city to lose, a deck to draw from, cards
  to give or discard, where a displaced guard goes). The table waits for exactly those players;
  everyone else waits with them.
- **A7.2** When a card makes you hand over cards of a named good, you show the ones you give. If
  you give fewer than asked, the rest of your hand is checked in secret (a match round, R10.3):
  anything of that good you held back is taken anyway, and nothing else is shown.

## A8 Progress cards
- **A8.1** Three decks of 18, one per track, shuffled face down. The cards a deck holds are
  public; their order isn't.
- **A8.2** You may hold at most **4** progress cards. Anyone else who goes over puts one back
  under its deck at once (unseen); the player on turn may play down to 4 instead but can't end
  their turn over it. Progress cards are never traded or stolen by the robber.
- **A8.3** **Point cards** (Charter in Politics, Press in Science) are shown the moment they are
  drawn (proved by a match round, so they can't be hidden) and count 1 point each.
- **A8.4** On your turn, after rolling, play any number of progress cards; Augury is played
  before rolling. A played card goes under its deck.

## A9 The cards (count)
- **A9.1 Trade**
  - **Wharf (2):** offer each rival you choose one resource from your hand; each who has a
    commodity gives you one of their choice for it.
  - **Broker (2):** look at the hand of a rival with more points than you and take 2 cards.
  - **Factor (6):** put the Factor on a land hex next to your building. While you hold it you
    trade that hex's resource 2:1 and score 1 point; the next Factor played moves it.
  - **Convoy (2):** for the rest of your turn, trade one good of your choice 2:1.
  - **Hoard (4):** name a resource; every rival gives you 2 of it (or what they have).
  - **Levy (2):** name a commodity; every rival gives you 1 of it.
- **A9.2 Politics**
  - **Tithe (2):** move the robber and steal one card from *each* rival on its new hex.
  - **Charter (1):** 1 point (A8.3).
  - **Turncoat (2):** a rival removes one of their guards; you raise one of the same rank (a
    militia if you have none of that rank left; a champion even without Bastion), active if
    theirs was.
  - **Envoy (2):** remove an *open* road (nothing of its owner's at one end: no building, guard
    or other road); if it is yours you may put it somewhere else.
  - **Plot (2):** displace a rival's guard on a corner joined to your roads, without a guard of
    your own.
  - **Arsonist (2):** every rival with at least your points discards half their hand.
  - **Informer (3):** look at a rival's progress cards and take one.
  - **Rally (2):** activate all your guards for free.
  - **Alliance (2):** every rival with more points than you gives you 2 cards of their choice.
- **A9.3 Science**
  - **Augury (2):** before rolling, choose both production dice; roll only the event die.
  - **Hoist (2):** your next improvement this turn costs one commodity less.
  - **Mason (1):** a free palisade.
  - **Surveyor (2):** swap two number tokens (not 2, 12, 6 or 8).
  - **Paddies (2):** take 2 grain for each field next to your buildings.
  - **Kiln (2):** turn a settlement into a city for 2 ore and 1 grain.
  - **Quarry (2):** take 2 ore for each mountain next to your buildings.
  - **Press (1):** 1 point (A8.3).
  - **Pathfinders (2):** two free roads.
  - **Armourer (2):** promote up to two of your guards for free (A5.2 still applies).

## A10 Points and winning
Points are R7's (settlements 1, cities 2, the longest road 2), plus 2 for each metropolis, 1 for each
Shield, 1 for each point card shown and 1 for holding the Factor. The first player with **13**
points on their own turn wins at once.

## A11 Hidden information
As R10, plus: progress cards are dealt privately; a point card is proved by a match round; a
hand shown to one player (Broker, Informer) is shuffled and dealt back to its owner afterwards,
so only the two of them learn its contents.

## A12 Five or six players
The large island and paired turns (R3.3) as in the base game, with 18 of each commodity and 8
Shields. On a **second turn** the player doesn't roll and trades with the bank only, but may do
everything else: build, raise, promote, activate and use guards, improve, and play progress
cards (Augury can't be played without a roll). A guard activated on a second turn acts from its
owner's next turn.
