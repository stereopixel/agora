# Hearts: rules spec

Classic four-player Hearts (public domain). Tests cite rules by number, e.g. `// R5.2`.

## R1 Players and cards
- **R1.1** Exactly 4 players, no partnerships. Seats 0–3; "left" of seat `s` is seat `s+1 mod 4`.
- **R1.2** A standard 52-card deck: suits clubs, diamonds, spades, hearts; ranks 2–10, J, Q, K, A, aces high.

## R2 Dealing
- **R2.1** Each hand, the whole deck is shuffled and every player is dealt 13 cards, seen only by them.

## R3 Passing
- **R3.1** Pass direction cycles by hand number: hand 1 left, hand 2 right, hand 3 across, hand 4 no pass; then repeat.
- **R3.2** When passing, every player chooses exactly 3 distinct cards from their hand, at the same time and independently.
- **R3.3** Nobody receives cards until all four have chosen. The receiver then sees the cards passed to them; nobody else does.

## R4 Play
- **R4.1** The holder of the 2♣ leads it to the first trick.
- **R4.2** Play goes left. Each player plays one card; a player must follow the suit led if they can, otherwise they may play any card (subject to R4.3).
- **R4.3** On the first trick a player who can't follow suit may not play a heart or the Q♠, unless every card they hold is a heart or the Q♠.
- **R4.4** Hearts may not be led until hearts are *broken* (a heart has been played to an earlier trick), unless the leader holds only hearts.
- **R4.5** The highest card of the suit led wins the trick. The winner takes the cards and leads next.
- **R4.6** A hand is 13 tricks.

## R5 Scoring
- **R5.1** Each heart taken is 1 point, the Q♠ is 13 points. Every hand distributes 26 points.
- **R5.2** Shooting the moon: a player who takes all 26 points scores 0 for the hand and every other player scores 26.
- **R5.3** Scores accumulate across hands.

## R6 End of game
- **R6.1** After a hand, if any player has reached the target (default 100), the game ends.
- **R6.2** Lowest total wins. Tied players share the place.

## R7 Hidden-hand enforcement (Agora rule)
Nobody, the host included, can see another player's hand, so rules that depend on what a player
*holds* (R4.2, R4.3, R4.4) are checked after the fact.
- **R7.1** Playing off-suit asserts "I hold no card of the suit led". Playing a heart or the Q♠ on the
  first trick while off-suit asserts "I hold only hearts and the Q♠". Leading a heart before hearts are
  broken asserts "I hold only hearts".
- **R7.2** Every card is eventually played. Playing a card you asserted you didn't hold is a **revoke**:
  the hand ends at once, the offender scores 26 and everyone else 0 for that hand. Play continues with the
  next hand.
- **R7.3** Honest clients only offer legal plays, so a revoke only happens when someone cheats.

## R8 Finding the 2♣ (Agora rule)
Who holds the 2♣ is hidden, so the table has to find out without anyone showing their hand.
- **R8.1** At the first lead, every player who hasn't said otherwise may act.
- **R8.2** A player who doesn't hold the 2♣ says so (honest clients do it automatically). Saying so is a
  claim (R7.1). Once three players have said so, the fourth must lead the 2♣ and the table waits on them
  alone, so a player who stalls is always identifiable.
- **R8.3** If all four say so, someone lied: every hand is shown, and the player holding the 2♣ has
  revoked (R7.2).
- **R8.4** Playing any card other than the 2♣ to the first lead is rejected. The card, having been shown,
  stays face up.
