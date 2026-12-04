//! The bot: a fixed priority list, never looping (every move costs time).

use crate::data::*;
use crate::map::{board, distance};
use crate::{Action, Dustreach, candidates};
use agora_core::Seat;

/// Hexes worth building toward: unconnected mines and land to farm.
fn goals(g: &Dustreach, seat: Seat) -> Vec<u8> {
    let b = board();
    let conn = g.connected(seat);
    (0..b.cells.len())
        .filter(|&h| !conn[h])
        .filter(|&h| {
            let st = &g.hexes[h];
            st.tiles.is_empty() && (st.resources.iter().any(|&r| r > 0) || st.farm.is_none())
        })
        .map(|h| h as u8)
        .collect()
}

fn goal_distance(goals: &[u8], hex: u8) -> u8 {
    let b = board();
    goals.iter().map(|&g| distance(&b.cells[hex as usize], &b.cells[g as usize])).min().unwrap_or(9)
}

pub fn choose(g: &Dustreach, seat: Seat) -> Option<Action> {
    if !g.active_seats_has(seat) {
        return None;
    }
    let me = &g.players[seat as usize];
    if let Some(l) = &g.look {
        let best = (0..l.cards.len()).max_by_key(|&i| card_value(l.cards[i])).unwrap_or(0);
        return Some(Action::Keep { keep: best as u8, swap: None });
    }
    if let Some(c) = &g.combat {
        if c.owed > 0 {
            return (0..AIRSHIP as u8)
                .find(|&u| c.units[u as usize] > 0)
                .map(|unit| Action::Assign { unit });
        }
        if c.drawn.is_some() {
            return Some(Action::Resolve);
        }
        for &card in &me.cards {
            if PERSONALITIES[card as usize].kind != PKind::Combat || c.used.contains(&card) {
                continue;
            }
            for t in 0..g.hexes[c.hex as usize].tiles.len() as u8 {
                for unit in [None, Some(0), Some(1), Some(2), Some(3), Some(4)] {
                    let a = Action::Use { card, target: Some(t), unit };
                    if card != ORDERLY && g.valid(seat, &a) {
                        return Some(a);
                    }
                }
            }
        }
        let left: u8 = c.units.iter().sum();
        let stop = c.steps >= 4 || left == 0 || (c.sanity == 0 && c.steps >= 2);
        return Some(if stop { Action::Withdraw } else { Action::Continue });
    }
    if let Some(&(s, hex)) = g.guards.first() {
        if s == seat {
            return Some(
                g.legal_guard_attacks(seat, hex).into_iter().next().unwrap_or(Action::Decline),
            );
        }
        return None;
    }
    let goals = goals(g, seat);
    let mut best: Option<(i32, Action)> = None;
    for a in candidates(g, seat) {
        let s = score(g, seat, &a, &goals);
        if s <= 0 || best.as_ref().is_some_and(|(b, _)| *b >= s) || !g.valid(seat, &a) {
            continue;
        }
        best = Some((s, a));
    }
    best.map(|(_, a)| a).or(Some(Action::Retrieve))
}

fn score(g: &Dustreach, seat: Seat, a: &Action, goals: &[u8]) -> i32 {
    let me = &g.players[seat as usize];
    let b = board();
    match a {
        Action::PlacePort { hex } => {
            100 - distance(&b.cells[*hex as usize], &b.cells[b.cells.len() / 2]) as i32
        }
        Action::Play { card, .. } => match *card {
            DONALD | GOLDBARON | COALBARON | IRONBARON | QUARTER => 94,
            LONGRANGE | DEMOLISH | AGENT => 0,
            _ => 60,
        },
        Action::Retrieve => {
            if me.hq() <= 1 {
                99
            } else {
                12
            }
        }
        Action::Mine { hex, good } => {
            let _ = hex;
            match *good as usize {
                PHOSPHATE => 92,
                GOLD => 88,
                _ => {
                    if me.stock[*good as usize] < 3 {
                        86
                    } else {
                        30
                    }
                }
            }
        }
        Action::Farm { farms } => 80 + 10 * farms.len() as i32,
        Action::Rail { slot, tracks } => {
            let end = tracks.last().map_or(0, |t| t[1]);
            let d = goal_distance(goals, end) as i32;
            60 - 6 * d + 4 * tracks.len() as i32 - *slot as i32
        }
        Action::Trade { steps } => {
            let need = me.stock[COAL] < 1 || me.stock[IRON] < 1;
            if steps.iter().all(|s| !s.export) && need {
                70 + steps.len() as i32
            } else if steps.iter().all(|s| s.export) && me.stock[COAL] + me.stock[IRON] > 6 {
                25
            } else {
                0
            }
        }
        Action::Buy { unit, count } => {
            let have: u8 = me.units.iter().sum();
            let cost = UNIT_INFO[*unit as usize].gold;
            if have >= 10 || me.stock[GOLD] < cost {
                0
            } else if matches!(*unit as usize, ARTILLERY | TRAIN)
                && me.units[*unit as usize] < 2
                && have >= 3
            {
                95 // big guns: Infantry barely scratch the large Sleepers
            } else if *unit as usize == ARMOURED_CAR && me.units[ARMOURED_CAR] == 0 && have >= 3 {
                80
            } else if *unit as usize == INFANTRY {
                (if have < 3 {
                    90
                } else if me.stock[GOLD] >= 6 {
                    60
                } else {
                    0
                }) + *count as i32
            } else if matches!(*unit as usize, ARTILLERY | TRAIN | ARMOURED_CAR) && have >= 3 {
                if have < 8 { 72 } else { 44 }
            } else {
                20
            }
        }
        Action::Recruit { .. } => {
            if me.cards.len() < 3 && me.stock[GOLD] >= 2 {
                33
            } else {
                0
            }
        }
        Action::Attack { hex, force } => {
            let units: u8 = force.iter().sum();
            let st = &g.hexes[*hex as usize];
            let known = st.tiles.iter().all(|t| t.face.is_some());
            let weak = st.tiles.iter().filter_map(|t| t.info()).all(|i| i.3 <= 6);
            if units >= 4 && SANITY >= 3 && (!known || weak) { 72 } else { 0 }
        }
        _ => 0,
    }
}

/// How much the bot wants a Personality card.
fn card_value(card: u8) -> i32 {
    match card {
        FARMGUARD | BATTERY | DIGGER | CAR_ARMOUR | TRAIN_ARMOUR | AIR_ARMOUR | GOLDBARON
        | DONALD => 8,
        CORN | CATTLE | SHEEP | RAILS | SLAYER => 6,
        _ => 3,
    }
}
