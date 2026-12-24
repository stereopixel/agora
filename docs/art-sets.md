# Art sets that sell: the standard

What a paid art set must be, in any game, and how one is made. `art-direction.md` says how art is painted
and built; this says what is worth painting, and when it is good enough to charge for.

Why it exists: Marchwall's first two paid sets, Low poly and Steampunk, were weeks of careful work, and at
playing size both looked like the free one: green fields, brown towns (2026-12-23). Up close they were
different. Nobody plays up close.

## The seven gates

A set goes on sale only when it passes all seven.

1. **Its own place.** Someone who has never seen it tells it from the free set in one second, from a
   phone-width picture of a played board. The ground decides this, since it fills most of the picture:
   change its colour first, then roofs and leaves, then shapes. A new brush on the same place fails.
   _Measured:_ `just art-judge <game>`, "a place of its own".
2. **Apart from the other paid sets too.** Two paid sets of one game never share a ground colour.
3. **It plays as well as the free set.** What players trace (roads, rivers, borders) and all eight
   seat colours on every surface they stand on are at least as clear. A look is never worth a misread
   board. _Measured:_ `just art-judge`.
4. **One idea, all the way through.** Say it in a sentence ("harvest in a paper-craft country"). Ground,
   buildings, figures, table theme in light and dark, and every close-up belong to that sentence.
5. **Nothing left over.** No piece in the free set's style, no stand-in (`placeholder` in `kit.json`),
   no missing picture. One leftover house makes the whole set look cheap.
6. **Something to look at up close.** At least three things a player will point out: a figure's pose, a
   lamp, a roof. They are the shop's close-ups (`closeups.ts`).
7. **Honest in the shop.** Every picture is the real table in that set. "Try it" opens a practice game.
   Only looks are sold, never an advantage.

## How one is made

1. **The sentence, and a ground colour.** Pick from the game's table below. Check that no set of that
   game has that ground.
2. **Colour test, before any painting.** Recolour the free set with `kit.GRADE` (one entry per part),
   build it, photograph a played board, and run `just art-judge`. It takes minutes and settles gates 1
   to 3. Show it to the user beside the free set.
3. **Pilot:** 4–6 sheets (the ground, what is traced on it, one building or card, one figure). Build and
   photograph it at playing size again. **The user signs off here, or it stops.**
4. **The rest of the sheets,** from `just art-brief <game> <set>`, the first good sheet attached as the
   style reference.
5. **Theme,** in light and dark (`design/themes.ts`), chosen apart from the art.
6. **Close-ups, shop pictures** (`bun scripts/shop-shots.ts`, which refuses a blank one) and a sentence for
   the shop.
7. **The gates,** then the user's approval, then `just art-publish`.

`kit.GRADE` can also mend a finished set: it gives it new ground without one new image. It changes colour only; a set whose shapes are the free set's still needs painting.

## What to change in each game

| Game      | Fills the picture                     | Must stay clear                               | What a buyer looks at closely          | Sheets |
| --------- | ------------------------------------- | --------------------------------------------- | -------------------------------------- | ------ |
| Marchwall | grass and the countryside round it    | road on grass, town on grass, followers       | towns, the crossroads, followers       | 21     |
| Emberholm | the sea, then five lands              | the five lands from each other, roads, tokens | lands, settlements, goods cards        | 28     |
| Briarwood | the woods' ground and trees           | paths, river, clearing suits, warriors        | animals, buildings, card paintings     | 24     |
| Quayside  | the town (one painting, two shapes)   | lots and their numbers, canals, shop tiles    | the canal, shops, trade tiles          | 10     |
| Driftwake | the space round the board, the deck   | card symbols, contract kinds, crew faces      | crew, contracts, ships                 | 13     |
| Taproom   | the room round the board, the boards  | tile kinds, guest cards, dice on their places | the tavern board, guests, staff        | 15     |
| Mainline  | the map (one painting over the guide) | the eight card colours, taken routes, coast   | carriages, the locomotive, the map     | 4      |
| Colossi   | the monuments, the cards in hand      | goods and signs at 16px, a monument's storeys | monuments by day and night, cards      | 18     |
| Hedgerow  | the 180 bird paintings, the reserve   | three habitats, five foods, birds in place    | the birds, the reserve, the card backs | 25     |

Notes that will save a repaint:

- **Emberholm:** the five lands are the game. A set may change what they are (dunes, salt pans, cinder),
  never let two of them come closer than they are in the free set. The goods cards show the same subjects.
- **Briarwood:** each suit keeps its animal and its ring colour. Winter ground is taken: it is a map.
- **Quayside** is the cheapest set to paint and the most visible: the town is one picture. A good first
  paid set after Marchwall.
- **Colossi:** a stage line crosses every monument at each quarter or third of its height, so a storey
  must end there; day and night are one drawing in two lights, or the raised part won't meet its sketch.
- **Hedgerow:** the birds are the set: 15 of the 24 sheets hold a dozen each on a grid. The table places every
  painting by where its bird stands (`art/kit/hedgerow_place.py`); after a build look at `bird-places.json`'s
  birds on their cards and correct a wrong one by eye in `BY_EYE`.
- **Driftwake and Taproom** are card games on a small board: sell the cards. New faces matter more than
  a new background.

## What sells, beyond the board

- **A piece of your own.** Art sets dress the room, by the table creator's choice. A `seat` item (your
  followers, warriors, ship or flag) goes with you to every table and the others see it. It is one sheet,
  not twenty. The catalogue has the `seat` scope; no slot uses it yet.
- **Collections.** One idea across several games sells the second one.
- **Few and strong.** Two sets anyone can tell apart are worth more than six they can't.
- **Plain prices.** A coin bundle buys a whole number of sets, with nothing left over by design.
