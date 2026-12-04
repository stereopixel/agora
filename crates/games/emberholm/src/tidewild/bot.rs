//! Tidewild's part of the bot: its legal actions, picks, and ships toward land it can't reach.

use super::goals::{Goal, RAID_COST, STAGE_COST};
use super::{SHIP_COST, SHIPS, TideAction, TidePhase};
use crate::bot::{pick, wants};
use crate::rules::{Counts, RESOURCES};
use crate::{Action, Emberholm, Phase};
use agora_core::SeatKnowledge;
use std::collections::VecDeque;

/// Tidewild actions `sk.seat` may take now (moves only some, to keep the list short).
pub fn legal(g: &Emberholm, sk: &SeatKnowledge) -> Vec<TideAction> {
    if g.tidewild().is_none() {
        return vec![];
    }
    let seat = sk.seat;
    let mut out = Vec::new();
    match g.phase() {
        Phase::Opening { step } if g.opening_seat(*step) == seat => {
            for c in g.legal_settlements(seat) {
                for &s in &g.map().corners[c as usize].sides {
                    if g.opening_ship(c, s) {
                        out.push(TideAction::Settle { corner: c, side: s });
                    }
                }
            }
        }
        Phase::Robber { .. } if g.current() == seat => {
            out.extend(
                g.corsair_moves(seat)
                    .into_iter()
                    .map(|(hex, victim)| TideAction::Corsair { hex, victim }),
            );
        }
        Phase::Roads { .. } if g.current() == seat => {
            out.extend(
                g.legal_ship_sides(seat)
                    .into_iter()
                    .map(|side| TideAction::Ship { side, pay: vec![] }),
            );
        }
        Phase::Main if g.current() == seat => {
            if let Some(pay) = pick(g, sk, &SHIP_COST) {
                for side in g.legal_ship_sides(seat) {
                    out.push(TideAction::Ship { side, pay: pay.clone() });
                }
            }
            out.extend(
                g.ship_moves(seat)
                    .into_iter()
                    .take(12)
                    .map(|(from, to)| TideAction::Move { from, to }),
            );
            if g.can_work(seat)
                && let Some(pay) = pick(g, sk, &STAGE_COST)
            {
                out.push(TideAction::Work { pay });
            }
            if let Some(pay) = pick(g, sk, &RAID_COST) {
                out.extend(
                    g.raids(seat).into_iter().map(|hex| TideAction::Raid { hex, pay: pay.clone() }),
                );
            }
        }
        Phase::Tide(TidePhase::Pick { owed, .. }) if owed[seat as usize] > 0 => {
            out.push(TideAction::Pick { goods: picks(g, sk, owed[seat as usize]) });
        }
        _ => {}
    }
    out
}

/// T4.1: `n` resources, the ones the seat lacks most first, from what the bank has.
fn picks(g: &Emberholm, sk: &SeatKnowledge, n: u8) -> Vec<u8> {
    let want = wants(g, sk);
    let mut bank: Vec<usize> = (0..RESOURCES as u8).map(|r| g.bank(r)).collect();
    let mut out = Vec::new();
    let total: usize = bank.iter().sum();
    for _ in 0..(n as usize).min(total) {
        let r = (0..RESOURCES)
            .filter(|&r| bank[r] > 0)
            .max_by_key(|&r| {
                (want[r] as i32 - out.iter().filter(|&&x| x as usize == r).count() as i32, bank[r])
            })
            .unwrap_or(0);
        bank[r] -= 1;
        out.push(r as u8);
    }
    out
}

/// T14, T16: a corner on the works (until the seat stands there) or on a loom with cloth left.
pub fn corner_bonus(g: &Emberholm, seat: agora_core::Seat, corner: u8) -> i32 {
    let Some(k) = g.tidewild().and_then(|t| t.goal.as_ref()) else { return 0 };
    let m = g.map();
    let on = |h: u8| m.corners[corner as usize].hexes.contains(&h);
    match k.goal {
        Goal::Works if !g.can_work(seat) && k.spots.iter().any(|&h| on(h)) => 40,
        Goal::Weavers => {
            (0..k.spots.len()).filter(|&i| k.left[i] > 0 && on(k.spots[i])).count() as i32 * 20
        }
        _ => 0,
    }
}

/// The bot's answer in Tidewild's own phases.
pub fn answer(_: &Emberholm, _: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
    legal.iter().find(|a| matches!(a, Action::Tide { act: TideAction::Pick { .. } })).cloned()
}

/// Why `seat` would sail: kin or a keep to touch (T15, T17), the works to settle beside (T16),
/// or no settlement spot its roads reach. `None` when it has no reason or no ships left.
struct Voyage {
    touch: Vec<u8>,
    works: Vec<u8>,
    settling: bool,
}

