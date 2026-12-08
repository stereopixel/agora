# Briarwood: the Riverfolk Expansion

Uses `RULES.md` except where noted. Numbering follows the Law of Root (Oct 2025): RV10 = Lizard
Cult (Law §10), RV11 = Riverfolk Company (§11), RV9.7 = two Vagabonds, RVV = Vagabond characters
(App. V), MM = Mechanical Marquise (Riverfolk Learning to Play, p.6–8). Terms as in `RULES.md`:
Dawn/Day/Dusk = Birdsong/Daylight/Evening, glade = clearing. Tests cite these numbers.

Host option: `Config.riverfolk` (bool, always sent). Off: nothing here applies and `Action::Riv*`
is refused with `not_in_game`. On: the two factions and the Second Vagabond are pickable, the
four spy cards are in the deck, and the Mechanical Marquise may take a seat.

## RV0. What it changes in the base game

- **RV0.1 Factions.** Lizard Cult and Riverfolk Company join the four base factions. Tables are
  2–6 seats (7 with a second Vagabond, RV9.7; the Mechanical Marquise takes a seat, MM).
- **RV0.2 Reach (R5.2).** Riverfolk Company 5, Lizard Cult 2, Vagabond first/second 5/2. Viable
  sums: 2p 17+, 3p 18+, 4p 21+, 5p 25+, 6p 28+. (Law 5.2 Reach Values.)
- **RV0.3 Rivers.** Rivers link glades as printed on the board (R11: Autumn glades 1–7, 7–2,
  2–9, 9–10; Winter 4–6, 6–5, 5–7). Rivers are paths only for the Riverfolk (RV11.2.2, RV11.2.7.II).
  They divide forests on Winter only (M.2.1) and on no other board. Rivers never matter without
  the Riverfolk Company (Learning to Play p.3) — with it off they do nothing, with it on but no
  Riverfolk seat they do nothing either.
- **RV0.4 Setup order.** Factions set up in the order Marquise, Eyrie, Alliance, Cult, Company,
  Vagabond(s). *Ruling:* the Law does not print the letters (A, B, C…) in text; this order only
  decides which corners are left for the Cult's start (RV10.3.2) and where the Company's four
  warriors may stand (RV11.3.2 has no corner rule), so it is a ruling and not a rules change.
- **RV0.5 Lost Souls.** While the Cult is in play, every card spent or discarded, dominance cards
  included, goes to the Lost Souls pile instead of the discard pile (RV10.2.6). Dominance cards
  there return to the table's available dominance cards when the pile is emptied (RV10.4.2).
- **RV0.6 Spy cards.** Four spy cards replace the dominance cards when the Mechanical Marquise
  plays (MM setup). They are not in other games.

## RV10. Lizard Cult

Supply 25 warriors, 15 gardens (5 per suit), outcast marker, Acolytes box, Lost Souls pile.

- **RV10.1 Crafting (10.2.1).** Crafts in Dusk by activating gardens whose *printed* suit equals
  the Outcast. An activated garden counts as a crafting piece of the suit of its glade
  (the printed suit of the glade, so Lost City-like glades do not matter here).
- **RV10.2 Hatred of Birds (10.2.2).** Bird cards are not wild for rituals.
- **RV10.3 Revenge (10.2.3).** A Cult warrior removed while *defending* in battle goes to the
  Acolytes box, not the supply. Removed any other way (attacking, Ambush as attacker, effects
  other than a battle defence) it goes to the supply.
- **RV10.4 Pilgrims (10.2.4).** The Cult rules every glade where it has any garden. This
  overrides the Eyrie's Lords of the Forest (R7.2.2) and normal ruling by pieces.
- **RV10.5 Fear of the Faithful (10.2.5).** Whenever a garden is removed, the Cult discards a
  random card from its hand (to Lost Souls).
- **RV10.6 Lost Souls (10.2.6).** See RV0.5.

**Setup (10.3).**
1. 25 warriors.
2. 4 warriors and 1 garden of the printed suit of the glade in a corner glade that is not another
   player's starting corner and, if possible, diagonally opposite a starting corner. This is the
   starting glade. Then 1 warrior in each adjacent glade.
3. Place the outcast marker on any suit space of the Outcast box.
4. The 14 other gardens go on the Gardens tracks, right to left (5 gardens per suit in all).

**Gardens tracks (board).** One row per suit, five spaces left to right worth +0, +2, +2, +3, +4.
The second space (first +2) of every row carries a draw bonus. A garden on the map uncovers the
leftmost covered space of its suit's row, so with N gardens of a suit on the map the rightmost
empty space is the Nth: Score gives 0, 2, 2, 3, 4 points for N = 1..5, and the draw bonus is
uncovered once N is 2 or more. The Outcast box has three spaces (mouse, rabbit, fox).

