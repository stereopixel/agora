# Hedgerow: rules

A reserve-building game with wild birds, for 1–5 players. The mechanics follow a published game 1:1,
checked against its rulebook on 2026-12-23 and again, page by page, on 2026-12-24. The name, setting, wording, art and **every card** (birds,
studies, round goals, the Twitcher's plans) are our own; the published card lists were not used. Where our
facts about birds come from is in `data/SOURCES.md`. Tests cite rules by number (`// H4.2`). Points the
rulebook leaves open are marked **(ours)** and gathered in H12.

## H1 Pieces

1. 1–5 seats. Each has a **reserve** with three habitats, **the Copse**, **the Meadow** and **the
   Mere**, five spaces in each, filled from the left.
2. **180 birds**, each a different species, with: the habitats it can live in, a food cost, points, a
   nest, room for some eggs, a wingspan, a family and usually a power.
3. **Five foods:** grub, seed, berry, fish and vole. Food is never short.
4. **The birdfeeder:** five dice. The faces are the five foods and one that is **grub or seed**, as the taker
   likes (one food, not two).
5. **Nests:** Ground, Tussock, Branch and Hole. An **odd** nest (domed, floating, dug, of mud) counts as every
   kind. A bird with no nest has room for no eggs.
6. **26 studies**, secret goals. **8 round goals**, two-sided: 16 in all. (In the code: `survey`. The bird tray is `path`, and the dice in the
   birdfeeder `tray`.)
7. Eggs are never short, but no bird ever holds more than it has room for.

## H2 Setup

1. The birds are shuffled. Three are turned face up: **the bird tray**.
2. Four round goals are laid out at random, a random side up, one for each round, for all to see.
3. Everyone gets five birds, two studies and one food of each kind.
4. All at once, everyone keeps any number of the five birds, giving back one food for each, and one of
   the two studies.
5. Birds sent back are discarded; so are studies.
6. A random seat starts; play is clockwise.

## H3 Rounds and turns

1. Four rounds, in which everyone has **8, 7, 6 and 5** turns.
2. A turn is one of: play a bird (H4), or use a habitat: feed (H5), lay (H6) or draw (H7). All four are always
   open, however often they were used.

## H4 Playing a bird

1. Choose a bird in your hand and one of its habitats with a free space. It goes in the leftmost one. If
   you can't pay all of it, you can't play it.
2. **Eggs:** none for the 1st space of a habitat, 1 for the 2nd and 3rd, 2 for the 4th and 5th, from any birds
   of yours.
3. **Food:** what the card shows. A question mark is any food. Foods joined by "or" need only one of them.
   Some birds are free. Stored food can't be used.
4. When playing a bird, and only then, any **two** foods stand for any one.
5. A power marked **Arrives** may be used now. No other power is, and no habitat is used.

## H5 The Copse: feed

1. Take dice from the birdfeeder one at a time, and a food for each. How many depends on how many birds live
   in the habitat, for all three:

   | Birds       | 0   | 1   | 2   | 3   | 4   | 5   |
   | ----------- | --- | --- | --- | --- | --- | --- |
   | Food (dice) | 1   | 1   | 2   | 2   | 3   | 3   |
   | Eggs        | 2   | 2   | 3   | 3   | 4   | 4   |
   | Birds       | 1   | 1   | 2   | 2   | 3   | 3   |

2. **One more:** with 1, 3 or 5 birds there you may, once, discard a bird from your hand for one more die,
   from what is left in the birdfeeder.
3. Then the powers marked **Calls** of the birds living there, from the right to the left (H8).
4. **The birdfeeder:** a die taken lies beside it. The moment it is empty all five are rolled.
5. When the dice in it all show one face (one die always does; grub-or-seed is a face of its own),
   whoever is about to gain food from it, for any reason, may first roll all five.

## H6 The Meadow: lay

1. Lay the eggs (table in H5.1) on your birds, in any split, up to each one's room. What doesn't fit is lost.
2. **One more:** with 1, 3 or 5 birds there you may, once, pay a food for one more egg.
3. Then the Meadow's birds call, from the right to the left.

## H7 The Mere: draw

1. Take birds (table in H5.1), each from the bird tray or blind from the deck.
2. The bird tray isn't filled up until the end of the turn.
3. **One more:** with 1, 3 or 5 birds there you may, once, discard an egg for one more bird.
4. Then the Mere's birds call, from the right to the left.
5. A hand has no limit, and is secret.
6. When the deck is empty the discards are shuffled into a new one.
7. **Discards lie face up:** the birds sent back in the setup, dropped, or given for one more die are shown
   to all. A tucked card stays hidden.

## H8 Powers

1. **Arrives:** once, when the bird is played. **Calls:** each time its habitat is used. **Watches:** when
   another player does what it says, at most once between two turns of yours.
2. Every power is optional.
3. **Store** food: it lies on that bird until the end, worth a point; it can't be spent.
4. **Tuck** a card: it lies face down under that bird until the end, worth a point.
5. **From the supply** or **from the birdfeeder:** a card says which. A power that asks the birdfeeder for grub or
   seed takes the two-food face too. H5.5 applies, also to see whether the food turns up.
6. **Hunt:** the top card of the deck is shown. If its wingspan is **under** the hunter's number it is tucked
   under it; if not, it is discarded.
7. **Search:** roll the dice that lie beside the birdfeeder. If any shows the food, store **one**. They stay
   beside it.
8. **Everyone:** the player whose power it is goes first, then clockwise. Where the card lets them choose
   who starts, they do.
9. **Fewest:** everyone tied for the fewest birds in that habitat gets it, the player whose power it is first.
10. **Draw, then drop:** draw now, discard that many birds from your hand at the end of your turn.
11. **Deal round:** turn up one bird more than there are players. Clockwise from you, everyone takes one; the
    last is yours too.
12. **Copy:** use the Calls power of one other bird in the same habitat, as if this bird had it.
13. **Another bird:** play a second bird in this habitat, at its full cost. Its own Arrives power works.
14. **A new study:** draw two studies, keep one.
15. **Move:** if no bird is to the right of it, it may move to the leftmost free space of another of its habitats,
    with all that is on it. That isn't playing a bird.
16. **Watching a bird played** means by the action of H4, into that habitat. **Watching voles or grubs** means
    taken with the action of H5.
17. An egg "on another bird" never goes on the bird whose power it is.

## H9 The end of a round

1. The round goal is scored. The table chooses how before the game:
   - **Most** (the usual way): whoever has most of what it asks for, then second, then third. At least
     one is needed to score.

     | Round | 1st | 2nd | 3rd |
     | ----- | --- | --- | --- |
     | 1     | 4   | 1   | 0   |
     | 2     | 5   | 2   | 1   |
     | 3     | 6   | 3   | 2   |
     | 4     | 7   | 4   | 3   |

     Tied players add the points of their place and of the ones they fill after it, and share them,
     rounded down. Fourth and fifth score nothing.

   - **Each:** a point for each, at most five.
2. The bird tray is discarded and three new birds turned up.
3. The next seat clockwise starts the next round.

## H10 The end

1. After the fourth round: points of your birds, your studies, your round goals, and one for each egg, each stored
   food and each tucked card.
2. Most points wins; then most unused food; then the win is shared.

## H11 Alone: the Twitcher

Alone, you play against **the Twitcher**, who hurries from rarity to rarity. They have no reserve, pay for
nothing and use no bird's power.

1. They get one study, drawn before yours and shown: only one that a single bird can meet.
2. Their **ten plans** are shuffled. You start; after each turn of yours they turn up the next plan and do what
   it says for this round:
   - **Lay:** they take that many eggs.
   - **Feed:** if the birdfeeder shows one face only, it is rolled first. Of the foods on the plan, the first that shows:
     they remove **all** its dice.
   - **Draw:** the bird tray is discarded. They take the top card of the deck, unseen.
   - **Spot:** of the birds of the bird tray that meet their study they keep the one worth most points, and the others that
     meet it are discarded. If none does, they take the top card of the deck, unseen.
   - They may add a marker to the round goal, or take one away.
   - **Stir:** all your birds that watch use their power.
3. The bird tray is filled at the end of their turn, as after anyone's.
4. What they do sets off your watching birds: feeding, laying and playing a bird (Spot, in its first
   habitat) **(ours)**.
5. When all are asked for something by a power of yours, they get nothing.
6. In a round goal they count a number set for that goal and round, plus their markers. It is never under 0, nor
   over 5 for birds in a habitat.
7. After each round one plan leaves the game (it says which) and the rest are shuffled.
8. **Their points:** round goals, the birds they spotted at their own points, an egg each, and each unseen card **3**,
   **4** (the usual) or **5**, as you chose. A further choice adds an eleventh plan, all markers.
9. In a tie they have 2 unused food.

## H12 What the rulebook leaves open, and what we do

1. Watching birds act after the action's own gain and before the acting player's birds call.
2. When several players' birds are set off at once, they act clockwise from the acting player.
3. A bird may move only to a habitat it can live in.
4. Copying isn't allowed to copy another copying bird, so that no copy goes round for ever.
5. Hands stay secret to the end.
6. The deal round shows its cards to everyone.
7. Powers that only give you something are used for you; one that costs something, gives others something too or
   needs a choice asks first.
