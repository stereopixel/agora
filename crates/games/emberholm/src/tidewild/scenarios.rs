//! Tidewild's scenarios (T10–T17) as data: each one's points, landfall and maps. A scenario that
//! is only a map needs nothing else; a goal scenario (T14–T17) reuses another's maps, adds its
//! spots, and names its goal (`goals.rs`).
//!
//! A map is drawn in rows of cells, odd rows half a hex to the right (`agora_hex::offset_axial`):
//!
//! | Cell        | Hex                                                                  |
//! | ----------- | -------------------------------------------------------------------- |
//! | `.`         | none                                                                 |
//! | `~`         | sea                                                                  |
//! | `M`         | mist (T8)                                                            |
//! | `?`         | land drawn from pool 0, open for the opening (T2.2)                  |
//! | `!`         | land drawn from pool 1                                               |
//! | `X`         | desert                                                              |
//! | `G C T F L V` | forest, hills, pasture, fields, mountain, vein                  |
//!
//! A terrain letter may be followed by its number token (`F8`; otherwise the token is drawn)
//! and by `*` to mark it open for the opening.

use super::goals::Goal;
use crate::rules::{Edition, LAYOUT_BOUND, Layout, Terrain, fisher_yates, hot, spread};
use agora_core::Seat;
use agora_hex::{Map, offset_axial};
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Scenario {
    NewShores,
    Archipelago,
    Fogbound,
    AshenDivide,
    Weavers,
    LostKin,
    GreatWorks,
    WolfKeeps,
}

pub const SCENARIOS: [Scenario; 8] = [
    Scenario::NewShores,
    Scenario::Archipelago,
    Scenario::Fogbound,
    Scenario::AshenDivide,
    Scenario::Weavers,
    Scenario::LostKin,
    Scenario::GreatWorks,
    Scenario::WolfKeeps,
];

/// One scenario's numbers and maps.
#[derive(Debug)]
pub struct ScenarioRules {
    pub scenario: Scenario,
    /// What the web calls it (the config value).
    pub id: &'static str,
    /// T9.1
    pub win_points: u8,
    /// TA1: with Ashfleet on.
    pub win_with_ashfleet: u8,
    /// TA1: whether it may be played with Ashfleet.
    pub ashfleet_ok: bool,
    /// T14–T17
    pub goal: Option<Goal>,
    /// T6.1: points for a first settlement on a new island.
    pub landfall: u8,
    /// Standard (3–4 players), then large (5–6).
    pub maps: [MapSpec; 2],
    /// The scenario whose boards this one plays on (a goal scenario adds only spots), so the web
    /// draws them from that one's map files.
    pub shares: Option<Scenario>,
}

/// One map, before its random draws.
#[derive(Clone, Copy, Debug)]
pub struct MapSpec {
    pub rows: &'static [&'static str],
    /// Terrains drawn for `?` cells (pool 0) and `!` cells (pool 1).
    pub pools: [&'static [(Terrain, usize)]; 2],
    /// Number tokens drawn for the numbered hexes without one of their own (hot ones apart).
    pub tokens: &'static [u8],
    /// Landings: `(row, col, side)`, side 0 east then clockwise; their kinds are dealt at random.
    pub landings: &'static [(u8, u8, u8)],
    /// R1.5: `None` an open landing, `Some(r)` resource `r`'s.
    pub kinds: &'static [Option<u8>],
    /// T2.4: the corsair's sea hex, `(row, col)`.
    pub corsair: (u8, u8),
    /// T8: what the mist hides, and the tokens for the land in it.
    pub mist: &'static [(Terrain, usize)],
    pub mist_tokens: &'static [u8],
    /// T14–T17: the goal's spots, `(row, col)`.
    pub spots: &'static [(u8, u8)],
}

/// A map cell, parsed.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cell {
    /// Its terrain, unless drawn from a pool.
    pub fixed: Option<Terrain>,
    pub pool: Option<u8>,
    pub token: Option<u8>,
    /// T2.2: opening settlements may go beside it.
    pub opening: bool,
}