**Dawn (10.4).** In order:
1. *Adjust Outcast.* Count the cards of each suit in Lost Souls, ignoring birds. The suit with
   strictly the most cards becomes the Outcast (marker on its Outcast side). If it already was,
   flip the marker to Hated. If no suit has strictly the most, the marker stays and, if not
   Hated, flips to Hated.
2. *Discard Lost Souls.* Move every card to the discard pile (dominance cards become available).
3. *Conspiracies.* Spend acolytes (to the supply) in any order and number, only in glades of the
   Outcast suit; Hated reduces every cost by one:
   - **Crusade** (2): battle in an Outcast glade, or move at least one warrior out of an Outcast
     glade and then, if wished, battle in the destination glade.
   - **Convert** (2): replace an enemy warrior in an Outcast glade with a Cult warrior. Needs
     both a removable enemy warrior and a Cult warrior in supply.
   - **Sanctify** (3): replace an enemy building in an Outcast glade with a garden of the Outcast
     suit. Needs the garden on its track and the building removable.

**Day (10.5).** Reveal any number of hand cards; each revealed card allows one ritual, in any
order and number. Revealed cards can do nothing else this Day.
- **Build** (10.5.1): in a glade you rule matching the card, place a garden whose printed suit
  matches the glade.
- **Recruit** (10.5.2): in a glade matching the card, place a warrior.
- **Score** (10.5.3): spend the same card (to Lost Souls) to score the points above the
  rightmost empty space of the garden track of the card's suit. Not if no garden of that suit is
  on the map. Once per turn per suit.
- **Sacrifice** (10.5.4): reveal a bird card; place a warrior in the Acolytes box.

**Dusk (10.6).** Return revealed cards to hand (spent ones are gone). Craft with gardens (RV10.1).
Draw one card plus one per uncovered draw bonus; discard down to five.

## RV11. Riverfolk Company

Supply 15 warriors, 9 trade posts (3 suits), Funds, Payments, Committed boxes, 3 service markers.

- **RV11.1 Crafting (11.2.1).** Crafts in Day by committing funds onto empty spaces of the Trade
  Posts tracks of the suits of the cost. No crafting pieces.
- **RV11.2 Swimmers (11.2.2).** Rivers are paths for the Riverfolk; they may move along a river
  fully linking origin and destination, ignoring rule. They may still use paths.
- **RV11.3 Public Hand (11.2.3).** Their hand is face up. A random card taken from them is chosen
  from the hand flipped down, shuffled, drawn, then flipped up.
- **RV11.4 Funds (11.2.4).** Warriors in the Funds box.
- **RV11.5 Trade Posts (11.2.5).** Score when placed. *Trade Disruption:* when a trade post is
  removed, remove half the funds (rounded up) and remove the post for the whole game.
- **RV11.6 Buying services (11.2.6).** At the start of another player's Dawn that player may buy
  services:
  - Cost: warriors from the buyer's supply to the Riverfolk Payments box, as many as the
    service's price. The Vagabond exhausts items instead; for each item the Riverfolk place one
    Riverfolk warrior in Payments.
  - Number: one, plus one per glade with a trade post and at least one of the buyer's pieces.
  - **Hand Card:** take any card from the Riverfolk hand (repeatable as access allows).
  - **Riverboats:** the buyer treats rivers as paths until end of turn.
  - **Mercenaries:** in Day and Dusk of this turn, except when battling the Riverfolk, Riverfolk
    warriors are the buyer's own for ruling and battle. They cannot be moved, count toward
    dominance, or be removed except by hits; they stay Riverfolk pieces (no Field Hospitals, no
    Sway-type abilities). Hits are split: the buyer takes odd hits from own warriors first (not
    Riverfolk), own buildings or tokens only with no warriors (Riverfolk included) in the glade.
    The Vagabond cannot buy Mercenaries; if Mercenaries die in a battle against him, he does not go
    Hostile with the Riverfolk.

**Boards.** Trade Posts tracks: three spaces per suit, each +2 points. Services tracks: each of
Hand Card, Riverboats and Mercenaries is priced 1, 2, 3 or 4. A trade post on the map uncovers
one space of its suit; crafting commits funds onto uncovered spaces (RV11.1), so a suit offers as
many crafting slots as it has trade posts on the map, less the funds already on them.

**Setup (11.3).** 15 warriors; 4 in glades touching a river; 9 trade posts on their track
spaces; 3 warriors in Payments; one service marker on any space of each Services track.

**Dawn (11.4).** 1. *Protectionism:* if Payments is empty, put two warriors there. 2. *Dividends:*
if any trade post is on the map, score one point per two funds (not Payments or Committed).
3. Move every warrior of the faction board to Funds.

