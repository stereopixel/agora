//! The components: card faces and the data tables the rules read (`RULES.md` "Data").
//!
//! Slot layout of [`deck`] (a game's `deck()` order): the Tavern cards, the Guests, the Nobles,
//! then each seat's Regulars. `Taproom::setup` assigns slots to zones by these ranges; it never
//! reads a face it hasn't been shown.
//!
//! The web reads these tables from `web/src/lib/games/taproom/rules.json`, written by
//! `UPDATE_RULES=1 cargo test -p game_taproom` (never retyped there).

use agora_core::CardId;
use serde::{Deserialize, Serialize};

/// The five Tavern card types (T5.1).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Barback,
    Dishwasher,
    Server,
    Table,
    Brewer,
}

impl Kind {
    pub const ALL: [Kind; 5] =
        [Kind::Barback, Kind::Dishwasher, Kind::Server, Kind::Table, Kind::Brewer];

    pub fn idx(self) -> usize {
        self as usize
    }

    pub fn from_idx(i: usize) -> Option<Kind> {
        Self::ALL.get(i).copied()
    }

    /// Thalers to buy one (T5.1).
    pub fn cost(self) -> u8 {
        [2, 3, 4, 5, 6][self.idx()]
    }

    /// Victory points on the card.
    pub fn vp(self) -> u8 {
        [0, 1, 1, 2, 2][self.idx()]
    }

    pub fn face(self) -> CardId {
        CardId(self as u16)
    }

    pub fn of_face(id: CardId) -> Option<Kind> {
        Self::from_idx(id.0 as usize).filter(|_| id.0 < 5)
    }
}

pub const NOBLE: CardId = CardId(5);
pub const REGULAR_1: CardId = CardId(6);
pub const REGULAR_2: CardId = CardId(7);
pub const GUEST_BASE: u16 = 8;

/// Copies of each Tavern card type (T1.4).
pub const TAVERN_COPIES: usize = 16;
pub const NOBLE_COPIES: usize = 61;
/// Regulars per seat: four "2" and three "1" (T1.3).
pub const REGULARS_2: usize = 4;
pub const REGULARS_1: usize = 3;

/// What a Guest card gives the moment it is recruited, or a Monastery space gives when passed
/// (T10).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Bonus {
    None,
    Card { kind: Kind },
    Thalers { n: u8 },
    Monk { n: u8 },
    ServiceDenied,
    Noble,
}

#[derive(Clone, Copy, Debug)]
pub struct GuestDef {
    /// Beer to recruit.
    pub cost: u8,
    pub vp: u8,
    pub bonus: Bonus,
    /// The die value its table takes, and the Thalers serving it pays.
    pub die: u8,
    pub pay: u8,
    /// UNVERIFIED (`RULES.md`): copies of this face in the box.
    pub copies: u8,
}

const fn g(cost: u8, vp: u8, bonus: Bonus, die: u8, copies: u8) -> GuestDef {
    GuestDef { cost, vp, bonus, die, pay: die, copies }
}

use Bonus::{Card, Monk, Noble as Nob, None as No, ServiceDenied as Sd, Thalers as Th};

/// The 21 Guest faces of Module 1, cheapest first. Face id = `GUEST_BASE` + index.
pub const GUESTS: [GuestDef; 21] = [
    g(3, 1, No, 3, 8),
    g(4, 3, Monk { n: 1 }, 3, 2),
    g(4, 2, Card { kind: Kind::Barback }, 3, 2),
    g(4, 2, No, 4, 3),
    g(5, 2, Card { kind: Kind::Dishwasher }, 3, 2),
    g(5, 1, Monk { n: 2 }, 4, 2),
    g(5, 3, Card { kind: Kind::Barback }, 4, 2),
    g(5, 3, No, 5, 2),
    g(6, 3, Card { kind: Kind::Server }, 3, 2),
    g(6, 1, Card { kind: Kind::Brewer }, 3, 2),
    g(6, 4, Sd, 3, 1),
    g(6, 3, Th { n: 3 }, 4, 1),
    g(6, 4, No, 6, 1),
    g(7, 4, Th { n: 4 }, 4, 1),
    g(7, 1, Card { kind: Kind::Table }, 4, 1),
    g(7, 4, Card { kind: Kind::Dishwasher }, 5, 1),
    g(7, 4, Monk { n: 2 }, 6, 1),
    g(8, 1, Card { kind: Kind::Brewer }, 4, 1),
    g(8, 4, Th { n: 4 }, 5, 1),
    g(8, 4, Card { kind: Kind::Server }, 5, 1),
    g(8, 4, Sd, 5, 1),
];

