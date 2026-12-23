# Marchwall: rules spec

An original tile-laying game about growing a walled frontier one landscape tile at a time. Players
extend roads, towns and priories across a shared, face-up board and send followers to claim them.
The rules are the base game of the Carcassonne 3rd-edition rulesheet, with original names and art.
Tests cite rules by number, e.g. `// R5.2`.

Scope of this spec: the base game (milestone M15.0) and the **Farmers** option (M15.1, R13). The
River and The Abbot are later milestones and are not in this file yet.

Tiles drawn, placed, discarded and every score are public, so the table is also shown what each
legal placement of the drawn tile would complete (R6) before it is placed.

## R1 Players and components

- **R1.1** 2 to 5 players. Seats `0..n`. Play goes clockwise in seat order, starting with seat 0.
- **R1.2** Each player has **7 followers** in one colour, in their supply, and an **8th follower**
  on the score track at 0. Points are tracked as plain integers with no wrap at 50.
- **R1.3** There are **72 landscape tiles**, one of them the **start tile** (dark back). The start
  tile is placed first, in the centre of the board. The other **71** tiles form the draw pile.
- **R1.4** A tile is described by four sides, clockwise from the top (north, east, south, west),
  and each side is a **road**, a **town** (city) or a **meadow** (field). A tile may also show a
  **priory** (monastery) in its centre, and may carry **banners** (coats of arms). See R2.

## R2 Tiles

- **R2.1** Each side of a tile has three perimeter thirds. A **segment** is one road or one town as
  the tile draws it; it reaches one or more sides. Segments are as printed:
  - Roads leading into a **village** (any junction of three or four roads) are separate roads, one
    per side. A road that bends or runs straight across is one road.
  - Town sides joined by town ground are one town. Two towns on one tile, whether on opposite or
    adjacent sides, are two segments with meadow between them.
- **R2.2** A **banner** is shown on a town segment. It adds points only to the town it sits in (R6.3).
- **R2.3** The start tile and the land tiles use the same edge rules. Only the draw pile differs.
- **R2.4** The tiles are data: `src/tiles.rs` lists **24 layouts** with the number of copies of
  each (72 in all, one of them the start tile). Each layout gives its town and road segments, its
  fields (R13.3), which fields touch which towns (R13.4), its priory and its banner. Tests check
  the counts per shape and that segments and fields cover every edge exactly once.

## R3 Turn

- **R3.1** On your turn, do these in order and then pass to the next seat:
  1. **Draw and place** a tile (R4).
  2. **Deploy** at most one follower on the tile you just placed (R5).
  3. **Score** every feature that placement completed (R6).
- **R3.3** The turn is one move: the tile, its turn and the follower (or none) are sent together,
  once. Until then it is a draft on your own screen that you may change or undo; nobody else sees
  it.
- **R3.2** You must draw exactly one tile from the draw pile. You may not skip the draw.

## R4 Placing a tile

- **R4.1** The drawn tile is shown face up. It must be placed next to a tile already on the board,
  and it must match **every** adjacent side: a road to a road, a town to a town, a meadow to a
  meadow. Matching is checked on all sides that touch a placed tile, not just one.
- **R4.2** If the drawn tile has no legal placement anywhere on the board, it is returned to the box
  and the player draws another tile. This repeats until a placeable tile is drawn or the pile is
  empty (R9).
- **R4.3** A tile may be turned in any of the four orientations before it is placed.

## R5 Deploying a follower

- **R5.1** After placing a tile you may place **exactly one** follower from your supply on a feature
  of that tile: a road segment, a town segment, the priory or, with Farmers on, a field (R13.1).
  You may also place none.
- **R5.2** A feature may hold at most one follower. You may not place onto a feature that already
  holds a follower, even your own, anywhere along the feature, including on other tiles.
- **R5.3** A follower on a feature stays there until that feature is scored (R6.4).
- **R5.4** You may place a follower on a feature that the same placement completes. It is scored
  immediately in R6 and returned to your supply.
- **R5.5** A follower placed on a priory is a **monk**; on a road, a **traveller**; on a town, a
  **knight**; on a field, a **herder** (R13). The role does not change the rules.

## R6 Scoring

- **R6.1** After placement and deployment, score every feature that the placement completed,
  regardless of whose follower is on it. Features are scored once and never again.
- **R6.2** **Roads.** A road is complete when both of its ends lead to a village, a town, a priory,
  or back into itself. A complete road scores **1 point per tile** it passes through. A tile with two
  of its road segments in the same road counts once.
