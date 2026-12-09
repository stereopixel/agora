//! The practice-table bot: ranks the legal actions by a simple evaluation. Every action it
//! returns is a legal one (it picks from `legal_actions`), and each serving action spends
//! something, so a turn always ends.

use crate::cards::{self, Bonus, Kind, NOBLE, REGULAR_1, Tile};
use crate::rules::{self, Space};
use crate::{Action, Phase, Taproom, Zone};
use agora_core::{Seat, SeatKnowledge};

/// Tiles in the order the bot flips them: engines first.
const TILE_ORDER: [Tile; 9] = [
    Tile::Brewer,
    Tile::Cashbox,
    Tile::Barrel,
    Tile::Tables,
    Tile::Monk,
    Tile::Server,
    Tile::Dishwasher,
    Tile::Storage,
    Tile::Safe,
];

fn tile_rank(t: Tile) -> i32 {
    TILE_ORDER.iter().position(|&x| x == t).map_or(0, |i| 90 - i as i32 * 8)
}

pub fn choose(g: &Taproom, sk: &SeatKnowledge) -> Option<Action> {
    if !g.active_seats().contains(sk.seat) {
        return None;
    }
    let legal = g.legal_actions(sk);
    legal
        .into_iter()
        .map(|a| (score(g, sk, &a), a))
        .filter(|(s, _)| *s > i32::MIN)
        .fold(None, |best: Option<(i32, Action)>, (s, a)| match best {
            Some((bs, _)) if bs >= s => best,
            _ => Some((s, a)),
        })
        .map(|(_, a)| a)
}

use agora_core::Game;

fn score(g: &Taproom, sk: &SeatKnowledge, a: &Action) -> i32 {
    let seat = sk.seat;
    let p = g.player(seat);
    match (g.phase, a) {
        (Phase::Bonus, Action::Choose { option }) => match (g.turn, option) {
            (2, 0) | (3, 0) | (5, 1) | (7, 0) => 1,
            _ => 0,
        },
        (Phase::Bonus, Action::FreeUpgrade { tile }) => tile_rank(*tile),
        (Phase::Draw, Action::Keep) => 1,
        (Phase::Draw, Action::Redo) => i32::MIN,
        (Phase::Draft, Action::Pick { index }) => {
            let v = g.coasters[seat as usize][usize::from(*index)];
            draft_value(g, seat, v)
        }
        (Phase::Plan, Action::Place { die, space }) => {
            let Some(d) = p.dice.iter().find(|d| d.id == *die) else { return i32::MIN };
            place_value(g, seat, d.value, *space)
        }
        (Phase::Plan, Action::Ready) => 0,
        (Phase::Plan, _) => i32::MIN,
        (Phase::Serve, a) => serve_score(g, sk, a),
        _ => 0,
    }
}

/// How well a die of value `v` will work for this seat.
fn draft_value(g: &Taproom, seat: Seat, v: u8) -> i32 {
    let p = g.player(seat);
    let held = |x: u8| p.dice.iter().filter(|d| d.value == x).count();
    let wanted: usize = p
        .tables
        .iter()
        .flatten()
        .filter(|t| cards::table_card(t.face).is_some_and(|c| c.0 == v))
        .count();
    let mut s = if wanted > held(v) {
        40 + 10 * cards::table_card(g.guest_face_for(v)).map_or(0, |c| i32::from(c.1))
    } else {
        0
    };
    s += match v {
        5 => 25,
        6 | 1 => 20,
        _ => 8,
    };
    s - held(v) as i32 * 3
}

impl Taproom {
    /// Any table face needing die `v`, for valuing a draft pick.
    fn guest_face_for(&self, v: u8) -> agora_core::CardId {
        if v == 1 {
            REGULAR_1
        } else if v == 2 {
            NOBLE
        } else {
            cards::GUESTS.iter().position(|d| d.die == v).map_or(REGULAR_1, cards::guest_face)
        }
    }
}

fn place_value(g: &Taproom, seat: Seat, value: u8, space: Space) -> i32 {
    let p = g.player(seat);
    match space {
        Space::Table { index } => {
            let Some(Some(t)) = p.tables.get(usize::from(index)) else { return i32::MIN };
            let pay = cards::table_card(t.face).map_or(0, |c| i32::from(c.1));
            let boosted = i32::from(value < cards::table_card(t.face).map_or(0, |c| c.0));
            40 + pay * 10 - boosted * 6
        }
        Space::Cashbox => 20 + if p.is_up(Tile::Cashbox) { 20 } else { 0 },
        Space::Barrel => 18 + if p.is_up(Tile::Barrel) { 14 } else { 0 },
        Space::Brewer => {
            let per =
                i32::from(rules::brewer_beer(p.is_up(Tile::Brewer), p.drawn[Kind::Brewer.idx()]));
            10 + per * 14 - i32::from(value != 1 && value != 6) * 6
        }
        Space::Monk => 28 + if p.is_up(Tile::Monk) { 12 } else { 0 },
    }
}

fn serve_score(g: &Taproom, sk: &SeatKnowledge, a: &Action) -> i32 {
    let p = g.player(sk.seat);
    match a {
        Action::Remove { .. } => 10_000,
        Action::Deny { table } => {
            let face = p.tables.get(usize::from(*table)).and_then(|t| t.as_ref()).map(|t| t.face);
            if face == Some(REGULAR_1) { 600 } else { 500 }
        }
        Action::Skip => 0,
        Action::Nobles { count } => 8_000 + i32::from(*count),
        Action::Upgrade { tile, returns } => 5_000 + tile_rank(*tile) + i32::from(*returns) * 2,
        Action::Recruit { card } => {
            let Some(def) = sk.get(*card).and_then(cards::guest_def) else { return i32::MIN };
            let bonus = match def.bonus {
                Bonus::None => 0,
                Bonus::Card { .. } => 8,
                Bonus::Thalers { n } => i32::from(n) * 2,
                Bonus::Monk { n } => i32::from(n) * 3,
                Bonus::ServiceDenied => 2,
                Bonus::Noble => 10,
            };
            3_000 + i32::from(def.vp) * 20 + bonus + i32::from(def.pay) * 2 - i32::from(def.cost)
        }
        Action::Buy { kind } => {
            let have = g.zones.len(Zone::Supply(*kind)) as i32;
            let rank = match kind {
                Kind::Brewer => 60,
                Kind::Table => 50,
                Kind::Server => 55,
                Kind::Dishwasher => 20,
                Kind::Barback => 15,
            };
            1_000 + rank + have.min(1)
        }
        Action::Counter => {
            let next = rules::next_space(p.monastery);
            if matches!(cards::monastery_bonus(next), Bonus::None) { i32::MIN } else { 200 }
        }
        Action::Done => 0,
        _ => i32::MIN, // moving dice in phase F isn't worth it
    }
}