/// A parsed map: the board and what each hex holds before the draws.
#[derive(Debug)]
pub struct Board {
    pub map: Map,
    pub cells: Vec<Cell>,
    /// T2.4
    pub corsair: u8,
    /// T14–T17: the goal's spots.
    pub spots: Vec<u8>,
}

use Terrain::{
    Desert as X, Fields as F, Forest as G, Hills as C, Mountain as L, Pasture as T, Sea, Vein as V,
};

const OPEN: [Option<u8>; 9] = [None, None, None, None, Some(0), Some(1), Some(2), Some(3), Some(4)];
const OPEN_LARGE: [Option<u8>; 11] =
    [None, None, None, None, None, Some(0), Some(1), Some(2), Some(2), Some(3), Some(4)];

const NEW_SHORES_MAPS: [MapSpec; 2] = [
    MapSpec {
        rows: &[
            "~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ? ~ ! ! ~",
            "~ ? ? ? ? ~ ~ ~",
            "~ ? ? X* ? ~ ! ~",
            "~ ? ? ? ? ~ ! ~",
            "~ ? ? ? ~ ~ ~ ~",
            "~ ~ ~ ~ ~ ! ! ~",
            "~ ~ ~ ~ ~ ~ ~ ~",
        ],
        pools: [
            &[(G, 4), (C, 3), (T, 4), (F, 3), (L, 3)],
            &[(V, 2), (G, 1), (C, 1), (F, 1), (L, 1)],
        ],
        tokens: &[2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12],
        landings: &[
            (1, 1, 4),
            (1, 3, 5),
            (2, 4, 0),
            (4, 4, 0),
            (5, 3, 1),
            (5, 1, 2),
            (3, 1, 3),
            (1, 5, 3),
            (4, 6, 2),
        ],
        kinds: &OPEN,
        corsair: (7, 4),
        mist: &[],
        mist_tokens: &[],
        spots: &[],
    },
    MapSpec {
        rows: &[
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ? ? ~ ! ! ~",
            "~ ? ? ? ? ? ~ ~ ~",
            "~ ? ? X* ? ? ~ ! ~",
            "~ ? ? ? X* ? ~ ! ~",
            "~ ? ? ? ? ~ ~ ~ ~",
            "~ ~ ? ? ~ ~ ! ! ~",
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
        ],
        pools: [
            &[(G, 5), (C, 4), (T, 5), (F, 5), (L, 4)],
            &[(V, 2), (G, 1), (T, 1), (F, 1), (C, 1)],
        ],
        tokens: &[
            2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11,
            12, 12,
        ],
        landings: &[
            (1, 1, 4),
            (1, 3, 5),
            (2, 5, 5),
            (3, 5, 0),
            (4, 5, 1),
            (6, 3, 0),
            (6, 2, 2),
            (5, 1, 3),
            (3, 1, 3),
            (1, 6, 3),
            (4, 7, 1),
        ],
        kinds: &OPEN_LARGE,
        corsair: (7, 5),
        mist: &[],
        mist_tokens: &[],
        spots: &[],
    },
];

static NEW_SHORES: ScenarioRules = ScenarioRules {
    scenario: Scenario::NewShores,
    id: "newShores",
    win_points: 14,
    win_with_ashfleet: 16,
    ashfleet_ok: true,
    goal: None,
    landfall: 2,
    maps: NEW_SHORES_MAPS,
    shares: None,
};

