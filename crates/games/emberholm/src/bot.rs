//! Legal moves for a seat (UI hints and random players) and the settler bot used for practice
//! tables and seats handed to a bot. The bot sees only what its seat knows.

use crate::rules::{
    CITY_COST, Counts, DEV_COST, Dev, RESOURCES, ROAD_COST, ROADS, SETTLEMENT_COST, dev_of, pips,
    resource_of,
};
use crate::{Action, Emberholm, Phase, Zone, total};
use agora_core::{CardRef, Game, PublicKnowledge, Seat, SeatKnowledge, trade::Offer as _};

/// The seat's resource cards by kind (it knows every one of its own).
pub fn my_counts(g: &Emberholm, sk: &SeatKnowledge) -> Counts {
    let mut c = Counts::ZERO;
    for &card in g.hand(sk.seat) {
        if let Some(r) = sk.get(card).and_then(resource_of) {
            c[r as usize] += 1;
        }
    }
    c
}

/// Cards from the seat's hand making up `cost`, if it has them.
pub fn pick(g: &Emberholm, sk: &SeatKnowledge, cost: &Counts) -> Option<Vec<CardRef>> {
    let mut need = *cost;
    let mut out = Vec::new();
    for &card in g.hand(sk.seat) {
        let Some(r) = sk.get(card).and_then(resource_of) else { continue };
        if need[r as usize] > 0 {
            need[r as usize] -= 1;
            out.push(card);
        }
    }
    (total(&need) == 0).then_some(out)
}

/// Development cards the seat may play now, one per kind, with typical choices.
fn plays(g: &Emberholm, sk: &SeatKnowledge) -> Vec<Action> {
    let mut out = Vec::new();
    if g.dev_played() {
        return out;
    }
    let mut seen = Vec::new();
    for &card in g.devs(sk.seat) {
        let Some(dev) = sk.get(card).and_then(dev_of) else { continue };
        if dev == Dev::Relic || g.bought().contains(&card) || seen.contains(&dev) {
            continue;
        }
        seen.push(dev);
        match dev {
            Dev::Knight | Dev::Trailblazers => {
                out.push(Action::Play { card, dev, resources: vec![] })
            }
            Dev::Harvest => {
                for a in 0..RESOURCES as u8 {
                    for b in a..RESOURCES as u8 {
                        let ok =
                            if a == b { g.bank(a) >= 2 } else { g.bank(a) >= 1 && g.bank(b) >= 1 };
                        if ok {
                            out.push(Action::Play { card, dev, resources: vec![a, b] });
                        }
                    }
                }
            }
            Dev::Corner => {
                for r in 0..RESOURCES as u8 {
                    out.push(Action::Play { card, dev, resources: vec![r] });
                }
            }
            Dev::Relic => {}
        }
    }
    out
}

fn relics(g: &Emberholm, sk: &SeatKnowledge) -> Vec<CardRef> {
    g.devs(sk.seat)
        .iter()
        .copied()
        .filter(|&c| sk.get(c).and_then(dev_of) == Some(Dev::Relic))
        .collect()
}

fn claim(g: &Emberholm, sk: &SeatKnowledge) -> Option<Action> {
    let r = relics(g, sk);
    let pk = PublicKnowledge(sk.known.clone());
    (!r.is_empty() && g.points(sk.seat, &pk) + r.len() as u8 >= g.rules().win_points)
        .then_some(Action::Claim { relics: r })
}

