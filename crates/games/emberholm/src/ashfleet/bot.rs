//! Ashfleet's legal moves (UI hints, random players) and the settler bot's Ashfleet play. The
//! base bot calls in here: [`legal`] adds to its list, [`answer`] plays the answer phases,
//! [`before_roll`] and [`main_move`] go first in its turn.

use super::rules::{
    ACTIVATE_COST, FLEET_STEPS, GUARD_COST, HELD_LIMIT, KILN_COST, PALISADE_COST, PROMOTE_COST,
    Progress, TRACKS, progress_of,
};
use super::{AshAction, AshPhase, Ask};
use crate::bot::{corner_score, discard, my_counts, pick, wants};
use crate::rules::{GOODS, RESOURCES, Terrain, pips, resource_of};
use crate::{Action, Emberholm, Phase, Zone, total};
use agora_core::{CardRef, PublicKnowledge, Seat, SeatKnowledge};

fn ash(act: AshAction) -> Action {
    Action::Ash { act }
}

/// Progress cards in hand with their kinds.
fn held(g: &Emberholm, sk: &SeatKnowledge) -> Vec<(CardRef, Progress)> {
    g.held(sk.seat)
        .iter()
        .filter_map(|&c| sk.get(c).and_then(progress_of).map(|p| (c, p)))
        .collect()
}

/// `n` cards of `goods` the seat holds (as many as it has, up to `n`).
fn some_of(g: &Emberholm, sk: &SeatKnowledge, goods: &[u8], n: u8) -> Vec<CardRef> {
    g.hand(sk.seat)
        .iter()
        .copied()
        .filter(|&c| sk.get(c).and_then(resource_of).is_some_and(|r| goods.contains(&r)))
        .take(n as usize)
        .collect()
}

