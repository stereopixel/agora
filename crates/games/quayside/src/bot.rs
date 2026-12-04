//! A simple merchant. It keeps deeds next to its own lots, plans one trade for each cluster of
//! lots it owns, builds toward those plans (holding tiles that don't fit until the last year,
//! when it builds everything), accepts deals that leave it better off, and makes up to three
//! offers a year: lots next to its clusters, or tiles its plans need.
//!
//! It values a position as money plus what its businesses would earn for the rest of the game
//! if it built its tiles greedily now. Everything it reads is public, plus its own deeds.

use crate::map::{LOTS, neighbours};
use crate::rules::{LotState, YEARS, full_size, trade_income, trade_of};
use crate::{Action, Bundle, Offer, Phase, Quayside, Shop, pick_tiles};
use agora_core::{CardRef, Seat, SeatKnowledge, trade::Offer as _};

/// Offers a bot makes per year.
const OFFERS_PER_YEAR: u8 = 3;
/// A deal must be worth at least this much to the bot.
const MARGIN: i64 = 2_000;
const TRADES: u8 = 12;

pub fn choose(g: &Quayside, sk: &SeatKnowledge) -> Option<Action> {
    let me = sk.seat;
    if me >= g.seats() {
        return None;
    }
    match g.phase() {
        Phase::Keeping { kept } if !kept.contains(me) => Some(keep(g, sk)),
        Phase::Trading => trade(g, sk),
        Phase::Building if !g.is_done(me) => Some(build(g, sk)),
        _ => None,
    }
}

/// Keeps the deeds that touch its own lots, each other, or open ground.
fn keep(g: &Quayside, sk: &SeatKnowledge) -> Action {
    let me = sk.seat;
    let (_, keep) = g.deed_counts();
    let dealt: Vec<(CardRef, u8)> =
        g.deeds(me).iter().filter_map(|&c| sk.get(c).map(|id| (c, id.0 as u8))).collect();
    let lots = g.lots();
    let mut scored: Vec<(i32, CardRef)> = dealt
        .iter()
        .map(|&(c, lot)| {
            let mut s = 0;
            for &n in neighbours(lot) {
                let l = lots[n as usize];
                s += match l.owner {
                    Some(o) if o == me && l.shop.is_some() => 5,
                    Some(o) if o == me => 4,
                    Some(_) => 0,
                    None if dealt.iter().any(|&(_, d)| d == n) => 3,
                    None => 1,
                };
            }
            (s, c)
        })
        .collect();
    scored.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
    let mut deeds: Vec<CardRef> = scored.into_iter().take(keep).map(|(_, c)| c).collect();
    deeds.sort();
    Action::Keep { deeds }
}

/// Trades of this seat's tiles in hand.
fn hand(g: &Quayside, sk: &SeatKnowledge, seat: Seat) -> Vec<(CardRef, u8)> {
    g.tiles(seat).iter().filter_map(|&c| sk.get(c).and_then(trade_of).map(|t| (c, t))).collect()
}

/// Connected groups of the lots `seat` owns.
fn clusters(lots: &[LotState], seat: Seat) -> Vec<Vec<u8>> {
    let mut seen = [false; LOTS];
    let mut out = Vec::new();
    for start in 0..LOTS as u8 {
        if seen[start as usize] || lots[start as usize].owner != Some(seat) {
            continue;
        }
        seen[start as usize] = true;
        let mut group = vec![start];
        let mut i = 0;
        while i < group.len() {
            for &n in neighbours(group[i]) {
                if !seen[n as usize] && lots[n as usize].owner == Some(seat) {
                    seen[n as usize] = true;
                    group.push(n);
                }
            }
            i += 1;
        }
        out.push(group);
    }
    out
}