/// What the seat would discard on a 7: surplus over its next build first, most plentiful first.
pub(crate) fn discard(g: &Emberholm, sk: &SeatKnowledge, n: u8) -> Vec<CardRef> {
    let have = my_counts(g, sk);
    let keep = target(g, sk).map(|(_, c)| c).unwrap_or_default();
    let mut left = have;
    let mut out = Vec::new();
    for pass in 0..2 {
        while out.len() < n as usize {
            // Most plentiful resource still above what we keep (second pass: anything).
            let r = (0..crate::rules::GOODS)
                .filter(|&r| left[r] > if pass == 0 { keep[r] } else { 0 })
                .max_by_key(|&r| (left[r], std::cmp::Reverse(r)));
            let Some(r) = r else { break };
            left[r] -= 1;
            out.push(r as u8);
        }
    }
    let mut cards = Vec::new();
    for r in out {
        let card = g
            .hand(sk.seat)
            .iter()
            .copied()
            .find(|&c| sk.get(c).and_then(resource_of) == Some(r) && !cards.contains(&c));
        if let Some(c) = card {
            cards.push(c);
        }
    }
    cards
}

/// Every legal action worth listing for this seat. Builds and payments use cards the seat
/// knows it holds; trades list bank trades and answers to offers (not every possible offer).
pub fn legal(g: &Emberholm, sk: &SeatKnowledge) -> Vec<Action> {
    let seat = sk.seat;
    if !g.active_seats().contains(seat) {
        return vec![];
    }
    let have = my_counts(g, sk);
    let mut out = Vec::new();
    for m in g.modules() {
        m.bot_legal(g, sk, &mut out);
    }
    match g.phase() {
        Phase::Ash(_) | Phase::Tide(_) => {}
        Phase::Opening { .. } => {
            for c in g.legal_settlements(seat) {
                for s in g.opening_sides(c) {
                    out.push(Action::Settle { corner: c, side: s });
                }
            }
        }
        Phase::Roll => {
            out.push(Action::Roll);
            out.extend(plays(g, sk));
            out.extend(claim(g, sk));
        }
        Phase::Discard { owed } => {
            out.push(Action::Discard { cards: discard(g, sk, owed[seat as usize]) });
        }
        Phase::Robber { .. } => {
            out.extend(g.robber_moves(seat).map(|(hex, victim)| Action::Robber { hex, victim }));
        }
        Phase::Roads { .. } => {
            let sides = g.legal_sides(seat);
            if !g.free_route(seat) {
                out.push(Action::StopRoads);
            }
            out.extend(sides.into_iter().map(|side| Action::Road { side, pay: vec![] }));
        }
        Phase::Main => {
            for o in g.offers().iter().filter(|o| o.open_to(seat)) {
                if o.taker(seat).is_some() {
                    out.push(Action::Decline { id: o.id });
                    continue;
                }
                if let Some(give) = pick(g, sk, &o.want) {
                    out.push(Action::Accept { id: o.id, give });
                }
                if !o.declined.contains(&seat) {
                    out.push(Action::Decline { id: o.id });
                }
            }
            for o in g.offers().iter().filter(|o| o.from == seat) {
                out.extend(o.takers.iter().map(|t| Action::Choose { id: o.id, seat: t.seat }));
            }
            if seat != g.current() {
                return out;
            }
            if g.modules().all(|m| m.can_end(g, seat).is_ok()) {
                out.push(Action::End);
            }
            if let Some(pay) = pick(g, sk, &ROAD_COST) {
                for side in g.legal_sides(seat) {
                    out.push(Action::Road { side, pay: pay.clone() });
                }
            }
            if let Some(pay) = pick(g, sk, &SETTLEMENT_COST) {
                for corner in g.legal_settlements(seat) {
                    out.push(Action::Settlement { corner, pay: pay.clone() });
                }
            }
            if let Some(pay) = pick(g, sk, &CITY_COST) {
                for corner in g.legal_cities(seat) {
                    out.push(Action::City { corner, pay: pay.clone() });
                }
            }
            if !g.zones().is_empty(Zone::DevDeck)
                && let Some(pay) = pick(g, sk, &DEV_COST)
            {
                out.push(Action::Buy { pay });
            }
            let goods = g.goods() as u8;
            for r in 0..goods {
                let ratio = g.ratio(seat, r);
                if have[r as usize] < ratio {
                    continue;
                }
                let Some(give) = pick(g, sk, &Counts::one(r, ratio)) else { continue };
                for take in (0..goods).filter(|&t| t != r && g.bank(t) > 0) {
                    out.push(Action::Bank { good: r, give: give.clone(), take });
                }
            }
            out.extend(plays(g, sk));
            out.extend(claim(g, sk));
        }
        Phase::Laying | Phase::Over => {}
    }
    out
}