/// A typical way to play each held card now (`None` if it can't be).
fn uses(g: &Emberholm, sk: &SeatKnowledge) -> Vec<Action> {
    let seat = sk.seat;
    let pk = PublicKnowledge(sk.known.clone());
    let a = g.a();
    let m = g.map();
    let mut out = Vec::new();
    let mut seen = Vec::new();
    for (card, kind) in held(g, sk) {
        if seen.contains(&kind) {
            continue;
        }
        seen.push(kind);
        let mut add = |at: Vec<u8>, who: Option<Seat>, pay: Vec<CardRef>| {
            out.push(ash(AshAction::Use { card, kind, at, seat: who, pay }));
        };
        let rivals = (1..g.seats()).map(|i| (seat + i) % g.seats());
        match kind {
            Progress::Charter | Progress::Press => {}
            Progress::Augury => {
                if g.phase() == &Phase::Roll {
                    add(vec![best_sum(g, seat).0, best_sum(g, seat).1], None, vec![]);
                }
                continue;
            }
            _ if g.phase() != &Phase::Main => continue,
            Progress::Wharf => {
                let res = some_of(g, sk, &[0, 1, 2, 3, 4], 1);
                if let (Some(&c), Some(r)) =
                    (res.first(), rivals.clone().find(|&s| !g.hand(s).is_empty()))
                {
                    add(vec![r], None, vec![c]);
                }
            }
            Progress::Broker => {
                for s in g.above(seat, &pk).into_iter().filter(|&s| !g.hand(s).is_empty()) {
                    add(vec![], Some(s), vec![]);
                }
            }
            Progress::Informer => {
                for s in rivals.clone().filter(|&s| !g.held(s).is_empty()) {
                    add(vec![], Some(s), vec![]);
                }
            }
            Progress::Turncoat => {
                for s in rivals.clone().filter(|&s| a.guards.iter().flatten().any(|x| x.owner == s))
                {
                    add(vec![], Some(s), vec![]);
                }
            }
            Progress::Factor => {
                if let Some(h) = best_factor(g, seat) {
                    add(vec![h], None, vec![]);
                }
            }
            Progress::Convoy => {
                let have = my_counts(g, sk);
                let most = (0..GOODS).max_by_key(|&r| have[r]).unwrap_or(0) as u8;
                add(vec![most], None, vec![]);
            }
            Progress::Hoard => {
                for r in 0..RESOURCES as u8 {
                    add(vec![r], None, vec![]);
                }
            }
            Progress::Levy => {
                for r in RESOURCES as u8..GOODS as u8 {
                    add(vec![r], None, vec![]);
                }
            }
            Progress::Tithe => {
                if !g.thief_locked()
                    && let crate::Action::Robber { hex, .. } = crate::bot::best_robber(g, sk, &pk)
                {
                    add(vec![hex], None, vec![]);
                }
            }
            Progress::Envoy => {
                if let Some(s) = (0..m.sides.len() as u8)
                    .find(|&s| g.route_of(s).is_some_and(|o| o != seat) && g.open_route(s))
                {
                    add(vec![s], None, vec![]);
                }
            }
            Progress::Plot => {
                for c in 0..m.corners.len() as u8 {
                    let joined =
                        m.corners[c as usize].sides.iter().any(|&s| g.route_of(s) == Some(seat));
                    if joined && g.rival_guard(c, seat) {
                        add(vec![c], None, vec![]);
                    }
                }
            }
            Progress::Arsonist
            | Progress::Alliance
            | Progress::Rally
            | Progress::Paddies
            | Progress::Quarry
            | Progress::Pathfinders => add(vec![], None, vec![]),
            Progress::Hoist => {
                if !a.hoist {
                    add(vec![], None, vec![]);
                }
            }
            Progress::Mason => {
                if let Some(&c) = g.palisade_corners(seat).first() {
                    add(vec![c], None, vec![]);
                }
            }
            Progress::Surveyor => {
                let ok: Vec<u8> = (0..g.tokens().len() as u8)
                    .filter(|&h| {
                        g.tokens()[h as usize].is_some_and(|t| ![2, 6, 8, 12].contains(&t))
                    })
                    .collect();
                if let [x, y, ..] = ok[..] {
                    add(vec![x, y], None, vec![]);
                }
            }
            Progress::Kiln => {
                if let Some(pay) = pick(g, sk, &KILN_COST)
                    && let Some(c) = g
                        .legal_cities(seat)
                        .into_iter()
                        .max_by_key(|&c| (corner_score(g, seat, c), c))
                {
                    add(vec![c], None, pay);
                }
            }
            Progress::Armourer => {
                for c in 0..a.guards.len() as u8 {
                    if g.promotion(seat, c).is_some() {
                        add(vec![c], None, vec![]);
                    }
                }
            }
        }
    }
    out
}

/// A9.3 Augury: the production dice that pay `seat` best (never a 7).
fn best_sum(g: &Emberholm, seat: Seat) -> (u8, u8) {
    let m = g.map();
    let gain = |sum: u8| -> i32 {
        let mut v = 0;
        for h in 0..m.hexes.len() {
            if g.tokens()[h] != Some(sum) || h == g.robber() as usize {
                continue;
            }
            for &c in &m.hexes[h].corners {
                if let Some(b) = g.buildings()[c as usize] {
                    let n = total(&g.yields(g.terrain()[h], b.city)) as i32;
                    v += if b.owner == seat { 3 * n } else { -n };
                }
            }
        }
        v
    };
    let best = (2..=12u8).filter(|&s| s != 7).max_by_key(|&s| (gain(s), s)).unwrap_or(6);
    let y = best.saturating_sub(6).max(1);
    (y, best - y)
}

/// A9.1 Factor: the land hex by `seat`'s buildings that it produces most from.
fn best_factor(g: &Emberholm, seat: Seat) -> Option<u8> {
    let m = g.map();
    (0..m.hexes.len() as u8)
        .filter(|&h| {
            g.terrain()[h as usize].yields().is_some()
                && m.hexes[h as usize]
                    .corners
                    .iter()
                    .any(|&c| g.buildings()[c as usize].is_some_and(|b| b.owner == seat))
        })
        .max_by_key(|&h| (g.tokens()[h as usize].map_or(0, pips), h))
}