/// The trade each empty lot is saved for (None: free for anything). Each cluster of two or
/// more lots is planned for the trade it can grow furthest with what is built and in hand.
fn plan(lots: &[LotState], seat: Seat, hand: &[u8]) -> Vec<Option<u8>> {
    let mut out = vec![None; LOTS];
    for c in clusters(lots, seat) {
        if c.len() < 2 {
            continue;
        }
        let empty: Vec<u8> =
            c.iter().copied().filter(|&l| lots[l as usize].shop.is_none()).collect();
        if empty.is_empty() {
            continue;
        }
        let mut best: Option<(i32, u8)> = None;
        for t in 0..TRADES {
            let built = c.iter().filter(|&&l| lots[l as usize].shop == Some(t)).count() as i32;
            let held = hand.iter().filter(|&&h| h == t).count() as i32;
            let full = full_size(t) as i32;
            // A business of two pays no more than two lone shops: plan only what can reach 3.
            if built + held < 2 || built >= full {
                continue;
            }
            // Room to complete it here, and how close it already is.
            let reach = (built + held).min(full).min(built + empty.len() as i32);
            let fits = if built + empty.len() as i32 >= full { 3 } else { 0 };
            let score = 4 * built + 2 * reach + fits;
            if best.is_none_or(|(b, _)| score > b) {
                best = Some((score, t));
            }
        }
        let Some((_, t)) = best else { continue };
        let built = c.iter().filter(|&&l| lots[l as usize].shop == Some(t)).count();
        let held = hand.iter().filter(|&&h| h == t).count();
        // Save room for the tiles it holds and one more it hopes to trade for.
        let need = (full_size(t) as usize).saturating_sub(built).min(held + 1);
        // Save the lots nearest the trade's shops (or the cluster's start).
        let mut order: Vec<u8> =
            c.iter().copied().filter(|&l| lots[l as usize].shop == Some(t)).collect();
        if order.is_empty() {
            order.push(empty[0]);
        }
        let mut i = 0;
        let mut saved = Vec::new();
        while i < order.len() && saved.len() < need {
            let l = order[i];
            if lots[l as usize].shop.is_none() && !saved.contains(&l) {
                saved.push(l);
            }
            for &n in neighbours(l) {
                if lots[n as usize].owner == Some(seat) && !order.contains(&n) {
                    order.push(n);
                }
            }
            i += 1;
        }
        for l in saved {
            out[l as usize] = Some(t);
        }
    }
    out
}

/// Everything it builds this year: the placement that raises income most and fits the plan,
/// again and again until none is worth it. Before the last year, tiles that fit no plan go only
/// on lots the plan leaves free.
fn build(g: &Quayside, sk: &SeatKnowledge) -> Action {
    let me = sk.seat;
    let last = g.year() + 1 >= YEARS;
    let mut tiles = hand(g, sk, me);
    let trades: Vec<u8> = tiles.iter().map(|&(_, t)| t).collect();
    let mut lots = g.lots().to_vec();
    let plan = plan(&lots, me, &trades);
    let mut shops = Vec::new();
    loop {
        let mut best: Option<(i64, u8, usize)> = None;
        let mut tried = Vec::new();
        for (i, &(_, trade)) in tiles.iter().enumerate() {
            if tried.contains(&trade) {
                continue;
            }
            tried.push(trade);
            let before = trade_income(&lots, me, trade) as i64;
            for lot in 0..LOTS as u8 {
                let l = lots[lot as usize];
                if l.owner != Some(me) || l.shop.is_some() {
                    continue;
                }
                let fits = match plan[lot as usize] {
                    None => true,
                    Some(t) => t == trade,
                };
                if !fits && !last {
                    continue;
                }
                lots[lot as usize].shop = Some(trade);
                let gain = trade_income(&lots, me, trade) as i64 - before;
                lots[lot as usize].shop = None;
                let score = gain + if plan[lot as usize] == Some(trade) { 5_000 } else { 0 };
                if best.is_none_or(|(b, _, _)| score > b) {
                    best = Some((score, lot, i));
                }
            }
        }
        let Some((_, lot, i)) = best else { break };
        let (tile, trade) = tiles.remove(i);
        lots[lot as usize].shop = Some(trade);
        shops.push(Shop { lot, tile });
    }
    Action::Build { shops }
}

/// One seat's holdings, as the valuation sees them.
#[derive(Clone)]
struct Holdings {
    lots: Vec<LotState>,
    tiles: Vec<u8>,
    money: u32,
}