const ARCHIPELAGO_MAPS: [MapSpec; 2] = [
    MapSpec {
        rows: &[
            "~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ~ ~ ? ? ~",
            "~ ? ? ? ~ ? ? ~",
            "~ ? X* ~ ~ ? ? ~",
            "~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ~ ~ ? ? ~",
            "~ ? ? ? ~ ? ? ~",
            "~ ~ ~ ~ ~ ~ ~ ~",
        ],
        pools: [&[(G, 4), (C, 4), (T, 4), (F, 4), (L, 4), (V, 1)], &[]],
        tokens: &[2, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 10, 11, 11, 12],
        landings: &[
            (1, 1, 4),
            (2, 3, 0),
            (1, 6, 5),
            (3, 5, 3),
            (3, 6, 1),
            (5, 1, 3),
            (6, 3, 0),
            (5, 6, 5),
            (6, 5, 2),
        ],
        kinds: &OPEN,
        corsair: (4, 4),
        mist: &[],
        mist_tokens: &[],
        spots: &[],
    },
    MapSpec {
        rows: &[
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ~ ? ? ~ ? ~",
            "~ ? ? ? ~ ? ? ? ~",
            "~ ? X* ~ ~ ? ? ~ ~",
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ~ ? ? ~ ? ~",
            "~ ? ? ? ~ ? ? ? ~",
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
        ],
        pools: [&[(G, 5), (C, 5), (T, 5), (F, 5), (L, 4), (V, 1)], &[]],
        tokens: &[2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12],
        landings: &[
            (1, 1, 4),
            (2, 3, 0),
            (1, 4, 3),
            (1, 7, 5),
            (2, 7, 0),
            (3, 6, 1),
            (3, 1, 3),
            (6, 1, 2),
            (6, 3, 0),
            (5, 4, 4),
            (6, 7, 0),
        ],
        kinds: &OPEN_LARGE,
        corsair: (4, 4),
        mist: &[],
        mist_tokens: &[],
        spots: &[],
    },
];

static ARCHIPELAGO: ScenarioRules = ScenarioRules {
    scenario: Scenario::Archipelago,
    id: "archipelago",
    win_points: 13,
    win_with_ashfleet: 15,
    ashfleet_ok: true,
    goal: None,
    landfall: 2,
    maps: ARCHIPELAGO_MAPS,
    shares: None,
};

static FOGBOUND: ScenarioRules = ScenarioRules {
    scenario: Scenario::Fogbound,
    id: "fogbound",
    win_points: 12,
    win_with_ashfleet: 14,
    ashfleet_ok: true,
    goal: None,
    landfall: 1,
    maps: [
        MapSpec {
            rows: &[
                "~ ~ ~ ~ ~ ~ ~ ~",
                "~ M M M M M M ~",
                "~ M ? ? ? M M ~",
                "~ ? ? X* ? M M ~",
                "~ M ? ? ? ? M ~",
                "~ M ? ? ? M M ~",
                "~ M M M M M M ~",
                "~ ~ ~ ~ ~ ~ ~ ~",
            ],
            pools: [&[(G, 3), (C, 2), (T, 3), (F, 3), (L, 2)], &[]],
            tokens: &[2, 3, 4, 5, 5, 6, 6, 8, 8, 9, 10, 11, 12],
            landings: &[(2, 2, 4), (2, 4, 5), (3, 4, 0), (4, 5, 1), (5, 2, 2), (3, 1, 3)],
            kinds: &[None, None, None, Some(0), Some(2), Some(4)],
            corsair: (7, 4),
            mist: &[(Sea, 10), (G, 2), (C, 2), (T, 2), (F, 2), (L, 2), (V, 2)],
            mist_tokens: &[3, 4, 4, 5, 5, 6, 8, 9, 9, 10, 10, 11],
            spots: &[],
        },
        MapSpec {
            rows: &[
                "~ ~ ~ ~ ~ ~ ~ ~ ~",
                "~ M M M M M M M ~",
                "~ M ? ? ? ? M M ~",
                "~ ? ? X* ? ? M M ~",
                "~ M ? ? ? ? ? M ~",
                "~ M ? ? ? ? M M ~",
                "~ M M M M M M M ~",
                "~ ~ ~ ~ ~ ~ ~ ~ ~",
            ],
            pools: [&[(G, 4), (C, 3), (T, 4), (F, 3), (L, 3)], &[]],
            tokens: &[2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11],
            landings: &[
                (2, 2, 4),
                (2, 5, 5),
                (3, 5, 0),
                (4, 6, 1),
                (5, 4, 1),
                (5, 2, 2),
                (3, 1, 3),
                (4, 2, 3),
            ],
            kinds: &[None, None, None, Some(0), Some(1), Some(2), Some(3), Some(4)],
            corsair: (7, 4),
            mist: &[(Sea, 10), (G, 2), (C, 2), (T, 3), (F, 2), (L, 3), (V, 2)],
            mist_tokens: &[2, 3, 4, 4, 5, 5, 6, 8, 9, 9, 10, 10, 11, 12],
            spots: &[],
        },
    ],
    shares: None,
};

