# Emberholm · Tidewild: rules spec

**Tidewild** is an expansion for Emberholm: the settlers take to the sea. Ships carry their
routes across open water to new islands, the corsair preys on shipping, ember veins yield
whatever their owner wants, and in some scenarios the sea starts under mist. Tidewild is played
through **scenarios**: each has its own maps (one for 3–4 players, one for 5–6) and its own
points to win.

Tidewild uses every rule in `RULES.md` except where this file says otherwise. Tests cite these
rules as `T<n>` (`tests/tidewild.rs`), the scenarios as `T<n>` too, and the rules for playing it
together with Ashfleet as `TA<n>`. Code: `src/tidewild/` (the scenarios are data in
`scenarios.rs`), turned on by `Config::tidewild` naming a scenario. How an expansion plugs into
a game: `docs/expansions.md`.

## T1 Components
- **T1.1** The scenario's map replaces the island (R1.2–R1.5). Besides the six terrains of
  R1.3 it has:
  - **sea** hexes, which produce nothing;
  - **ember veins**, land that produces any one resource its owner chooses (T4);
  - in some scenarios **mist** hexes: sea or land nobody has seen yet (T8).
  
  A map places some hexes, number tokens and landings itself and leaves others to be drawn at
  random from the scenario's pools (R2.1, R2.2 apply to what is drawn; hot tokens are never
  neighbours).
- **T1.2** Per player, besides R1.8's pieces: **15 ships**.
- **T1.3** The **corsair**, a raider's ship that sits on one sea hex.
- **T1.4** The resource cards and the development deck are the edition's (R1.6, R1.7).

## T2 Islands and setting up
- **T2.1** An **island** is a group of land hexes joined by sides, counting neither sea, mist nor
  deserts: a line of deserts can cut land into two islands.
- **T2.2** The opening (R2.5) is as usual, but the settlement must go on a corner of one of the hexes
  the scenario marks for the opening, and its free route may be a **road or a ship** (T3).
- **T2.3** A player's **home islands** are the islands of their opening settlements.
- **T2.4** The robber starts on the scenario's desert; the corsair on its marked sea hex.

## T3 Ships
- **T3.1** A ship costs 1 lumber and 1 wool.
- **T3.2** A ship goes on an empty side between two hexes, at least one of them sea: along a coast
  or across open water. A road needs land on at least one side of it; a coast side takes either.
- **T3.3** A ship must touch one of your settlements or cities, or continue one of your ships at a
  corner where no rival building stands. Ships and roads don't join directly: a route changes
  from one to the other only at your own settlement or city.
- **T3.4** A settlement needs one of your roads **or ships** to touch its corner (R6.3).
- **T3.5** Nothing is built or moved onto a side of the corsair's hex, and a ship on one of its
  sides can't sail away.
- **T3.6** **Moving a ship:** once a turn, after rolling, you may move one of your ships to
  another side it could be built on (T3.2–T3.5, judged without it). The ship must be **open**:
  one of its corners holds nothing else of yours (no building, road, ship or guard), so it is the
  loose end of a line. A ship built this turn can't move.
- **T3.7** Trailblazers (R8.4) places roads or ships, in any mix.

## T4 Ember veins
- **T4.1** When a vein's number is rolled, each settlement on it takes **1 resource of its owner's
  choice** and each city **2** (any mix), from what the bank has.
- **T4.2** The owners choose after the rest of production, all at the same time; play waits for
  them.
- **T4.3** In the opening (R2.6) each vein next to the second settlement gives **1 resource of its
  owner's choice**, picked before play goes on.

## T5 The corsair
- **T5.1** On a 7 (after discards) or a knight, the player on turn moves **either** the robber
  (to another land hex) **or** the corsair (to another sea hex).
- **T5.2** The corsair takes a card from a player with a ship on one of its hex's sides, chosen
  as for the robber (R4.4).
- **T5.3** The robber never goes on sea or mist; the corsair only on sea.

## T6 Landfall
- **T6.1** The first settlement a player builds on an island that isn't one of their home islands
  scores the scenario's **landfall** points for them (1 or 2), once per island per player.
  Landfall points are points everyone sees; they stay even if the settlement later becomes a city.

## T7 The longest route
- **T7.1** The longest road (R7.2) becomes the **longest route**: roads and ships together.
  Where a road meets a ship the route must pass through your own settlement or city; a rival's
  building breaks it as before.

## T8 Mist
- **T8.1** When a road or ship reaches any corner of a mist hex, the hex is **revealed**: drawn
  at random from the scenario's mist pool, in the open.
- **T8.2** Revealed land other than a desert takes the next number token from the mist tokens
  (shuffled once at the start). Revealing land gives the builder one card of what it produces (a
  vein: of their choice), if the bank has it. Revealing sea gives nothing.