/// Money plus the income of building greedily now, for every year left (this one included).
fn worth(seat: Seat, h: &Holdings, years_left: u32) -> i64 {
    let mut lots = h.lots.clone();
    let mut tiles = h.tiles.clone();
    let mut empty: Vec<u8> = (0..LOTS as u8)
        .filter(|&l| lots[l as usize].owner == Some(seat) && lots[l as usize].shop.is_none())
        .collect();
    while !tiles.is_empty() && !empty.is_empty() {
        let mut best: Option<(i64, usize, usize)> = None;
        let mut tried: Vec<u8> = Vec::new();
        for (ti, &trade) in tiles.iter().enumerate() {
            if tried.contains(&trade) {
                continue;
            }
            tried.push(trade);
            let before = trade_income(&lots, seat, trade) as i64;
            for (li, &lot) in empty.iter().enumerate() {
                // A lot touching none of this trade's shops pays at most a lone shop.
                let touches = neighbours(lot).iter().any(|&n| {
                    let s = lots[n as usize];
                    s.owner == Some(seat) && s.shop == Some(trade)
                });
                if !touches && best.is_some_and(|(b, _, _)| b >= 10_000) {
                    continue;
                }
                lots[lot as usize].shop = Some(trade);
                let gain = trade_income(&lots, seat, trade) as i64 - before;
                lots[lot as usize].shop = None;
                if best.is_none_or(|(b, _, _)| gain > b) {
                    best = Some((gain, ti, li));
                }
            }
        }
        let Some((_, ti, li)) = best else { break };
        lots[empty[li] as usize].shop = Some(tiles[ti]);
        tiles.swap_remove(ti);
        empty.swap_remove(li);
    }
    let mut trades: Vec<u8> =
        lots.iter().filter(|l| l.owner == Some(seat)).filter_map(|l| l.shop).collect();
    trades.sort_unstable();
    trades.dedup();
    let income: u32 = trades.iter().map(|&t| trade_income(&lots, seat, t)).sum();
    // An empty lot or a spare tile still has some future.
    let spare = (empty.len().min(4) + tiles.len().min(4)) as i64 * 2_000;
    h.money as i64 + years_left as i64 * income as i64 + spare * years_left.saturating_sub(1) as i64
}

fn holdings(g: &Quayside, sk: &SeatKnowledge, seat: Seat) -> Holdings {
    Holdings {
        lots: g.lots().to_vec(),
        tiles: hand(g, sk, seat).into_iter().map(|(_, t)| t).collect(),
        money: g.money()[seat as usize],
    }
}

/// `seat`'s holdings after the offer goes through.
fn after(g: &Quayside, sk: &SeatKnowledge, seat: Seat, o: &Offer) -> Holdings {
    let mut h = holdings(g, sk, seat);
    let partner = o.to.unwrap_or(seat);
    for (from, to, b) in [(o.from, partner, &o.give), (partner, o.from, &o.take)] {
        for &l in &b.lots {
            h.lots[l as usize].owner = Some(to);
        }
        let trades: Vec<u8> =
            b.tiles.iter().filter_map(|&c| sk.get(c).and_then(trade_of)).collect();
        if to == seat {
            h.tiles.extend(&trades);
            h.money += b.money;
        }
        if from == seat {
            for t in trades {
                if let Some(i) = h.tiles.iter().position(|&x| x == t) {
                    h.tiles.swap_remove(i);
                }
            }
            h.money = h.money.saturating_sub(b.money);
        }
    }
    h
}

/// What the offer is worth to `seat` (positive: it gains).
fn gain(g: &Quayside, sk: &SeatKnowledge, seat: Seat, o: &Offer) -> i64 {
    let y = (YEARS - g.year()) as u32;
    worth(seat, &after(g, sk, seat, o), y) - worth(seat, &holdings(g, sk, seat), y)
}

/// Whether taking `o` (to anyone) with `tiles` can happen and pays.
fn worth_taking(g: &Quayside, sk: &SeatKnowledge, me: Seat, o: &Offer, tiles: &[CardRef]) -> bool {
    let concrete = Offer { to: Some(me), take: o.ask(tiles), ..o.clone() };
    g.holds(o.from, &o.give) && g.holds(me, &concrete.take) && gain(g, sk, me, &concrete) >= MARGIN
}