const ASHEN_DIVIDE_MAPS: [MapSpec; 2] = [
    MapSpec {
        rows: &[
            "~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ? X ! ! ~",
            "~ ? ? ? X ! ! ~",
            "~ ? ? X ! ! ! ~",
            "~ ? ? ? X ! ! ~",
            "~ ? ? X ! ! ~ ~",
            "~ ~ ~ ~ ~ ~ ~ ~",
        ],
        pools: [
            &[(G, 3), (C, 2), (T, 3), (F, 3), (L, 2)],
            &[(G, 2), (C, 2), (T, 2), (F, 2), (L, 2), (V, 1)],
        ],
        tokens: &[2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12],
        landings: &[
            (1, 1, 4),
            (1, 3, 5),
            (3, 1, 3),
            (5, 1, 2),
            (5, 2, 1),
            (1, 6, 5),
            (2, 6, 0),
            (4, 6, 0),
            (5, 5, 1),
        ],
        kinds: &OPEN,
        corsair: (6, 4),
        mist: &[],
        mist_tokens: &[],
        spots: &[],
    },
    MapSpec {
        rows: &[
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
            "~ ? ? ? X ! ! ! ~",
            "~ ? ? ? ? X ! ! ~",
            "~ ? ? ? X ! ! ! ~",
            "~ ? ? ? X ! ! ! ~",
            "~ ? ? X ! ! ! ~ ~",
            "~ ~ ? ? X ! ! ~ ~",
            "~ ~ ~ ~ ~ ~ ~ ~ ~",
        ],
        pools: [
            &[(G, 4), (C, 3), (T, 4), (F, 3), (L, 3)],
            &[(G, 3), (C, 3), (T, 3), (F, 3), (L, 3), (V, 1)],
        ],
        tokens: &[
            2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10,
            11, 11, 11, 12, 12,
        ],
        landings: &[
            (1, 1, 4),
            (1, 3, 5),
            (3, 1, 3),
            (5, 1, 3),
            (6, 2, 2),
            (6, 3, 1),
            (1, 7, 5),
            (2, 7, 0),
            (4, 7, 0),
            (5, 6, 0),
            (6, 6, 1),
        ],
        kinds: &OPEN_LARGE,
        corsair: (7, 4),
        mist: &[],
        mist_tokens: &[],
        spots: &[],
    },
];

static ASHEN_DIVIDE: ScenarioRules = ScenarioRules {
    scenario: Scenario::AshenDivide,
    id: "ashenDivide",
    win_points: 13,
    win_with_ashfleet: 15,
    ashfleet_ok: true,
    goal: None,
    landfall: 2,
    maps: ASHEN_DIVIDE_MAPS,
    shares: None,
};

// ---- goal scenarios (T14–T17): another scenario's maps, with spots ---------------------------

static WEAVERS: ScenarioRules = ScenarioRules {
    scenario: Scenario::Weavers,
    id: "weavers",
    win_points: 14,
    win_with_ashfleet: 16,
    ashfleet_ok: true,
    goal: Some(Goal::Weavers),
    landfall: 1,
    maps: [
        MapSpec { spots: &[(1, 6), (3, 6), (6, 5)], ..NEW_SHORES_MAPS[0] },
        MapSpec { spots: &[(1, 7), (3, 7), (6, 6), (4, 7)], ..NEW_SHORES_MAPS[1] },
    ],
    shares: Some(Scenario::NewShores),
};

