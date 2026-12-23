//! Pure rules: payments, points, networks, the longest line and what a hand of tickets is worth.
//! Nothing here knows about hidden cards.

use crate::map::{CITIES, LONG, REGULAR, ROUTES, Route, Ticket};
use agora_core::{CardId, RuleResult, Seat, rule_error as err};
use serde::{Deserialize, Serialize};
use std::collections::BTreeSet;

pub const SEATS: (u8, u8) = (2, 5);
pub const TRAINS: u8 = 45;
pub const STATIONS: u8 = 3;
pub const PER_COLOUR: usize = 12;
pub const LOCOMOTIVES: usize = 14;
pub const TRAIN_CARDS: usize = 8 * PER_COLOUR + LOCOMOTIVES;
pub const HAND: usize = 4;
pub const ROW: usize = 5;
pub const TICKETS_DEALT: usize = 3;
pub const KEEP_FIRST: usize = 2;
pub const TURNED: usize = 3;
/// A player down to this many trains starts the last round (L10.1).
pub const LAST_TRAINS: u8 = 2;
/// L4.4
pub const MOST_CLEARED: u8 = 5;
pub const STATION_POINTS: i32 = 4;
pub const EXPRESS_POINTS: i32 = 10;

/// Faces: 0–7 the colours, 8 a locomotive, then the tickets.
const LOCO_FACE: u16 = 8;
const TICKET_FACE: u16 = 16;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Colour {
    Purple,
    Blue,
    Orange,
    White,
    Green,
    Yellow,
    Black,
    Red,
}

impl Colour {
    pub const ALL: [Self; 8] = [
        Self::Purple,
        Self::Blue,
        Self::Orange,
        Self::White,
        Self::Green,
        Self::Yellow,
        Self::Black,
        Self::Red,
    ];

    pub fn idx(self) -> usize {
        self as usize
    }
}

/// A train card. `None` is a locomotive.
pub type Card = Option<Colour>;

pub fn card(face: CardId) -> Option<Card> {
    match face.0 {
        LOCO_FACE => Some(None),
        f => Colour::ALL.get(usize::from(f)).map(|&c| Some(c)),
    }
}

pub fn tickets() -> impl Iterator<Item = &'static Ticket> {
    LONG.iter().chain(REGULAR.iter())
}

/// A ticket's index in [`tickets`] from its card.
pub fn ticket_id(face: CardId) -> Option<u8> {
    let i = face.0.checked_sub(TICKET_FACE)?;
    (usize::from(i) < LONG.len() + REGULAR.len()).then_some(i as u8)
}

pub fn ticket(id: u8) -> &'static Ticket {
    let i = usize::from(id);
    LONG.get(i).unwrap_or_else(|| &REGULAR[i - LONG.len()])
}

/// Every slot, face up: train cards, long tickets, regular tickets.
pub fn deck() -> Vec<CardId> {
    let mut d = Vec::with_capacity(TRAIN_CARDS + LONG.len() + REGULAR.len());
    for c in 0..LOCO_FACE {
        d.extend(std::iter::repeat_n(CardId(c), PER_COLOUR));
    }
    d.extend(std::iter::repeat_n(CardId(LOCO_FACE), LOCOMOTIVES));
    d.extend((0..(LONG.len() + REGULAR.len()) as u16).map(|i| CardId(TICKET_FACE + i)));
    d
}

/// L5.3
pub fn points(len: u8) -> i32 {
    match len {
        1 => 1,
        2 => 2,
        3 => 4,
        4 => 7,
        6 => 15,
        8 => 21,
        _ => 0,
    }
}

/// What a set of cards is: its one colour, `None` when it is all locomotives.
pub fn set_colour(cards: &[Card]) -> RuleResult<Option<Colour>> {
    let mut colour = None;
    for c in cards.iter().flatten() {
        if *colour.get_or_insert(*c) != *c {
            return Err(err("mixed_colours", "play cards of one colour, or locomotives"));
        }
    }
    Ok(colour)
}

pub fn locos(cards: &[Card]) -> usize {
    cards.iter().filter(|c| c.is_none()).count()
}

/// L5.1, L6.1: whether these cards pay for `route`. Gives the colour played.
pub fn check_payment(route: &Route, cards: &[Card]) -> RuleResult<Option<Colour>> {
    if cards.len() != usize::from(route.len) {
        return Err(err("wrong_count", format!("this route takes {} cards", route.len)));
    }
    let colour = set_colour(cards)?;
    if let (Some(want), Some(got)) = (route.colour, colour)
        && want != got
    {
        return Err(err("wrong_colour", "those cards are the wrong colour for this route"));
    }
    if locos(cards) < usize::from(route.ferry) {
        return Err(err(
            "needs_locomotives",
            format!("this ferry needs {} locomotives", route.ferry),
        ));
    }
    Ok(colour)
}

/// L7.2, L7.3: whether a turned card costs one more.
pub fn tunnel_hit(played: Option<Colour>, turned: Card) -> bool {
    turned.is_none() || (played.is_some() && turned == played)
}

/// L7.2, L7.3: whether `cards` may be added to a tunnel paid in `played`.
pub fn check_extra(played: Option<Colour>, need: usize, cards: &[Card]) -> RuleResult<()> {
    if cards.len() != need {
        return Err(err("wrong_count", format!("the tunnel takes {need} more")));
    }
    if cards.iter().flatten().any(|&c| played != Some(c)) {
        return Err(err("wrong_colour", "add cards of the colour you played, or locomotives"));
    }
    Ok(())
}

