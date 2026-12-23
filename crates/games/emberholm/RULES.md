# Emberholm: rules spec

An original settling game on a volcanic archipelago. Players found settlements where the island's
terrains meet, gather what the land yields when the dice name it, trade, and grow settlements into
cities. The first to 10 points on their own turn wins. Tests cite rules by number, e.g. `// R6.2`.

## R1 Players and components
- **R1.1** 3 to 6 players. Seats `0..n`. Play goes in seat order starting from the first player
  (R2.4). The table size picks the **edition**: 3–4 players play the **standard island**, 5–6 the
  **large island**, which has more of everything and paired turns (R3.3). Per-player things
  (R1.8, costs, points to win, the hand limit) are the same in both. (`src/rules.rs`,
  `Edition`, `edition(seats)`.)
- **R1.2** The island (`agora_hex`, built by each edition):

  | | Standard (3–4) | Large (5–6) |
  |---|---|---|
  | Rows of hexes | 3, 4, 5, 4, 3 | 3, 4, 5, 6, 5, 4, 3 |
  | Hexes | 19 | 30 |
  | Corners | 54 | 80 |
  | Sides | 72 | 109 |

  Corners are where settlements and cities go; sides are where roads go. Two corners are
  *neighbours* when one side joins them.
- **R1.3** Terrains and what they yield:

  | Terrain | Standard | Large | Yields |
  |---|---|---|---|
  | Forest | 4 | 6 | lumber |
  | Hills | 3 | 5 | brick |
  | Pasture | 4 | 6 | wool |
  | Fields | 4 | 6 | grain |
  | Mountain | 3 | 5 | ore |
  | Desert | 1 | 2 | nothing |
- **R1.4** **Number tokens**, one per hex that isn't a desert, no 7; 6 and 8 are the *hot*
  numbers. Standard: 18 (2 and 12 once, 3 to 6 and 8 to 11 twice). Large: 28 (2 and 12 twice,
  3 to 6 and 8 to 11 three times).
- **R1.5** **Landings** on the coast, each on one coastal side, evenly spaced: standard 9 (4
  *open* landings, 3:1, and one 2:1 landing for each of the five resources), large 11 (5 open,
  one 2:1 for each resource and a second for wool).
- **R1.6** **Resource cards**, the same number of each of lumber, brick, wool, grain and
  ore: 19 each (95) standard, 24 each (120) large. Cards not in anyone's hand are the
  **bank**, face up.
- **R1.7** **Development cards:** standard 25 (14 knights, 2 trailblazers, 2 good harvests,
  2 corner the market, 5 relics); large 34 (20 knights, 3 of each of the next three, 5 relics).
- **R1.8** Each player has **5 settlements, 4 cities and 15 roads**. A city replaces a settlement, which
  goes back to its owner's supply.

## R2 Setting up
- **R2.1** The terrains are laid out at random, then the number tokens at random on every hex but
  the deserts. No two hot numbers may be on neighbouring hexes: the hot tokens go first, each
  on the next hex in a random order that keeps them apart.
- **R2.2** The landing kinds are dealt at random to the landing sides (R1.5).
- **R2.3** The development cards are shuffled face down. The **robber** starts on the desert
  (on the large island, the lower-numbered one).
- **R2.4** The first player is chosen at random.
- **R2.5** **Opening:** in turn order each player places a settlement and a road touching it; then in
  reverse order (the last player places twice in a row) each places a second settlement and road.
  The distance rule (R6.3) applies; the roads need not connect to anything else.
- **R2.6** Each player takes one resource from the bank for every producing hex around their
  **second** settlement.

## R3 A turn
- **R3.1** On your turn you first **roll** two dice. Before rolling you may play one development
  card (R8).
- **R3.2** After the roll you may, in any order and as often as you like: trade (R5), build (R6),
  buy development cards and play one (R8). Then you **end your turn** and the next player goes.
- **R3.3** **Paired turns** (large island only). When a player (the *lead*) ends their turn, the
  player **three seats on** takes a **second turn** before the lead's left neighbour rolls. On a
  second turn you don't roll (the lead's roll stands) and you **may not trade with other
  players**, in either direction; you may trade with the bank (R5.4), build (R6), buy
  development cards and play one (R8). A card bought on one of your turns may be played on any
  later one, a lead turn or a second turn. Then the turn passes to the lead's left neighbour, who
  rolls as usual. Second turns are your own turns: you can win on one (R9.1); a lead who wins
  ends the game before the second turn.

## R4 Production and the robber
- **R4.1** Every hex whose number was rolled yields: each settlement on its corners takes one of its
  resource, each city two. The hex under the robber yields nothing.
