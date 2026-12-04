//! Dustreach's numbers: units, Sleeper tiles, cards. All of it is ours (RULES.md R6, R8, R11).
//! The web reads a JSON copy of it (`UPDATE_RULES=1 cargo test -p game_dustreach`).

use serde::Serialize;

/// The units, in the order a damage cube lands on them (R10.4).
pub const UNITS: usize = 5;
pub const INFANTRY: usize = 0;
pub const ARMOURED_CAR: usize = 1;
pub const ARTILLERY: usize = 2;
pub const TRAIN: usize = 3;
pub const AIRSHIP: usize = 4;

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UnitInfo {
    pub name: &'static str,
    pub gold: u8,
    /// Damage cubes one unit soaks before it is lost (R10.4).
    pub capacity: u8,
    pub supply: u8,
    /// Hexes from your network it can fight; 0 means only on it (the train).
    pub range: u8,
}

pub const UNIT_INFO: [UnitInfo; UNITS] = [
    UnitInfo { name: "Infantry", gold: 1, capacity: 2, supply: 10, range: 1 },
    UnitInfo { name: "Armoured Car", gold: 3, capacity: 2, supply: 5, range: 2 },
    UnitInfo { name: "Artillery", gold: 5, capacity: 2, supply: 3, range: 1 },
    UnitInfo { name: "Armoured Train", gold: 4, capacity: 3, supply: 4, range: 0 },
    UnitInfo { name: "Airship", gold: 5, capacity: 2, supply: 3, range: 4 },
];

pub const GOODS: usize = 4;
pub const COAL: usize = 0;
pub const IRON: usize = 1;
pub const GOLD: usize = 2;
pub const PHOSPHATE: usize = 3;
pub const GOOD_NAMES: [&str; GOODS] = ["Coal", "Iron", "Gold", "Phosphate"];

pub const FARMS: usize = 3;
/// Corn grows on the coast, cattle in the hills, sheep in the outback.
pub const FARM_NAMES: [&str; FARMS] = ["Corn", "Cattle", "Sheep"];

/// Sleeper kinds (R11.2). Cthulhu is public domain; the rest are ours.
pub const KINDS: usize = 7;
pub const CTHULHU: u8 = 0;
pub const GLOOMTIDE: u8 = 1;
pub const WINGBORN: u8 = 2;
pub const RISEN: u8 = 3;
pub const WARDEN: u8 = 4;
pub const TEMPLE: u8 = 5;
pub const EMPTY: u8 = 6;
pub const KIND_NAMES: [&str; KINDS] =
    ["Cthulhu", "Gloomtide", "Wingborn", "Risen", "Wardens", "Temple", "Empty"];

/// One kind of tile: `(kind, level, vp, shield)`; the pool a face is drawn from (R11.1).
pub type TileType = (u8, u8, u8, u8);

pub const TILE_POOL: [TileType; 35] = [
    // Level 1 (15)
    (WINGBORN, 1, 1, 3),
    (WINGBORN, 1, 1, 3),
    (WINGBORN, 1, 1, 3),
    (RISEN, 1, 0, 2),
    (RISEN, 1, 0, 2),
    (RISEN, 1, 1, 2),
    (RISEN, 1, 1, 2),
    (TEMPLE, 1, 1, 5),
    (TEMPLE, 1, 1, 5),
    (TEMPLE, 1, 1, 5),
    (GLOOMTIDE, 1, 2, 6),
    (EMPTY, 1, 0, 0),
    (EMPTY, 1, 0, 0),
    (EMPTY, 1, 0, 0),
    (EMPTY, 1, 0, 0),
    // Level 2 (10)
    (WINGBORN, 2, 1, 4),
    (RISEN, 2, 1, 4),
    (RISEN, 2, 1, 4),
    (WARDEN, 2, 2, 4),
    (WARDEN, 2, 2, 4),
    (TEMPLE, 2, 2, 6),
    (TEMPLE, 2, 2, 6),
    (GLOOMTIDE, 2, 2, 8),
    (GLOOMTIDE, 2, 3, 8),
    (EMPTY, 2, 0, 0),
    // Level 3 (10)
    (CTHULHU, 3, 6, 14),
    (GLOOMTIDE, 3, 4, 11),
    (GLOOMTIDE, 3, 4, 11),
    (WINGBORN, 3, 1, 6),
    (WINGBORN, 3, 2, 6),
    (RISEN, 3, 1, 6),
    (RISEN, 3, 1, 6),
    (WARDEN, 3, 2, 7),
    (WARDEN, 3, 2, 7),
    (EMPTY, 3, 0, 0),
];

