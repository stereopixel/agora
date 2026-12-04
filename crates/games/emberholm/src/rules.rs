//! Tables and pure rule helpers: the two editions (R1.2–R1.7), cards, terrains, costs, the
//! random layout (R2.1–R2.2), points and the longest road (R7.2).
//!
//! Everything that changes with the table size lives in an [`Edition`]: the island's rows, its
//! terrains, tokens and landings, how many cards there are, how many random numbers the layout
//! needs and how turns go (R3.3). [`edition`] is the one place that picks one; the rest of the
//! engine asks it. Per-player things (pieces, costs, points to win) are the same in both.

use agora_core::{CardId, Seat};
use agora_hex::Map;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

pub const RESOURCES: usize = 5;
/// Kinds of card a hand can hold: the five resources, then Ashfleet's three commodities
/// (paper, cloth, coin; A1.2). The base game only ever uses the first five.
pub const GOODS: usize = 8;

pub const WIN_POINTS: u8 = 10;
pub const SETTLEMENTS: u8 = 5;
pub const CITIES: u8 = 4;
pub const ROADS: u8 = 15;
/// R4.3: more than this many resource cards on a 7 and you discard half.
pub const HAND_LIMIT: usize = 7;

/// Card counts by good: the resources (lumber, brick, wool, grain, ore), then the commodities (always
/// all eight, zero outside Ashfleet).
#[derive(
    Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize,
)]
#[serde(transparent)]
pub struct Counts(pub [u8; GOODS]);

impl Counts {
    pub const ZERO: Counts = Counts([0; GOODS]);

    /// Resources only.
    pub const fn of(r: [u8; RESOURCES]) -> Counts {
        Counts([r[0], r[1], r[2], r[3], r[4], 0, 0, 0])
    }

    /// Both together.
    pub fn plus(self, other: Counts) -> Counts {
        Counts(std::array::from_fn(|g| self.0[g] + other.0[g]))
    }

    /// `n` of one good.
    pub fn one(good: u8, n: u8) -> Counts {
        let mut c = Counts::ZERO;
        c[good as usize] = n;
        c
    }
}

impl std::ops::Deref for Counts {
    type Target = [u8; GOODS];
    fn deref(&self) -> &[u8; GOODS] {
        &self.0
    }
}

impl std::ops::DerefMut for Counts {
    fn deref_mut(&mut self) -> &mut [u8; GOODS] {
        &mut self.0
    }
}