static LOST_KIN: ScenarioRules = ScenarioRules {
    scenario: Scenario::LostKin,
    id: "lostKin",
    win_points: 13,
    win_with_ashfleet: 15,
    ashfleet_ok: true,
    goal: Some(Goal::Kin),
    landfall: 2,
    maps: [
        MapSpec { spots: &[(3, 3), (4, 1), (4, 6), (5, 4), (0, 3)], ..ARCHIPELAGO_MAPS[0] },
        MapSpec { spots: &[(3, 4), (4, 1), (4, 6), (5, 3), (0, 3), (7, 5)], ..ARCHIPELAGO_MAPS[1] },
    ],
    shares: Some(Scenario::Archipelago),
};

static GREAT_WORKS: ScenarioRules = ScenarioRules {
    scenario: Scenario::GreatWorks,
    id: "greatWorks",
    win_points: 13,
    win_with_ashfleet: 15,
    ashfleet_ok: true,
    goal: Some(Goal::Works),
    landfall: 2,
    maps: [
        MapSpec { spots: &[(5, 5)], ..ASHEN_DIVIDE_MAPS[0] },
        MapSpec { spots: &[(6, 6)], ..ASHEN_DIVIDE_MAPS[1] },
    ],
    shares: Some(Scenario::AshenDivide),
};

static WOLF_KEEPS: ScenarioRules = ScenarioRules {
    scenario: Scenario::WolfKeeps,
    id: "wolfKeeps",
    win_points: 13,
    win_with_ashfleet: 15,
    ashfleet_ok: false,
    goal: Some(Goal::Keeps),
    landfall: 2,
    maps: [
        MapSpec { spots: &[(2, 6), (5, 6), (7, 2)], ..NEW_SHORES_MAPS[0] },
        MapSpec { spots: &[(2, 7), (5, 6), (7, 3), (0, 5)], ..NEW_SHORES_MAPS[1] },
    ],
    shares: Some(Scenario::NewShores),
};

impl Scenario {
    pub fn rules(self) -> &'static ScenarioRules {
        match self {
            Scenario::NewShores => &NEW_SHORES,
            Scenario::Archipelago => &ARCHIPELAGO,
            Scenario::Fogbound => &FOGBOUND,
            Scenario::AshenDivide => &ASHEN_DIVIDE,
            Scenario::Weavers => &WEAVERS,
            Scenario::LostKin => &LOST_KIN,
            Scenario::GreatWorks => &GREAT_WORKS,
            Scenario::WolfKeeps => &WOLF_KEEPS,
        }
    }

    fn index(self) -> usize {
        SCENARIOS.iter().position(|&s| s == self).unwrap_or(0)
    }

    /// The map for a table of this edition.
    pub fn spec(self, ed: &Edition) -> &'static MapSpec {
        &self.rules().maps[usize::from(ed.name == "large")]
    }

    /// What the web calls this scenario's map for `ed` (`maps/<name>.json`).
    pub fn map_name(self, ed: &Edition) -> String {
        format!("{}-{}", self.rules().shares.unwrap_or(self).rules().id, ed.name)
    }

    /// The parsed board for a table of this edition.
    pub fn board(self, ed: &Edition) -> &'static Board {
        static BOARDS: [[OnceLock<Board>; 2]; SCENARIOS.len()] =
            [const { [const { OnceLock::new() }, const { OnceLock::new() }] }; SCENARIOS.len()];
        BOARDS[self.index()][usize::from(ed.name == "large")].get_or_init(|| parse(self.spec(ed)))
    }
}

