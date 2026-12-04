# Briarwood: rules spec

An original game of woodland war for 2 to 4 players. Four very different powers fight over the
glades of Briarwood: the **Marquise de Cat** (cats who build and log), the **Eyrie Dynasties**
(an old aristocracy bound by its Edict), the **Woodland Alliance** (hedgehogs stirring unrest
in secret) and the **Vagabond** (a lone otter who plays every side). The mechanics follow a
published asymmetric woodland war exactly; the names, the boards, the cards' names and the art
are our own. Tests cite rules by number, e.g. `// R4.3.1`. Numbers follow the structure of the
reference rules, so every clause there has a place here.

Words: a **glade** is a clearing; **suits** are **Fox**, **Rabbit**, **Mouse** (glade and
card suits) and **Bird** (cards only, wild). A turn has three phases, **Dawn**, **Day** and
**Dusk**. Glades are linked by **paths**; areas enclosed by paths and glades are **forests**.

## R1 Golden rules
- **R1.1 Precedence.** A card beats these rules. If a general rule and a faction rule can both
  be followed, follow both; if not, the faction rule wins. *Cannot* is absolute unless something
  explicitly allows it.
- **R1.1.3 Unclear order.** When simultaneous effects could resolve in either order, or it is
  unclear who decides, the player taking their turn decides.
- **R1.2 Information.** Hands are secret but their sizes are public. A player shows or reveals
  hand cards only when a rule says so. The discard pile is face up and anyone may look through
  it; the deck may not be looked at.