fn voyage(g: &Emberholm, seat: agora_core::Seat) -> Option<Voyage> {
    let t = g.tidewild()?;
    let goal = |want: Goal| -> Vec<u8> {
        t.goal
            .as_ref()
            .filter(|k| k.goal == want)
            .map(|k| {
                let open = |i: &usize| k.goal == Goal::Works || k.left[*i] > 0;
                (0..k.spots.len()).filter(open).map(|i| k.spots[i]).collect()
            })
            .unwrap_or_default()
    };
    let touch = [goal(Goal::Kin), goal(Goal::Keeps)].concat();
    let works =
        if g.can_work(seat) || g.settlements(seat) >= 5 { vec![] } else { goal(Goal::Works) };
    let settling = g.legal_settlements(seat).is_empty() && g.settlements(seat) < 5;
    let reason = settling || !touch.is_empty() || !works.is_empty();
    (reason && t.ships_of(seat) < SHIPS).then_some(Voyage { touch, works, settling })
}

/// What to save for: the next stage (T16), a raid (T17), or a ship when there's a reason to sail.
pub fn target(g: &Emberholm, seat: agora_core::Seat) -> Option<Counts> {
    if g.can_work(seat) {
        return Some(STAGE_COST);
    }
    if !g.raids(seat).is_empty() {
        return Some(RAID_COST);
    }
    let sail = voyage(g, seat).is_some() && !g.legal_ship_sides(seat).is_empty();
    sail.then_some(SHIP_COST)
}

/// On its turn: a goal's paid move (a stage, a raid) when it can; else, when there's no settlement
/// spot its roads reach (or kin wait at sea, T15), a ship toward the nearest.
pub fn main_move(g: &Emberholm, sk: &SeatKnowledge, legal: &[Action]) -> Option<TideAction> {
    let t = g.tidewild()?;
    let seat = sk.seat;
    if let Some(act) = legal.iter().find_map(|a| match a {
        Action::Tide { act: act @ (TideAction::Work { .. } | TideAction::Raid { .. }) } => {
            Some(act.clone())
        }
        _ => None,
    }) {
        return Some(act);
    }
    let Voyage { touch, works, settling } = voyage(g, seat)?;
    let ships: Vec<(u8, &Vec<agora_core::CardRef>)> = legal
        .iter()
        .filter_map(|a| match a {
            Action::Tide { act: TideAction::Ship { side, pay } } => Some((*side, pay)),
            _ => None,
        })
        .collect();
    let m = g.map();
    // Where a settlement could go, once reached.
    let spot = |c: u8| {
        if m.corners[c as usize].hexes.iter().any(|h| touch.contains(h)) {
            return true;
        }
        (settling || m.corners[c as usize].hexes.iter().any(|h| works.contains(h)))
            && g.buildings()[c as usize].is_none()
            && !g.occupied(c)
            && m.corners[c as usize].neighbours.iter().all(|&n| g.buildings()[n as usize].is_none())
            && m.corners[c as usize].hexes.iter().any(|&h| g.terrain()[h as usize].numbered())
    };
    let far = |side: u8| {
        let s = &m.sides[side as usize];
        // The end away from what the ship continues.
        let joined = |c: u8| {
            g.buildings()[c as usize].is_some_and(|b| b.owner == seat)
                || m.corners[c as usize]
                    .sides
                    .iter()
                    .any(|&o| o != side && t.ships[o as usize] == Some(seat))
        };
        if joined(s.a) { s.b } else { s.a }
    };
    // Distance over open water from `from` to the nearest spot.
    let distance = |from: u8| {
        let mut seen = vec![false; m.corners.len()];
        let mut q = VecDeque::from([(from, 0u8)]);
        seen[from as usize] = true;
        while let Some((c, d)) = q.pop_front() {
            if spot(c) {
                return Some(d);
            }
            if d >= 24 {
                continue;
            }
            for &s in &m.corners[c as usize].sides {
                if !g.sea_side(s) || t.ships[s as usize].is_some() {
                    continue;
                }
                let o = if m.sides[s as usize].a == c {
                    m.sides[s as usize].b
                } else {
                    m.sides[s as usize].a
                };
                if !seen[o as usize] {
                    seen[o as usize] = true;
                    q.push_back((o, d + 1));
                }
            }
        }
        None
    };
    let (side, pay, _) = ships
        .into_iter()
        .filter_map(|(side, pay)| distance(far(side)).map(|d| (side, pay, d)))
        .min_by_key(|x| (x.2, x.0))?;
    Some(TideAction::Ship { side, pay: pay.clone() })
}