/// Ashfleet moves to add to the base list.
pub fn legal(g: &Emberholm, sk: &SeatKnowledge) -> Vec<Action> {
    let seat = sk.seat;
    let mut out = Vec::new();
    if g.ashfleet().is_none() {
        return out;
    }
    match g.phase() {
        Phase::Ash(AshPhase::Answer { ask, owed, .. }) => {
            let owe = owed[seat as usize];
            if owe == 0 {
                return out;
            }
            match ask {
                Ask::Pillage => out.extend(
                    g.open_cities(seat)
                        .into_iter()
                        .map(|corner| ash(AshAction::Pillage { corner })),
                ),
                Ask::Defend => out.extend(
                    TRACKS
                        .into_iter()
                        .filter(|&t| !g.zones().is_empty(Zone::Progress(t as u8)))
                        .map(|track| ash(AshAction::Pick { track })),
                ),
                Ask::Overflow => {
                    out.extend(g.held(seat).iter().map(|&card| ash(AshAction::Drop { card })))
                }
                Ask::Cistern => out.extend(
                    (0..RESOURCES as u8)
                        .filter(|&r| g.bank(r) > 0)
                        .map(|good| ash(AshAction::Take { good })),
                ),
                Ask::Retreat { .. } => out.extend(
                    g.ask_retreats().into_iter().map(|corner| ash(AshAction::Retreat { corner })),
                ),
                Ask::Surrender { .. } => out.extend(
                    (0..g.a().guards.len() as u8)
                        .filter(|&c| g.a().guard(c).is_some_and(|x| x.owner == seat))
                        .map(|corner| ash(AshAction::Surrender { corner })),
                ),
                Ask::Recruit { .. } => {
                    out.push(ash(AshAction::Recruit { corner: None }));
                    out.extend(
                        g.raise_corners(seat)
                            .into_iter()
                            .map(|c| ash(AshAction::Recruit { corner: Some(c) })),
                    );
                }
                Ask::Gift { .. } | Ask::Halve => {
                    out.push(ash(AshAction::Give { cards: discard(g, sk, owe) }));
                }
                Ask::Owe { goods, .. } => {
                    out.push(ash(AshAction::Give { cards: some_of(g, sk, goods, owe) }))
                }
                Ask::Inform { from } => out
                    .extend(g.held(*from).iter().map(|&c| ash(AshAction::Grab { cards: vec![c] }))),
                Ask::Broker { from } => {
                    let n = (owe as usize).min(g.hand(*from).len());
                    out.push(ash(AshAction::Grab { cards: g.hand(*from)[..n].to_vec() }));
                }
            }
        }
        Phase::Roll if seat == g.current() => out.extend(uses(g, sk)),
        Phase::Main if seat == g.current() => {
            if g.held(seat).len() > HELD_LIMIT {
                out.extend(g.held(seat).iter().map(|&card| ash(AshAction::Drop { card })));
            }
            if let Some(pay) = pick(g, sk, &PALISADE_COST) {
                for corner in g.palisade_corners(seat) {
                    out.push(ash(AshAction::Palisade { corner, pay: pay.clone() }));
                }
            }
            for track in TRACKS {
                if let Ok(cost) = g.improvement(seat, track)
                    && let Some(pay) = pick(g, sk, &cost)
                {
                    let level = g.a().level(seat, track) + 1;
                    let metropolis = if g.wins_metropolis(seat, track, level) {
                        g.open_cities(seat).first().copied()
                    } else {
                        None
                    };
                    out.push(ash(AshAction::Improve { track, pay, metropolis }));
                }
            }
            if g.a().on_board(seat, 1) < 2
                && let Some(pay) = pick(g, sk, &GUARD_COST)
            {
                for corner in g.raise_corners(seat) {
                    out.push(ash(AshAction::Raise { corner, pay: pay.clone() }));
                }
            }
            let corners = 0..g.a().guards.len() as u8;
            if let Some(pay) = pick(g, sk, &PROMOTE_COST) {
                for corner in corners.clone().filter(|&c| g.promotion(seat, c).is_some()) {
                    out.push(ash(AshAction::Promote { corner, pay: pay.clone() }));
                }
            }
            if let Some(pay) = pick(g, sk, &ACTIVATE_COST) {
                for corner in corners.clone() {
                    if g.a().guard(corner).is_some_and(|x| x.owner == seat && !x.active) {
                        out.push(ash(AshAction::Activate { corner, pay: pay.clone() }));
                    }
                }
            }
            for (from, to) in g.guard_moves(seat) {
                out.push(ash(AshAction::Move { from, to }));
            }
            for corner in corners
                .filter(|&c| g.a().guard(c).is_some_and(|x| x.owner == seat) && g.a().ready(c))
            {
                out.extend(
                    g.chases(seat, corner)
                        .into_iter()
                        .map(|(hex, victim)| ash(AshAction::Chase { corner, hex, victim })),
                );
            }
            out.extend(uses(g, sk));
        }
        _ => {}
    }
    out
}

