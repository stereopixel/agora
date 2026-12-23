# Mainline: rules

Route building across a railway map of Europe in 1901, for 2–5 players. The mechanics, the map's
connections and the tickets follow the published game 1:1; the title, art and wording are our own.
Tests cite rules by number (`// L4.3`).

**The data** (`src/map.rs`) was read from the rulebook's board picture and compared with three
independent route lists and three ticket lists (2026-12-23): 47 cities, 101 routes, 300 spaces, 46
tickets worth 444 points in all. `tests/map.rs` pins the totals.

## L1 Pieces
1. 2–5 seats. Each has **45 trains** and **3 stations**.
2. **110 train cards:** 12 each of purple, blue, orange, white, green, yellow, black and red, and 14
   locomotives, which stand for any colour.
3. **46 tickets:** 6 long, 40 regular. Each names two cities and a value.
4. **101 routes** between neighbouring cities, 1–4, 6 or 8 spaces long. A route has a colour or is
   grey. 18 are tunnels, 13 are ferries (with 1 or 2 locomotive spaces). A pair of routes between the
   same two cities is a **double route**.

## L2 Setup
1. Everyone is dealt 4 train cards. Five are turned face up: **the row**.
2. Everyone is dealt 1 long ticket and 3 regular ones. The other long tickets leave the game unseen.
3. All at once, everyone keeps **at least 2** of their 4. The rest leave the game unseen, and nobody
   learns whether a long one was among them (each hand of four is shuffled before it is seen).
4. A random seat starts; play is clockwise.

## L3 A turn
One of: take train cards (L4), claim a route (L5), draw tickets (L8), build a station (L9).

1. **Nothing left to draw.** A player may pass only when there is no card in the deck or the row and no
   ticket to draw. (The rulebook says they must do something else; hands are secret, so nobody can tell
   whether they could.) If every player passes in a row, the game ends at once.

## L4 Taking train cards
1. Take **two**, each from the row or blind from the deck. A card taken from the row is replaced at once.
2. A locomotive taken **from the row** is the only card of the turn, so it can't be the second one.
3. A locomotive drawn blind counts as one card.
4. When three or more of the row are locomotives, the whole row is discarded and dealt again. This is
   skipped if there is no other card to deal, and happens at most five times in a row (the published
   rules would loop forever once only locomotives are left).
5. When the deck runs out, the discards are shuffled into a new one. With no discards either, the row
   isn't refilled until there are some.
6. If no second card may be taken, the turn ends after the first.
7. Hands have no limit.

## L5 Claiming a route
1. Play exactly as many cards as the route has spaces: all of one colour, the route's own unless it is
   grey. Locomotives replace any of them, or all of them.
2. The route must be free, and you need a train for every space. It need not touch your others.
3. One route a turn. The cards are discarded, and the points scored at once:

   | Spaces | 1 | 2 | 3 | 4 | 6 | 8 |
   |---|---|---|---|---|---|---|
   | Points | 1 | 2 | 4 | 7 | 15 | 21 |
4. **Double routes:** nobody may own both. With 2 or 3 players, one being claimed closes the other.

## L6 Ferries
1. At least one locomotive for each locomotive space; the rest is a usual set, more locomotives allowed.

## L7 Tunnels
1. Lay down the cards as for any route. Then the top three cards of the deck are turned over.
2. For each one that is a locomotive or the colour you played, you must add one more card of that colour
   or a locomotive.
3. If you played **only locomotives**, only locomotives count, and only locomotives may be added.
4. If you can't or won't add them, take your cards back; the turn is over.
5. The turned cards are discarded at the end of the turn.
6. With fewer than three cards in deck and discards, only those are turned; with none, there is no risk.

## L8 Drawing tickets
1. Draw 3 (or what is left) and keep at least 1. The others go to the bottom of the pile.
2. A kept ticket stays until the end and is secret until then.

## L9 Stations
1. One a turn, three in the game, in a city with no station. The city needs no route.
2. The first costs 1 card, the second 2 of one colour, the third 3 of one colour. Locomotives replace any.
3. At the end, each station lets its owner use **one** route of another player into that city, the same one
   for all their tickets. The choice that scores best is made for them.

## L10 The end
1. When a player ends a turn with **2 or fewer trains**, everyone, that player included, has one more turn.

## L11 Final scores
1. Route points (L5.3).
2. Every ticket: its value if your network joins its cities, minus its value if not.
3. 4 points for each station not built.
4. **The Express:** 10 points for the longest continuous line of your own trains. It may cross itself and
   pass a city twice, but uses each route once; stations don't count. Everyone tied gets it.
5. Most points wins; then most tickets completed; then fewest stations built; then holding the Express.
   Still tied, the win is shared.
