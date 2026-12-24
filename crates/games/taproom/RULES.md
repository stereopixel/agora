# Taproom: rules (Module 1)

Dice-placement and deck-building for 2–4 players over 8 turns. Mechanics follow the published game 1:1; the title, setting, card names and art are our own. Terms: Thalers (money), Beer, Monastery, Monk, Nobles, Regulars, Guests, Counter Guests, the Moon (turn marker).

`UNVERIFIED` marks data read from photos that still needs checking against the physical cards: see "Data" at the end. Change it in `cards.rs` only.

## T1 Setup
1. 2–4 seats. Each seat has a Tavern: 10 equipment tiles, all on their base side: Tables (3 printed tables), Server (a dog), Cashbox, Monk, Dishwasher Area, Safe, Bartender, Barrel, Brewer, Beer Storage.
2. Each seat starts with a Safe marker at 0, a Beer Storage marker at 0, a Monastery marker at 0, 4 white dice (on its coaster), and 3 Counter Guests are set aside per seat.
3. Starting deck: the seat's 7 Regulars (4 of "2", 3 of "1") + 1 Server + 1 Table + 1 Brewer, shuffled face down. No Bards.
4. Supply: Tavern cards by type (Barback, Dishwasher, Server, Table, Brewer), 16 of each (Bards are not used). Guests: the 8 Guests costing 3 Beer form a face-up pile; the other 30 are shuffled into a draw pile; 4 are dealt face up beside the pile (the display). Nobles: a shared face-up pile of 61.
5. The start player holds the Beer Mug; it passes clockwise after every turn.

## T2 Turn
A turn has seven phases, in order: A New Evening, B Guests Arrive, C Servers, D Orders, E Plan, F Serve, G Closing Time.
1. **A.** The start player moves the Moon one space (turn 1: onto the first space). Everyone gets the bonus on that space (T9).
2. **B (all at once).** Reveal the top card of your deck and place it by type, repeating until every Table is occupied. A drawn Table card adds a table (it can be filled in the same phase). Guests, Regulars and Nobles take a free Table left to right. The first Noble takes a Table; every later Noble goes on top of the Nobles already placed, so Nobles share one Table. Servers go beside the dog, Dishwashers beside the Dishwasher Area, Brewers beside the Brewer, Barbacks beside the Beer Storage. If the deck runs out, shuffle the discard pile into a new deck.
3. **C.** Take and roll one die of your colour for each Server drawn in B, plus one for a permanent Server; at most 3 coloured dice.
4. **D (draft).** Everyone rolls their 4 white dice on their coaster. Starting with the start player, each seat takes one die from its coaster; coasters pass left; repeat until each seat holds 4 white dice, every coaster being passed 4 times in total.
5. **E (plan).** Place all your dice on action spaces (T3). Planning may be changed freely until the die is removed in F.
6. **F (serve), in turn order.** Each seat removes its dice and spends what they earn (T4–T8), then ends its turn.
7. **G.** All cards drawn this turn go to your discard pile. After turn 8 the game ends.

## T3 Placing dice
1. A "?" space takes any die. A numbered space takes only that value. A "1x" space holds one die; an "…" space holds any number.
2. The Dishwasher: each Dishwasher card and the permanent Dishwasher lets one die be placed as if one higher (it stays unrotated). 6 never counts as 1. Several Dishwashers may act on one die.
3. Only the topmost Noble takes a die even if several share a Table.
4. A die may move to another space as long as it does not cause a "1x" space to be used twice.

## T4 Earning
1. Regular, Guest, Noble: die removed → its Thaler payout.
2. Cashbox: any die → 1 Thaler (upgraded: 3).
3. Brewer (dice 1 or 6): each die → 1 Beer + 1 per Brewer card (upgraded: 2 + 1 per card).
4. Barback: 1 Beer for each Barback drawn in B (no die).
5. Barrel (any die): 1 Beer (upgraded: 2).
6. Monk (die 5): move the marker 1 space (upgraded: 2). Passing or ending on a bonus gives it now. Past 22 wraps to the start.
7. Thalers and Beer are counted, not tokens.

