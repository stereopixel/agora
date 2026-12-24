# Colossi: rules

Rival cities, each raising one colossal work, over three ages. 3–7 players. The game plays like the
published card-drafting game the owner chose: the mechanics below follow its rulebook, in our own words.
Every building, chain, guild, number on a card, monument, picture and name is our own, tuned by
simulation (`tests/balance.rs`). Tests cite rules by number (`// C4.3`).

**The data** is in `src/cards.rs` (buildings) and `src/boards.rs` (monuments). `tests/data.rs` pins its
totals.

## C1 Pieces
1. 3–7 seats in a ring. The next seat clockwise is your **left** neighbour, the one before your **right**
   neighbour. You trade and fight only with those two.
2. **Goods.** Four raw: cedar, granite, copper, salt. Three crafted: dye, faience, incense.
3. **Building cards** in three age decks of exactly 7 a player. Which cards are in depends on the number
   of players. Seven families: raw, craft, civic, trade, war, learning, and guilds. The third age has
   guilds and no raw or craft buildings.
4. **Guilds:** 10 in the box; **two more than there are players**, picked blind, go into the third deck.
   The others leave the game unseen.
5. **7 monuments**, each with a day side and a night side of two to four stages.
6. Coins, without limit.

## C2 Setup
1. Each seat gets a monument at random, each a different one, and **3 coins**.
2. Which side is in play is random too. The host may instead have everyone play the *day* side (simpler,
   for a first game) or let everyone *choose*, all at once and in secret.
3. A monument makes its starting good from the first turn.

## C3 An age
1. Shuffle the age's deck and deal everyone 7 cards.
2. **Pick.** All at once and in secret, everyone picks one card of their hand and what to do with it: build
   it (C4), bury it to raise a stage of their monument (C6) or sell it (C7). Once all have picked, the
   picks are shown and all happen at the same moment (C3.6).
3. **Pass.** Hand the rest of your cards to a neighbour: left in the first and third ages, right in the
   second. Only the new holder sees them. (A player may remember what they passed on.)
4. Pick again, six times in all. For the sixth you hold two cards: the one you don't pick is discarded
   unseen, for nothing.
5. Buried, sold and discarded cards stay face down for the whole game. The table does say *which card of
   the hand* was used, so somebody who held that hand before can work out what it was.
6. **The same moment:** everyone pays with the coins they had before the pick and the goods that stood
   before it. Coins received, and goods built in the same pick, can be used from the next one.
7. A pick that turns out to be impossible, or a card that isn't what its owner said, is cheating: the
   table ends and names the seat.

## C4 Building
1. Show the card and pay its cost: coins to the bank, and every good it asks for. Some cost nothing.
2. **Goods aren't used up.** Each building or monument that makes goods gives them for every pick, once a
   pick. One that makes "one of" gives one of them a pick.
3. Goods you don't make can be bought from your neighbours (C5).
4. **Chains.** A building that names one of an earlier age is free if that one stands in your city. You may
   pay for it instead; it then isn't built by a chain.
5. You can't have two buildings of the same name.
6. A building stays for the rest of the game.

## C5 Buying goods
1. A neighbour sells you anything their **raw and craft** buildings and their monument's starting good
   make, once each a pick. They can't refuse, and still have it for themselves and their other neighbour.
   Goods from trade buildings and monument stages are never for sale.
2. Each good costs **2 coins**, or **1** with a discount for that neighbour and kind of good. The neighbour
   gets the coins.
3. You may buy from both in one pick. You need all the coins at the time of the pick (C3.6).
4. **Which payment:** a good you lack can be bought from either neighbour who makes it, whatever it costs
   you. You don't buy what your own city can supply in that pick.

## C6 The monument
1. A stage is raised by burying any card of your hand under it, face down, and paying the *stage's* cost,
   by C4.2 and C5. The buried card counts for nothing else.
2. Stages go in order, one a pick, each once, in any age. Nobody has to raise any.
3. A stage gives what it shows, now or for the rest of the game.

## C7 Selling
1. Discard the card face down and take **3 coins**. Always possible.

## C8 What buildings and stages give
1. **Goods**: raw and craft buildings; some trade buildings and stages, for their owner only.
2. **Points** at the end.
3. **Coins** at once.
4. **Counting:** coins at once, or points at the end, for each building of a family, stage raised,
   conflict won or chained building, in your city, your neighbours' or all three.
5. **Arms**, for C9.
6. **Learning:** one of three disciplines (stars, numbers, healing), or whichever is best for you at the
   end (C10.5).
7. **Discounts:** goods of a kind from one or both neighbours cost 1 coin.
8. **Powers**, on monuments only:
   - *Master builders*: once an age, build one building free.
   - *Toll*: each pick in which a neighbour buys from you, the bank adds 1 coin for that neighbour;
     from the pick after the stage is raised.
   - *Heritage*: 3 coins each time you build by a chain.
   - *Truce*: conflicts you lose cost you nothing.
   - *Shrewd*: sell cards for 2 coins more.

## C9 Conflicts
1. After the sixth pick of an age, compare arms with each neighbour separately.
2. More arms wins: **1** point in the first age, **3** in the second, **5** in the third. Fewer loses
   **1** in any age. Equal arms: nothing.
3. Arms are never used up.

## C10 The end
After the third age's conflicts, add up, in this order:

1. **Conflicts** won and lost; this can be below zero.
2. **Treasury:** 1 point for every 3 coins.
3. **Monument:** the points on your raised stages.
4. **Civic** buildings.
5. **Learning:** for each discipline, the number you have times itself (1, 4, 9, 16…), and **7** for every
   set of the three. Both count. A "whichever is best" is the discipline that gives most.
6. **Trade** buildings.
7. **Guilds.**

Most points wins; ties go to more coins, then share the place.

## C11 Achievements
`colossi.win`; `colossi.crowned`: win with every stage raised; `colossi.scholar`: 30 points or more from
learning; `colossi.conqueror`: win all six conflicts.

## C12 Fine points
What the rulebook says where it is easy to read past.

1. Coins for counting (C8.4) count what stands *after* everyone has built in that pick, the neighbours'
   new buildings too. The building that gives them doesn't count itself, only those that were there. At the
   end, points for counting count it as well.
2. A chain is an offer: the building may be paid for instead (C4.4).
3. A missing good may be bought from either neighbour, even where that is dearer (C5.4). The table lists
   the ways worth choosing first.
4. What changes trading works from the next pick: a discount, and a *toll* too. The rulebook has no toll:
   ours follows what it says of discounts. All other powers matter only later or once.