/// Tile type ids of each level (index = level - 1).
pub fn pool_of(level: u8) -> Vec<u8> {
    (0..TILE_POOL.len() as u8).filter(|&i| TILE_POOL[i as usize].1 == level).collect()
}

/// Draws are `value % n` of a common bound that every pool size up to 16 divides (lcm 1..=16 / 1).
pub const BOUND: u32 = 720_720;

// ---- Old One cards (R10.2) -------------------------------------------------------------------

pub const CARDS: usize = 40;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Row {
    /// Unit kinds that deal one damage each when present in the force.
    pub deal: [bool; UNITS],
    /// Damage cubes on your stacks.
    pub cubes: u8,
    /// One damage to your airships (if any).
    pub air: u8,
    /// Sanity lost.
    pub sanity: u8,
}

/// Compass directions 1..=6, clockwise from north-east; a card names one and a turning sense.
pub const DIRS: u8 = 6;

/// Whether `card` circles `kind`: every Sleeper of that kind steps one hex (R8.4). Wingborn are
/// quick, Risen slow, Temples and Empty never move.
pub fn card_moves(card: usize, kind: u8) -> bool {
    let (num, den) = match kind {
        CTHULHU => (1, 12),
        GLOOMTIDE => (1, 10),
        WINGBORN => (1, 7),
        RISEN => (1, 14),
        _ => return false,
    };
    mix((card as u64) * 977 + (kind as u64) * 31 + 5) % den < num
}

/// The compass number printed on `card` (1..=6) and whether ties turn clockwise.
pub fn card_dir(card: usize) -> (u8, bool) {
    let m = mix((card as u64) * 6151 + 11);
    ((m % DIRS as u64) as u8 + 1, (m >> 20) & 1 == 0)
}

fn mix(mut x: u64) -> u64 {
    x ^= x >> 33;
    x = x.wrapping_mul(0xff51_afd7_ed55_8ccd);
    x ^= x >> 33;
    x = x.wrapping_mul(0xc4ce_b9fe_1a85_ec53);
    x ^ (x >> 33)
}

/// How well each unit hurts each kind (0 = never, 3 = often): infantry and cars against the
/// small, guns against the large, airships against the slow.
const FIT: [[u8; UNITS]; KINDS] = [
    // inf car art train air
    [1, 0, 3, 3, 1], // Cthulhu
    [1, 1, 3, 3, 2], // Gloomtide
    [3, 3, 1, 1, 0], // Wingborn
    [3, 3, 0, 1, 1], // Risen
    [2, 2, 2, 2, 2], // Wardens
    [3, 0, 3, 1, 2], // Temple
    [0, 0, 0, 0, 0], // Empty
];

/// The row of `card` (0..CARDS) for a Sleeper `kind`.
pub fn row(card: usize, kind: u8) -> Row {
    let k = kind as usize;
    let h = mix((card as u64) * 131 + (k as u64) * 7 + 1);
    let mut deal = [false; UNITS];
    if kind != EMPTY {
        // Up to three symbols, each unit more likely the better its fit.
        for n in 0..3u64 {
            let r = mix(h ^ (n + 17)) % 12;
            let mut acc = 0u64;
            for u in 0..UNITS {
                acc += FIT[k][u] as u64;
                if r < acc * 12 / 10 && FIT[k][u] > 0 {
                    deal[u] = true;
                    break;
                }
            }
        }
    }
    let m = mix(h ^ 99);
    let big = matches!(kind, CTHULHU | GLOOMTIDE);
    let cubes = match (kind, m % 6) {
        (EMPTY, _) => 0,
        (TEMPLE, 0..=3) => 0,
        (TEMPLE, _) => 1,
        (_, 0) => 0,
        (_, 1..=3) => 1,
        (_, _) => 1 + big as u8,
    };
    let air = (kind == WINGBORN && !(m >> 8).is_multiple_of(3)) as u8;
    let sanity = match kind {
        EMPTY | WARDEN | TEMPLE => 0,
        CTHULHU => (m >> 12).is_multiple_of(2) as u8,
        GLOOMTIDE | RISEN => (m >> 12).is_multiple_of(4) as u8,
        _ => (m >> 12).is_multiple_of(5) as u8,
    };
    Row { deal, cubes, air, sanity }
}