## T5 Spending Thalers
1. Buy any number of Tavern cards from the supply, at most one per type per turn, at their cost; they go face down on top of your deck. Costs: Barback 2, Dishwasher 3, Server 4, Table 5, Brewer 6.
2. Upgrade a tile (all but the Bartender) by paying its cost and flipping it. Costs: Tables 15 (extra permanent table), Server 12 (permanent Server), Cashbox 10, Monk 12, Dishwasher Area 9, Safe 6, Barrel 9, Brewer 18, Beer Storage 7.
3. Special Offer: for each card of that tile's type you drew this turn and place beside the tile, you may return it to the supply to reduce the cost: Dishwasher Area 3, Server 4, Table 5, Brewer 6 per card (never below 0). Guests on a returned Table card stay for the phase.
4. Every upgrade also gives 1 Noble (face down on top of your deck), except the free upgrade of T9.
5. Effects: Server and Dishwasher and extra Table apply from next turn; the other upgrades apply at once. Dice on an upgraded tile return to it.

## T6 Spending Beer
1. Recruit one Guest per turn from the display or the 3-Beer pile, paying its cost; it goes face down on top of your deck. Refill the display from the draw pile. When the 3-Beer pile empties, a fifth display card is dealt. Its immediate bonus is taken once, now (T10).
2. Recruit Nobles at any time in F: 9 / 14 / 18 Beer for 1 / 2 / 3, face down on your deck. This is not the one-Guest limit.

## T7 Counter Guests
1. A seat that has one may discard it once, either to redo phase B (after filling every table: discard everything drawn and restart) or in F to move 1 Monastery space.

## T8 End of your turn
1. Keep up to 2 unspent Thalers and 2 Beer (upgraded Safe or Beer Storage: 5); the rest is lost. Unused white dice return to your coaster, coloured dice to the supply.

## T9 Turn Track
1, 4, 6: each seat takes a Counter Guest. 2: a 3-Beer Guest or a Barback. 3: a coloured die for this turn or a Dishwasher. 5: a Table or a Brewer. 7: a coloured die for this turn or a Barback. 8: upgrade one tile for free, no Noble. Cards taken go face down on your deck.

## T10 Bonuses (immediate or lost)
Take the shown Tavern card; 2/3/4 Thalers; Monastery +1/+2; Service Denied (remove a Regular or Guest at one of your Tables that holds no die; it may be served first; the Table is not refilled); take a Noble.

## T11 Scoring
1. After turn 8, add VP on every card in your deck and discard pile. Most VP wins; ties go to the most stored Thalers + Beer, then are shared.
2. Display only: every card a seat gains or loses is public, so the table shows each seat's points so far, and once the game is over each evening's points and what it earned, and every card each seat ended with (all shown for the count). Nothing in the rules reads this.

## Data (UNVERIFIED items flagged)
- Tavern cards VP: Barback 0, Dishwasher 1, Server 1, Table 2, Brewer 2.
- Noble: 10 VP, die 2, pays 2. 61 cards.
- Regulars: VP 0; "2" needs a 2 and pays 2, "1" needs a 1 and pays 1 (UNVERIFIED).
- Guests (cost/VP/bonus/die/pay) and copy counts per face (UNVERIFIED): see `cards.rs` once written.
- Monastery Track bonuses: 2 Barback, 4 Service Denied, 6 Dishwasher (UNVERIFIED), 8 Noble, 10 Server (UNVERIFIED), 12 Brewer, 14 Table, 16 Noble, 18 2 Thalers, 20 3 Thalers, 22 Noble.

## Reading choices
Where the rulebook is silent the engine chose, and these are the easiest to correct:
- The Cashbox and Barrel take one die; the Brewer and the Monk take any number (T3.1).
- The Monastery Track is a ring of 23 spaces, 0 to 22; one step past 22 lands on 0 (T4.6).
- Service Denied may remove a Regular or a Guest, never a Noble (T10); with no eligible table it is lost.
- A Barback's Beer arrives when your serving turn starts (T4.4); it is a pool like any other.
- Counter Guests and Turn Track choices are simultaneous; coasters are simultaneous too, since each coaster's dice are public and picks never touch another seat's coaster (T2.4).
- Bought and earned cards go on the top of the deck, so they are drawn first next turn; a deck that runs out is refilled from the discard pile, shuffled (T2.2).