/// The settler's answer when the Ashfleet waits on it.
pub fn answer(g: &Emberholm, sk: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
    let seat = sk.seat;
    let Phase::Ash(AshPhase::Answer { ask, .. }) = g.phase() else { return None };
    match ask {
        Ask::Pillage => {
            let c = g
                .open_cities(seat)
                .into_iter()
                .min_by_key(|&c| (g.a().palisades[c as usize], corner_score(g, seat, c), c))?;
            Some(ash(AshAction::Pillage { corner: c }))
        }
        Ask::Defend => {
            let t = TRACKS
                .into_iter()
                .filter(|&t| !g.zones().is_empty(Zone::Progress(t as u8)))
                .max_by_key(|&t| (g.a().level(seat, t), t as u8))?;
            Some(ash(AshAction::Pick { track: t }))
        }
        Ask::Overflow => {
            let worst = held(g, sk).into_iter().min_by_key(|(_, k)| value(*k))?;
            Some(ash(AshAction::Drop { card: worst.0 }))
        }
        Ask::Cistern => {
            let need = wants(g, sk);
            let have = my_counts(g, sk);
            let r = (0..RESOURCES as u8)
                .filter(|&r| g.bank(r) > 0)
                .max_by_key(|&r| (need[r as usize].saturating_sub(have[r as usize]), r))?;
            Some(ash(AshAction::Take { good: r }))
        }
        Ask::Surrender { .. } => {
            let c = (0..g.a().guards.len() as u8)
                .filter_map(|c| {
                    g.a().guard(c).filter(|x| x.owner == seat).map(|x| (x.rank, x.active, c))
                })
                .min()?;
            Some(ash(AshAction::Surrender { corner: c.2 }))
        }
        Ask::Recruit { .. } => {
            let c = g.raise_corners(seat).into_iter().max_by_key(|&c| (guard_spot(g, seat, c), c));
            Some(ash(AshAction::Recruit { corner: c }))
        }
        Ask::Inform { from } => {
            let best = g
                .held(*from)
                .iter()
                .copied()
                .max_by_key(|&c| (sk.get(c).and_then(progress_of).map_or(0, value), c))?;
            Some(ash(AshAction::Grab { cards: vec![best] }))
        }
        _ => legal.first().cloned(),
    }
}

/// How much the bot values holding a card (it drops the least).
fn value(k: Progress) -> u8 {
    match k {
        Progress::Kiln | Progress::Hoard | Progress::Alliance | Progress::Broker => 9,
        Progress::Paddies | Progress::Quarry | Progress::Rally | Progress::Factor => 8,
        Progress::Pathfinders | Progress::Armourer | Progress::Mason | Progress::Levy => 6,
        Progress::Informer | Progress::Tithe | Progress::Hoist | Progress::Arsonist => 5,
        Progress::Turncoat | Progress::Augury | Progress::Convoy => 4,
        _ => 1,
    }
}

