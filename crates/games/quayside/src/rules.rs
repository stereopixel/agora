//! Pure rules: trades, the deal table, businesses and income.

use crate::map::{LOTS, neighbours};
use agora_core::{CardId, Seat, Standings};
use serde::{Deserialize, Serialize};

pub const YEARS: u8 = 6;
/// R1.5
pub const START_MONEY: u32 = 50_000;
pub const TRADES: usize = 12;
/// Deeds are cards `0..85` (card id = lot), tiles `85..175`.
pub const TILES: usize = 90;
pub const CARDS: usize = LOTS + TILES;

/// R1.4: trade `t` has full size `3 + t / 3`.
pub fn full_size(trade: u8) -> u8 {
    3 + trade / 3
}

pub const TRADE_NAMES: [&str; TRADES] = [
    "Chandler",
    "Sailmaker",
    "Lanterns",
    "Fishmonger",
    "Bakery",
    "Cooper",
    "Ropewalk",
    "Smokehouse",
    "Tavern",
    "Shipyard",
    "Warehouse",
    "Brewery",
];

/// What a card is.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Kind {
    Deed(u8),
    Tile(u8),
}

/// Tiles are laid out trade by trade, `full size + 3` of each (R1.4).
pub fn kind(id: CardId) -> Kind {
    let i = id.0 as usize;
    if i < LOTS {
        return Kind::Deed(i as u8);
    }
    let mut t = i - LOTS;
    for trade in 0..TRADES as u8 {
        let n = full_size(trade) as usize + 3;
        if t < n {
            return Kind::Tile(trade);
        }
        t -= n;
    }
    Kind::Tile(TRADES as u8 - 1)
}

/// The tile's trade, if `id` is a tile.
pub fn trade_of(id: CardId) -> Option<u8> {
    match kind(id) {
        Kind::Tile(t) => Some(t),
        Kind::Deed(_) => None,
    }
}

/// R3.1: (deeds dealt, deeds kept) for this player count and year (0-based).
pub fn deeds(players: u8, year: u8) -> (usize, usize) {
    match (players, year) {
        (3, 0) => (7, 5),
        (3, _) => (6, 4),
        (4, 0) => (6, 4),
        (4, _) => (5, 3),
        (_, 0..=2) => (5, 3),
        _ => (4, 2),
    }
}

/// R4.2: tiles each player draws this year.
pub fn tiles_drawn(players: u8, year: u8) -> usize {
    let (dealt, kept) = deeds(players, year);
    if year == 0 { dealt } else { kept }
}

/// R7.2: what one business of `size` pays, for a trade of `full` size.
const INCOMPLETE: [u32; 6] = [0, 10_000, 20_000, 40_000, 60_000, 80_000];
const COMPLETE: [u32; 7] = [0, 0, 0, 50_000, 80_000, 110_000, 140_000];

pub fn business_income(size: u8, full: u8) -> u32 {
    if size == full {
        COMPLETE[full as usize]
    } else {
        INCOMPLETE.get(size as usize).copied().unwrap_or(0)
    }
}

/// R7.3: what a connected group of `size` shops pays.
pub fn group_income(size: u8, full: u8) -> u32 {
    let complete = (size / full) as u32 * business_income(full, full);
    complete + business_income(size % full, full)
}

/// One lot as the rules see it.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LotState {
    pub owner: Option<Seat>,
    pub shop: Option<u8>,
}

/// A connected group of one owner's shops of one trade (R7.1).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Business {
    pub owner: Seat,
    pub trade: u8,
    pub lots: Vec<u8>,
    pub income: u32,
}

