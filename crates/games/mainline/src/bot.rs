//! The practice-table bot. It plans the cheapest set of routes that joins its tickets' cities,
//! saves the cards those routes need, and claims the one it can least afford to lose. It knows
//! only what its seat knows, and every turn it takes ends.

use crate::flow::Hand;
use crate::map::{CITIES, ROUTES, Route};
use crate::rules::{self, Colour, Network};
use crate::{Action, Mainline, Phase, Zone};
use agora_core::{CardRef, Seat, SeatKnowledge};

/// More tickets are worth drawing only with at least this many trains left.
const TRAINS_FOR_TICKETS: u8 = 18;

pub fn choose(g: &Mainline, sk: &SeatKnowledge) -> Option<Action> {
    let seat = sk.seat;
    if !g.legal_seat(seat) {
        return None;
    }
    match g.phase {
        Phase::FirstTickets => Some(keep(g, sk, rules::KEEP_FIRST)),
        Phase::Tickets => Some(keep(g, sk, 1)),
        Phase::Tunnel => {
            let legal = g.legal(sk);
            legal.into_iter().next()
        }
        Phase::Turn => turn(g, sk),
        _ => None,
    }
}

fn held(g: &Mainline, sk: &SeatKnowledge, zone: Zone) -> Vec<(CardRef, u8)> {
    let id = |&c: &CardRef| sk.get(c).and_then(rules::ticket_id).map(|t| (c, t));
    g.zones.cards(zone).iter().filter_map(id).collect()
}

/// The routes still to claim for these tickets, and the tickets that can't be joined any more.
struct Plan {
    routes: Vec<u8>,
    trains: u32,
    lost: Vec<u8>,
}

/// What a route costs the plan: its spaces, a little more where cards are harder to come by.
fn weight(r: &Route) -> u32 {
    let hard = u32::from(r.tunnel) * 6 + u32::from(r.ferry) * 6 + u32::from(r.colour.is_some()) * 2;
    u32::from(r.len) * 10 + 4 + hard
}

/// Joins the tickets' cities one ticket at a time, each along the cheapest way given what is
/// already owned or planned: the ticket hardest to do first.
fn plan(g: &Mainline, seat: Seat, tickets: &[u8]) -> Plan {
    let mut planned: Vec<u8> = vec![];
    let mut lost = vec![];
    let mut order = tickets.to_vec();
    order.sort_by_key(|&t| (std::cmp::Reverse(rules::ticket(t).points), t));
    let free: Vec<bool> = (0..ROUTES.len() as u8).map(|r| g.may_claim(seat, r).is_ok()).collect();
    for t in order {
        let (from, to) = (rules::ticket(t).a, rules::ticket(t).b);
        let cost = |r: u8| {
            if g.owners[usize::from(r)] == Some(seat) || planned.contains(&r) {
                Some(0)
            } else {
                free[usize::from(r)].then(|| weight(&ROUTES[usize::from(r)]))
            }
        };
        match path(from, to, cost) {
            Some(way) => {
                for r in way {
                    if g.owners[usize::from(r)].is_none() && !planned.contains(&r) {
                        planned.push(r);
                    }
                }
            }
            None => lost.push(t),
        }
    }
    let trains = planned.iter().map(|&r| u32::from(ROUTES[usize::from(r)].len)).sum();
    Plan { routes: planned, trains, lost }
}

/// Cheapest way between two cities over the routes `cost` allows.
fn path(from: u8, to: u8, cost: impl Fn(u8) -> Option<u32>) -> Option<Vec<u8>> {
    let mut dist = [u32::MAX; CITIES.len()];
    let mut via: [Option<u8>; CITIES.len()] = [None; CITIES.len()];
    let mut done = [false; CITIES.len()];
    dist[usize::from(from)] = 0;
    while let Some(c) =
        (0..CITIES.len()).filter(|&c| !done[c] && dist[c] < u32::MAX).min_by_key(|&c| dist[c])
    {
        if c == usize::from(to) {
            break;
        }
        done[c] = true;
        for (i, r) in ROUTES.iter().enumerate() {
            if usize::from(r.a) != c && usize::from(r.b) != c {
                continue;
            }
            let other = usize::from(if usize::from(r.a) == c { r.b } else { r.a });
            if let Some(w) = cost(i as u8)
                && dist[c] + w < dist[other]
            {
                dist[other] = dist[c] + w;
                via[other] = Some(i as u8);
            }
        }
    }
    let mut way = vec![];
    let mut at = to;
    while at != from {
        let r = via[usize::from(at)]?;
        way.push(r);
        let route = &ROUTES[usize::from(r)];
        at = if route.a == at { route.b } else { route.a };
    }
    Some(way)
}