/// A corner for a guard: next to the robber's likely spots and the seat's own buildings.
fn guard_spot(g: &Emberholm, seat: Seat, corner: u8) -> i32 {
    let m = g.map();
    let mut v = 0;
    for &n in &m.corners[corner as usize].neighbours {
        if g.buildings()[n as usize].is_some_and(|b| b.owner == seat) {
            v += 2;
        }
    }
    for &h in &m.corners[corner as usize].hexes {
        v += g.tokens()[h as usize].map_or(0, |t| pips(t) as i32);
    }
    v
}

/// Before rolling: an Augury when it pays.
pub fn before_roll(g: &Emberholm, sk: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
    legal
        .iter()
        .find(|a| matches!(a, Action::Ash { act: AshAction::Use { kind: Progress::Augury, .. } }))
        .filter(|_| g.hand(sk.seat).len() < 6)
        .cloned()
}

/// The settler's Ashfleet moves on its turn, before the base game's builds; `None` hands over
/// to the base bot.
pub fn main_move(
    g: &Emberholm,
    sk: &SeatKnowledge,
    pk: &PublicKnowledge,
    legal: &[Action],
) -> Option<Action> {
    let seat = sk.seat;
    let a = g.a();
    let have = my_counts(g, sk);
    let find = |f: &dyn Fn(&AshAction) -> bool| {
        legal.iter().find(|x| matches!(x, Action::Ash { act } if f(act))).cloned()
    };
    let use_of = |k: Progress| find(&|x| matches!(x, AshAction::Use { kind, .. } if *kind == k));
    // The fleet is near: stand guards up until this seat pulls its weight.
    let near = a.fleet + 2 >= FLEET_STEPS;
    let short = a.strength(seat) < g.cities(seat).max(1);
    if near && short {
        if let Some(x) = use_of(Progress::Rally) {
            return Some(x);
        }
        if let Some(x) = find(&|x| matches!(x, AshAction::Activate { .. })) {
            return Some(x);
        }
    }
    // Cards that only help.
    for k in [
        Progress::Paddies,
        Progress::Quarry,
        Progress::Kiln,
        Progress::Factor,
        Progress::Mason,
        Progress::Alliance,
        Progress::Broker,
        Progress::Informer,
        Progress::Armourer,
    ] {
        if let Some(x) = use_of(k) {
            let useful = match k {
                Progress::Paddies => touching(g, seat, Terrain::Fields),
                Progress::Quarry => touching(g, seat, Terrain::Mountain),
                Progress::Factor => a.factor.is_none_or(|f| f.0 != seat),
                _ => true,
            };
            if useful {
                return Some(x);
            }
        }
    }
    if let Some(x) = use_of(Progress::Hoard) {
        let need = wants(g, sk);
        let r =
            (0..RESOURCES).max_by_key(|&r| (need[r].saturating_sub(have[r]), r)).unwrap_or(4) as u8;
        return Some(ash(AshAction::Use {
            card: match x {
                Action::Ash { act: AshAction::Use { card, .. } } => card,
                _ => return None,
            },
            kind: Progress::Hoard,
            at: vec![r],
            seat: None,
            pay: vec![],
        }));
    }
    if let Some(x) = use_of(Progress::Pathfinders)
        && g.legal_settlements(seat).is_empty()
    {
        return Some(x);
    }
    if let Some(x) = use_of(Progress::Tithe) {
        return Some(x);
    }
    if let Some(x) = use_of(Progress::Rally)
        && near
    {
        return Some(x);
    }
    if let Some(x) = use_of(Progress::Arsonist)
        && (0..g.seats())
            .any(|s| s != seat && g.points(s, pk) >= g.points(seat, pk) && g.hand(s).len() >= 8)
    {
        return Some(x);
    }
    // Cities first: points and commodities.
    if let Some(pay) = pick(g, sk, &crate::rules::CITY_COST)
        && let Some(corner) =
            g.legal_cities(seat).into_iter().max_by_key(|&c| (corner_score(g, seat, c), c))
    {
        return Some(Action::City { corner, pay });
    }
    // An improvement, towards a metropolis: the track this seat is furthest along that it can pay.
    let improve = TRACKS
        .into_iter()
        .filter_map(|t| {
            find(&|x| matches!(x, AshAction::Improve { track, .. } if *track == t))
                .map(|x| (a.level(seat, t), t, x))
        })
        .max_by_key(|(l, t, _)| (*l, *t as u8));
    if let Some((_, t, x)) = improve {
        if !a.hoist
            && let Some(h) = use_of(Progress::Hoist)
            && a.level(seat, t) >= 1
        {
            return Some(h);
        }
        return Some(x);
    }
    if let Some(pay) = pick(g, sk, &crate::rules::SETTLEMENT_COST)
        && let Some(corner) =
            g.legal_settlements(seat).into_iter().max_by_key(|&c| (corner_score(g, seat, c), c))
    {
        return Some(Action::Settlement { corner, pay });
    }
    // Enough guards to hold the island: about one strength per city.
    let guards = a.guards.iter().flatten().filter(|x| x.owner == seat).count() as u8;
    if guards < g.cities(seat).max(1)
        && let Some(pay) = pick(g, sk, &GUARD_COST)
        && let Some(corner) =
            g.raise_corners(seat).into_iter().max_by_key(|&c| (guard_spot(g, seat, c), c))
        && a.on_board(seat, 1) < 2
    {
        return Some(ash(AshAction::Raise { corner, pay }));
    }
    if guards > 0
        && g.cities(seat) >= 2
        && let Some(x) = find(&|x| matches!(x, AshAction::Promote { .. }))
        && total(&have) >= 6
    {
        return Some(x);
    }
    if near
        && short
        && let Some(x) = find(&|x| matches!(x, AshAction::Raise { .. }))
    {
        return Some(x);
    }
    if total(&have) > g.hand_limit(seat)
        && let Some(x) = find(&|x| matches!(x, AshAction::Palisade { .. }))
    {
        return Some(x);
    }
    // Chase the robber off this seat's hexes.
    let blocked = g.map().hexes[g.robber() as usize]
        .corners
        .iter()
        .any(|&c| g.buildings()[c as usize].is_some_and(|b| b.owner == seat));
    if blocked
        && let Some(Action::Robber { hex, victim }) = Some(crate::bot::best_robber(g, sk, pk))
        && let Some(x) = find(
            &|x| matches!(x, AshAction::Chase { hex: h, victim: v, .. } if *h == hex && *v == victim),
        )
    {
        return Some(x);
    }
    // TA4: chase the corsair off this seat's ships.
    let m = g.map();
    let robs_me = |h: u8| m.hexes[h as usize].sides.iter().any(|&s| g.route_of(s) == Some(seat));
    if let Some(x) = find(&|x| {
        matches!(x, AshAction::Chase { hex, victim: Some(_), .. }
            if g.thief_from(*hex).is_some_and(|h| h != g.robber() && robs_me(h)))
    }) {
        return Some(x);
    }
    // Over the progress limit: put back the least useful.
    if g.held(seat).len() > HELD_LIMIT
        && let Some((card, _)) = held(g, sk).into_iter().min_by_key(|(_, k)| value(*k))
    {
        return Some(ash(AshAction::Drop { card }));
    }
    None
}

fn touching(g: &Emberholm, seat: Seat, terrain: Terrain) -> bool {
    let m = g.map();
    (0..m.hexes.len()).any(|h| {
        g.terrain()[h] == terrain
            && m.hexes[h]
                .corners
                .iter()
                .any(|&c| g.buildings()[c as usize].is_some_and(|b| b.owner == seat))
    })
}