/// R6.1
pub const ROAD_COST: Counts = Counts::of([1, 1, 0, 0, 0]);
pub const SETTLEMENT_COST: Counts = Counts::of([1, 1, 1, 1, 0]);
pub const CITY_COST: Counts = Counts::of([0, 0, 0, 2, 3]);
pub const DEV_COST: Counts = Counts::of([0, 0, 1, 1, 1]);

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Dev {
    Knight,
    Trailblazers,
    Harvest,
    Corner,
    Relic,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Face {
    /// A good: a resource (0–4) or an Ashfleet commodity (5–7).
    Resource(u8),
    Dev(Dev),
    /// An Ashfleet progress card (A8).
    Progress(crate::ashfleet::rules::Progress),
}

/// Card faces (same face, same card id): 0–4 are the resources, 5–9 the development kinds,
/// 10–12 Ashfleet's commodities and 13 on its progress cards.
pub fn face(id: CardId) -> Face {
    use crate::ashfleet::rules::{COMMODITY_IDS, Progress};
    match id.0 {
        r @ 0..=4 => Face::Resource(r as u8),
        5 => Face::Dev(Dev::Knight),
        6 => Face::Dev(Dev::Trailblazers),
        7 => Face::Dev(Dev::Harvest),
        8 => Face::Dev(Dev::Corner),
        9 => Face::Dev(Dev::Relic),
        c if COMMODITY_IDS.contains(&c) => Face::Resource((c - COMMODITY_IDS.start) as u8 + 5),
        c => Face::Progress(Progress::from_id(c)),
    }
}

/// The good a card is (a resource, or a commodity in Ashfleet), if it is one.
pub fn resource_of(id: CardId) -> Option<u8> {
    match face(id) {
        Face::Resource(r) => Some(r),
        _ => None,
    }
}

/// The card id of good `g` (a resource, or a commodity in Ashfleet).
pub fn good_id(g: u8) -> CardId {
    if (g as usize) < RESOURCES {
        CardId(g as u16)
    } else {
        CardId(crate::ashfleet::rules::COMMODITY_IDS.start + (g as u16 - RESOURCES as u16))
    }
}

pub fn dev_of(id: CardId) -> Option<Dev> {
    match face(id) {
        Face::Dev(d) => Some(d),
        _ => None,
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Terrain {
    Forest,
    Hills,
    Pasture,
    Fields,
    Mountain,
    Desert,
    /// Tidewild (T1.1): open water.
    Sea,
    /// Tidewild (T4): land that yields any resource its owner chooses.
    Vein,
    /// Tidewild (T8): not yet seen.
    Mist,
}

impl Terrain {
    /// R1.3: the one resource it yields (none for deserts, sea, mist, and veins, whose owner
    /// chooses).
    pub fn yields(self) -> Option<u8> {
        match self {
            Terrain::Forest => Some(0),
            Terrain::Hills => Some(1),
            Terrain::Pasture => Some(2),
            Terrain::Fields => Some(3),
            Terrain::Mountain => Some(4),
            Terrain::Desert | Terrain::Sea | Terrain::Vein | Terrain::Mist => None,
        }
    }

    /// Land: something can be built beside it (T3.2).
    pub fn is_land(self) -> bool {
        !matches!(self, Terrain::Sea | Terrain::Mist)
    }

    /// Takes a number token (R1.4, T8.2).
    pub fn numbered(self) -> bool {
        self.yields().is_some() || self == Terrain::Vein
    }
}

/// R3.3: how a round of turns goes.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Turns {
    /// One player per turn, round the table.
    Single,
    /// After each turn the player three seats on takes a second turn: no roll, no trading with
    /// players.
    Paired,
}

/// The components and turn rule for one table size (R1.1–R1.7, R3.3).
#[derive(Debug)]
pub struct Edition {
    /// `"standard"` or `"large"`: what the web calls it.
    pub name: &'static str,
    /// Table sizes it is for.
    pub seats: (u8, u8),
    /// Hexes per row of the island, top to bottom (R1.2).
    pub rows: &'static [u8],
    /// R1.3
    pub terrains: [(Terrain, usize); 6],
    /// R1.4: one per hex that isn't a desert.
    pub tokens: &'static [u8],
    /// R1.5: `None` is an open 3:1 landing, `Some(r)` the 2:1 landing for resource `r`.
    pub landings: &'static [Option<u8>],
    /// R1.6
    pub per_resource: usize,
    /// R1.7, in [`Dev`] order (card ids 5–9).
    pub dev_deck: [(Dev, usize); 5],
    /// Random numbers one layout uses (R2.1, R2.2, R2.4).
    pub layout_draws: u32,
    pub turns: Turns,
    map: OnceLock<Map>,
}

/// 3–4 players.
pub static STANDARD: Edition = Edition {
    name: "standard",
    seats: (3, 4),
    rows: &[3, 4, 5, 4, 3],
    terrains: [
        (Terrain::Forest, 4),
        (Terrain::Hills, 3),
        (Terrain::Pasture, 4),
        (Terrain::Fields, 4),
        (Terrain::Mountain, 3),
        (Terrain::Desert, 1),
    ],
    tokens: &[2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12],
    landings: &[None, None, None, None, Some(0), Some(1), Some(2), Some(3), Some(4)],
    per_resource: 19,
    dev_deck: [
        (Dev::Knight, 14),
        (Dev::Trailblazers, 2),
        (Dev::Harvest, 2),
        (Dev::Corner, 2),
        (Dev::Relic, 5),
    ],
    layout_draws: 64,
    turns: Turns::Single,
    map: OnceLock::new(),
};

/// 5–6 players: the larger island.
pub static LARGE: Edition = Edition {
    name: "large",
    seats: (5, 6),
    rows: &[3, 4, 5, 6, 5, 4, 3],
    terrains: [
        (Terrain::Forest, 6),
        (Terrain::Hills, 5),
        (Terrain::Pasture, 6),
        (Terrain::Fields, 6),
        (Terrain::Mountain, 5),
        (Terrain::Desert, 2),
    ],
    tokens: &[
        2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12,
    ],
    landings: &[None, None, None, None, None, Some(0), Some(1), Some(2), Some(2), Some(3), Some(4)],
    per_resource: 24,
    dev_deck: [
        (Dev::Knight, 20),
        (Dev::Trailblazers, 3),
        (Dev::Harvest, 3),
        (Dev::Corner, 3),
        (Dev::Relic, 5),
    ],
    layout_draws: 96,
    turns: Turns::Paired,
    map: OnceLock::new(),
};

pub const EDITIONS: [&Edition; 2] = [&STANDARD, &LARGE];

/// The edition a table of `seats` plays (R1.1). Out-of-range sizes get the nearest one; `setup`
/// refuses them.
pub fn edition(seats: u8) -> &'static Edition {
    if seats >= LARGE.seats.0 { &LARGE } else { &STANDARD }
}

impl Edition {
    /// The island (R1.2, R1.5).
    pub fn map(&self) -> &Map {
        self.map.get_or_init(|| Map::from_rows(self.rows, self.landings.len()))
    }

    pub fn hexes(&self) -> usize {
        self.map().hexes.len()
    }

    pub fn resource_cards(&self) -> usize {
        RESOURCES * self.per_resource
    }

    pub fn dev_cards(&self) -> usize {
        self.dev_deck.iter().map(|d| d.1).sum()
    }

    /// Card slots: resources first (slot `i` is resource `i / per_resource`), then development
    /// cards.
    pub fn cards(&self) -> usize {
        self.resource_cards() + self.dev_cards()
    }

    /// The deck in slot order (R1.6, R1.7).
    pub fn deck(&self) -> Vec<CardId> {
        let mut v: Vec<CardId> =
            (0..self.resource_cards()).map(|i| CardId((i / self.per_resource) as u16)).collect();
        for (k, (_, n)) in self.dev_deck.iter().enumerate() {
            v.extend(std::iter::repeat_n(CardId(5 + k as u16), *n));
        }
        v
    }
}

pub fn hot(token: u8) -> bool {
    token == 6 || token == 8
}

/// Ways to roll `n` with two dice (the dots under a number token).
pub fn pips(n: u8) -> u8 {
    match n {
        2..=7 => n - 1,
        8..=12 => 13 - n,
        _ => 0,
    }
}

pub const LAYOUT_BOUND: u32 = 1 << 30;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Layout {
    pub terrain: Vec<Terrain>,
    /// `None` on the desert.
    pub tokens: Vec<Option<u8>>,
    /// Per landing (in map order), its kind.
    pub landings: Vec<Option<u8>>,
    pub first: Seat,
}

pub(crate) fn fisher_yates<T>(items: &mut [T], values: &mut impl Iterator<Item = u32>) {
    for i in (1..items.len()).rev() {
        let j = values.next().unwrap_or(0) as usize % (i + 1);
        items.swap(i, j);
    }
}

/// R2.1, R2.2, R2.4: the island from `layout_draws` shared random numbers. Hot tokens go first,
/// each on the next hex (in a random order) that touches no hot token yet; the rest fill the
/// other hexes at random.
pub fn layout(values: &[u32], seats: u8) -> Layout {
    let ed = edition(seats);
    let m = ed.map();
    let mut it = values.iter().copied();
    let mut terrain: Vec<Terrain> =
        ed.terrains.iter().flat_map(|&(t, n)| std::iter::repeat_n(t, n)).collect();
    fisher_yates(&mut terrain, &mut it);
    let mut order: Vec<usize> =
        (0..ed.hexes()).filter(|&h| terrain[h] != Terrain::Desert).collect();
    fisher_yates(&mut order, &mut it);
    let (hots, mut cool): (Vec<u8>, Vec<u8>) = ed.tokens.iter().partition(|&&t| hot(t));
    fisher_yates(&mut cool, &mut it);
    let mut tokens: Vec<Option<u8>> = vec![None; ed.hexes()];
    let picked = spread(m, &order, hots.len()).unwrap_or_default();
    let mut hots = hots.into_iter();
    let mut rest = Vec::new();
    for &h in &order {
        match picked.contains(&h) {
            true => tokens[h] = hots.next(),
            false => rest.push(h),
        }
    }
    // Unreachable (both islands have room for every hot token apart), but never lose a token.
    let mut left: Vec<u8> = hots.chain(cool).collect();
    for h in rest {
        tokens[h] = left.pop();
    }
    let mut landings = ed.landings.to_vec();
    fisher_yates(&mut landings, &mut it);
    let first = (it.next().unwrap_or(0) % seats.max(1) as u32) as Seat;
    Layout { terrain, tokens, landings, first }
}

/// The first `k` hexes of `order`, taken in order, no two of them neighbours: each pick is the
/// next hex that touches none picked so far, backing up when that leads nowhere. Where picking
/// greedily works (always, on the standard island) this is exactly the greedy pick.
pub(crate) fn spread(m: &Map, order: &[usize], k: usize) -> Option<Vec<usize>> {
    fn go(m: &Map, order: &[usize], from: usize, k: usize, picked: &mut Vec<usize>) -> bool {
        if picked.len() == k {
            return true;
        }
        for i in from..order.len() {
            let h = order[i];
            if picked.iter().any(|&p| m.hexes[h].neighbours.contains(&(p as u8))) {
                continue;
            }
            picked.push(h);
            if go(m, order, i + 1, k, picked) {
                return true;
            }
            picked.pop();
        }
        false
    }
    let mut picked = Vec::with_capacity(k);
    go(m, order, 0, k, &mut picked).then_some(picked)
}

/// True if no two hot tokens are on neighbouring hexes of `m`.
pub fn hot_apart(m: &Map, tokens: &[Option<u8>]) -> bool {
    (0..m.hexes.len()).all(|h| {
        !tokens[h].is_some_and(hot)
            || m.hexes[h].neighbours.iter().all(|&n| !tokens[n as usize].is_some_and(hot))
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Building {
    pub owner: Seat,
    pub city: bool,
}

/// R7.2, T7.1: the longest run of `seat`'s routes, each side used once, never passing through
/// a corner where `blocked` says a rival stands (someone else's building; in Ashfleet also their
/// guard, A5.1). `ships` is a second kind of route (Tidewild's): the run changes between a road
/// and a ship only at a corner where `home` says `seat` has a building.
pub fn longest_route(
    m: &Map,
    roads: &[Option<Seat>],
    ships: Option<&[Option<Seat>]>,
    blocked: &dyn Fn(u8) -> bool,
    home: &dyn Fn(u8) -> bool,
    seat: Seat,
) -> u8 {
    // Per side: 0 none of ours, 1 our road, 2 our ship.
    let kind: Vec<u8> = (0..roads.len())
        .map(|s| {
            if roads[s] == Some(seat) {
                1
            } else if ships.is_some_and(|sh| sh.get(s).copied().flatten() == Some(seat)) {
                2
            } else {
                0
            }
        })
        .collect();
    if kind.iter().all(|&k| k == 0) {
        return 0;
    }
    struct Walk<'a> {
        m: &'a Map,
        kind: &'a [u8],
        blocked: &'a dyn Fn(u8) -> bool,
        home: &'a dyn Fn(u8) -> bool,
    }
    fn walk(w: &Walk, c: u8, came: u8, used: &mut Vec<bool>) -> u8 {
        let mut best = 0;
        for &s in &w.m.corners[c as usize].sides {
            let s = s as usize;
            let k = w.kind[s];
            if k == 0 || used[s] || (came != 0 && k != came && !(w.home)(c)) {
                continue;
            }
            let side = &w.m.sides[s];
            let other = if side.a == c { side.b } else { side.a };
            used[s] = true;
            let further = if (w.blocked)(other) { 0 } else { walk(w, other, k, used) };
            used[s] = false;
            best = best.max(1 + further);
        }
        best
    }
    let w = Walk { m, kind: &kind, blocked, home };
    let mut used = vec![false; kind.len()];
    let mut best = 0;
    for c in 0..m.corners.len() as u8 {
        if m.corners[c as usize].sides.iter().any(|&s| kind[s as usize] != 0) {
            best = best.max(walk(&w, c, 0, &mut used));
        }
    }
    best
}

#[cfg(test)]
mod tests {
    /// The web's reference panel and prompts read `web/src/lib/games/emberholm/rules.json`; it
    /// must be these. `UPDATE_RULES=1 cargo test -p game_emberholm` rewrites it.
    #[test]
    fn web_rules_match() {
        use super::*;
        use Terrain::*;
        let all = [Forest, Hills, Pasture, Fields, Mountain, Desert, Sea, Vein, Mist];
        let yields: serde_json::Map<String, serde_json::Value> = all
            .iter()
            .map(|t| {
                let name = serde_json::to_value(t).expect("terrain");
                (name.as_str().unwrap_or_default().to_string(), serde_json::json!(t.yields()))
            })
            .collect();
        use crate::ashfleet::rules as a;
        let ashfleet = serde_json::json!({
            "commodities": a::COMMODITY_NAMES,
            "costs": {
                "palisade": a::PALISADE_COST,
                "guard": a::GUARD_COST,
                "promote": a::PROMOTE_COST,
                "activate": a::ACTIVATE_COST,
                "kiln": a::KILN_COST,
            },
            "fleetSteps": a::FLEET_STEPS,
            "heldLimit": a::HELD_LIMIT,
            "palisades": a::PALISADES,
            "palisadeRoom": a::PALISADE_ROOM,
            "guardsPerRank": a::GUARDS_PER_RANK,
            "maxLevel": a::MAX_LEVEL,
            "tracks": a::TRACKS.iter().map(|t| serde_json::json!({
                "track": t,
                "commodity": t.commodity(),
                "point": a::point_card(*t),
            })).collect::<Vec<_>>(),
            "progress": a::PROGRESS.iter().map(|(p, n)| serde_json::json!({
                "kind": p,
                "track": p.track(),
                "count": n,
                "point": p.is_point(),
            })).collect::<Vec<_>>(),
            "editions": a::ASH_EDITIONS.iter().map(|e| (e.edition.to_string(), serde_json::json!({
                "perCommodity": e.per_commodity,
                "shields": e.shields,
            }))).collect::<serde_json::Map<_, _>>(),
        });
        let rules = serde_json::json!({
            "costs": { "road": ROAD_COST, "settlement": SETTLEMENT_COST, "city": CITY_COST, "card": DEV_COST },
            "winPoints": WIN_POINTS,
            "handLimit": HAND_LIMIT,
            "pieces": { "settlement": SETTLEMENTS, "city": CITIES, "road": ROADS },
            "yields": yields,
            "editions": EDITIONS.iter().map(|ed| (ed.name.to_string(), serde_json::json!({
                "seats": [ed.seats.0, ed.seats.1],
                "hexes": ed.hexes(),
                "terrains": ed.terrains.iter().map(|(t, n)| (serde_json::to_value(t).expect("terrain").as_str().unwrap_or_default().to_string(), serde_json::json!(n))).collect::<serde_json::Map<_, _>>(),
                "tokens": ed.tokens,
                "landings": ed.landings,
                "perResource": ed.per_resource,
                "devDeck": ed.dev_deck.iter().map(|(d, n)| (serde_json::to_value(d).expect("dev").as_str().unwrap_or_default().to_string(), serde_json::json!(n))).collect::<serde_json::Map<_, _>>(),
                "turns": ed.turns,
            }))).collect::<serde_json::Map<_, _>>(),
            // Each expansion's rules on its own (Tidewild's per scenario, below).
            "expansions": {
                "ashfleet": {
                    "winPoints": crate::modules::Config::ashfleet().rules().win_points,
                    "openingCity": crate::modules::Config::ashfleet().rules().opening_city,
                    "devDeck": crate::modules::Config::ashfleet().rules().dev_deck,
                },
            },
            "tidewild": {
                "shipCost": crate::tidewild::SHIP_COST,
                "ships": crate::tidewild::SHIPS,
                "goals": {
                    "loomCloth": crate::tidewild::goals::LOOM_CLOTH,
                    "stages": crate::tidewild::goals::STAGES,
                    "stageCost": crate::tidewild::goals::STAGE_COST,
                    "walls": crate::tidewild::goals::WALLS,
                    "raidCost": crate::tidewild::goals::RAID_COST,
                },
                "scenarios": crate::tidewild::scenarios::SCENARIOS.iter().map(|s| {
                    let r = s.rules();
                    serde_json::json!({
                        "id": r.id,
                        "winPoints": r.win_points,
                        "winWithAshfleet": r.win_with_ashfleet,
                        "ashfleetOk": r.ashfleet_ok,
                        "goal": r.goal,
                        "landfall": r.landfall,
                        "maps": EDITIONS.iter().map(|ed| (ed.name.to_string(), serde_json::json!(s.map_name(ed)))).collect::<serde_json::Map<_, _>>(),
                    })
                }).collect::<Vec<_>>(),
            },
            "ashfleet": ashfleet,
        });
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/emberholm/rules.json");
        let json = serde_json::to_string_pretty(&rules).expect("json") + "\n";
        if std::env::var_os("UPDATE_RULES").is_some() {
            std::fs::write(path, &json).expect("write rules.json");
        }
        let on_disk = std::fs::read_to_string(path).unwrap_or_default();
        assert!(
            on_disk == json,
            "rules.json is stale: run UPDATE_RULES=1 cargo test -p game_emberholm"
        );
    }

    use super::*;

    #[test]
    fn each_edition_has_every_card_and_hex() {
        // (cards per resource, knights, total development cards, hexes, landings)
        for (ed, want) in [(&STANDARD, (19, 14, 25, 19, 9)), (&LARGE, (24, 20, 34, 30, 11))] {
            let d = ed.deck();
            assert_eq!(d.len(), ed.cards());
            for r in 0..RESOURCES as u8 {
                assert_eq!(d.iter().filter(|&&c| resource_of(c) == Some(r)).count(), want.0);
            }
            assert_eq!(d.iter().filter(|&&c| dev_of(c) == Some(Dev::Knight)).count(), want.1);
            assert_eq!(d.iter().filter(|&&c| dev_of(c) == Some(Dev::Relic)).count(), 5);
            assert_eq!(ed.dev_cards(), want.2);
            assert_eq!(ed.hexes(), want.3);
            assert_eq!(ed.terrains.iter().map(|t| t.1).sum::<usize>(), ed.hexes());
            let deserts = ed.terrains.iter().find(|t| t.0 == Terrain::Desert).map_or(0, |t| t.1);
            assert_eq!(ed.tokens.len(), ed.hexes() - deserts);
            assert_eq!(ed.landings.len(), want.4);
            assert_eq!(ed.map().landings.len(), want.4);
            for s in ed.seats.0..=ed.seats.1 {
                assert!(std::ptr::eq(edition(s), ed));
            }
        }
    }

    #[test]
    fn layouts_follow_r2() {
        let mut x: u64 = 7;
        for (seats, ed) in [(4, &STANDARD), (6, &LARGE)] {
            for _ in 0..2000 {
                let values: Vec<u32> = (0..ed.layout_draws)
                    .map(|_| {
                        x = x.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                        ((x >> 33) as u32) % LAYOUT_BOUND
                    })
                    .collect();
                let l = layout(&values, seats);
                assert!(hot_apart(ed.map(), &l.tokens), "R2.1: {:?}", l.tokens);
                for (h, t) in l.terrain.iter().enumerate() {
                    assert_eq!(*t == Terrain::Desert, l.tokens[h].is_none());
                }
                let mut toks: Vec<u8> = l.tokens.iter().flatten().copied().collect();
                toks.sort_unstable();
                assert_eq!(toks, ed.tokens.to_vec());
                assert!(l.first < seats);
            }
        }
    }

    /// The layout must never run out of shared random numbers.
    #[test]
    fn layout_draws_cover_every_shuffle() {
        for ed in EDITIONS {
            let hexes = ed.hexes();
            let deserts = hexes - ed.tokens.len();
            let cool = ed.tokens.iter().filter(|&&t| !hot(t)).count();
            let used =
                (hexes - 1) + (hexes - deserts - 1) + (cool - 1) + (ed.landings.len() - 1) + 1;
            assert!(used <= ed.layout_draws as usize, "{}: {used}", ed.name);
        }
    }

    #[test]
    fn pips_count_the_ways_to_roll() {
        assert_eq!((2..=12).map(|n| pips(n) as u32).sum::<u32>(), 36);
        assert_eq!(pips(6), 5);
        assert_eq!(pips(12), 1);
    }
}