/// Connected groups of one owner's shops of one trade (R7.1), in lot order of their first lot,
/// each sorted. `keep` picks the lots that may start a group (a lot's group is all one owner and
/// trade, so filtering the start filters the group).
fn groups(lots: &[LotState], keep: impl Fn(&LotState) -> bool) -> Vec<(Seat, u8, Vec<u8>)> {
    let mut seen = vec![false; lots.len()];
    let mut out = Vec::new();
    for start in 0..lots.len() {
        let LotState { owner: Some(owner), shop: Some(trade) } = lots[start] else { continue };
        if seen[start] || !keep(&lots[start]) {
            continue;
        }
        seen[start] = true;
        let mut group = vec![start as u8];
        let mut i = 0;
        while i < group.len() {
            for &n in neighbours(group[i]) {
                let l = lots[n as usize];
                if !seen[n as usize] && l.owner == Some(owner) && l.shop == Some(trade) {
                    seen[n as usize] = true;
                    group.push(n);
                }
            }
            i += 1;
        }
        group.sort_unstable();
        out.push((owner, trade, group));
    }
    out
}

/// Every business on the board, in lot order of their first lot.
pub fn businesses(lots: &[LotState]) -> Vec<Business> {
    groups(lots, |_| true)
        .into_iter()
        .map(|(owner, trade, lots)| {
            let income = group_income(lots.len() as u8, full_size(trade));
            Business { owner, trade, lots, income }
        })
        .collect()
}

/// R7.4: each seat's income this year.
pub fn income(lots: &[LotState], seats: u8) -> Vec<u32> {
    let mut out = vec![0; seats as usize];
    for b in businesses(lots) {
        if let Some(v) = out.get_mut(b.owner as usize) {
            *v += b.income;
        }
    }
    out
}

/// What `seat`'s businesses of `trade` pay: the part of its income one placement can change.
pub fn trade_income(lots: &[LotState], seat: Seat, trade: u8) -> u32 {
    groups(lots, |l| l.owner == Some(seat) && l.shop == Some(trade))
        .iter()
        .map(|(_, _, g)| group_income(g.len() as u8, full_size(trade)))
        .sum()
}

/// R8.2: most money, then most shops on the board; still tied, the place is shared.
pub fn rank(money: &[u32], shops: &[u32]) -> Standings {
    Standings::ranked_by(
        money
            .iter()
            .enumerate()
            .map(|(s, &m)| (s as Seat, (m, shops.get(s).copied().unwrap_or(0)), m as i64)),
    )
}

#[cfg(test)]
mod tests {
    /// The web's reference panel reads `web/src/lib/games/quayside/rules.json`; it must be these
    /// tables. `UPDATE_RULES=1 cargo test -p game_quayside` rewrites it.
    #[test]
    fn web_rules_match() {
        let deeds = |p: u8| (0..super::YEARS).map(|y| super::deeds(p, y)).collect::<Vec<_>>();
        let rules = serde_json::json!({
            "years": super::YEARS,
            "deeds": { "3": deeds(3), "4": deeds(4), "5": deeds(5) },
            "income": { "incomplete": super::INCOMPLETE, "complete": super::COMPLETE },
        });
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/quayside/rules.json");
        let json = serde_json::to_string_pretty(&rules).expect("json") + "\n";
        if std::env::var_os("UPDATE_RULES").is_some() {
            std::fs::write(path, &json).expect("write rules.json");
        }
        let on_disk = std::fs::read_to_string(path).unwrap_or_default();
        assert!(
            on_disk == json,
            "rules.json is stale: run UPDATE_RULES=1 cargo test -p game_quayside"
        );
    }

    use super::*;

    #[test]
    fn ninety_tiles_three_trades_per_size() {
        let mut count = [0usize; TRADES];
        for id in LOTS..CARDS {
            match kind(CardId(id as u16)) {
                Kind::Tile(t) => count[t as usize] += 1,
                Kind::Deed(_) => panic!("card {id} should be a tile"),
            }
        }
        for t in 0..TRADES as u8 {
            assert_eq!(
                count[t as usize],
                full_size(t) as usize + 3,
                "R1.4 {}",
                TRADE_NAMES[t as usize]
            );
        }
        let sizes: Vec<u8> = (0..TRADES as u8).map(full_size).collect();
        assert_eq!(sizes, [3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6]);
    }
}