// ---- the bot ---------------------------------------------------------------------------

/// How good a corner is to settle: the dots of the hexes around it, a bonus for resources the
/// seat doesn't produce yet, and a little for a landing.
pub(crate) fn corner_score(g: &Emberholm, seat: Seat, corner: u8) -> i32 {
    let m = g.map();
    let mut produced = [false; RESOURCES];
    for (c, b) in g.buildings().iter().enumerate() {
        if b.is_some_and(|b| b.owner == seat) {
            for &h in &m.corners[c].hexes {
                if let Some(r) = g.terrain()[h as usize].yields() {
                    produced[r as usize] = true;
                }
            }
        }
    }
    let mut score = 0;
    for &h in &m.corners[corner as usize].hexes {
        let (Some(r), Some(t)) = (g.terrain()[h as usize].yields(), g.tokens()[h as usize]) else {
            continue;
        };
        let mut p = pips(t) as i32 * 10;
        if h == g.robber() {
            p /= 2;
        }
        // Brick and lumber matter early; ore and grain make cities.
        p += [3, 3, 1, 2, 2][r as usize];
        if !produced[r as usize] {
            p += 12;
            produced[r as usize] = true;
        }
        score += p;
    }
    for (l, kind) in m.landings.iter().zip(g.landings()) {
        let s = &m.sides[l.side as usize];
        if s.a == corner || s.b == corner {
            score += if kind.is_some() { 6 } else { 4 };
        }
    }
    score + g.modules().map(|m| m.bot_corner(g, seat, corner)).sum::<i32>()
}

/// The best place to head: score of the best free, spaced corner within two sides of `corner`.
fn reach_score(g: &Emberholm, seat: Seat, corner: u8) -> i32 {
    let m = g.map();
    let mut best = 0;
    let mut frontier = vec![corner];
    for depth in 0..3 {
        let mut next = Vec::new();
        for &c in &frontier {
            let free = g.buildings()[c as usize].is_none()
                && m.corners[c as usize]
                    .neighbours
                    .iter()
                    .all(|&n| g.buildings()[n as usize].is_none());
            if free && depth > 0 {
                best = best.max(corner_score(g, seat, c) - 4 * depth);
            }
            if g.buildings()[c as usize].is_some_and(|b| b.owner != seat) {
                continue;
            }
            next.extend(m.corners[c as usize].neighbours.iter().copied());
        }
        frontier = next;
    }
    best
}

/// The next thing worth building and its cost.
pub(crate) fn target(g: &Emberholm, sk: &SeatKnowledge) -> Option<(u8, Counts)> {
    let seat = sk.seat;
    if !g.legal_cities(seat).is_empty() {
        return Some((0, CITY_COST));
    }
    if !g.legal_settlements(seat).is_empty() {
        return Some((1, SETTLEMENT_COST));
    }
    if let Some(cost) = g.modules().find_map(|m| m.bot_target(g, sk)) {
        return Some((4, cost));
    }
    if g.road_count(seat) < ROADS && !g.legal_sides(seat).is_empty() && g.settlements(seat) < 5 {
        return Some((2, ROAD_COST));
    }
    if !g.zones().is_empty(Zone::DevDeck) {
        return Some((3, DEV_COST));
    }
    None
}

/// The leader among the others, by visible points.
fn threat(g: &Emberholm, seat: Seat, pk: &PublicKnowledge, s: Seat) -> i32 {
    if s == seat { 0 } else { 2 + g.points(s, pk) as i32 }
}