// ---- Revelations and movement (R8) ------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Revelation {
    /// Flip the lowest-numbered face-down tile (an Empty one is removed).
    Reveal,
    /// As `Reveal`, and six movement cards move only that tile.
    RevealMove,
    /// The two right-most cards on the display are lost; two replace them.
    Assassinate,
    /// Every face-up Temple spawns a level 3 tile (a level 2 if none is left).
    Spawn,
    /// Nothing, but the movement check still happens.
    NoEvent,
    /// Every player takes this many `[coal, iron, gold]` (benefits are for the players).
    Boon(u8, u8, u8),
}

impl Revelation {
    /// Index into [`REVELATION_NAMES`].
    pub fn name_index(self) -> u8 {
        match self {
            Revelation::Reveal => 0,
            Revelation::RevealMove => 1,
            Revelation::Assassinate => 2,
            Revelation::Spawn => 3,
            Revelation::NoEvent => 4,
            Revelation::Boon(..) => 5,
        }
    }
}

pub const REVELATION_NAMES: [(&str, &str); 6] = [
    ("Reveal", "the lowest-numbered face-down tile is flipped; an Empty one is removed"),
    ("Reveal and hunt", "as Reveal, then six movement cards move only that tile"),
    ("Assassinate", "the two right-most cards on the display are lost; two new ones replace them"),
    ("Spawn", "each face-up Temple spawns a level 3 tile (level 2 if none are left)"),
    ("No event", "nothing happens, but the Sleepers still check for movement"),
    ("Boon", "every player takes the goods shown"),
];

/// The revelation cards: ids 0..15, five per level (R8.5); 0..5 are level 1.
pub const REVELATIONS: [Revelation; 15] = [
    Revelation::Reveal,
    Revelation::Boon(0, 0, 2),
    Revelation::Reveal,
    Revelation::NoEvent,
    Revelation::Reveal,
    Revelation::Reveal,
    Revelation::RevealMove,
    Revelation::Boon(1, 1, 0),
    Revelation::Assassinate,
    Revelation::NoEvent,
    Revelation::RevealMove,
    Revelation::Spawn,
    Revelation::Assassinate,
    Revelation::Spawn,
    Revelation::Reveal,
];

pub fn walks(kind: u8) -> bool {
    kind <= RISEN
}

/// Lit spaces on the time track (R8.2).
pub fn lit(space: u8) -> bool {
    (24..=52).contains(&space) && space.is_multiple_of(2)
}

// ---- Personalities (R7) ----------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PKind {
    Persistent,
    Combat,
    OneUse,
    Score,
}

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Personality {
    pub name: &'static str,
    pub kind: PKind,
    pub text: &'static str,
}

pub const AGENT: u8 = 0;
pub const FARMGUARD: u8 = 1;
pub const CAR_ARMOUR: u8 = 2;
pub const REACH: u8 = 3;
pub const GUNNER: u8 = 4;
pub const TRAIN_ARMOUR: u8 = 5;
pub const QUARTER: u8 = 6;
pub const COLONEL: u8 = 7;
pub const ORDERLY: u8 = 8;
pub const STEADY: u8 = 9;
pub const TWINFARM: u8 = 10;
pub const DEMOLISH: u8 = 11;
pub const DONALD: u8 = 12;
pub const FERDI: u8 = 13;
pub const SURGEON: u8 = 14;
pub const SACRIFICE: u8 = 15;
pub const DIGGER: u8 = 16;
pub const BATTERY: u8 = 17;
pub const ORCHARD: u8 = 18;
pub const AIRGUN: u8 = 19;
pub const GUARD: u8 = 20;
pub const CHOOSE: u8 = 21;
pub const COALBARON: u8 = 22;
pub const LONGRANGE: u8 = 23;
pub const GOLDBARON: u8 = 24;
pub const CARGUN: u8 = 25;
pub const MEDIC: u8 = 26;
pub const SLAYER: u8 = 27;
pub const SHEEP: u8 = 28;
pub const RAILS: u8 = 29;
pub const CORN: u8 = 30;
pub const CATTLE: u8 = 31;
pub const TACTICIAN: u8 = 32;
pub const BUILDER: u8 = 33;
pub const IRONBARON: u8 = 34;
pub const AIR_ARMOUR: u8 = 35;