- **R4.2** If the bank can't pay everyone what a resource owes, nobody gets that resource this
  roll, unless only one player is owed it: they take what is left.
- **R4.3** On a **7** nothing yields. Everyone holding more than 7 resource cards discards half,
  rounded down, of their choice (everyone at once). Then the roller moves the robber.
- **R4.4** **Moving the robber:** it must go to a different hex. The mover then takes one random
  card from an opponent with a settlement or city on that hex's corners (the mover chooses whom). If
  no opponent is there, nobody is robbed; an opponent with no cards gives nothing.

## R5 Trading
- **R5.1** Only the player whose turn it is trades with others. They may offer a trade to any
  player; the others may offer trades to them. Players who aren't on their turn never trade with
  each other.
- **R5.2** An offer gives some resource cards for some others. Both sides give something, and no
  resource is on both sides. The cards an offer gives are shown when it is made.
- **R5.3** The receiver accepts (giving what was asked) or declines; the sender may withdraw it.
  The player on turn may also offer a trade **to anyone**: each other player may say they'd take
  it (showing the cards they'd give) or back out again, or decline it (once; they may still take
  it later), and the sender trades with one taker of
  their choice. An offer whose cards are no longer in the sender's hand is dropped, and so is a
  taker whose cards are no longer in theirs. Offers end with the turn.
- **R5.4** **Bank trades** (your turn only): give 4 cards of one resource for one card of
  another. With a settlement or city on an open landing, 3 of one resource. On a resource's 2:1
  landing, 2 of that resource.
- **R5.5** At most 4 open offers per player and 12 offers per player per turn.

## R6 Building (your turn, after rolling)
- **R6.1** Costs: a **road** is lumber and brick; a **settlement** is lumber, brick, wool and grain;
  a **city** is 3 ore and 2 grain; a **development card** is ore, wool and grain.
  You pay with exactly those cards, which go back to the bank.
- **R6.2** A road goes on an empty side that touches one of your settlements or cities, or one of
  your roads at a corner without an opponent's building.
- **R6.3** A settlement goes on an empty corner touching one of your roads, and none of its
  neighbouring corners may hold a settlement or city (the **distance rule**).
- **R6.4** A city replaces one of your settlements.
- **R6.5** You can't build a piece you have none of left (R1.8).

## R7 Bonuses and points
- **R7.1** Settlements are worth 1 point, cities 2, relics 1 each.
- **R7.2** **Longest road** (2 points): the longest run of your roads with no side used twice,
  not passing through a corner holding an opponent's building. The first to a run of 5 takes the
  bonus; another player takes it only with a strictly longer run. If the holder's run is broken
  and they no longer have the longest, the strictly longest run of 5 or more takes it; a tie for
  the longest (or nobody at 5) sets it aside until one player alone has the longest.
- **R7.3** **Strongest watch** (2 points): the first to have played 3 knights takes it; another
  player takes it only by having played strictly more.

## R8 Development cards
- **R8.1** Buying draws the top card privately. Development cards are never traded.
- **R8.2** On your turn you may play **one** knight or progress card (trailblazers, good
  harvest, corner the market), at any time, but not one bought this turn.
- **R8.3** **Knight:** move the robber (R4.4). Played knights stay face up.
- **R8.4** **Trailblazers:** place up to 2 roads for free (R6.2 applies).
- **R8.5** **Good harvest:** take any 2 resources from the bank.
- **R8.6** **Corner the market:** name a resource; every other player gives you all of theirs.
- **R8.7** **Relics** stay hidden until you win with them (R9.1).

## R9 Winning
- **R9.1** You win as soon as you have **10 or more points on your own turn**, counting relics you
  reveal to do it (relics may be revealed the turn they are bought). Reaching 10 on someone
  else's turn doesn't win until your own turn.
- **R9.2** At the end all development cards are shown and the others are ranked by points.
- **R9.3** (Agora note) At the end the table can look back: everyone's public points and the cards
  their hexes had paid them at the end of each turn, and how often each number was rolled. All of
  it was public as it happened, and none of it affects play.

## R10 Hidden information (Agora note)
- **R10.1** Resource hands are hidden cryptographically. Cards coming from the bank (production,
  bank trades, good harvest) arrive face up, as they would at a real table, so everyone can
  count them. A card taken by the robber is dealt to the taker alone, and the robbed hand is
  shuffled first, so nobody else learns what was taken or which of the robbed player's cards
  went.
- **R10.2** Paying, discarding and trading show exactly the cards given.
- **R10.3** Corner the market asks each player's hidden cards, one by one, whether they are the
  named resource; each answer is proved (`Request::Match`), so the cards handed over are exactly
  the ones that match, and nothing else about a hand is shown.