pub(crate) fn best_robber(g: &Emberholm, sk: &SeatKnowledge, pk: &PublicKnowledge) -> Action {
    let m = g.map();
    let seat = sk.seat;
    let mut best: Option<(i32, Action)> = None;
    for hex in 0..g.map().hexes.len() as u8 {
        if hex == g.robber() || !g.terrain()[hex as usize].is_land() {
            continue;
        }
        let t = g.tokens()[hex as usize].map_or(0, |t| pips(t) as i32);
        let mut score = 0;
        for &c in &m.hexes[hex as usize].corners {
            if let Some(b) = g.buildings()[c as usize] {
                let w = if b.city { 2 } else { 1 };
                if b.owner == seat {
                    score -= 40 * w * t.max(1);
                } else {
                    score += w * t * threat(g, seat, pk, b.owner);
                }
            }
        }
        let victims = g.victims(seat, hex);
        let victim = victims
            .iter()
            .copied()
            .max_by_key(|&v| (g.hand(v).len().min(8) as i32 * 2 + threat(g, seat, pk, v), v));
        if let Some(v) = victim {
            score += 3 * g.hand(v).len().min(6) as i32;
        }
        if best.as_ref().is_none_or(|b| score > b.0) {
            best = Some((score, Action::Robber { hex, victim }));
        }
    }
    best.map(|b| b.1)
        .or_else(|| g.robber_moves(seat).next().map(|(hex, victim)| Action::Robber { hex, victim }))
        .unwrap_or(Action::Robber { hex: g.robber(), victim: None })
}

fn best_side(g: &Emberholm, seat: Seat, sides: &[u8]) -> Option<u8> {
    let m = g.map();
    sides.iter().copied().max_by_key(|&s| {
        let side = &m.sides[s as usize];
        let far = [side.a, side.b].into_iter().map(|c| reach_score(g, seat, c)).max().unwrap_or(0);
        (far, std::cmp::Reverse(s))
    })
}

/// A bank trade that turns surplus into something the target still needs.
fn bank_trade(g: &Emberholm, sk: &SeatKnowledge, cost: &Counts) -> Option<Action> {
    let have = my_counts(g, sk);
    let missing = (0..RESOURCES).find(|&r| have[r] < cost[r] && g.bank(r as u8) > 0)?;
    for r in 0..RESOURCES {
        let ratio = g.ratio(sk.seat, r as u8);
        let spare = have[r].saturating_sub(cost[r]);
        if r != missing && spare >= ratio {
            let give = pick(g, sk, &Counts::one(r as u8, ratio))?;
            return Some(Action::Bank { good: r as u8, give, take: missing as u8 });
        }
    }
    None
}

pub(crate) fn wants(g: &Emberholm, sk: &SeatKnowledge) -> Counts {
    target(g, sk).map(|(_, c)| c).unwrap_or(SETTLEMENT_COST)
}

/// Cards still missing for `need` from `hand`.
fn deficit(hand: &Counts, need: &Counts) -> u32 {
    (0..RESOURCES).map(|r| need[r].saturating_sub(hand[r]) as u32).sum()
}

/// Whether trading `want` away for `gives` suits a seat holding `have` that is saving for `need`.
/// Judged by what the build still lacks before and after: take a trade that closes the gap
/// (at most one card more is paid than comes in), or one that costs the build nothing and brings
/// in two or more cards than it takes (every spare card is worth a quarter of one at the bank).
/// Never one that widens the gap: a needed card is worth more than a few spare ones.
pub(crate) fn trade_worth(have: &Counts, need: &Counts, gives: &Counts, want: &Counts) -> bool {
    if (0..RESOURCES).any(|r| want[r] > have[r]) {
        return false;
    }
    let mut after = *have;
    for r in 0..RESOURCES {
        after[r] = have[r] - want[r] + gives[r];
    }
    let (before, now) = (deficit(have, need), deficit(&after, need));
    let (got, paid) = (total(gives), total(want));
    match now.cmp(&before) {
        std::cmp::Ordering::Less => paid <= got + 1,
        std::cmp::Ordering::Equal => got >= paid + 2,
        std::cmp::Ordering::Greater => false,
    }
}