fn trade(g: &Quayside, sk: &SeatKnowledge) -> Option<Action> {
    let me = sk.seat;
    // Answer offers first.
    if let Some(o) = g.offers().iter().find(|o| o.to == Some(me)) {
        let ok = g.holds(o.from, &o.give) && g.holds(me, &o.take);
        return Some(if ok && gain(g, sk, me, o) >= MARGIN {
            Action::Accept { id: o.id, tiles: vec![] }
        } else {
            Action::Decline { id: o.id }
        });
    }
    // Offers to anyone: take one worth it, refuse the rest.
    if let Some(o) = g.offers().iter().find(|o| {
        o.to.is_none() && o.open_to(me) && o.taker(me).is_none() && !o.declined.contains(&me)
    }) {
        let tiles = pick_tiles(g.tiles(me), &o.take.trades, |c| sk.get(c).and_then(trade_of));
        return Some(match tiles {
            Some(tiles) if worth_taking(g, sk, me, o, &tiles) => Action::Accept { id: o.id, tiles },
            _ => Action::Decline { id: o.id },
        });
    }
    // Takers of its own offers to anyone: deal with the one with the least money.
    for o in g.offers().iter().filter(|o| o.from == me) {
        if let Some(t) = o.takers.iter().min_by_key(|t| (g.money()[t.seat as usize], t.seat)) {
            return Some(Action::Choose { id: o.id, seat: t.seat });
        }
    }
    if g.is_done(me) {
        return None;
    }
    let open = g.offers().iter().any(|o| o.from == me);
    if !open
        && g.offers_made(me) < OFFERS_PER_YEAR
        && let Some(a) = propose(g, sk)
    {
        return Some(a);
    }
    Some(Action::Done)
}

/// The candidate deal that leaves the bot best off, splitting the surplus with the partner so
/// a bot partner accepts it too.
fn propose(g: &Quayside, sk: &SeatKnowledge) -> Option<Action> {
    let me = sk.seat;
    let lots = g.lots();
    let money = g.money()[me as usize] as i64;
    let mine = hand(g, sk, me);
    let trades: Vec<u8> = mine.iter().map(|&(_, t)| t).collect();
    let plan = plan(lots, me, &trades);
    let wanted: Vec<u8> = {
        let mut w: Vec<u8> = plan.iter().flatten().copied().collect();
        w.sort_unstable();
        w.dedup();
        w
    };
    let mut candidates: Vec<Offer> = Vec::new();
    let offer = |to: Seat, give: Bundle, take: Bundle| Offer {
        id: u32::MAX,
        from: me,
        to: Some(to),
        give,
        take,
        takers: Vec::new(),
        declined: Vec::new(),
    };
    // Empty lots next to its own.
    for lot in 0..LOTS as u8 {
        let s = lots[lot as usize];
        let Some(owner) = s.owner else { continue };
        if owner == me || s.shop.is_some() {
            continue;
        }
        if neighbours(lot).iter().any(|&n| lots[n as usize].owner == Some(me)) {
            candidates.push(offer(
                owner,
                Bundle::default(),
                Bundle { lots: vec![lot], ..Bundle::default() },
            ));
        }
    }
    // Tiles its plans need: for money, or swapped for a tile it doesn't plan to use.
    let spare: Vec<(CardRef, u8)> = {
        let mut seen = Vec::new();
        mine.iter()
            .copied()
            .filter(|&(_, t)| {
                !wanted.contains(&t) && !seen.contains(&t) && {
                    seen.push(t);
                    true
                }
            })
            .collect()
    };
    for p in (0..g.seats()).filter(|&p| p != me) {
        let mut seen = Vec::new();
        for (card, t) in hand(g, sk, p) {
            if !wanted.contains(&t) || seen.contains(&t) {
                continue;
            }
            seen.push(t);
            let take = Bundle { tiles: vec![card], ..Bundle::default() };
            candidates.push(offer(p, Bundle::default(), take.clone()));
            for &(give, _) in &spare {
                candidates.push(offer(
                    p,
                    Bundle { tiles: vec![give], ..Bundle::default() },
                    take.clone(),
                ));
            }
        }
    }
    let mut best: Option<(i64, Offer)> = None;
    for mut o in candidates {
        let mine = gain(g, sk, me, &o);
        let Some(to) = o.to else { continue };
        let theirs = gain(g, sk, to, &o);
        // Money balances the deal so both come out ahead.
        let surplus = mine + theirs;
        if surplus < 2 * MARGIN + 5_000 {
            continue;
        }
        let pay = round_up(MARGIN - theirs + (surplus - 2 * MARGIN) / 2, 1_000);
        let ok = if pay >= 0 {
            o.give.money = pay as u32;
            pay <= money
        } else {
            o.take.money = (-pay) as u32;
            -pay <= g.money()[to as usize] as i64
        };
        if !ok || o.give.is_empty() && o.take.is_empty() {
            continue;
        }
        let left = mine - pay;
        if left >= MARGIN && best.as_ref().is_none_or(|(b, _)| left > *b) {
            best = Some((left, o));
        }
    }
    best.map(|(_, o)| Action::Offer { to: o.to, give: o.give, take: o.take })
}

fn round_up(v: i64, step: i64) -> i64 {
    (v + step - 1).div_euclid(step) * step
}