fn cell(code: &str) -> Option<Cell> {
    let opening = code.ends_with('*');
    let code = code.trim_end_matches('*');
    let (head, digits) =
        code.split_at(code.find(|c: char| c.is_ascii_digit()).unwrap_or(code.len()));
    let token = digits.parse().ok();
    let (fixed, pool) = match head {
        "." => return None,
        "~" => (Some(Sea), None),
        "M" => (Some(Terrain::Mist), None),
        "?" => (None, Some(0)),
        "!" => (None, Some(1)),
        "X" => (Some(X), None),
        "G" => (Some(G), None),
        "C" => (Some(C), None),
        "T" => (Some(T), None),
        "F" => (Some(F), None),
        "L" => (Some(L), None),
        "V" => (Some(V), None),
        _ => panic!("unknown map cell {code:?}"),
    };
    Some(Cell { fixed, pool, token, opening: opening || head == "?" })
}

/// The board a spec draws: hexes numbered row by row, left to right.
pub fn parse(spec: &MapSpec) -> Board {
    let mut axial = Vec::new();
    let mut cells = Vec::new();
    let mut at = Vec::new();
    for (r, row) in spec.rows.iter().enumerate() {
        for (c, code) in row.split_whitespace().enumerate() {
            if let Some(x) = cell(code) {
                axial.push(offset_axial(r, c));
                cells.push(x);
                at.push((r as u8, c as u8));
            }
        }
    }
    let index = |rc: (u8, u8)| at.iter().position(|&x| x == rc).expect("a hex there") as u8;
    let mut map = Map::from_axial(&axial, 0);
    let landings: Vec<(u8, u8)> =
        spec.landings.iter().map(|&(r, c, k)| (index((r, c)), k)).collect();
    map.place_landings(&landings);
    let spots = spec.spots.iter().map(|&rc| index(rc)).collect();
    Board { map, cells, corsair: index(spec.corsair), spots }
}

/// R2.1, R2.2, R2.4 on a scenario's map: the pools dealt to their cells, the tokens to the
/// numbered hexes without one (hot ones apart), the landing kinds, the first player.
pub fn layout(spec: &MapSpec, b: &Board, values: &[u32], seats: u8) -> Layout {
    let mut it = values.iter().copied();
    let n = b.cells.len();
    let mut terrain: Vec<Terrain> = b.cells.iter().map(|c| c.fixed.unwrap_or(Sea)).collect();
    for (p, pool) in spec.pools.iter().enumerate() {
        let mut drawn: Vec<Terrain> =
            pool.iter().flat_map(|&(t, k)| std::iter::repeat_n(t, k)).collect();
        fisher_yates(&mut drawn, &mut it);
        let mut drawn = drawn.into_iter();
        for (h, c) in b.cells.iter().enumerate() {
            if c.pool == Some(p as u8) {
                terrain[h] = drawn.next().unwrap_or(Sea);
            }
        }
    }
    let mut tokens: Vec<Option<u8>> = b.cells.iter().map(|c| c.token).collect();
    let mut order: Vec<usize> =
        (0..n).filter(|&h| terrain[h].numbered() && tokens[h].is_none()).collect();
    fisher_yates(&mut order, &mut it);
    let (hots, mut cool): (Vec<u8>, Vec<u8>) = spec.tokens.iter().partition(|&&t| hot(t));
    fisher_yates(&mut cool, &mut it);
    let picked = spread(&b.map, &order, hots.len()).unwrap_or_default();
    let mut hots = hots.into_iter();
    let mut rest = Vec::new();
    for &h in &order {
        match picked.contains(&h) {
            true => tokens[h] = hots.next(),
            false => rest.push(h),
        }
    }
    let mut left: Vec<u8> = hots.chain(cool).collect();
    for h in rest {
        tokens[h] = left.pop();
    }
    let mut landings = spec.kinds.to_vec();
    fisher_yates(&mut landings, &mut it);
    let first = (it.next().unwrap_or(0) % seats.max(1) as u32) as Seat;
    Layout { terrain, tokens, landings, first }
}

/// Random numbers [`layout`] takes: one per swap of each shuffle, and the first player.
pub fn layout_draws(spec: &MapSpec) -> u32 {
    let pools: usize = spec.pools.iter().map(|p| p.iter().map(|t| t.1).sum::<usize>()).sum();
    (pools + 2 * spec.tokens.len() + spec.kinds.len() + 8) as u32
}