/// Cities joined together.
#[derive(Clone)]
pub struct Network([u8; CITIES.len()]);

impl Network {
    pub fn new() -> Self {
        let mut p = [0; CITIES.len()];
        for (i, x) in p.iter_mut().enumerate() {
            *x = i as u8;
        }
        Self(p)
    }

    pub fn of(owners: &[Option<Seat>], seat: Seat) -> Self {
        let mut n = Self::new();
        for (r, o) in ROUTES.iter().zip(owners) {
            if *o == Some(seat) {
                n.join(r.a, r.b);
            }
        }
        n
    }

    fn root(&self, mut c: u8) -> u8 {
        while self.0[usize::from(c)] != c {
            c = self.0[usize::from(c)];
        }
        c
    }

    pub fn join(&mut self, a: u8, b: u8) {
        let (a, b) = (self.root(a), self.root(b));
        self.0[usize::from(a)] = b;
    }

    pub fn joined(&self, a: u8, b: u8) -> bool {
        self.root(a) == self.root(b)
    }
}

impl Default for Network {
    fn default() -> Self {
        Self::new()
    }
}

/// What a seat's tickets came to, and the route each of its stations borrowed (L9.3).
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TicketScore {
    pub done: Vec<u8>,
    pub missed: Vec<u8>,
    pub total: i32,
    /// `(city, route)`
    pub borrowed: Vec<(u8, u8)>,
}

/// L11.2 with L9.3: the best choice of one borrowed route per station.
pub fn score_tickets(
    owners: &[Option<Seat>],
    seat: Seat,
    stations: &[u8],
    held: &[u8],
) -> TicketScore {
    let mut best: Option<TicketScore> = None;
    let base = Network::of(owners, seat);
    borrow(owners, seat, stations, held, &base, &mut Vec::new(), &mut best);
    best.unwrap_or_default()
}

fn borrow(
    owners: &[Option<Seat>],
    seat: Seat,
    stations: &[u8],
    held: &[u8],
    net: &Network,
    used: &mut Vec<(u8, u8)>,
    best: &mut Option<TicketScore>,
) {
    let Some((&city, rest)) = stations.split_first() else {
        let (done, missed): (Vec<u8>, Vec<u8>) =
            held.iter().partition(|&&t| net.joined(ticket(t).a, ticket(t).b));
        let sum = |v: &[u8]| v.iter().map(|&t| i32::from(ticket(t).points)).sum::<i32>();
        let total = sum(&done) - sum(&missed);
        // The same total with more tickets done breaks a tie (L11.5).
        if best.as_ref().is_none_or(|b| (total, done.len()) > (b.total, b.done.len())) {
            *best = Some(TicketScore { done, missed, total, borrowed: used.clone() });
        }
        return;
    };
    borrow(owners, seat, rest, held, net, used, best);
    for (i, r) in ROUTES.iter().enumerate() {
        let theirs = owners[i].is_some_and(|o| o != seat);
        // A route between cities already joined changes nothing.
        if theirs && (r.a == city || r.b == city) && !net.joined(r.a, r.b) {
            let mut n = net.clone();
            n.join(r.a, r.b);
            used.push((city, i as u8));
            borrow(owners, seat, rest, held, &n, used, best);
            used.pop();
        }
    }
}

/// L11.4: the longest line that uses each of these routes at most once, and the routes in order.
pub fn longest(routes: &[u8]) -> (u8, Vec<u8>) {
    let mut at: Vec<Vec<usize>> = vec![Vec::new(); CITIES.len()];
    for (i, &r) in routes.iter().enumerate() {
        let r = &ROUTES[usize::from(r)];
        at[usize::from(r.a)].push(i);
        at[usize::from(r.b)].push(i);
    }
    let mut s = Search { routes, at, seen: BTreeSet::new(), best: (0, Vec::new()) };
    for c in 0..CITIES.len() as u8 {
        s.walk(c, 0, 0, &mut Vec::new());
    }
    s.best
}

struct Search<'a> {
    routes: &'a [u8],
    at: Vec<Vec<usize>>,
    /// Where we stood with which routes used: the rest of the walk is the same however we came.
    seen: BTreeSet<(u8, u64)>,
    best: (u8, Vec<u8>),
}

impl Search<'_> {
    /// Spaces still reachable from `city` without the used routes: no walk can add more.
    fn reach(&self, city: u8, used: u64) -> u8 {
        let mut taken = used;
        let mut stack = vec![city];
        let mut sum = 0;
        while let Some(c) = stack.pop() {
            for &i in &self.at[usize::from(c)] {
                if taken & (1 << i) == 0 {
                    taken |= 1 << i;
                    let r = &ROUTES[usize::from(self.routes[i])];
                    sum += r.len;
                    stack.push(if r.a == c { r.b } else { r.a });
                }
            }
        }
        sum
    }

    fn walk(&mut self, city: u8, used: u64, len: u8, path: &mut Vec<u8>) {
        if len > self.best.0 {
            self.best = (len, path.clone());
        }
        if len + self.reach(city, used) <= self.best.0 || !self.seen.insert((city, used)) {
            return;
        }
        for k in 0..self.at[usize::from(city)].len() {
            let i = self.at[usize::from(city)][k];
            if used & (1 << i) == 0 {
                let id = self.routes[i];
                let r = &ROUTES[usize::from(id)];
                path.push(id);
                self.walk(if r.a == city { r.b } else { r.a }, used | (1 << i), len + r.len, path);
                path.pop();
            }
        }
    }
}
