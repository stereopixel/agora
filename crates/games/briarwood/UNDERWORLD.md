# Briarwood: the Underworld Expansion

Uses `RULES.md` and `RIVERFOLK.md` except where noted. Numbers follow the Law of Root (Oct 2025): UW10 is its §12
(Underground Duchy), UW11 its §13 (Corvid Conspiracy), UW12 its Appendix M (Lake and Mountain maps), `Config.underworld` turns it all on.

## UW0 Table

- **UW0.1** Two more factions, in setup order after the Company: the Corvid Conspiracy, the Underground Duchy;
  then the Vagabonds (RV0.4). Reach (Law 5.2): Duchy 8, Corvids 3. With both expansions there are nine factions but a table seats at most eight (`agora_core::MAX_SEATS`, a `u8` seat set), so one is always absent.
- **UW0.2** Clearing suits on the Lake and Mountain boards are dealt like the Winter board's (R5.3.1).
- **UW0.3** The Burrow (UW10.2) is a clearing outside the map, kept as glade `board.glades.len()`; it exists only
  with `underworld`. It has no suit and no slots. Nobody but the Duchy may place or move pieces into it.

- **UW0.4** *Ruling:* the Riverfolk Company needs a river (RV11.3.2). The Lake's links count as rivers (they are drawn as
  such, UW12.1), the Mountain has none, so the Company is not among the factions on the Mountain. With both
  expansions there it is eight factions, and with the Mechanical Marquise one fewer.

## UW10 Underground Duchy

- **UW10.1** 20 warriors, 3 citadels and 3 markets on the Buildings tracks, 3 tunnels, 9 minister cards face up
  in the Unswayed Ministers pile, 9 crowns on the VP spaces (three each of squire +1, noble +2, lord +3).
- **UW10.2** Crafting: in Evening, by activating citadels and markets (each is a crafting piece of its clearing's suit).
  The Burrow is adjacent to every clearing with a tunnel; the Duchy always rules it.
- **UW10.2.3 Price of Failure** Whenever any number of Duchy buildings are removed (one removal, however many),
  the swayed minister of highest rank (lord, then noble, then squire; the Duchy picks among equals, here the first
  swayed) goes back to Unswayed, its crown leaves the game, and the Duchy discards a random card.
- **UW10.2.4 Tunnels** Placing one with all three out first removes any tunnel from the map.
- **UW10.3 Setup** In a corner that is no other player's start and, if possible, diagonally opposite one: 2 warriors
  and a tunnel; 2 warriors in each adjacent clearing (not the Burrow).
- **UW10.4 Birdsong** Place one warrior in the Burrow, plus one per warrior icon showing. *Ruling:* the citadel
  track's spaces show 1, 2 and 2 icons (read off the board); a space shows its icon once its citadel is on the map.
- **UW10.5 Daylight**, three steps in order. (1) Assembly: up to two of: Build (reveal a card to place a citadel or
  market in a matching clearing you rule), Recruit (one warrior in the Burrow), Move, Battle, Dig (spend a card for
  a tunnel in a matching clearing without one, then move up to four warriors, at least one, from the Burrow
  there). (2) Parliament: the action of each swayed minister once, in any order: Foremole (reveal any card: a
  citadel or market in any clearing you rule), Captain (battle), Marshal (move), Brigadier (up to two moves or two
  battles), Banker (spend cards of one suit: that many VP), Mayor (the action of a swayed noble or squire),
  Duchess of Mud (2 VP if all three tunnels are on the map), Baron of Dirt (1 VP per market), Earl of Stone (1 VP per
  citadel). Squires are Foremole, Captain, Marshal; nobles Brigadier, Banker, Mayor; lords the last three.
  (3) Sway, once per turn: pick an unswayed minister whose rank has a crown left, reveal 2 (squire), 3 (noble) or
  4 (lord) cards, each needing its own clearing with a Duchy piece of the card's suit (a bird card counts for any),
  place the crown and score its rank's VP.
- **UW10.6 Evening** Discard revealed bird cards, return the other revealed cards; craft; draw one plus one per
  market on the map; discard to five.

## UW11 Corvid Conspiracy

- **UW11.1** 15 warriors; 8 plot tokens, two each of bomb, snare, extortion and raid. A plot's type is known to the
  Corvids only; it is a card slot dealt privately to the Corvid seat, and turning it face up shows it.
- **UW11.2** Crafting in Birdsong by activating plot tokens (face up or down). One plot token per clearing.
  Nimble: the Corvids move regardless of who rules the ends. Embedded Agents: as defender with a face-down plot in
  the clearing, deal an extra hit.
- **UW11.2.4 Exposure** Any time on their own turn, an enemy with faction pieces in a clearing with a face-down
  plot may show a card matching that clearing and guess its type. Wrong: the Corvids say no and take the card.
  Right: the plot is removed and the enemy scores 1 VP (a raid removed this way places no warriors). Not once the
  Corvids' last step has begun. *Ruling:* "matching" follows R2.1.2 (a bird matches any clearing); the Corvid's
  answer is proved by the table (`Match`) without showing the plot unless it was guessed.
- **UW11.3 Setup** One warrior in any clearing of each suit.
- **UW11.4 Birdsong** (1) Craft with plots. (2) Flip plots face up in clearings with Corvid warriors, any number
  of times; each flip scores 1 VP per face-up plot on the map (the new one included) and then resolves bomb or
  extortion. (3) Recruit, once: spend a card to place one warrior in each matching clearing (a bird: pick a suit).
- **UW11.5 Daylight** Up to three actions: Move; Plot (remove a Corvid warrior, plus one more per plot placed this
  turn, from a clearing with no plot, to place a face-down plot there); Battle; Trick (swap two plots on the map,
  both face up or both face down).
- **UW11.6 Evening** Exert (instead of drawing: one more Daylight action, taken now), then draw one plus one per
  face-up extortion on the map; discard to five.
- **UW11.7 Plots** Bomb: when flipped, remove every enemy piece in its clearing, then the bomb. Snare: face up,
  enemy pieces can't be placed in or moved from its clearing. Extortion: when flipped, take a random card from each
  enemy with pieces there. Raid: when removed (face up or down), one warrior in each adjacent clearing.

## UW12 Maps (Law numbers less one are the glade indices)

- **UW12.1 Lake** 17 paths; glades 10, 11, 12 and 1 (Law numbers) touch the lake. The lake links every pair of
  coastal clearings like a river and divides forests; coastal forests are adjacent to the next coastal forest round
  the shore (M.3.4). The Ferry starts in the corner that is coastal (1); once a turn a move from the Ferry's clearing
  may go to any other coastal clearing, ignoring paths; the origin or the destination must still be ruled, even by
  Swimmers (M.3.5). The Ferry goes with the pieces and the moving player draws a card (the draw is owed and paid
  by the next `advance`).
- **UW12.2 Mountain** 15 open paths and 6 closed ones (5–2, 5–9, 8–9, 12–11, 11–6, 7–3 in Law numbers); closed
  paths link nothing but still divide forests. Once per Daylight a player with a faction piece in either clearing
  may spend a card to remove a closed path for good and score 1 VP (M.4.3). The Pass is clearing 10 (the Tower): at
  the end of a player's Evening that player scores 1 VP if they rule it (M.4.4).
- **UW12.3 Rulings** Slots and ruins counted off the board art: Lake 22 slots, ruins in the four three-slot
  clearings; Mountain 23 slots, ruins in 9, 10, 11 and 1 (the fourth is the least certain).