- **R1.3 Deals.** Players may talk and agree anything (the table's talk); nothing is binding.
  Cards change hands only when a rule says so. No action needs anyone's consent.
- **R1.4 Turns.** Each turn is Dawn, Day, Dusk. "At start of" a phase happens before anything
  else in it; "at end of" after everything else in it. After Dusk the next player in turn order
  starts. No effect interrupts an action, ability or persistent effect unless it says it may
  (cards that say "in battle…"). Once a player starts the last step of their turn they take no
  more actions except those that say "end of Dusk" or "end of turn".
- **R1.5 Pieces.** Pieces are limited to what the game has (R5.0); nothing substitutes for a
  piece that has run out. Each player owns their faction's pieces; ownership never changes.
  Told to place, take or remove pieces, you do the most you can (this never skips a cost or
  prerequisite). Pieces removed at the same time are all removed before anything they trigger.
  Forcing a player to act resolves as if they chose it, within the effect; a forced battle's
  decisions are the battling player's.

## R2 Key concepts
- **R2.1 Cards.** Draw from the top of the shared deck; discard to the shared discard pile. When
  the deck is empty, the discard pile is shuffled at once to form a new deck. Every card has a
  suit: Bird, Fox, Rabbit or Mouse. Most can be crafted (R4.1).
  - **R2.1.1 Bird is wild.** A Bird card may be treated as any other suit, even when several
    cards of one suit are needed. **I** Told to discard or give cards of a non-Bird suit, you
    must count your Bird cards as that suit. **II** Told to spend, discard, take or give a Bird
    card, no other suit will do.
  - **R2.1.2 Ambushes.** Five ambush cards: one each of Fox, Rabbit, Mouse, two Bird. They
    can't be crafted. Played in battle they deal immediate hits (R4.3.1).
  - **R2.1.3 Dominance.** Four dominance cards, one per suit. They can't be crafted. Played,
    they change your way of winning (R3.3).
  - **R2.1.4 Play area.** Activated dominance cards, crafted persistent cards and revealed cards
    lie in front of you, out of your hand; they are used only when a rule says so.
- **R2.2 Glades and paths.** **R2.2.1** A glade is *adjacent* to each glade one path away.
  **R2.2.2** Each glade has a suit (Fox, Rabbit or Mouse). **R2.2.3** Each glade has
  building **slots**; a building fills an open slot, and a glade with no open slot takes no
  building. **R2.2.4** Some slots start filled with a **ruin**; ruins are removed only when a
  rule says so (the Vagabond's Explore, R9.5.3).
- **R2.3 Rivers** link some glades. A river is not a path (it is one only when a rule says so)
  and, on the standard board, divides nothing.
- **R2.4 Forests.** **R2.4.1** A forest is adjacent to every glade that touches it without
  crossing a path, and to every forest across exactly one path.
- **R2.5 Rule.** You **rule** a glade if you have more warriors plus buildings there than each
  other player. Tokens and pawns don't count. A tie means nobody rules it (but see R7.2.2).

## R3 Victory
- **R3.1** The first player to reach **30** points wins at once. **R3.1.1** If several reach it
  at the same moment, the one nearest the current player in turn order (the current player
  first) wins.
- **R3.2** Anyone scores: **R3.2.1** 1 point for each enemy building or token they remove;
  **R3.2.2** the points shown on an item card they craft.
- **R3.3 Dominance.**
  - **R3.3.1 Activating.** In your Day, with at least 10 points, you may put a dominance card from
    your hand into your play area. Your score marker leaves the track; you score no more points.
    **I** Fox, Rabbit or Mouse: you win if, at the start of your Dawn, you rule three glades
    of that suit. **II** Bird: you win if, at the start of your Dawn, you rule two glades in
    opposite corners.
  - **R3.3.2** An activated dominance card never leaves your play area or gets swapped.
  - **R3.3.3** A dominance card may be spent for its suit. Whenever one would be discarded it goes
    beside the board instead, **available**.
  - **R3.3.4** In your Day you may take an available dominance card into your hand by spending a
    card of its suit. An available Bird dominance can only be bought with a Bird card.
  - (R5.1.3: with two players there are no dominance cards.)

## R4 Key actions
- **R4.1 Craft.** **R4.1.1** To craft a card from your hand, activate crafting pieces whose
  glades match the suits on the card's cost (a `?` is any suit). A crafting piece's suit is its
  glade's; each may be activated once per turn. **R4.1.2** An *immediate* card resolves and is
  discarded; if it shows an item, take that item from the item supply into your Crafted Items
  box (and score its points, R3.2.2). If the item isn't in the supply, the card can't be crafted.
  **R4.1.3** A *persistent* card goes to your play area and its effect is yours. **R4.1.4** You
  can't craft a persistent card identical to one in your play area.
- **R4.2 Move.** Take any number (at least one) of your warriors and pawns from one glade along
  one path to an adjacent glade. **R4.2.1** You must rule the origin, the destination, or both.
  **R4.2.2** A piece may move any number of times a turn; several moves may move the same or
  different groups.
- **R4.3 Battle.** Choose a glade with your warriors or pawn; you are the **attacker**. Choose an
  enemy with pieces there as the **defender**. An *enemy* is any other player you are not in a
  coalition with (R9.2.8), so coalition partners never battle each other.
  - **R4.3.1 Ambush.** The defender may play one ambush card matching the glade (Bird matches
    any). If they do: **I** the attacker may play a matching ambush too; then the defender's is
    discarded with no effect (skip II). **II** Otherwise the defender deals **two hits** at once
    (R4.3.6) and discards the ambush. If no attacking warriors or pawn remain, the battle ends.
  - **R4.3.2 Before the roll.** Effects that say "before rolling" (attacker's first).
  - **R4.3.3 Roll.** Two dice, each 0–3. The attacker will deal the **higher** roll, the defender
    the **lower** (equal rolls: the same). **I** Rolled hits can't exceed your warriors in the
    glade (attacker or defender).
  - **R4.3.4 After the roll.** Other battle effects (attacker's first).
  - **R4.3.5 Count hits.** Rolled hits plus effects. **I** Extra hits aren't capped by
    warriors. **II Defenceless:** if the defender has no warriors in the glade, the attacker deals
    one extra hit. **III** Ignored hits are subtracted.
  - **R4.3.6 Deal hits.** Each hit removes one of the other side's pieces in the glade (scoring
    R3.2.1). The side taking hits chooses the order, but all its warriors there go before any
    building or token; it also orders what its removals trigger.

## R5 Setup
- **R5.0 Components.** Board (two sides, R11); 54-card shared deck (R10); dice; Marquise 25
  warriors, 6 mills, 6 workshops, 6 lodges, 8 timber, the dam; Eyrie 20 warriors, 7 eyries,
  4 lord cards, 2 Steward cards; Alliance 10 warriors, 3 dens, 10 unrest; the Vagabond's pawn,
  3 character cards, 15 quests, 3 relationship markers; 4 ruins; items: 4 boots, 4 swords,
  4 bags, 3 hammers, 3 kettles, 2 coins, 2 crossbows, 1 torch.
- **R5.1 Standard setup.**
  - **R5.1.1** Each player gets one faction; seating (turn order) and the first player are
    random. (Here: turn order is a random order of the seats; then, from the **last** player in
    turn order backwards, each picks a faction not yet taken. With two players only the Marquise
    and the Eyrie may be picked, the recommended first pairing; see R5.2.)
  - **R5.1.2** Scores start at 0.
  - **R5.1.3** With two players, take the four dominance cards out. Shuffle the deck; each player
    draws three cards.
  - **R5.1.4** A ruin goes on every ruin slot (four).
  - **R5.1.5** The item supply: 2 boots, 2 bags, 1 crossbow, 1 hammer, 2 swords, 2 kettles,
    2 coins.
  - **R5.1.7** In faction order (Marquise, Eyrie, Alliance, Vagabond) each player sets up (R6.3,
    R7.3, R8.3, R9.3).
- **R5.2 Reach** (advice only; the table doesn't show it): Marquise 10, Eyrie 7, Vagabond 5, Alliance 3. A good
  table's reach adds up to at least 17 (2 players), 18 (3) or 21 (4).
- **R5.3 Advanced setup** (host option, reference Appendix A, the parts this box has):
  **R5.3.1** On the frost board (R11.2) the twelve suit markers (four of each suit) are shuffled
  and one goes on each glade, covering its printed suit. **R5.3.2** Each player draws **five**
  cards instead of three, then keeps three and puts the other two face down on the deck; the
  deck is then shuffled. Everything else is as R5.1.
- **R5.4 Boards** (host option): the **standard** board (R11.1, fixed suits) or the **frost**
  board (R11.2, random suits R5.3.1 whichever setup is used, and its river divides forests).

## R6 Marquise de Cat (cats; reference faction "M")
- **R6.1** They build mills, workshops and lodges for points, fed by timber.
- **R6.2.1 Crafting:** in Day, by activating **workshops**.
- **R6.2.2 The dam.** Only the Marquise may *place* pieces in the glade with the dam token (others
  may move in). Once removed, the dam never returns.
- **R6.2.3 Mending at the dam.** Whenever any Marquise warriors are removed from a glade, the
  Marquise may spend a card matching that glade to put those warriors in the dam's glade instead
  of their supply.
- **R6.3 Setup.** **R6.3.1** 25 warriors, 8 timber. **R6.3.2** The dam in any corner glade (the
  starting glade). **R6.3.3** One warrior in every glade except the corner diagonally opposite
  the dam. **R6.3.4** One mill, one workshop and one lodge, among the dam's glade and the glades
  adjacent to it, in any combination. **R6.3.5** The rest wait on the building tracks (the first
  space of each track starts empty).
- **R6.3.6 Building tracks** (cost / points uncovered for the 1st…6th building of a kind):

  | | 1 | 2 | 3 | 4 | 5 | 6 |
  |---|---|---|---|---|---|---|
  | Cost (timber) | 0 | 1 | 2 | 3 | 3 | 4 |
  | Mill points | 0 | 1 | 2 | 3 | 4 | 5 |
  | Workshop points | 0 | 2 | 2 | 3 | 4 | 5 |
  | Lodge points | 0 | 1 | 2 | 3 | 3 | 4 |

  Draw bonuses: the lodge track's 3rd and 5th spaces each add one card at Dusk once uncovered.
- **R6.2.4** Mending at the dam happens the moment the warriors are removed. So when an ambush
  hits Marquise attackers in the dam's own glade, the saved warriors are back there before the
  "no attackers left" check (R4.3.1.II).
- **R6.4 Dawn.** One timber in each glade per mill there. With fewer timber in the supply than
  mills, you choose which mills get them (R1.5.4).
- **R6.5 Day.** First, craft with workshops. Then take up to **three** actions, plus one more
  per Bird card spent (not as part of an action), in any order and number:
  **R6.5.1 Battle.** **R6.5.2 March:** up to two moves. **R6.5.3 Recruit:** one warrior at each
  lodge; once per turn. **R6.5.4 Build:** **I** choose a glade you rule and a kind; you place
  that kind's next building and must be able to pay and place it; **II** pay its cost in timber
  from that glade or any glades connected to it through glades you rule; **III** place it and
  score the points it uncovers. **R6.5.5 Overtime:** spend a card matching a mill's glade to put
  one timber there.
- **R6.6 Dusk.** Draw one card plus one per uncovered draw bonus; discard down to five.

## R7 Eyrie Dynasties (eagles; reference faction "E")
- **R7.1** They score at Dusk for eyries on the board, but must carry out their Edict.
- **R7.2.1 Crafting:** in Day, before the Edict, by activating **eyries**.
- **R7.2.2 Old right.** The Eyrie rules a glade where it is tied for most warriors plus
  buildings, if it has at least one piece there.
- **R7.2.3 Scorn for coin.** Crafting an item, the Eyrie scores 1 point, not the card's.
- **R7.3 Setup.** **R7.3.1** 20 warriors. **R7.3.2** One eyrie and six warriors in a corner
  glade that isn't another player's starting corner and, if possible, is diagonally opposite a
  starting corner. **R7.3.3** Choose one of the four lords (R7.8); the others lie face up.
  **R7.3.4** Tuck the two **Steward** cards (Bird) into the Edict columns the lord names.
  **R7.3.5** The six other eyries wait on the eyrie track.
- **R7.3.6 Eyrie track** (points at Dusk by the rightmost empty space, i.e. eyries on the
  board): 0, 1, 2, 3, 4, 4, 5 for 1…7 eyries out. Draw bonus: the 3rd and 6th spaces once
  uncovered.
- **R7.4 Dawn.** **R7.4.1 Hasty orders:** with no cards in hand, draw one. **R7.4.2** Add one or
  two cards from hand to the Edict, face up, each to any column (Recruit, Move, Battle, Build);
  at most one of them may be a Bird card. **R7.4.3 New eyrie:** with no eyrie on the board,
  place one and three warriors in a glade with the fewest warriors where all of them can be
  placed.
- **R7.5 Day.** **R7.5.1** Craft with eyries. **R7.5.2** Resolve the Edict, leftmost column
  first; each column's cards in any order; each card's action, for its suit (Bird = any glade):
  **I Recruit:** a warrior in a glade with an eyrie of that suit. **II Move:** a move from a glade
  of that suit (at least one warrior). **III Battle:** in a glade of that suit. **IV Build:** a
  eyrie in a glade of that suit you rule with no eyrie. If you can't fully take an action you
  fall into **disgrace** (R7.7) at once.
- **R7.6 Dusk.** **R7.6.1** Score the rightmost empty space of the eyrie track. **R7.6.2** Draw
  one plus one per uncovered draw bonus; discard down to five.
- **R7.7 Disgrace.** **R7.7.1** Lose a point per Bird card on the Edict (Stewards included).
  **R7.7.2** Discard every Edict card but the Stewards. **R7.7.3** Turn the current lord face
  down, choose a new one from those face up, and tuck the Stewards where it says. **I** If none
  are face up, turn them all face up first. **R7.7.4** Day ends; Dusk begins.
- **R7.8 Lords.** **R7.8.1 Architect:** Stewards on Recruit and Move; ignores Scorn for coin.
  **R7.8.2 Orator:** Recruit and Battle; each Recruit places **two** warriors. **R7.8.3
  Marshal:** Move and Battle; as attacker deals one extra hit. **R7.8.4 Tyrant:** Move and Build;
  removing at least one enemy building or token in a battle scores one extra point.

## R8 Woodland Alliance (hedgehogs; reference faction "A")
- **R8.1** They spread unrest, which scores, using supporters; supporters also fuel uprisings that
  set up dens, which train captains.
- **R8.2.1 Crafting:** in Day, by activating **unrest** tokens.
- **R8.2.2 Hedge fighting.** As defender the Alliance deals the **higher** roll and the attacker the
  lower.
- **R8.2.3 Supporters.** Cards in the Alliance's face-down supporters pile. They are spent only for
  their suit, don't count toward the hand limit, and only the Alliance may look at them.
  **I** With no den on the board the pile holds at most five; a supporter that doesn't fit is
  discarded. With a den out it holds any number.
- **R8.2.4 Losing a den.** When a den is removed, discard every supporter matching its glade
  (Bird included) and remove half the captains, rounded up. If no den remains and more than five
  supporters do, discard down to five.
- **R8.2.5 Unrest.** Ten tokens. **I** At most one per glade. **II** A glade with one is
  *restless*; without, *calm*.
- **R8.2.6 Outcry.** Whenever another player removes an unrest token, or moves warriors into a
  restless glade, they must add a card matching that glade from their hand to the supporters (Bird
  matches). With no matching card (and no Bird) they show their hand to the Alliance, and the Alliance
  draws a card from the deck into the supporters. *Placing* pieces there is no outcry; the
  Vagabond's pawn is not a warrior, so his moves cause none; Alliance warriors he moves along as
  allies cause none either. Another allied faction's warriors he moves are moved by force (R1.5),
  so their owner suffers the outcry.
- **R8.3 Setup.** **R8.3.1** 10 warriors. **R8.3.2** 3 dens (one per suit) on the board's den box.
  **R8.3.3** 10 unrest on the unrest track. **R8.3.4** Draw three cards face down into the
  supporters.
- **R8.3.5 Unrest track** (by the token placed, 1st…10th): supporters it costs 1, 1, 1, 2, 2, 2,
  3, 3, 3, 3; points it scores 0, 1, 1, 1, 2, 2, 3, 4, 4, 4. **Den box:** each den placed on the
  board uncovers a draw bonus (R8.6.2).
- **R8.4 Dawn.** **R8.4.1 Uprising** (any number of times): **I** a restless glade with no den,
  whose suit matches a den still in the den box; **II** spend two supporters of that suit; **III**
  remove every enemy piece there (scoring R3.2.1), place the den, place warriors equal to the
  restless glades of the den's suit, and one warrior as a captain. **R8.4.2 Stir unrest** (any
  number of times): **I** a calm glade adjacent to a restless one (any glade if none is restless);
  **II** spend supporters of its suit, as many as the track shows; **a Crackdown:** one more if
  another player has three or more warriors there; **III** place the token and score the space it
  uncovers.
- **R8.5 Day** (any order and number): **R8.5.1** Craft with unrest. **R8.5.2 Rally:** add a card
  from hand to the supporters. **R8.5.3 Drill:** spend a card matching a den's glade to make a
  warrior a captain.
- **R8.6 Dusk.** **R8.6.1 Night raids**, up to the number of captains, any order: **I** a move;
  **II** a battle; **III** recruit a warrior in a glade with a den; **IV Organise:** remove a
  Alliance warrior from a calm glade to put unrest there, scoring the space uncovered. **R8.6.2**
  Draw one plus one per uncovered draw bonus; discard down to five.

## R9 The Vagabond (an otter; reference faction "V")
- **R9.1** Scores by befriending factions, by fighting those hostile to him, and by quests; acts
  by exhausting items.
- **R9.2.1 Crafting:** exhaust a hammer per cost icon; the pawn is a crafting piece that ignores
  the once-per-turn limit; his glade must match every icon. A crafted item goes face up straight
  into his pack.
- **R9.2.2 Lone vagabond.** The pawn is not a warrior (rules nothing, blocks no rule) and can't be
  removed. **I** An enemy effect that removes *all* enemy pieces in his glade (an uprising, a
  Wrath card) damages three of his items instead.
- **R9.2.3 Nimble.** He moves regardless of rule.
- **R9.2.4 Defenceless** as defender if he has no undamaged sword.
- **R9.2.5 Items** are face up (ready) or face down (exhausted); exhausting a ready, undamaged item
  turns it face down. **I** Kettles, coins and bags face up in the pack go to their tracks (three
  spaces each); turned face down they return to the pack. **II** Boots, swords, crossbows, hammers
  and torches go into the pack.
- **R9.2.6** His rolled-hit cap is his undamaged swords (face up or down).
- **R9.2.7 Taking hits:** each hit damages one undamaged item (to the damaged box); with none left,
  further hits are ignored.
- **R9.2.8 Coalitions.** He can't win by dominance; with four or more players he may activate a
  dominance card to join the player with the fewest points (fewer than everyone but him; he picks
  among ties; not someone already in a coalition). He scores no more; if they win, he wins too.
- **R9.2.9 Relationships** with each other faction: Wary → Friendly I → Friendly II → **Allied**,
  or **Hostile**. **I** Aid a non-hostile faction, within one turn, the number of times between its
  space and the next (1, 2, 3) to move it one space right and score the new space (1, 2, 2). **II
  Allied:** **a** each Aid to them scores 2; **b** moving, he may take warriors of one allied
  faction with him; **c** attacking, he may treat one allied faction's warriors in the glade as
  his own (cap = their warriors + his undamaged swords; not against that same faction); **d** he
  may take hits on those warriors, but if he removes more of theirs than he damages items in that
  battle, they turn Hostile after it. **III Hostile:** removing a warrior of a non-hostile faction
  makes it Hostile; then, in a battle on his turn, **a Infamy:** one extra point per piece of a
  Hostile faction removed in battle on his turn, except the one that made it hostile; **b** moving
  (even forced) into a glade with warriors of a Hostile faction costs an extra boots. **c** Aid
  never takes a marker out of Hostile, but he may still Aid hostile factions for items. **d** A
  coalition with a Hostile faction moves its marker to Wary.
- **R9.2.10 Forest moves.** His Slink (R9.4.2) moves into and out of forests; other moves only
  out of a forest into an adjacent glade.
- **R9.3 Setup.** **R9.3.1** Choose a character (R9.8). **R9.3.2** The pawn in any forest.
  **R9.3.3** Shuffle the quests, deal three face up. **R9.3.4** Under the four ruins, one each of a
  bag, boots, hammer and sword, in a random order nobody sees. **R9.3.5** Take the character's
  starting items face up (kettles, coins, bags to tracks). **R9.3.6** Every other faction's marker
  starts on Wary.
- **R9.4 Dawn.** **R9.4.1 Refresh:** turn two exhausted items face up per face-up kettle on its
  track (not counting kettles turned up now), then three more. **R9.4.2 Slink:** may move to an
  adjacent glade or forest without boots, even into a hostile glade.
- **R9.5 Day** (exhaust items, any order and number; a track item exhausted goes to the pack):
  **R9.5.1 Move:** a boots (plus another into a hostile glade); not into a forest. **R9.5.2
  Battle:** a sword. **R9.5.3 Explore:** a torch; take the item under a ruin in your glade, reveal
  it, take it face up; score 1; an empty ruin is removed. **R9.5.4 Aid:** any item; give a card
  matching your glade to a player with pieces there (even Hostile); you may take an item from their
  Crafted Items box. **R9.5.5 Quest:** a quest of your glade's suit; exhaust its two items; keep it
  as completed; then either score 1 per completed quest of that suit (this one included) or draw
  two; then deal a new quest. **R9.5.6 Strike:** a crossbow; remove an enemy warrior in your glade,
  or, if that enemy has none there, another of its pieces. **R9.5.7 Repair:** a hammer; move a
  damaged item back to the pack, same side up. **R9.5.8 Craft** (R9.2.1). **R9.5.9 Special:** the
  character's action.
- **R9.6 Dusk.** **R9.6.1 Rest:** in a forest, repair every damaged item, face up. **R9.6.2** Draw
  one plus one per face-up coins on its track. **R9.6.3** Discard down to five. **R9.6.4** Item
  limit: six plus two per face-up bag on its track; remove extra items from the pack and damaged
  box for good.
- **R9.8 Characters.** **R9.8.1 Pickpocket:** boots, torch, kettle, sword; *Lift:* a torch to
  take a random card from a player with pieces in your glade. **R9.8.2 Mender:** boots, torch, bag,
  hammer; *Odd jobs:* a torch to take a card matching your glade (or a Bird card) from the discard
  pile. **R9.8.3 Warden:** boots, torch, crossbow, sword; *Lie low:* a torch to repair three items,
  then Day ends at once.

## R10 The shared deck (54) and quests
Kinds: **item** (immediate: take the item, score the points, discard), **persistent**, **wrath**
(immediate: remove every enemy piece in glades of that suit, then discard), **ambush**,
**dominance**. Cost `?` = any suit. Copies in brackets.

| Suit | Card | Cost | Kind and effect |
|---|---|---|---|
| Bird | Bird Ambush (2) | — | ambush, any glade |
| Bird | Bark Armour (2) | Fox | in battle, discard to ignore all rolled hits you take |
| Bird | Blade Pedlar | Fox Fox | sword, 2 |
| Bird | Feather Satchel | Mouse | bag, 1 |
| Bird | No Quarter (2) | Fox Fox | as attacker, may deal an extra hit; the defender scores 1 |
| Bird | Night Bow | Fox | crossbow, 1 |
| Bird | Bird Dominion | — | dominance: two opposite corners |
| Bird | Grand Claim | ? ? ? ? | in Dawn, discard to score 1 per glade you rule |
| Bird | Tunnellers (2) | Mouse | as defender, discard to deal an extra hit |
| Bird | Night Runners | Rabbit | boots, 1 |
| Rabbit | Rabbit Ambush | — | ambush, Rabbit glade |
| Rabbit | Long Walk | Rabbit | boots, 1 |
| Rabbit | Harvest Fair | Rabbit Rabbit | coins, 3 |
| Rabbit | Rabbit Exchange (2) | Rabbit Rabbit | at start of Dawn, may draw a card; then an enemy you choose draws one |
| Rabbit | Bootmaker (2) | Rabbit Rabbit | at start of Dusk, may take a move |
| Rabbit | War Burrow (2) | Rabbit Rabbit | at start of Day, may start a battle |
| Rabbit | Rabbit Dominion | — | dominance: three Rabbit glades |
| Rabbit | Wrath of the Rabbit | Rabbit ×3 | wrath, Rabbit |
| Rabbit | Rabbit Kettle | Mouse | kettle, 2 |
| Rabbit | Hidden Pack | Mouse | bag, 1 |
| Fox | Fox Ambush | — | ambush, Fox glade |
| Fox | Smithy | Fox | hammer, 2 |
| Fox | Fox Dominion | — | dominance: three Fox glades |
| Fox | Wrath of the Fox | Fox ×3 | wrath, Fox |
| Fox | Fox Steel | Fox Fox | sword, 2 |
| Fox | Patched Rucksack | Mouse | bag, 1 |
| Fox | Toll Bridge | Rabbit Rabbit | coins, 3 |
| Fox | Fox Kettle | Mouse | kettle, 2 |
| Fox | Highway Robbery (2) | Mouse ×3 | once in Dawn, may take a random card from an enemy; they score 1 |
| Fox | Tithe Reeve (3) | Rabbit Fox Mouse | once in Day, may remove one of your warriors from the board to draw a card |
| Fox | Walking Boots | Rabbit | boots, 1 |
| Mouse | Mouse Ambush | — | ambush, Mouse glade |
| Mouse | Eavesdroppers (2) | Mouse | once in Day, may look at another player's hand |
| Mouse | Mouse Bow | Fox | crossbow, 1 |
| Mouse | Mouse Dominion | — | dominance: three Mouse glades |
| Mouse | Wrath of the Mouse | Mouse ×3 | wrath, Mouse |
| Mouse | Strongbox | Rabbit Rabbit | coins, 3 |
| Mouse | Seed Sack | Mouse | bag, 1 |
| Mouse | Mouse Kettle | Mouse | kettle, 2 |
| Mouse | Pathfinders (2) | Mouse Mouse | as attacker, you are not affected by ambush cards |
| Mouse | Mouse Blade | Fox Fox | sword, 2 |
| Mouse | Trail Boots | Rabbit | boots, 1 |

Per suit: Bird 14, Rabbit 13, Fox 14, Mouse 13.

**Quests** (15, five per suit; two items each). Rabbit: Deliver a Letter (kettle, boots), Drive
off Brigands (sword, sword), Face down a Boar (torch, crossbow), Rally the Village (torch,
kettle), Night Watch (torch, sword). Fox: Deliver a Letter (kettle, boots), Collect Alms
(kettle, coins), Rally the Village (torch, kettle), Haul Supplies (boots, bag), Mend a Barn
(torch, hammer). Mouse: Guide a Caravan (boots, boots), Drive off Brigands (sword, sword), Face
down a Boar (torch, crossbow), Night Watch (torch, sword), Haul Supplies (boots, bag).

## R11 Boards
- **R11.1 Standard board** (`src/map.rs`, `STANDARD`): twelve glades, four of each suit, fixed.
  Its positions and seventeen paths follow the board picture (top-left, top-right, bottom-left and
  bottom-right are the corners, two pairs diagonally opposite); it has no river. Its 22 building
  slots and four ruins (in the clearings the board photo shows) follow the photo.
- **R11.2 Frost board** (`FROST`, the winter map): its positions, routes, river and ruins follow
  the winter board picture (river-side clearings merged in pairs, ruins at the two middle river
  clearings and two bottom-middle clearings); suits are dealt at random (R5.3.1); its river
  **divides forests** as paths do.

## R12 This table
- **R12.1 Hidden cards.** Hands and supporters are encrypted; a card is shown only to whom a rule
  says. A card given in secret (an outcry card, an Aid card) carries the giver's claim that it
  matches the glade; a player who says "no matching card" claims it of every card they then hold.
  Whenever such a card is later shown, the claim is checked; at the end of the game every hidden
  card is shown and checked. A broken claim ends the game: that player forfeits and ranks last.
- **R12.2 Choices.** Where a rule leaves an order to a player (hits, triggered effects, Edict
  cards) the table asks that player. Every wait names the player it waits on, so a stalled table
  can always vote them out.
- **R12.3 Standings.** The winner (and their coalition partner) rank first; everyone else by points.
- **R12.4 What a removal sets off** (R1.1.3, R4.3.6): a lost den is dealt with first (R8.2.4).
  Between mending (R6.2.3) and an outcry (R8.2.6), on the Alliance's turn the outcry comes first;
  otherwise the mend, which the Marquise may pass up.
- **R12.5 Uprising slot.** An uprising needs a glade where the den will have a slot once the
  enemy's buildings are gone (R2.2.3).
- **R12.6 The Vagabond.** Where the reference leaves room: **I** Refresh may turn up damaged
  items; damage doesn't change which side is up. **II** Slink and Bootmaker's walk are moves, so
  allies may come along from glade to glade; Bootmaker's walk costs no boots and War Burrow's
  battle no sword, but hostile ground still costs a boots. **III** Allied warriors made to walk
  move as their own faction (R1.5.5), which owes any outcry. **IV** Every hit allies don't take
  damages an item while one is left; with none left, allies may still take hits or the rest are
  ignored.