pub fn guest_face(index: usize) -> CardId {
    CardId(GUEST_BASE + index as u16)
}

pub fn guest_def(id: CardId) -> Option<&'static GuestDef> {
    id.0.checked_sub(GUEST_BASE).and_then(|i| GUESTS.get(i as usize))
}

/// Guest slots in `deck()` order: one entry per copy.
pub fn guest_faces() -> Vec<CardId> {
    GUESTS
        .iter()
        .enumerate()
        .flat_map(|(i, d)| std::iter::repeat_n(guest_face(i), d.copies as usize))
        .collect()
}

/// Number of Guests in the box (T1.4: 8, 7, 8, 7, 4, 4 by cost).
pub fn guest_count() -> usize {
    GUESTS.iter().map(|d| d.copies as usize).sum()
}

/// What a table's card needs and pays: (die value, Thalers, VP).
pub fn table_card(id: CardId) -> Option<(u8, u8, u8)> {
    if id == NOBLE {
        Some((2, 2, 10))
    } else if id == REGULAR_1 {
        Some((1, 1, 0))
    } else if id == REGULAR_2 {
        Some((2, 2, 0))
    } else {
        guest_def(id).map(|d| (d.die, d.pay, d.vp))
    }
}

/// Victory points on any card face (T11).
pub fn vp(id: CardId) -> u8 {
    Kind::of_face(id).map(Kind::vp).or_else(|| table_card(id).map(|c| c.2)).unwrap_or(0)
}

// ---- slot ranges -------------------------------------------------------------------------

pub const TAVERN_SLOTS: usize = 5 * TAVERN_COPIES;
pub const NOBLE_START: usize = TAVERN_SLOTS + 38;
pub const REGULAR_START: usize = NOBLE_START + NOBLE_COPIES;
pub const REGULARS_PER_SEAT: usize = REGULARS_2 + REGULARS_1;

/// The face of every slot, face up at the start: Tavern cards (16 of each type), Guests, Nobles,
/// then each seat's Regulars.
pub fn deck(seats: u8) -> Vec<CardId> {
    let mut d = Vec::new();
    for k in Kind::ALL {
        d.extend(std::iter::repeat_n(k.face(), TAVERN_COPIES));
    }
    d.extend(guest_faces());
    d.extend(std::iter::repeat_n(NOBLE, NOBLE_COPIES));
    for _ in 0..seats {
        d.extend(std::iter::repeat_n(REGULAR_2, REGULARS_2));
        d.extend(std::iter::repeat_n(REGULAR_1, REGULARS_1));
    }
    d
}

// ---- tiles -------------------------------------------------------------------------------

/// The tiles of a Tavern board that can be upgraded (T5.2). The Bartender has no upgrade.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Tile {
    Tables,
    Server,
    Cashbox,
    Monk,
    Dishwasher,
    Safe,
    Barrel,
    Brewer,
    Storage,
}

impl Tile {
    pub const ALL: [Tile; 9] = [
        Tile::Tables,
        Tile::Server,
        Tile::Cashbox,
        Tile::Monk,
        Tile::Dishwasher,
        Tile::Safe,
        Tile::Barrel,
        Tile::Brewer,
        Tile::Storage,
    ];

    pub fn idx(self) -> usize {
        self as usize
    }

    /// Thalers to upgrade (T5.2).
    pub fn cost(self) -> u8 {
        [15, 12, 10, 12, 9, 6, 9, 18, 7][self.idx()]
    }