/// A value drawn below [`LAYOUT_BOUND`], reduced to `0..n`.
pub fn pick_index(v: u32, n: usize) -> usize {
    debug_assert!(v < LAYOUT_BOUND);
    v as usize % n.max(1)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rules::{EDITIONS, hot_apart};

    fn land(t: Terrain) -> bool {
        t.is_land() && t != X
    }

    /// Islands (T2.1) of a laid-out board, as sets of hexes.
    fn islands(m: &Map, terrain: &[Terrain]) -> Vec<Vec<u8>> {
        let mut seen = vec![false; terrain.len()];
        let mut out = Vec::new();
        for h in 0..terrain.len() {
            if seen[h] || !land(terrain[h]) {
                continue;
            }
            let mut stack = vec![h as u8];
            let mut island = Vec::new();
            seen[h] = true;
            while let Some(x) = stack.pop() {
                island.push(x);
                for &nb in &m.hexes[x as usize].neighbours {
                    if !seen[nb as usize] && land(terrain[nb as usize]) {
                        seen[nb as usize] = true;
                        stack.push(nb);
                    }
                }
            }
            out.push(island);
        }
        out
    }

    #[test]
    fn every_map_adds_up() {
        for s in SCENARIOS {
            for ed in EDITIONS {
                let (spec, b) = (s.spec(ed), s.board(ed));
                let name = s.map_name(ed);
                assert!(b.map.sides.len() <= 255, "{name}: {} sides", b.map.sides.len());
                for p in 0..2u8 {
                    let cells = b.cells.iter().filter(|c| c.pool == Some(p)).count();
                    let pooled: usize = spec.pools[p as usize].iter().map(|t| t.1).sum();
                    assert_eq!(cells, pooled, "{name}: pool {p}");
                }
                let mist = b.cells.iter().filter(|c| c.fixed == Some(Terrain::Mist)).count();
                assert_eq!(mist, spec.mist.iter().map(|t| t.1).sum::<usize>(), "{name}: mist");
                let mist_land =
                    spec.mist.iter().filter(|t| t.0.numbered()).map(|t| t.1).sum::<usize>();
                assert_eq!(mist_land, spec.mist_tokens.len(), "{name}: mist tokens");
                assert_eq!(spec.landings.len(), spec.kinds.len(), "{name}: landing kinds");
                assert_eq!(b.cells[b.corsair as usize].fixed, Some(Sea), "{name}: corsair at sea");
                assert!(b.cells.iter().any(|c| c.fixed == Some(X)), "{name}: a desert (T2.4)");
                assert!(b.cells.iter().any(|c| c.opening), "{name}: somewhere to open");
                // A shared board is the same geometry (the web draws it from the other's file).
                if let Some(o) = s.rules().shares {
                    let json = |m: &Map| serde_json::to_string(m).expect("json");
                    assert_eq!(json(&b.map), json(&o.board(ed).map), "{name}: shares {o:?}");
                    assert!(o.rules().shares.is_none(), "{name}: shares a board that shares");
                }
                // T14–T17: spots where their goal needs them, a scenario with a goal has some.
                assert_eq!(s.rules().goal.is_some(), !b.spots.is_empty(), "{name}: spots");
                for &h in &b.spots {
                    let cell = b.cells[h as usize];
                    let sea = cell.fixed == Some(Sea);
                    let numbered = cell.pool.is_some() || cell.fixed.is_some_and(Terrain::numbered);
                    let ok = match s.rules().goal {
                        Some(Goal::Weavers) => numbered,
                        // At sea, clear of the corsair and of the harbours drawn there.
                        Some(Goal::Kin | Goal::Keeps) => {
                            let pier = b
                                .map
                                .landings
                                .iter()
                                .any(|l| b.map.hexes[h as usize].sides.contains(&l.side));
                            sea && h != b.corsair && !pier
                        }
                        // T16: on the far shore, so ships reach it.
                        Some(Goal::Works) => {
                            let shore = b.map.hexes[h as usize]
                                .neighbours
                                .iter()
                                .any(|&n| b.cells[n as usize].fixed == Some(Sea));
                            numbered && !cell.opening && shore
                        }
                        None => false,
                    };
                    assert!(ok, "{name}: spot {h} doesn't suit its goal");
                }
                // Landings face away from land, and never share a corner.
                let mut used = Vec::new();
                for (l, &(r, c, k)) in b.map.landings.iter().zip(spec.landings) {
                    let side = &b.map.sides[l.side as usize];
                    let kinds: Vec<Option<Terrain>> =
                        side.hexes.iter().map(|&h| b.cells[h as usize].fixed).collect();
                    let on = b.map.hexes.iter().position(|h| h.sides[k as usize] == l.side);
                    assert!(on.is_some(), "{name}: landing ({r}, {c}, {k})");
                    assert!(
                        side.hexes.len() == 2
                            && kinds.iter().any(|k| matches!(k, Some(Sea | Terrain::Mist)))
                            && kinds.iter().any(|k| !matches!(k, Some(Sea | Terrain::Mist))),
                        "{name}: landing ({r}, {c}, {k}) is between land and water"
                    );
                    for corner in [side.a, side.b] {
                        assert!(!used.contains(&corner), "{name}: landings share corner {corner}");
                        used.push(corner);
                    }
                }
            }
        }
    }

    #[test]
    fn layouts_deal_every_hex_and_keep_hot_tokens_apart() {
        for s in SCENARIOS {
            for ed in EDITIONS {
                let (spec, b) = (s.spec(ed), s.board(ed));
                let name = s.map_name(ed);
                for seed in 0..40u32 {
                    let values: Vec<u32> = (0..layout_draws(spec))
                        .map(|i| {
                            (seed * 7919 + i * 104_729).wrapping_mul(2_654_435_761) % LAYOUT_BOUND
                        })
                        .collect();
                    let l = layout(spec, b, &values, 4);
                    for (h, t) in l.terrain.iter().enumerate() {
                        assert_eq!(t.numbered(), l.tokens[h].is_some(), "{name}: hex {h} {t:?}");
                    }
                    let mut used: Vec<u8> = l.tokens.iter().flatten().copied().collect();
                    let mut want = spec.tokens.to_vec();
                    used.sort_unstable();
                    want.sort_unstable();
                    assert_eq!(used, want, "{name}: every token once");
                    assert!(hot_apart(&b.map, &l.tokens), "{name}: hot tokens apart");
                }
            }
        }
    }

    #[test]
    fn t10_to_t13_islands_are_as_the_scenarios_say() {
        for ed in EDITIONS {
            // Pool cells as land: which island is which doesn't depend on the draw.
            let shape = |s: Scenario| {
                let b = s.board(ed);
                let t: Vec<Terrain> = b.cells.iter().map(|c| c.fixed.unwrap_or(G)).collect();
                (islands(&b.map, &t), b)
            };
            let (is, b) = shape(Scenario::NewShores);
            let home = is.iter().filter(|i| i.iter().any(|&h| b.cells[h as usize].opening));
            assert_eq!(home.count(), 1, "T10: one home island");
            assert!(is.len() >= 4, "T10: islets beyond it");
            let (is, _) = shape(Scenario::Archipelago);
            assert_eq!(is.len(), 4, "T11: four islands");
            let (is, b) = shape(Scenario::AshenDivide);
            assert_eq!(is.len(), 2, "T13: the deserts cut the island in two");
            assert!(is.iter().all(|i| {
                let open = i.iter().filter(|&&h| b.cells[h as usize].opening).count();
                open == 0 || open == i.len()
            }));
            let (is, _) = shape(Scenario::Fogbound);
            assert_eq!(is.len(), 1, "T12: only the home island is known");
        }
    }
}