/// Accept an offer worth it by [`trade_worth`], unless the sender is close to winning.
fn worth_accepting(
    g: &Emberholm,
    sk: &SeatKnowledge,
    pk: &PublicKnowledge,
    o: &crate::Offer,
) -> bool {
    trade_worth(&my_counts(g, sk), &wants(g, sk), &o.gives, &o.want) && g.points(o.from, pk) < 8
}

/// An answer to an offer this seat may take: accepted when worth it and otherwise declined (one
/// to anyone only once).
fn answer(g: &Emberholm, sk: &SeatKnowledge, pk: &PublicKnowledge) -> Option<Action> {
    let seat = sk.seat;
    if let Some(o) = g.offers().iter().find(|o| o.to == Some(seat)) {
        return Some(match pick(g, sk, &o.want) {
            Some(give) if worth_accepting(g, sk, pk, o) => Action::Accept { id: o.id, give },
            _ => Action::Decline { id: o.id },
        });
    }
    g.offers()
        .iter()
        .find(|o| {
            o.to.is_none()
                && o.open_to(seat)
                && o.taker(seat).is_none()
                && !o.declined.contains(&seat)
        })
        .map(|o| match pick(g, sk, &o.want) {
            Some(give) if worth_accepting(g, sk, pk, o) => Action::Accept { id: o.id, give },
            _ => Action::Decline { id: o.id },
        })
}

/// The settler bot's move, or `None` to wait.
pub fn choose(g: &Emberholm, sk: &SeatKnowledge) -> Option<Action> {
    let seat = sk.seat;
    let legal = legal(g, sk);
    if legal.is_empty() {
        return None;
    }
    let pk = PublicKnowledge(sk.known.clone());
    let have = my_counts(g, sk);
    match g.phase() {
        Phase::Opening { .. } => {
            let corner = g
                .legal_settlements(seat)
                .into_iter()
                .max_by_key(|&c| (corner_score(g, seat, c), c))?;
            match best_side(g, seat, &g.opening_sides(corner)) {
                Some(side) => Some(Action::Settle { corner, side }),
                // No road from there: an expansion's opening (a Tidewild ship).
                None => legal.into_iter().next(),
            }
        }
        Phase::Ash(_) => crate::ashfleet::bot::answer(g, sk, &legal),
        Phase::Tide(_) => crate::tidewild::bot::answer(g, sk, &legal),
        Phase::Roll => {
            if let Some(c) = claim(g, sk) {
                return Some(c);
            }
            if let Some(a) = g.modules().find_map(|m| m.bot_before_roll(g, sk, &legal)) {
                return Some(a);
            }
            let blocked = g.map().hexes[g.robber() as usize]
                .corners
                .iter()
                .any(|&c| g.buildings()[c as usize].is_some_and(|b| b.owner == seat));
            if blocked
                && let Some(a) =
                    legal.iter().find(|a| matches!(a, Action::Play { dev: Dev::Knight, .. }))
            {
                return Some(a.clone());
            }
            Some(Action::Roll)
        }
        Phase::Discard { .. } | Phase::Roads { .. } if legal.len() == 1 => legal.into_iter().next(),
        Phase::Discard { .. } => legal.into_iter().next(),
        Phase::Robber { .. } => Some(best_robber(g, sk, &pk)),
        Phase::Roads { .. } => match best_side(g, seat, &g.legal_sides(seat)) {
            Some(side) => Some(Action::Road { side, pay: vec![] }),
            // Only an expansion's routes (Tidewild's ships) are left.
            None => legal.into_iter().next(),
        },
        Phase::Main if seat != g.current() => answer(g, sk, &pk),
        Phase::Main => main_move(g, sk, &pk, &have, &legal),
        Phase::Laying | Phase::Over => None,
    }
}

