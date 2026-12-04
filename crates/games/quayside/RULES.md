# Quayside: rules spec

An original trading game set in a fictional harbour town. Players are merchants buying lots
around the quays and opening trades on them; neighbouring shops of the same trade make a bigger
business, and bigger businesses pay far better. Everything can be traded. Tests cite rules by
number, e.g. `// R5.2`.

## R1 Players and components
- **R1.1** 3 to 5 players. Seats `0..n`; play order is seat order.
- **R1.2** The town has **85 lots** in **6 quarters** (`src/map.rs`). Lots are numbered 1–85. Two lots
  are *neighbours* when they share a side inside the same quarter; diagonals and lots across a
  street are never neighbours.
- **R1.3** Each lot has one **deed** (85 deeds).
- **R1.4** There are **12 trades**. Each has a *full size* of 3, 4, 5 or 6, three trades per size, and
  `full size + 3` shop tiles, 90 tiles in all:

  | Full size | Trades | Tiles each |
  |---|---|---|
  | 3 | Chandler, Sailmaker, Lanterns | 6 |
  | 4 | Fishmonger, Bakery, Cooper | 7 |
  | 5 | Ropewalk, Smokehouse, Tavern | 8 |
  | 6 | Shipyard, Warehouse, Brewery | 9 |
- **R1.5** Everyone starts with **50,000 marks**. Money is never negative.

## R2 The year
- **R2.1** A game is **6 years**. Each year runs: deeds (R3), shop tiles (R4), trading (R5), building
  (R6), income (R7).

## R3 Deeds
- **R3.1** At the start of each year the deeds still in the deed pile are shuffled, and every player
  is dealt deeds privately, then keeps some of them, by player count and year:

  | Players | Year 1 | Years 2–3 | Years 4–6 |
  |---|---|---|---|
  | 3 | deal 7, keep 5 | deal 6, keep 4 | deal 6, keep 4 |
  | 4 | deal 6, keep 4 | deal 5, keep 3 | deal 5, keep 3 |
  | 5 | deal 5, keep 3 | deal 5, keep 3 | deal 4, keep 2 |
- **R3.2** Everyone chooses which deeds to keep at the same time, without seeing anyone else's choice
  (a sealed choice: Agora commits every choice before any is opened).
- **R3.3** Kept deeds are shown to everyone and their lots become the keeper's. Kept deeds leave the
  game.
- **R3.4** Deeds not kept go back to the deed pile unseen, and are shuffled in again next year.

## R4 Shop tiles
- **R4.1** The shop tiles are shuffled once, at the start of the game.
- **R4.2** Each year every player draws tiles from the pile: in year 1 as many as the deeds they were
  dealt (R3.1), in later years as many as the deeds they keep. Tiles in hand are face up: everyone
  sees everyone's tiles.

## R5 Trading
- **R5.1** Everyone trades at once. A **deal** moves any combination of lots (with or without a shop
  on them), tiles from hand and money between two players.
- **R5.2** A player makes an **offer** to one other player: what they give and what they want. The
  other player may accept or decline it; the offerer may withdraw it. A deal happens only when an
  offer is accepted, and then all of it moves at once. An offer may instead go **to anyone**: it
  may then ask only for money and tiles of named trades. Any other player may say they'd take it
  (naming the tiles they'd give) or back out again, or decline it (once; they may still take
  it later); the offerer makes the deal with one taker of
  their choice. Saying you'd take an offer makes you and the offerer not done (R5.5).
- **R5.3** An offer can be accepted only if, at that moment, both players still own everything in it
  and have the money. Offers that can no longer be met are withdrawn automatically, and so are
  takers who can no longer pay.
- **R5.4** A built lot keeps its shop when it changes hands: the shop belongs to whoever owns the lot.
- **R5.5** A player who is finished trading says **done**. Making an offer, or a deal that involves them,
  makes them not done again.
- **R5.6** Trading ends the moment every player is done. Open offers then lapse.
- **R5.7** Players may leave short messages at the table while trading (at most 200 characters,
  30 a year each).
- **R5.8** Limits that keep a table playable: each player may make at most 30 offers a year and have
  at most 6 open at once; an offer moves at most 20 lots and 20 tiles each way.

## R6 Building
- **R6.1** Everyone builds at once, in secret. A player plans which tiles from their hand go on which
  **empty lots they own** (as many as they like, or none), then says **done**. Nobody sees anyone's
  plan until everyone is done; then all the new shops are shown at once (a sealed choice, like R3.2).
- **R6.2** A built shop never moves and is never removed.
- **R6.3** Building ends when every player is done. A player with nothing they could build is done
  from the start.

## R7 Income
- **R7.1** A **business** is a group of shops of the same trade, owned by the same player, connected
  through neighbouring lots (R1.2). Shops of one trade owned by different players are different
  businesses even when they touch.
- **R7.2** A business pays by its size, more when it is **complete** (exactly its trade's full size):

  | Size | 1 | 2 | 3 | 4 | 5 | 6 |
  |---|---|---|---|---|---|---|
  | Incomplete | 10,000 | 20,000 | 40,000 | 60,000 | 80,000 | — |
  | Complete | — | — | 50,000 | 80,000 | 110,000 | 140,000 |
- **R7.3** A group larger than its trade's full size counts as complete businesses of full size plus one
  incomplete business of what is left (7 Chandler shops: two complete of 3 and one of 1).
- **R7.4** Every player is paid for every business they own at the end of every year. Tiles in hand
  and empty lots pay nothing.

## R8 End of the game
- **R8.1** The game ends after the income of year 6.
- **R8.2** The most money wins. A tie goes to whoever has more shops on the board; players still tied
  share the place.

## R9 Hidden money (Agora note)
- **R9.1** At a physical table money is kept face down. Here every deal and every income is in the
  signed log every seat holds, so a determined player can add up anyone's money. The table only
  shows you your own; hiding balances for real would need zero-knowledge proofs and is out of scope.