/// Keeps the tickets worth most for the trains they take, with some to spare.
fn keep(g: &Mainline, sk: &SeatKnowledge, least: usize) -> Action {
    let seat = sk.seat;
    let offered = held(g, sk, Zone::Offered(seat));
    let have: Vec<u8> = held(g, sk, Zone::Held(seat)).iter().map(|&(_, t)| t).collect();
    let trains = u32::from(g.player(seat).trains);
    let value = |mask: u32| {
        let pick: Vec<u8> = offered
            .iter()
            .enumerate()
            .filter(|(i, _)| mask >> i & 1 == 1)
            .map(|(_, x)| x.1)
            .collect();
        let all: Vec<u8> = have.iter().chain(&pick).copied().collect();
        let p = plan(g, seat, &all);
        let points = |t: &u8| i32::from(rules::ticket(*t).points);
        let gain: i32 =
            pick.iter().map(|t| if p.lost.contains(t) { -points(t) } else { points(t) }).sum();
        // Trains the plan needs beyond a comfortable share cost more than they earn.
        let over = p.trains.saturating_sub(trains * 7 / 10) as i32;
        gain * 2 - p.trains as i32 - over * 6
    };
    let best = (1u32..1 << offered.len())
        .filter(|m| m.count_ones() as usize >= least)
        .max_by_key(|&m| (value(m), std::cmp::Reverse(m)))
        .unwrap_or(1);
    let pick = offered.iter().enumerate().filter(|(i, _)| best >> i & 1 == 1);
    Action::KeepTickets { cards: pick.map(|(_, x)| x.0).collect() }
}

fn turn(g: &Mainline, sk: &SeatKnowledge) -> Option<Action> {
    let seat = sk.seat;
    let me = g.player(seat);
    let mine: Vec<u8> = held(g, sk, Zone::Held(seat)).iter().map(|&(_, t)| t).collect();
    let net = Network::of(&g.owners, seat);
    let open: Vec<u8> = mine
        .iter()
        .copied()
        .filter(|&t| !net.joined(rules::ticket(t).a, rules::ticket(t).b))
        .collect();
    let plan = plan(g, seat, &open);
    let hand = Hand::of(g, sk);
    // The end is near when anyone's trains are low.
    let fewest = g.players.iter().map(|p| p.trains).min().unwrap_or(0);
    let ending = g.last.is_some() || fewest <= 6;

    if !g.drawn {
        if let Some(a) = station(g, seat, &mine, &hand, ending) {
            return Some(a);
        }
        let wanted = plan.routes.iter().copied().filter(|_| plan.trains <= u32::from(me.trains));
        let ready = |r: u8| {
            let route = &ROUTES[usize::from(r)];
            hand.ways(route.colour, usize::from(route.len), usize::from(route.ferry))
                .into_iter()
                .min_by_key(|w| (spent_locos(&hand, w), needed(&plan, &hand, w)))
        };
        // Short grey links and single lines in busy places go first; then whatever is longest.
        let next = wanted.filter_map(|r| ready(r).map(|w| (r, w))).max_by_key(|(r, w)| {
            let route = &ROUTES[usize::from(*r)];
            (
                rules::points(route.len) * 2 + scarcity(g, route),
                std::cmp::Reverse(spent_locos(&hand, w)),
                std::cmp::Reverse(*r),
            )
        });
        if let Some((route, cards)) = next {
            return Some(Action::Claim { route, cards });
        }
        // Nothing left to join, or no time left to: the longest route the hand can pay for.
        if open.len() == plan.lost.len() || ending || plan.trains > u32::from(me.trains) {
            let spare = (0..ROUTES.len() as u8)
                .filter(|&r| g.may_claim(seat, r).is_ok())
                .filter(|&r| ending || ROUTES[usize::from(r)].len >= 3)
                .filter_map(|r| ready(r).map(|w| (r, w)))
                .max_by_key(|(r, _)| {
                    let route = &ROUTES[usize::from(*r)];
                    let joins = touches(g, seat, route);
                    (rules::points(route.len) * 2 + i32::from(joins), std::cmp::Reverse(*r))
                });
            if let Some((route, cards)) = spare {
                return Some(Action::Claim { route, cards });
            }
            let hopeless = open.is_empty() && !ending && me.trains >= TRAINS_FOR_TICKETS;
            if hopeless && !g.zones.is_empty(Zone::Tickets) {
                return Some(Action::DrawTickets);
            }
        }
    }
    draw(g, sk, &plan, &hand).or_else(|| g.legal(sk).into_iter().next())
}