fn main_move(
    g: &Emberholm,
    sk: &SeatKnowledge,
    pk: &PublicKnowledge,
    have: &Counts,
    legal: &[Action],
) -> Option<Action> {
    let seat = sk.seat;
    if let Some(c) = claim(g, sk) {
        return Some(c);
    }
    if let Some(a) = answer(g, sk, pk) {
        return Some(a);
    }
    // Takers of an offer to anyone: trade with the one furthest from winning.
    for o in g.offers().iter().filter(|o| o.from == seat) {
        if let Some(t) = o.takers.iter().min_by_key(|t| (g.points(t.seat, pk), t.seat)) {
            return Some(Action::Choose { id: o.id, seat: t.seat });
        }
    }
    // Wait for answers to our own offers: ending the turn now would void them under the
    // answerer's feet.
    if g.offers().iter().any(|o| o.from == seat) {
        return None;
    }
    if let Some(a) = g.modules().find_map(|m| m.bot_main(g, sk, pk, legal)) {
        return Some(a);
    }
    // Development cards first: they may unlock a build.
    let card_of = |dev: Dev| {
        legal.iter().find_map(|a| match a {
            Action::Play { card, dev: d, .. } if *d == dev => Some(*card),
            _ => None,
        })
    };
    if !g.dev_played() {
        let need = wants(g, sk);
        let missing: Vec<u8> =
            (0..RESOURCES as u8).filter(|&r| have[r as usize] < need[r as usize]).collect();
        if let Some(card) = card_of(Dev::Harvest)
            && !missing.is_empty()
        {
            let a = missing[0];
            let b = missing.get(1).copied().unwrap_or(a);
            let ok = if a == b { g.bank(a) >= 2 } else { g.bank(a) >= 1 && g.bank(b) >= 1 };
            if ok {
                return Some(Action::Play { card, dev: Dev::Harvest, resources: vec![a, b] });
            }
        }
        if let Some(card) = card_of(Dev::Corner) {
            // Cards the seat can see in others' hands.
            let best = (0..RESOURCES as u8).max_by_key(|&r| {
                (0..g.seats())
                    .filter(|&s| s != seat)
                    .flat_map(|s| g.hand(s).iter())
                    .filter(|&&c| sk.get(c).and_then(resource_of) == Some(r))
                    .count()
            });
            if let Some(r) = best {
                let seen = (0..g.seats())
                    .filter(|&s| s != seat)
                    .flat_map(|s| g.hand(s).iter())
                    .filter(|&&c| sk.get(c).and_then(resource_of) == Some(r))
                    .count();
                if seen >= 3 {
                    return Some(Action::Play { card, dev: Dev::Corner, resources: vec![r] });
                }
            }
        }
        if let Some(card) = card_of(Dev::Trailblazers)
            && g.legal_settlements(seat).is_empty()
            && g.road_count(seat) + 2 <= ROADS
        {
            return Some(Action::Play { card, dev: Dev::Trailblazers, resources: vec![] });
        }
        let blocked = g.map().hexes[g.robber() as usize]
            .corners
            .iter()
            .any(|&c| g.buildings()[c as usize].is_some_and(|b| b.owner == seat));
        if let Some(card) = card_of(Dev::Knight)
            && (blocked || g.knights(seat) + 1 >= 3)
        {
            return Some(Action::Play { card, dev: Dev::Knight, resources: vec![] });
        }
    }
    if let Some(pay) = pick(g, sk, &CITY_COST) {
        let corner =
            g.legal_cities(seat).into_iter().max_by_key(|&c| (corner_score(g, seat, c), c));
        if let Some(corner) = corner {
            return Some(Action::City { corner, pay });
        }
    }
    if let Some(pay) = pick(g, sk, &SETTLEMENT_COST) {
        let corner =
            g.legal_settlements(seat).into_iter().max_by_key(|&c| (corner_score(g, seat, c), c));
        if let Some(corner) = corner {
            return Some(Action::Settlement { corner, pay });
        }
    }
    let target = target(g, sk);
    if matches!(target, Some((2, _)))
        && let Some(pay) = pick(g, sk, &ROAD_COST)
        && let Some(side) = best_side(g, seat, &g.legal_sides(seat))
    {
        return Some(Action::Road { side, pay });
    }
    if (matches!(target, Some((3, _)) | None) || total(have) >= 8)
        && !g.zones().is_empty(Zone::DevDeck)
        && let Some(pay) = pick(g, sk, &DEV_COST)
    {
        return Some(Action::Buy { pay });
    }
    if let Some((_, cost)) = target
        && let Some(trade) = bank_trade(g, sk, &cost)
    {
        return Some(trade);
    }
    // Ask the others, one at a time, for one card the target lacks against one spare card.
    let open = g.offers().iter().any(|o| o.from == seat);
    if let Some((_, cost)) = target
        && !open
        && g.lead().is_none()
        && g.offers_made(seat) < 2
    {
        let missing = (0..RESOURCES).find(|&r| have[r] < cost[r]);
        let spare =
            (0..RESOURCES).filter(|&r| have[r] > cost[r]).max_by_key(|&r| have[r] - cost[r]);
        if let (Some(m), Some(r)) = (missing, spare)
            && let Some(give) = pick(g, sk, &Counts::one(r as u8, 1))
        {
            let n = g.seats();
            let to = (seat + 1 + g.offers_made(seat)) % n;
            let to = if to == seat { (to + 1) % n } else { to };
            return Some(Action::Offer { to: Some(to), give, want: Counts::one(m as u8, 1) });
        }
    }
    Some(Action::End)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn c(v: [u8; RESOURCES]) -> Counts {
        let mut out = Counts::ZERO;
        for (r, n) in v.into_iter().enumerate() {
            out[r] = n;
        }
        out
    }
    // Resources 0..4; the bot saves for a city-ish need of two of resource 0.
    fn need() -> Counts {
        c([2, 0, 0, 0, 0])
    }

    #[test]
    fn takes_four_for_one_of_a_spare_card() {
        // Holds 2 of what it needs and 1 spare: gives the spare away for four others.
        assert!(trade_worth(
            &c([2, 1, 0, 0, 0]),
            &need(),
            &c([0, 0, 4, 0, 0]),
            &c([0, 1, 0, 0, 0])
        ));
    }
    #[test]
    fn takes_a_fair_swap_that_closes_the_gap() {
        assert!(trade_worth(
            &c([1, 1, 0, 0, 0]),
            &need(),
            &c([1, 0, 0, 0, 0]),
            &c([0, 1, 0, 0, 0])
        ));
    }
    #[test]
    fn refuses_an_even_swap_that_changes_nothing() {
        assert!(!trade_worth(
            &c([2, 1, 0, 0, 0]),
            &need(),
            &c([0, 0, 1, 0, 0]),
            &c([0, 1, 0, 0, 0])
        ));
        assert!(!trade_worth(
            &c([2, 1, 0, 0, 0]),
            &need(),
            &c([0, 0, 2, 0, 0]),
            &c([0, 1, 0, 0, 0])
        ));
    }
    #[test]
    fn refuses_to_give_up_a_needed_card_even_for_four() {
        assert!(!trade_worth(
            &c([2, 0, 0, 0, 0]),
            &need(),
            &c([0, 0, 4, 0, 0]),
            &c([1, 0, 0, 0, 0])
        ));
    }
    #[test]
    fn refuses_what_it_cannot_pay() {
        assert!(!trade_worth(
            &c([2, 0, 0, 0, 0]),
            &need(),
            &c([0, 0, 4, 0, 0]),
            &c([0, 1, 0, 0, 0])
        ));
    }
}
