//! The shared deck, the quests and the ruin items (R10). Each distinct card face has one
//! [`CardId`]; copies share it. Shared-deck faces are `0..DECK_FACES`, quests start at
//! [`QUEST_BASE`], ruin items at [`RUIN_BASE`].

use agora_core::CardId;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Suit {
    /// Wild (R2.1.1); cards only.
    Bird,
    Fox,
    Rabbit,
    Mouse,
}

pub const GLADE_SUITS: [Suit; 3] = [Suit::Fox, Suit::Rabbit, Suit::Mouse];

impl Suit {
    /// A card of this suit may be used where `want` is asked (R2.1.1: Bird is wild; asked for
    /// Bird, only Bird will do).
    pub fn serves(self, want: Suit) -> bool {
        self == want || self == Suit::Bird
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Item {
    Boots,
    Sword,
    Crossbow,
    Hammer,
    Kettle,
    Coins,
    Bag,
    Torch,
}

pub const ITEMS: [Item; 8] = [
    Item::Boots,
    Item::Sword,
    Item::Crossbow,
    Item::Hammer,
    Item::Kettle,
    Item::Coins,
    Item::Bag,
    Item::Torch,
];

impl Item {
    /// Kettles, coins and bags sit on tracks while face up (R9.2.5).
    pub fn tracked(self) -> bool {
        matches!(self, Item::Kettle | Item::Coins | Item::Bag)
    }
}

/// R5.1.5: the item supply printed on the board.
pub const ITEM_SUPPLY: [(Item, u8); 7] = [
    (Item::Boots, 2),
    (Item::Bag, 2),
    (Item::Crossbow, 1),
    (Item::Hammer, 1),
    (Item::Sword, 2),
    (Item::Kettle, 2),
    (Item::Coins, 2),
];

/// One icon of a crafting cost (R4.1.1).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Cost {
    Suit(Suit),
    Any,
}

/// Persistent card effects (R10).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Effect {
    /// In battle, discard to ignore all rolled hits you take.
    BarkArmour,
    /// As attacker, may deal an extra hit; the defender scores 1.
    NoQuarter,
    /// In Dawn, discard to score 1 per glade you rule.
    GrandClaim,
    /// As defender, discard to deal an extra hit.
    Tunnellers,
    /// At start of Dawn, may draw; then an enemy you choose draws.
    RabbitExchange,
    /// At start of Dusk, may take a move.
    Bootmaker,
    /// At start of Day, may start a battle.
    WarBurrow,
    /// Once in Dawn, may take a random card from an enemy; they score 1.
    HighwayRobbery,
    /// Once in Day, may remove one of your warriors to draw a card.
    TitheReeve,
    /// Once in Day, may look at another player's hand.
    Eavesdroppers,
    /// As attacker, not affected by ambush cards.
    Pathfinders,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Kind {
    Item {
        item: Item,
        points: u8,
    },
    Persistent {
        effect: Effect,
    },
    /// Remove every enemy piece in glades of the card's suit, then discard.
    Wrath,
    Ambush,
    Dominance,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CardDef {
    pub id: u16,
    pub name: &'static str,
    pub suit: Suit,
    pub cost: &'static [Cost],
    pub kind: Kind,
    pub copies: u8,
}

impl CardDef {
    pub fn craftable(&self) -> bool {
        !matches!(self.kind, Kind::Ambush | Kind::Dominance)
    }
}

use Cost::{Any, Suit as S};
use Suit::{Bird as B, Fox as F, Mouse as M, Rabbit as R};

const fn item(
    id: u16,
    name: &'static str,
    suit: Suit,
    cost: &'static [Cost],
    item: Item,
    points: u8,
) -> CardDef {
    CardDef { id, name, suit, cost, kind: Kind::Item { item, points }, copies: 1 }
}
const fn pers(
    id: u16,
    name: &'static str,
    suit: Suit,
    cost: &'static [Cost],
    effect: Effect,
    copies: u8,
) -> CardDef {
    CardDef { id, name, suit, cost, kind: Kind::Persistent { effect }, copies }
}
const fn plain(
    id: u16,
    name: &'static str,
    suit: Suit,
    cost: &'static [Cost],
    kind: Kind,
    copies: u8,
) -> CardDef {
    CardDef { id, name, suit, cost, kind, copies }
}

/// R10: the 54-card shared deck, one entry per distinct face.
pub const CARDS: [CardDef; 42] = [
    plain(0, "Bird Ambush", B, &[], Kind::Ambush, 2),
    pers(1, "Bark Armour", B, &[S(F)], Effect::BarkArmour, 2),
    item(2, "Blade Pedlar", B, &[S(F), S(F)], Item::Sword, 2),
    item(3, "Feather Satchel", B, &[S(M)], Item::Bag, 1),
    pers(4, "No Quarter", B, &[S(F), S(F)], Effect::NoQuarter, 2),
    item(5, "Night Bow", B, &[S(F)], Item::Crossbow, 1),
    plain(6, "Bird Dominion", B, &[], Kind::Dominance, 1),
    pers(7, "Grand Claim", B, &[Any, Any, Any, Any], Effect::GrandClaim, 1),
    pers(8, "Tunnellers", B, &[S(M)], Effect::Tunnellers, 2),
    item(9, "Night Runners", B, &[S(R)], Item::Boots, 1),
    plain(10, "Rabbit Ambush", R, &[], Kind::Ambush, 1),
    item(11, "Long Walk", R, &[S(R)], Item::Boots, 1),
    item(12, "Harvest Fair", R, &[S(R), S(R)], Item::Coins, 3),
    pers(13, "Rabbit Exchange", R, &[S(R), S(R)], Effect::RabbitExchange, 2),
    pers(14, "Bootmaker", R, &[S(R), S(R)], Effect::Bootmaker, 2),
    pers(15, "War Burrow", R, &[S(R), S(R)], Effect::WarBurrow, 2),
    plain(16, "Rabbit Dominion", R, &[], Kind::Dominance, 1),
    plain(17, "Wrath of the Rabbit", R, &[S(R), S(R), S(R)], Kind::Wrath, 1),
    item(18, "Rabbit Kettle", R, &[S(M)], Item::Kettle, 2),
    item(19, "Hidden Pack", R, &[S(M)], Item::Bag, 1),
    plain(20, "Fox Ambush", F, &[], Kind::Ambush, 1),
    item(21, "Smithy", F, &[S(F)], Item::Hammer, 2),
    plain(22, "Fox Dominion", F, &[], Kind::Dominance, 1),
    plain(23, "Wrath of the Fox", F, &[S(F), S(F), S(F)], Kind::Wrath, 1),
    item(24, "Fox Steel", F, &[S(F), S(F)], Item::Sword, 2),
    item(25, "Patched Rucksack", F, &[S(M)], Item::Bag, 1),
    item(26, "Toll Bridge", F, &[S(R), S(R)], Item::Coins, 3),
    item(27, "Fox Kettle", F, &[S(M)], Item::Kettle, 2),
    pers(28, "Highway Robbery", F, &[S(M), S(M), S(M)], Effect::HighwayRobbery, 2),
    pers(29, "Tithe Reeve", F, &[S(R), S(F), S(M)], Effect::TitheReeve, 3),
    item(30, "Walking Boots", F, &[S(R)], Item::Boots, 1),
    plain(31, "Mouse Ambush", M, &[], Kind::Ambush, 1),
    pers(32, "Eavesdroppers", M, &[S(M)], Effect::Eavesdroppers, 2),
    item(33, "Mouse Bow", M, &[S(F)], Item::Crossbow, 1),
    plain(34, "Mouse Dominion", M, &[], Kind::Dominance, 1),
    plain(35, "Wrath of the Mouse", M, &[S(M), S(M), S(M)], Kind::Wrath, 1),
    item(36, "Strongbox", M, &[S(R), S(R)], Item::Coins, 3),
    item(37, "Seed Sack", M, &[S(M)], Item::Bag, 1),
    item(38, "Mouse Kettle", M, &[S(M)], Item::Kettle, 2),
    pers(39, "Pathfinders", M, &[S(M), S(M)], Effect::Pathfinders, 2),
    item(40, "Mouse Blade", M, &[S(F), S(F)], Item::Sword, 2),
    item(41, "Trail Boots", M, &[S(R)], Item::Boots, 1),
];

pub const DECK_FACES: u16 = CARDS.len() as u16;

pub fn card(id: CardId) -> Option<&'static CardDef> {
    CARDS.get(id.0 as usize)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QuestDef {
    pub id: u16,
    pub name: &'static str,
    pub suit: Suit,
    pub items: [Item; 2],
}

pub const QUEST_BASE: u16 = 64;

const fn quest(n: u16, name: &'static str, suit: Suit, a: Item, b: Item) -> QuestDef {
    QuestDef { id: QUEST_BASE + n, name, suit, items: [a, b] }
}

use Item::{Bag, Boots, Coins, Crossbow, Hammer, Kettle, Sword, Torch};

/// R10: fifteen quests, five per suit.
pub const QUESTS: [QuestDef; 15] = [
    quest(0, "Deliver a Letter", R, Kettle, Boots),
    quest(1, "Drive off Brigands", R, Sword, Sword),
    quest(2, "Face down a Boar", R, Torch, Crossbow),
    quest(3, "Rally the Village", R, Torch, Kettle),
    quest(4, "Night Watch", R, Torch, Sword),
    quest(5, "Deliver a Letter", F, Kettle, Boots),
    quest(6, "Collect Alms", F, Kettle, Coins),
    quest(7, "Rally the Village", F, Torch, Kettle),
    quest(8, "Haul Supplies", F, Boots, Bag),
    quest(9, "Mend a Barn", F, Torch, Hammer),
    quest(10, "Guide a Caravan", M, Boots, Boots),
    quest(11, "Drive off Brigands", M, Sword, Sword),
    quest(12, "Face down a Boar", M, Torch, Crossbow),
    quest(13, "Night Watch", M, Torch, Sword),
    quest(14, "Haul Supplies", M, Boots, Bag),
];

pub fn quest_def(id: CardId) -> Option<&'static QuestDef> {
    id.0.checked_sub(QUEST_BASE).and_then(|i| QUESTS.get(i as usize))
}

pub const RUIN_BASE: u16 = 96;

/// R9.3.4: the items hidden under the ruins.
pub const RUIN_ITEMS: [Item; 8] = [Bag, Boots, Hammer, Sword, Bag, Boots, Hammer, Sword];

/// Ruin items in the deck: one set, or both with the Riverfolk Expansion (RV9.7.1).
pub fn ruin_count(riverfolk: bool) -> usize {
    if riverfolk { 8 } else { 4 }
}

pub fn ruin_item(id: CardId) -> Option<Item> {
    id.0.checked_sub(RUIN_BASE).and_then(|i| RUIN_ITEMS.get(i as usize)).copied()
}

/// The shared deck's faces in slot order, copies expanded; with two players, no dominance cards
/// (R5.1.3).
pub fn shared_deck(seats: u8) -> Vec<CardId> {
    deck_for(seats, false, false)
}

/// The shared deck of a table. With the Mechanical Marquise the four dominance cards are the
/// spy cards, at any number of seats; alone against it, the Favor (wrath) cards are removed.
pub fn deck_for(seats: u8, mech: bool, solo: bool) -> Vec<CardId> {
    CARDS
        .iter()
        .filter(|c| seats > 2 || mech || c.kind != Kind::Dominance)
        .filter(|c| !(solo && c.kind == Kind::Wrath))
        .flat_map(|c| std::iter::repeat_n(CardId(c.id), c.copies as usize))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deck_is_fifty_four() {
        // R10: per suit Bird 14, Rabbit 13, Fox 14, Mouse 13; 5 ambushes, 4 dominance.
        let deck = shared_deck(4);
        assert_eq!(deck.len(), 54);
        let count = |f: &dyn Fn(&CardDef) -> bool| -> usize {
            deck.iter().filter(|&&c| card(c).is_some_and(f)).count()
        };
        assert_eq!(count(&|c| c.suit == Suit::Bird), 14);
        assert_eq!(count(&|c| c.suit == Suit::Rabbit), 13);
        assert_eq!(count(&|c| c.suit == Suit::Fox), 14);
        assert_eq!(count(&|c| c.suit == Suit::Mouse), 13);
        assert_eq!(count(&|c| c.kind == Kind::Ambush), 5);
        assert_eq!(count(&|c| c.kind == Kind::Dominance), 4);
        assert_eq!(shared_deck(2).len(), 50);
        for (i, c) in CARDS.iter().enumerate() {
            assert_eq!(c.id as usize, i);
            assert_eq!(c.craftable(), !c.cost.is_empty(), "{}", c.name);
        }
    }

    #[test]
    fn quests_five_per_suit() {
        for s in GLADE_SUITS {
            assert_eq!(QUESTS.iter().filter(|q| q.suit == s).count(), 5);
        }
        for (i, q) in QUESTS.iter().enumerate() {
            assert_eq!(quest_def(CardId(q.id)), Some(&QUESTS[i]));
        }
    }
}