- **R6.3** **Towns.** A town is complete when it is fully walled, with no gaps inside it. A complete
  town scores **2 points per tile** it covers, plus **2 points per banner** on its town segments.
  A tile with two town segments in the same town counts once. A banner adds points only to the
  town it sits in.
- **R6.4** **Priories.** A priory is complete when the eight tiles around it are placed. A complete
  priory scores **9 points**: 1 for the priory tile and 1 for each of the eight tiles around it.
- **R6.5** **Majority.** When a feature is scored, the player with the most followers on it scores
  the full points. If players are tied for the most, all of them score the full points. Players with
  fewer followers score nothing.
- **R6.6** **Return.** After scoring a feature, every follower on it returns to its owner's supply.
  Followers on features that are not scored stay where they are.
- **R6.7** Followers are never scored twice, and points are never doubled for having more than one
  follower on a feature. The number of followers only decides who scores.

## R7 Turn order and passing

- **R7.1** A player with no follower in supply still draws and places a tile, and still scores.
- **R7.2** Deploying is optional. A player may decline it.

## R8 Priory and road details

- **R8.1** A priory tile's priory is always in the centre of the tile. It is complete when the eight
  tiles around it (including diagonals) are all placed, whatever their landscape.
- **R8.2** A road that closes on itself (a loop) is complete. A road ending in a village, a town
  or a priory is closed at that end.

## R9 Game end

- **R9.1** The game ends when a player, on their turn, cannot draw a tile because the draw pile is
  empty. The game ends immediately; no further turns are taken.

## R10 Final scoring

- **R10.1** After the game ends, every feature still incomplete is scored, with the same majority
  rule as R6.5. Each follower on an incomplete feature scores as follows:
  - **Road:** 1 point per tile.
  - **Town:** 1 point per tile, plus 1 point per banner.
  - **Priory:** 1 point, plus 1 point per tile among the eight around it that is placed.
  - **Field (R13.5):** 3 points per completed town adjacent to it. Fields are scored only here.
- **R10.2** Followers are not returned during final scoring, and no feature is scored twice.
- **R10.3** The player with the most points wins. If players are tied, they are joint winners.
- **R10.4** Once the game is over the table shows how it went: every player's points after each tile
  placed and after the final count, and what each kind of feature paid them. It changes no rule.

## R11 Setup and seat order

- **R11.1** Seat 0 goes first. The rulesheet says the youngest player goes first; the engine takes
  seat 0 for that. There is no tie-breaker in the rules.

## R12 Information

- **R12.1** The draw pile is shuffled once in setup and is never revealed except tile by tile as drawn.
  Every tile drawn is public. No hidden card value influences any decision.
- **R12.2** Scores, deployed followers, supplies and placed tiles are public.

## R13 Farmers (the Farmers option)

- **R13.1** A **herder** is a follower placed on a **field**. Your one deployment on a turn (R5.1)
  may be a herder on a field of the tile you just placed, under the same rule as any other
  follower: the field must be free (R5.2).
- **R13.2** A field is a meadow area of the board. Meadow areas meet across tile edges: two meadow
  sides that touch are one field, and it spans every tile joined that way. A herder stays on its
  field until the game ends. Fields are never scored during play, so herders are never returned
  during play (R6 does not apply to fields).
- **R13.3** A tile's meadow areas are part of its layout (R2.4). A road or town running across a
  tile separates the meadow on either side; so does a road running from an edge into a town, and a
  village separates the meadows between each pair of its roads. A road that ends at a priory does
  not separate, and neither does the priory.
- **R13.4** A field is **adjacent** to a town when a meadow area of the field and a town segment on
  the same tile share a border: in the layouts, where they sit next to each other around the tile's
  edge, including across a corner.
- **R13.5** At the end of the game (R10), each field scores **3 points for each completed town**
  adjacent to it. A town counts once however many tiles of the field touch it. An incomplete town
  scores nothing for fields.
- **R13.6** The **Farmers** option is on by default. With it off, no herder is deployed and no field
  is scored. The rest of the rules are unchanged.
- **R13.7** The majority rule of R6.5 decides who scores each field, and ties all score. Herders are
  not returned at game end (R10.2).

## Open rulings

- **O1** Banner count. The 3rd-edition tile list on Wikicarpedia shows 10 tiles with a coat of arms
  (banner); a chart the user supplied shows 8. The user chose the wiki: `src/tiles.rs` carries 10.
  The tile data source shows 9; one `town-through` copy carries the tenth.
- **O2** The chart's dashed-yellow circles (gardens) are for The Abbot option only and are not in
  the base game.