    /// The Tavern card type whose cards drawn this turn cheapen the upgrade, and by how much
    /// each (T5.3).
    pub fn discount(self) -> Option<(Kind, u8)> {
        match self {
            Tile::Tables => Some((Kind::Table, 5)),
            Tile::Server => Some((Kind::Server, 4)),
            Tile::Dishwasher => Some((Kind::Dishwasher, 3)),
            Tile::Brewer => Some((Kind::Brewer, 6)),
            _ => None,
        }
    }
}

// ---- Monastery ---------------------------------------------------------------------------

/// Spaces 0 (the start) to 22; a move past 22 wraps to 0 (T4.6).
pub const MONASTERY_LAST: u8 = 22;

/// The bonus on a Monastery space (UNVERIFIED for 6 and 10, `RULES.md`).
pub fn monastery_bonus(space: u8) -> Bonus {
    match space {
        2 => Card { kind: Kind::Barback },
        4 => Sd,
        6 => Card { kind: Kind::Dishwasher },
        8 | 16 | 22 => Nob,
        10 => Card { kind: Kind::Server },
        12 => Card { kind: Kind::Brewer },
        14 => Card { kind: Kind::Table },
        18 => Th { n: 2 },
        20 => Th { n: 3 },
        _ => No,
    }
}

/// Beer for 1, 2 or 3 Nobles (T6.2).
pub fn noble_cost(n: u8) -> Option<u8> {
    match n {
        1 => Some(9),
        2 => Some(14),
        3 => Some(18),
        _ => None,
    }
}

pub const TURNS: u8 = 8;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn components_add_up() {
        assert_eq!(guest_count(), 38, "T1.4: 38 Guests");
        for (cost, n) in [(3, 8), (4, 7), (5, 8), (6, 7), (7, 4), (8, 4)] {
            let have: usize =
                GUESTS.iter().filter(|d| d.cost == cost).map(|d| d.copies as usize).sum();
            assert_eq!(have, n, "{cost}-Beer Guests");
        }
        assert_eq!(deck(3).len(), REGULAR_START + 21);
        assert!(GUESTS.iter().all(|d| d.pay == d.die));
    }

    /// The tables the web draws from, as JSON (`UPDATE_RULES=1` rewrites the file).
    #[test]
    fn rules_json_is_current() {
        let tavern: Vec<_> = Kind::ALL
            .iter()
            .map(|k| serde_json::json!({ "kind": k, "cost": k.cost(), "vp": k.vp() }))
            .collect();
        let tiles: Vec<_> = Tile::ALL
            .iter()
            .map(|t| {
                serde_json::json!({
                    "tile": t,
                    "cost": t.cost(),
                    "discount": t.discount().map(|(k, n)| serde_json::json!({ "kind": k, "each": n })),
                })
            })
            .collect();
        let guests: Vec<_> = GUESTS
            .iter()
            .map(|d| {
                serde_json::json!({
                    "cost": d.cost, "vp": d.vp, "bonus": d.bonus, "die": d.die, "pay": d.pay,
                    "copies": d.copies,
                })
            })
            .collect();
        let monastery: Vec<_> = (0..=MONASTERY_LAST).map(monastery_bonus).collect();
        let json = serde_json::to_string_pretty(&serde_json::json!({
            "guestBase": GUEST_BASE,
            "noble": { "face": NOBLE, "die": 2, "pay": 2, "vp": 10 },
            "regular1": REGULAR_1,
            "regular2": REGULAR_2,
            "guests": guests,
            "tavern": tavern,
            "tiles": tiles,
            "monastery": monastery,
            "monasteryLast": MONASTERY_LAST,
            "nobleCosts": [noble_cost(1), noble_cost(2), noble_cost(3)],
            "turns": TURNS,
        }))
        .expect("json")
            + "\n";
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/taproom/rules.json");
        if std::env::var_os("UPDATE_RULES").is_some() {
            std::fs::create_dir_all(std::path::Path::new(path).parent().expect("dir"))
                .expect("mkdir");
            std::fs::write(path, &json).expect("write");
        } else {
            let on_disk = std::fs::read_to_string(path).unwrap_or_default();
            assert!(
                on_disk == json,
                "rules.json stale: run UPDATE_RULES=1 cargo test -p game_taproom"
            );
        }
    }
}
