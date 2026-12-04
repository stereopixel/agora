# Dustreach: rules spec

An original game for 1–4 players, set on Dustreach, a fictional southern continent. Rail barons
race to lay track, mine, farm and arm themselves while something old and patient wakes under the
red earth. The *Sleepers* move toward ports and farms once the players have run far enough ahead
of them on the time track. The mechanics follow a published rail-and-farm race against horrors
(time track, action boxes, card-driven fights, the Sleepers' own turn); the map, numbers, card
lists, names and art are our own. The monsters are named from public-domain sources only
(Cthulhu) or are our own (R11.2). Tests cite rules by number, e.g. `// R5.2`.

## R1 Players and components
- **R1.1** 1 to 4 players, seats `0..n`. With one player the Sleepers are the opponent (solo, R14).
- **R1.2** The continent is an **88-hex** island (`src/map.rs`), in 12 rows, laid out after the board photo
  (its columns turned a quarter turn). Each hex has a
  terrain: **Coastal** (the open flats on the coast), **Hills** or **Outback**. Hexes are numbered row by row
  from 1. Two hexes are *neighbours* when they share a side. *Distance* is the number of steps between hexes.
  The continent is landlocked: wasteland surrounds it, except that every port site is drawn with **water on each
  of its sides that has no land neighbour** (a bay; display only).
- **R1.2a Grid.** The hexes are drawn pointy-top in rows. The odd-numbered rows (1st, 3rd, ...) sit half a hex to the
  right of the even ones. A hex touches its neighbours in its own row and the two hexes in each adjacent row that
  its own position falls between.
<!-- map:rows:begin -->
| Row | Hexes | Hex numbers |
|---|---|---|
| 1 | 7 | 1–7 |
| 2 | 7 | 8–14 |
| 3 | 8 | 15–22 |
| 4 | 8 | 23–30 |
| 5 | 8 | 31–38 |
| 6 | 8 | 39–46 |
| 7 | 8 | 47–54 |
| 8 | 8 | 55–62 |
| 9 | 9 | 63–71 |
| 10 | 8 | 72–79 |
| 11 | 6 | 80–85 |
| 12 | 3 | 86–88 |
<!-- map:rows:end -->
  Every hex that is a port site, a mine or a tile (the rest are plain terrain):
<!-- map:places:begin -->
| Hex | Row | Column | Terrain | Holds |
|---|---|---|---|---|
| 2 | 1 | 2 | Outback | level 1 tile |
| 3 | 1 | 3 | Outback | 3 gold |
| 6 | 1 | 6 | Coastal | port site |
| 8 | 2 | 1 | Outback | level 2 tile |
| 9 | 2 | 2 | Outback | 1 phosphate |
| 10 | 2 | 3 | Outback | 3 gold |
| 16 | 3 | 2 | Outback | level 2 tile |
| 17 | 3 | 3 | Outback | 3 gold |
| 19 | 3 | 5 | Outback | 3 gold |
| 22 | 3 | 8 | Coastal | port site |
| 23 | 4 | 1 | Outback | level 2 tile |
| 25 | 4 | 3 | Outback | 1 phosphate |
| 26 | 4 | 4 | Outback | 3 gold |
| 27 | 4 | 5 | Outback | 3 gold |
| 28 | 4 | 6 | Outback | 3 coal |
| 32 | 5 | 2 | Outback | 1 phosphate |
| 33 | 5 | 3 | Outback | 1 phosphate |
| 34 | 5 | 4 | Outback | 1 phosphate |
| 35 | 5 | 5 | Outback | 3 iron |
| 36 | 5 | 6 | Outback | 3 iron |
| 37 | 5 | 7 | Outback | level 2 tile |
| 39 | 6 | 1 | Outback | 1 phosphate |
| 40 | 6 | 2 | Outback | 1 phosphate |
| 41 | 6 | 3 | Outback | 1 phosphate |
| 42 | 6 | 4 | Outback | 3 gold |
| 43 | 6 | 5 | Outback | 3 gold |
| 44 | 6 | 6 | Outback | 3 coal |
| 46 | 6 | 8 | Coastal | port site |
| 47 | 7 | 1 | Outback | level 3 tile |
| 48 | 7 | 2 | Outback | 1 phosphate |
| 49 | 7 | 3 | Outback | 1 phosphate |
| 50 | 7 | 4 | Outback | 3 gold |
| 52 | 7 | 6 | Outback | 3 coal |
| 55 | 8 | 1 | Outback | level 3 tile |
| 56 | 8 | 2 | Outback | 3 gold |
| 57 | 8 | 3 | Outback | level 1 tile |
| 58 | 8 | 4 | Outback | 3 gold |
| 64 | 9 | 2 | Outback | 3 gold |
| 65 | 9 | 3 | Outback | 3 gold |
| 71 | 9 | 9 | Coastal | port site |
| 80 | 11 | 1 | Coastal | port site |
| 85 | 11 | 6 | Coastal | port site |
| 88 | 12 | 3 | Coastal | port site |
<!-- map:places:end -->
- **R1.3** Some hexes hold a **resource** (Coal, Iron, Gold, Phosphate; a count), some a face-down
  **Sleeper tile** (a level 1, 2 or 3 given by the map), and a few coastal hexes are **port sites**.
  No Sleepers on Hills or Coastal hexes; no resources on Coastal hexes.
  The layout is fixed (the same island every game); what the face-down tiles are is not (R11.1).
- **R1.4** Each player has a **Port**, 20 **cubes** (all start in HQ), railway **tracks**, up to 7 farms
  of each kind, **Gold**, **Coal**, **Iron**, **Phosphate**, a **Barracks** of military units, and
  **Personality** cards (shown to everyone). The units, Sleeper tiles, Old One cards and
  Revelations are shared.
- **R1.5** Start with 2 Coal, 2 Iron and 4 Gold (solo has its own start, R14).

## R2 Time
- **R2.1** Each player has a disc on the **time track**, spaces 0 to 53. All players start on 0. The
  first player (seat 0) is on top of the stack, then seat 1 and so on.
- **R2.2** The **Sleeper disc** starts on 22.
- **R2.3** The active player is the one whose disc is **furthest back**. On a tie, the disc highest in
  the stack (the one that arrived there last; at the start, the lowest seat) goes first.
- **R2.4** Every action moves its player's disc forward by its **TP cost**. A disc that reaches or passes 53
  stops; its player takes no more actions.

## R3 Setup
- **R3.1** In reverse seat order each player places a **Port** on a port site. A Port may not be within
  two hexes of another Port. The table is then ready to play.
- **R3.2** The Personality cards are shuffled and five form the display, a line whose right end is the
  oldest card. The Old One cards (R10.2) are a shared pile of 40.

## R4 An action
- **R4.1** To act, take a **cube** from HQ and put it in the action's **box** (R4.3). A player with no cube
  in HQ can only Retrieve Cubes.
- **R4.2** A box already holding *k* of your cubes costs **k Gold** extra to use again. Pay it first.
- **R4.3** Boxes and base TP: Railway A (2), Railway B (2), Mine (2), Buy Unit (1), Farm (= farms
  placed), Recruit Help (2), Import/Export (1 per step), Attack (R9.2). Retrieve Cubes has no box.
- **R4.4** An action that can't be completed is refused whole, and the cube and Gold stay put.

## R5 Railways
- **R5.1** Box A builds into **Coastal and Outback** hexes only (TP 2). Box B builds into any hex (TP 2;
  **+1 TP** when any track is built into Hills).
- **R5.2** Pay **1 Coal and 1 Iron**. Place **up to two tracks**. A track joins two neighbouring hexes, one
  side each. The first of your tracks must start at your Port; every later one starts at your Port or
  a hex your own tracks already reach. Only **one track per side**, by anyone. Tracks are never removed.
- **R5.3** You can't build into a hex holding a Sleeper tile (face up or down).
- **R5.4** Your **network** is your Port hex plus every hex your tracks join. A hex is **connected** when a
  chain of your tracks leads to it from your Port without passing through a hex holding a Sleeper.

## R6 Mine, units, farms, help, trade
- **R6.1 Mine.** Name a connected hex with resources and one kind: take **all** of it into your store. Taking
  Phosphate also gives 1 Gold from the supply. Phosphate is worth 3 VP at the end.
- **R6.2 Buy Unit.** Pay Gold and take one unit into your Barracks (Infantry: one or two at 1 Gold each).
  Units are a shared limited supply:

  | Unit | Gold | Damage capacity | Supply | Range |
  |---|---|---|---|---|
  | Infantry | 1 | 2 | 10 | 1 |
  | Armoured Car | 3 | 2 | 5 | 2 |
  | Airship | 5 | 2 | 3 | 4 |
  | Artillery | 5 | 2 | 3 | 1 |
  | Armoured Train | 4 | 3 | 4 | rail only |
- **R6.3 Farm.** Place up to one **Corn** (Coastal), one **Cattle** (Hills) and one **Sheep** (Outback), each on a connected
  hex of its terrain with no resources, Port, farm or Sleeper. TP = number placed. Gain 1 Gold per farm.
- **R6.4 Recruit Help.** Either take a face-up Personality card from the display (the rest shift right, a
  new card joins at the left), or pay 1 Gold, look at **two** cards from the pile, keep one and put the
  other back on top; you may then swap the card you kept with a display card. No limit on cards held.
- **R6.5 Import/Export.** One or two steps in any mix. Import: 1 Coal or 1 Iron from supply. Export: give 1
  Coal or Iron back, take 1 Gold. A step costs 1 TP.
- **R6.6 Retrieve Cubes.** Return all your cubes from boxes to HQ. TP 1; if HQ is empty, 2.

## R7 Personalities
- **R7.1** Cards are *persistent* (P), *once per combat* (C), *one-use* (1) or *end-game* (VP). A one-use card is
  played on your turn, costs no cube and no TP, and is then removed from the game. The set is in
  `src/data.rs` (`PERSONALITIES`); the rules below name the effects by what they do.
- **R7.2 Persistent and one-use effects:** Armoured Cars soak 3 / Trains 4 / Airships 3; +1 range for every unit;
  attacks cost 1 TP less (never below 1); two farms of one kind per Farm action (never more than three);
  +1 of a mined good (not Phosphate); Sleepers walking onto your farm take 2 damage, and if that destroys them the
  farm is not blighted; Sleepers reaching your Port take 2 damage first; one-use: take a unit, 6 goods, 4 of one
  good, 4 Gold, a display card, flip two tiles (+2 VP), remove a revealed Temple (no points), 2 damage on any
  revealed Sleeper, place two farms free of time, lay two tracks free of time (still paying Coal and Iron), turn
  one or two blighted farms back.
- **R7.3 Once per combat** (each card once per fight): 1 damage on a chosen Sleeper if you have Artillery /
  Airships / Armoured Cars in the fight (Cars can hurt Temples this way) or with no condition (Colonel); lose one of
  your units to deal 2 damage; remove one damage cube from a unit after a card resolves; a unit that would be
  lost returns to your Barracks instead; after an Old One card is drawn and before it counts, withdraw your
  Airships, everything else or everything (the card still counts for who stays); start the fight with 4 Sanity.
- **R7.4 Guard.** With this card, Sleepers that walk onto your farm stop there. After all movement is done you may
  Attack that hex (normal rules and costs, if your disc is below 53) before the farm is blighted, or decline.
  If the attack leaves a Sleeper on the hex the farm is blighted.
- **R7.5 End-game cards:** 1 VP per un-blighted farm of a kind (three cards, Corn / Cattle / Sheep); 1 VP per 3 tracks;
  1 VP per tile you destroyed alone.

## R8 The Sleepers' turn
- **R8.1** After every action, while the Sleeper disc is **strictly behind every player disc** and below 53, it
  **activates**: it moves one space and R8.2–R8.5 happen. Activations can chain.
- **R8.2** If the new space is **lit** (every second space from 24 to 52) draw a **Revelation** (R8.5).
- **R8.3** Then two Old One cards are drawn, one after the other, and everything circled on each moves (R8.4).
- **R8.4** An Old One card circles some Sleeper kinds (Temples and Empty tiles never move). Every face-up Sleeper
  of a circled kind steps one hex toward the **nearest Port or un-blighted farm**. If several routes bring it
  equally close, it takes the side named by the compass number on the card (1 north-east, then clockwise to
  6 north-west); if that side isn't one of the routes, it turns clockwise or anti-clockwise, as the card says,
  to the first route. A Sleeper that enters a Port hex stops there. Entering a farm **blights** it (the farm
  stays but is worth nothing); Sleepers entering a farm together blight it once. After all moving the
  Port fights (R10.8).
- **R8.5 Revelations** come from three stacks (level 1 on top, then 2, then 3, five each) and do one of:
  *Reveal* (flip the lowest-numbered face-down tile; an Empty tile is removed), *Reveal and hunt* (the same, then
  six extra cards move only that tile), *Assassinate* (the two right-most display cards are lost and two new ones
  join the left), *Spawn* (every face-up Temple gets a face-up level 3 tile on its hex, or level 2 if none are left),
  *No event* (the movement still happens), *Boon* (every player takes the goods shown).

## R9 Attack
- **R9.1** Pick a hex holding at least one Sleeper tile and a **force**: for each unit kind, how many to bring from
  your Barracks.
- **R9.2** TP = the number of *different* kinds among Infantry, Armoured Cars and Artillery in the force
  (at least 1), less 1 with the tactician card (still at least 1).
- **R9.3** The target must be within **range** of the places the force may start from: the smallest range among
  the kinds in the force other than Airships (Armoured Trains need a hex on your network; a force of only Airships
  uses theirs, 4). Ground forces start from your connected hexes (no path through a Sleeper) and from a Sleeper hex
  your rail touches; Airships alone start from the whole network.
- **R9.4** A face-down tile is **flipped** first (R11.1). Then you may **withdraw** or fight.

## R10 Combat
- **R10.1** Every fight starts with **3 Sanity** (4 with the steadying card), kept for that fight only.
- **R10.2** Each step draws an **Old One card** from the shared pile of 40 (refilled once every card was drawn).
  The card has one **row per Sleeper kind**; the rows for the kinds in the hex apply. A row says *damage you
  deal* (one point per symbol whose unit kind is in your force; the count of units doesn't matter) and *damage
  you take*: **Cube** (a damage cube on a stack of your choice, never an Airship), **Air** (1 damage to your
  Airships if present), **Sanity** (lose 1 Sanity; none left means defeat).
- **R10.3** All rows of a step resolve together. With several Sleepers in the hex you fight all of them: the damage you
  deal goes to each, what they deal you is multiplied by how many of that kind there are.
- **R10.4** You place each cube yourself. Cubes sit on the top unit of a stack; when the cubes on a stack equal one unit's
  capacity, that unit is lost (back to the supply) and the cubes go with it.
- **R10.5** After a step, if every Sleeper tile is destroyed you win it (R10.6). If your force is gone or you need
  Sanity you don't have, you are **defeated**; both can happen on one card. Otherwise you may withdraw (R10.9) or
  draw the next step.
- **R10.6** A Sleeper tile is destroyed when its damage equals its **shield**. Damage stays on a surviving tile between fights,
  except on **Risen**, which shake it off when the fight ends. A tile you destroy is **claimed**: if others damaged it,
  its VP is split evenly in proportion to damage dealt, remainder to the top damage dealer (ties lose the remainder);
  one you destroyed alone is kept, and counts as destroyed alone.
- **R10.7** Ending a fight: units not defeated return to Barracks and their cubes are removed. If you were defeated,
  every stack with a cube loses one unit.
- **R10.8** **Port defence:** whenever a Sleeper ends the moving on a Port hex (R8.4), all of that player's Barracks units
  fight automatically (no withdraw, no TP, cubes go on the cheapest stacks first). If a Sleeper still stands there
  afterwards the Port is **lost**, unless every Sleeper fell on the card that defeated you.
- **R10.9** **Withdraw** before drawing: all your Airships, all your other units, or everything. Cubes come off,
  units go home; when none are left the fight ends.

## R11 Sleepers
- **R11.1** A tile is face down until flipped. When flipped, its face is drawn at random from the tiles of its level
  still in the pool. A face is never known before. If the pool of a level is empty, draw from the next level up.
- **R11.2** Kinds (our names; Cthulhu is public domain): **Cthulhu** (level 3), **Gloomtide** (big), **Wingborn** (flyers),
  **Risen** (the dead), **Wardens** (friendly humans, never cost Sanity), **Temples** (immobile), and **Empty** tiles
  (nothing, 0 VP). Numbers per level are in `src/data.rs` (`TILE_POOL`).
- **R11.3** The Old One cards are generated from a fixed table (`src/data.rs`); each draw is a uniform random card of
  those not yet drawn.

## R12 End and scoring
- **R12.1** The game ends when every player disc and the Sleeper disc are on 53 or more, or a Port is lost
  (R10.8); scoring follows at once.
- **R12.2** Every face-down tile is flipped first (so its face is known) and counts as unrevealed. Players score:
  **2 VP per un-blighted farm**, **3 VP per Phosphate**, tiles they claimed, VP tokens, Personality bonuses.
- **R12.3** The **Sleepers score** the face value of every tile still on the board, **double** for every tile that
  was not revealed before the end, and 1 VP per blighted farm.
- **R12.4** The best player wins. If the Sleepers score as much as or more than the best player, **the Sleepers win**.
  Players tying below the Sleepers share the win.

## R13 Hidden information
- **R13.1** Nothing is hidden: the Personality cards are public, and Sleeper faces and cards are drawn when needed, through
  the table's shared randomness.

## R14 Solo
- **R14.1** One player: **Easy** (Coal 4, Iron 4, Gold 6, 8 VP tokens), **Hard** (3, 3, 4, 4 VP), **Insane** (2, 2, 4, 0 VP, and the
  tile on hex 14 is surveyed) at the start. The disc starts on 1. For 1 Gold you may throw away display cards and draw
  new ones before you Recruit. You win by scoring more than the Sleepers.