pub const PERSONALITIES: [Personality; 36] = [
    Personality {
        name: "Agent Marlowe",
        kind: PKind::OneUse,
        text: "Play on your turn: flip two tiles of your choice face up, and take 2 VP.",
    },
    Personality {
        name: "Alder Castle",
        kind: PKind::Persistent,
        text: "When a Sleeper walks onto one of your farms it takes 2 damage; if that destroys it, the farm is not blighted.",
    },
    Personality {
        name: "Alistair Prowse",
        kind: PKind::Persistent,
        text: "Your Armoured Cars soak 3 damage.",
    },
    Personality {
        name: "Bess Kinloch",
        kind: PKind::Persistent,
        text: "Every unit of yours has +1 off-rail range.",
    },
    Personality {
        name: "Bombardier Hale",
        kind: PKind::Combat,
        text: "Once per combat, with Artillery present: 1 damage to a Sleeper of your choice.",
    },
    Personality {
        name: "Boris Kessel",
        kind: PKind::Persistent,
        text: "Your Armoured Trains soak 4 damage.",
    },
    Personality {
        name: "Captain Wake",
        kind: PKind::OneUse,
        text: "Play on your turn: take one unit of your choice from the supply.",
    },
    Personality {
        name: "Colonel Rahm",
        kind: PKind::Combat,
        text: "Once per combat: 1 damage to one Sleeper you fight.",
    },
    Personality {
        name: "Corporal Fenn",
        kind: PKind::Combat,
        text: "Once per combat, after a card is drawn and before it counts: withdraw your Airships, or everything else, or all; the card still hits those who stay.",
    },
    Personality {
        name: "Count Lorne",
        kind: PKind::Combat,
        text: "You start each combat with 4 Sanity instead of 3.",
    },
    Personality {
        name: "Dagny Voss",
        kind: PKind::Persistent,
        text: "When you farm, you may place two farms of one kind (three farms at most).",
    },
    Personality {
        name: "Desmond Ash",
        kind: PKind::OneUse,
        text: "Play on your turn: remove one revealed Temple and everything on it, for no points.",
    },
    Personality {
        name: "Donal Brae",
        kind: PKind::OneUse,
        text: "Play on your turn: take 2 Coal, 2 Iron and 2 Gold.",
    },
    Personality {
        name: "Fern Calder",
        kind: PKind::OneUse,
        text: "Play on your turn: place two farms by the usual rules, for no time; each still pays 1 Gold.",
    },
    Personality {
        name: "Dr Falk",
        kind: PKind::Combat,
        text: "Once per combat: a unit of yours that would be lost returns to your Barracks instead.",
    },
    Personality {
        name: "General Sato",
        kind: PKind::Combat,
        text: "Once per combat: lose one of your units in the force to deal 2 damage to one Sleeper.",
    },
    Personality {
        name: "Hal Mercer",
        kind: PKind::Persistent,
        text: "When you mine (not Phosphate) take one extra from the supply.",
    },
    Personality {
        name: "Ilya Dragan",
        kind: PKind::Persistent,
        text: "When Sleepers reach your Port, each takes 2 damage at once.",
    },
    Personality {
        name: "June Orchard",
        kind: PKind::OneUse,
        text: "Play on your turn, before the end: turn one or two of your blighted farms back.",
    },
    Personality {
        name: "Juliet Ward",
        kind: PKind::Combat,
        text: "Once per combat, with an Airship present: 1 damage to a Sleeper of your choice.",
    },
    Personality {
        name: "Kit Aldous",
        kind: PKind::Persistent,
        text: "If Sleepers walk onto your farm they stop; afterwards you may Attack that hex before the farm is blighted.",
    },
    Personality {
        name: "Kelvin Hart",
        kind: PKind::OneUse,
        text: "Play on your turn: take one card from the display.",
    },
    Personality {
        name: "Lady Marsh",
        kind: PKind::OneUse,
        text: "Play on your turn: take 4 Coal.",
    },
    Personality {
        name: "Lonnie Gray",
        kind: PKind::OneUse,
        text: "Play on your turn: 2 damage to any revealed Sleeper, Temples too.",
    },
    Personality {
        name: "Lord Ashby",
        kind: PKind::OneUse,
        text: "Play on your turn: take 4 Gold.",
    },
    Personality {
        name: "Lt Rao",
        kind: PKind::Combat,
        text: "Once per combat, with Armoured Cars present: 1 damage to a Sleeper of your choice, even a Temple.",
    },
    Personality {
        name: "Luca Bruni",
        kind: PKind::Combat,
        text: "Once per combat, after a card resolves: remove one damage cube from one of your units.",
    },
    Personality {
        name: "Mad Hatter Ames",
        kind: PKind::Score,
        text: "End: 1 VP per Sleeper tile you destroyed alone.",
    },
    Personality {
        name: "Mr Wells",
        kind: PKind::Score,
        text: "End: 1 VP per un-blighted Sheep farm.",
    },
    Personality { name: "Mrs Pell", kind: PKind::Score, text: "End: 1 VP per 3 tracks you laid." },
    Personality {
        name: "Mara Reed",
        kind: PKind::Score,
        text: "End: 1 VP per un-blighted Corn farm.",
    },
    Personality {
        name: "Tom Ridley",
        kind: PKind::Score,
        text: "End: 1 VP per un-blighted Cattle farm.",
    },
    Personality {
        name: "Professor Vance",
        kind: PKind::Persistent,
        text: "Your Attack actions cost 1 less time (at least 1).",
    },
    Personality {
        name: "Tim Brook",
        kind: PKind::OneUse,
        text: "Play on your turn: lay two tracks (paying 1 Coal and 1 Iron) for no time.",
    },
    Personality {
        name: "Yvonne Cole",
        kind: PKind::OneUse,
        text: "Play on your turn: take 4 Iron.",
    },
    Personality { name: "Zhao Lin", kind: PKind::Persistent, text: "Your Airships soak 3 damage." },
];