fn touches(g: &Mainline, seat: Seat, route: &Route) -> bool {
    ROUTES
        .iter()
        .zip(&g.owners)
        .any(|(r, o)| *o == Some(seat) && [r.a, r.b].iter().any(|c| *c == route.a || *c == route.b))
}

/// How hard it would be to go round this route: few other free routes at one end.
fn scarcity(g: &Mainline, route: &Route) -> i32 {
    let left = |c: u8| {
        ROUTES.iter().zip(&g.owners).filter(|(r, o)| o.is_none() && (r.a == c || r.b == c)).count()
    };
    6 - (left(route.a).min(left(route.b)) as i32).min(6)
}

fn spent_locos(hand: &Hand, way: &[CardRef]) -> usize {
    way.iter().filter(|c| hand.locos.contains(c)).count()
}

/// How much a payment takes from colours the plan needs elsewhere.
fn needed(plan: &Plan, hand: &Hand, way: &[CardRef]) -> usize {
    let wants = |c: Colour| plan.routes.iter().any(|&r| ROUTES[usize::from(r)].colour == Some(c));
    let from = |c: Colour| way.iter().filter(|x| hand.colours[c.idx()].contains(x)).count();
    Colour::ALL.into_iter().filter(|&c| wants(c)).map(from).sum()
}

/// A station, when it saves tickets this seat's own routes can't (late, or once they are cut off).
fn station(g: &Mainline, seat: Seat, mine: &[u8], hand: &Hand, ending: bool) -> Option<Action> {
    let me = g.player(seat);
    let now = rules::score_tickets(&g.owners, seat, &me.stations, mine).total;
    if !ending && me.trains > 14 {
        return None;
    }
    let mut best: Option<(i32, u8, Vec<CardRef>)> = None;
    for city in 0..CITIES.len() as u8 {
        let Ok(cost) = g.may_build(seat, city) else { continue };
        let Some(cards) = hand.ways(None, cost, 0).into_iter().min_by_key(|w| spent_locos(hand, w))
        else {
            continue;
        };
        let mut with = me.stations.clone();
        with.push(city);
        let gain =
            rules::score_tickets(&g.owners, seat, &with, mine).total - now - rules::STATION_POINTS;
        if gain > 4 && best.as_ref().is_none_or(|(b, ..)| gain > *b) {
            best = Some((gain, city, cards));
        }
    }
    best.map(|(_, city, cards)| Action::Build { city, cards })
}

/// The card that helps most: a colour the plan is short of, else blind.
fn draw(g: &Mainline, sk: &SeatKnowledge, plan: &Plan, hand: &Hand) -> Option<Action> {
    let mut want = [0i32; 8];
    let most = Colour::ALL.into_iter().max_by_key(|c| hand.colours[c.idx()].len());
    for &r in &plan.routes {
        let route = &ROUTES[usize::from(r)];
        // A grey route is paid in whatever we have most of.
        let Some(c) = route.colour.or(most) else { continue };
        let short =
            i32::from(route.len) - i32::from(route.ferry) - hand.colours[c.idx()].len() as i32;
        if short > 0 {
            want[c.idx()] += 12 - short.min(8);
        }
    }
    let ferry = plan.routes.iter().any(|&r| ROUTES[usize::from(r)].ferry > 0);
    let mut best: (i32, Option<Action>) = (0, None);
    if !g.zones.is_empty(Zone::Deck) {
        best = (5, Some(Action::TakeDeck));
    }
    for (i, c) in g.row.iter().enumerate() {
        let Some(face) = c.and_then(|c| sk.get(c)).and_then(rules::card) else { continue };
        let value = match face {
            None if g.drawn => continue,
            None => 9 + i32::from(ferry) * 6,
            Some(c) => want[c.idx()].max(1),
        };
        if value > best.0 {
            best = (value, Some(Action::TakeRow { slot: i as u8 }));
        }
    }
    best.1
}