- **T8.3** A revealed hex stays as drawn.

## T9 Winning and 5–6 players
- **T9.1** The first to the scenario's points on their own turn wins (R9.1).
- **T9.2** At 5–6 players the scenario's large map is used and turns are paired (R3.3).

## Scenarios
Each scenario gives its maps, its opening hexes, its landfall and its points to win.

- **T10 New Shores.** A home island with islets beyond it. Openings: the home island.
  Landfall 2. 14 points.
- **T11 Archipelago.** Several islands of about the same size and no home island. Openings: any
  land. Landfall 2 (on an island you didn't open on). 13 points.
- **T12 Fogbound.** A home island and mist all around it, hiding sea, islands and two veins.
  Openings: the home island. Landfall 1. 12 points.
- **T13 Ashen Divide.** One large island cut by a line of deserts; the far side is another
  island (T2.1). Openings: the near side. Landfall 2. 13 points.

### Goal scenarios
Each adds **spots** on its map and something to win at them. What each spot still holds and what
each player has gained are public. Each says whether it may be played with Ashfleet (TA).

- **T14 Weavers' Isles.** New Shores' maps; some islets are **looms** (3 at 3–4 players, 4 at
  5–6), each holding 6 cloth. When a loom's number is rolled, each settlement on it takes 1 cloth
  and each city 2, while the loom has cloth left (in seat order from the roller). Every 2 cloth is
  1 point. Landfall 1. 14 points. With Ashfleet: yes, first to 16.
- **T15 Lost Kin.** The Archipelago's maps; **kin** wait on sea hexes (5 at 3–4, 6 at 5–6). The
  first ship built or sailed onto a side of a kin's hex takes them home: 1 point each. Landfall 2.
  13 points. With Ashfleet: yes, first to 15.
- **T16 Great Works.** Ashen Divide's maps; one hex on the far shore is the **works**. A player
  with a settlement or city beside it may, on their turn, build the next of their **5 stages** for
  1 brick, 1 grain and 1 ore. Each stage is 1 point; the fifth 2 more. Landfall 2. 13 points.
  With Ashfleet: yes, first to 15.
- **T17 Wolf Keeps.** New Shores' maps; **keeps** stand on sea hexes (3 at 3–4, 4 at 5–6),
  each with 3 walls. Once a turn a player with a ship on a side of a keep's hex may **raid** it
  for 1 grain and 1 ore: one wall falls, and whoever brings down the last takes the keep, 2
  points. Landfall 2. 13 points. With Ashfleet: no (two raiding threats in one game is one too
  many).

## TA Tidewild with Ashfleet
Both expansions may be on at once: every rule of both applies, except as below. Each rule names
the Ashfleet (A) and Tidewild (T) rules it adjusts.

- **TA1 Winning** (A10, T9.1). The scenario's points with Ashfleet: New Shores 16, Archipelago
  15, Fogbound 14, Ashen Divide 15, and as each goal scenario says (T14–T17). A scenario that may
  not be played with Ashfleet can't be chosen with it.
- **TA2 Production** (A1.3, A2.3, A3.3, T4.1). Veins give resources, never commodities: a settlement
  picks 1, a city 2. The vein picks come after the rest of production and before any Cistern.
  A Cistern pays a seat that took no card from the rest of production, even if it has vein
  picks.
- **TA3 Routes for guards** (A5.2, A5.4, T3.4). A guard may be raised on a corner joined to one
  of your roads **or ships**, and moves along both. It is raised only beside land, but it may
  **sail** (move, or retreat when displaced) along your ships to a corner of open water, where it
  stands on your ship. A ship holding a guard can't sail off (T3.6). A rival's guard blocks ships
  as it blocks roads (A5.1).
- **TA4 The robber and the corsair** (A5.5, A6.6, T5.1). Until the fleet has landed once, neither
  thief moves (our ruling: A6.6 holds the corsair too): a 7 moves nothing. Afterwards a 7 moves
  either (T5.1). A ready guard on a corner of either thief's hex may chase it: the robber to
  another land hex, the corsair to another sea hex (robbing as T5.2).
- **TA5 Progress cards** (A9). Every card that names roads means roads **and ships**.
  **Pathfinders** gives two free routes: roads or ships (T3.7). **Envoy** removes an open road
  or ship; your own goes back down as the same kind. **Plot** reaches a guard on a corner joined to
  your roads or ships. The **Factor** goes on a land hex that yields a resource (not a vein).
- **TA6 The opening** (A2.4, T2.2). The second opening placement is a city; either opening
  placement may take a ship instead of a road.
- **TA7 The fleet** (A6). The fleet lands on every island alike: it counts all your cities and all
  your active guards.