// ---- Map-independent numbers ------------------------------------------------------------------

pub const TRACK_END: u8 = 53;
pub const SLEEPER_START: u8 = 22;
pub const CUBES: u8 = 20;
pub const MIN_PORT_GAP: u8 = 3;
pub const BOXES: usize = 8;
pub const BOX_NAMES: [&str; BOXES] =
    ["Railway A", "Railway B", "Mine", "Buy unit", "Farm", "Recruit", "Trade", "Attack"];
pub const SANITY: u8 = 3;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, serde::Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum Difficulty {
    Easy,
    #[default]
    Hard,
    Insane,
}

/// Starting `[coal, iron, gold]`: with other players (R1.5) and alone (R14.1).
pub fn start_stock(d: Difficulty, solo: bool) -> [u8; 3] {
    if !solo {
        return [2, 2, 4];
    }
    match d {
        Difficulty::Easy => [4, 4, 6],
        Difficulty::Hard => [3, 3, 4],
        Difficulty::Insane => [2, 2, 4],
    }
}

/// Victory point tokens a solo player starts with (R14.1).
pub fn start_vp(d: Difficulty) -> i32 {
    match d {
        Difficulty::Easy => 8,
        Difficulty::Hard => 4,
        Difficulty::Insane => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The web reads these tables from `games/dustreach/rules.json` (never retyped);
    /// `UPDATE_RULES=1 cargo test -p game_dustreach` rewrites it.
    #[test]
    fn web_rules_match() {
        #[derive(Serialize)]
        #[serde(rename_all = "camelCase")]
        struct Rules {
            units: &'static [UnitInfo],
            goods: &'static [&'static str],
            farms: &'static [&'static str],
            kinds: &'static [&'static str],
            /// `[kind, level, vp, shield]` per tile type.
            tiles: Vec<[u8; 4]>,
            personalities: &'static [Personality],
            revelations: &'static [(&'static str, &'static str)],
            /// Per revelation card, its index in `revelations`.
            revelation_cards: Vec<u8>,
            boxes: &'static [&'static str],
            track_end: u8,
            sleeper_start: u8,
            cubes: u8,
            sanity: u8,
            port_gap: u8,
        }
        let rules = Rules {
            units: &UNIT_INFO,
            goods: &GOOD_NAMES,
            farms: &FARM_NAMES,
            kinds: &KIND_NAMES,
            tiles: TILE_POOL.iter().map(|&(k, l, v, s)| [k, l, v, s]).collect(),
            personalities: &PERSONALITIES,
            revelations: &REVELATION_NAMES,
            revelation_cards: REVELATIONS.iter().map(|r| r.name_index()).collect(),
            boxes: &BOX_NAMES,
            track_end: TRACK_END,
            sleeper_start: SLEEPER_START,
            cubes: CUBES,
            sanity: SANITY,
            port_gap: MIN_PORT_GAP,
        };
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/dustreach/rules.json");
        let json = serde_json::to_string_pretty(&rules).expect("json") + "\n";
        if std::env::var_os("UPDATE_RULES").is_some() {
            std::fs::write(path, &json).expect("write");
        }
        let on_disk = std::fs::read_to_string(path).unwrap_or_default();
        assert!(
            on_disk == json,
            "{path} is stale: run UPDATE_RULES=1 cargo test -p game_dustreach"
        );
    }
}