**Day (11.5).** Commit (to Committed) or spend (to owner's supply) funds, any order and number:
move (commit 1), battle (commit 1), craft (RV11.1; *Export*: discard the card instead of its
effect to place one warrior in Payments), draw (commit 1), recruit (spend 1; a warrior in any
glade with a river), *Establish Trade Post with Garrison* (spend two funds of the player ruling the
chosen glade, which must have no trade post; place the post of that glade's suit and a warrior,
score the uncovered space's points).

**Dusk (11.6).** Discard down to five; set each service marker on any space of its track.

## RV9.7. Second Vagabond

Needs the Riverfolk Expansion. Use both sets of "R" items (the ruin items, bag, boots, hammer,
sword, twice); with two Vagabonds in play two lie under each ruin, otherwise one as in R9.3.4.
Either Vagabond may complete any of the three face-up quests; no extra quests are added. A
Vagabond who explores a ruin with two items looks at both (they are shown to everyone) and takes
one, but not a type of "R" item he already holds from a ruin. If he can take none he scores
nothing, though the torch is still exhausted; if only one can be taken he takes it. The other
stays under the ruin, face up, until it too is explored.

- **RV9.7.1 Seats.** `Faction::Vagabond2` is a seventh faction (reach 2, RV0.2), picked like the
  others. *Ruling:* the Law's "randomly determine which Vagabond sets up first" is the seating
  order itself, so the first Vagabond sets up before the second.
- **RV9.7.2 Characters.** Any of the six characters may be chosen by either Vagabond (the
  Riverfolk ones only with the expansion), each by one Vagabond only.
- **RVV.1 Vagrant (V.4).** Starts with coins, torch, boots. *Instigate:* exhaust a torch to make
  a player (even the Vagrant) battle another player, both with pieces in the Vagrant's glade. The
  Vagrant scores a point for each building or token either side loses; Infamy is as normal.
  *Ruling:* the forced battle costs the aggressor no sword.
- **RVV.2 Arbiter (V.5).** Starts with boots, torch, two swords. *Protector:* when defending in
  battle, before the roll, a faction may enlist the Arbiter if he is in the glade and is neither
  side of the battle. He scores a point and his undamaged swords add to the defender's maximum
  rolled hits.
- **RVV.3 Scoundrel (V.6).** Starts with two boots, torch, crossbow. *Scorched Earth:* exhaust
  and lay a torch in his glade; every enemy piece there is removed (a Vagabond there damages
  three items instead). No piece is placed or moved into the glade afterwards, the torch can't be
  removed, and once the Scoundrel leaves he can't return.

## MM. Mechanical Marquise

`Config.mech` (`off`, `rival`, `coop`; needs `riverfolk`). It takes the **last seat** and the
Marquise's pieces and plays itself inside the engine, so no player is needed to run it; its seat
never decides anything. Rival: a competitive game, any table of 2–7 seats counting it. Coop: one
to four players (a lone one is the solo game), who win together.

- **MM.1 Setup.** The keep goes in the first corner (lowest clearing number) and warriors as the
  Marquise's setup places them; no buildings, no timber. A sword, boots, bag and kettle leave the
  item supply (the Items for Sale box). It draws five cards face down into the **Schedule of
  Orders**; nobody sees them, they stay encrypted in the shared deck until one is turned up.
- **MM.2 Poor Manual Dexterity.** No hand: it is never forced to discard, no outcry is owed by
  it, a card taken from it (the Pickpocket) comes from the deck, and a card given to it (an aid)
  goes to the discard pile and scores it a point.
- **MM.3 Hates Surprises.** No ambush is played in any battle it attacks; it holds none.
- **MM.4 Birdsong.** Two points per clearing it rules with at least three warriors; Coop: one
  more per player.
- **MM.5 Daylight.** Turn up the leftmost order (public), then: *battle* in each clearing of its
  suit (bird: every clearing) with its warriors and enemy pieces, lowest number first, against the
  enemy with most pieces there, then most points, then earliest in setup order; *move* from each
  clearing of that suit it rules with four or more warriors, lowest number first, all but three,
  to the adjacent clearing with the most enemy pieces, then the lowest number; *recruit* by the
  order's crafting cost: one to three icons place that many warriors in each clearing it rules of
  each icon's suit (one of each suit: one in every ruled clearing), four icons place four at the
  keep. Coop: in every clearing of the suit, ruled or not. The order is then discarded. An order
  with no crafting cost (an ambush, a spy card) restarts Daylight with the next, until the
  Schedule is empty.
- **MM.6 Evening.** Orders are drawn onto the right of the Schedule until it has five.
- **MM.7 Spy cards.** The four dominance cards are the spy cards, in the deck at any number of seats: nobody wins by them, no one
  forms a coalition, and nobody activates or takes them. *Ruling:* the automaton never holds a
  spy card (it neither crafts nor takes available cards), so the booklet's spy-swap needs no
  choice and is left out.
- **MM.8 Winning.** 30 points ends the game as usual. Coop: the players win together when every
  one of them has 30 before the automaton does; the automaton at 30 wins. In the solo game (one player) the
  Favor cards (the wrath cards) are removed from the deck. *Ruling:* the booklet's cooperative campaign is not
  played.
