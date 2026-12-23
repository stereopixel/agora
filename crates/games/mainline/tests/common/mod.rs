//! Test harness: a table with a stacked deck. Colours are named by letter: purple `p`, blue `b`,
//! orange `o`, white `w`, green `g`, yellow `y`, black `k`, red `r`, locomotive `*`.
#![allow(dead_code)]

use agora_core::{CardId, CardRef, RuleError, Seat, SeatKnowledge};
use agora_sim::{Bot, Sim};
use game_mainline::map::{CITIES, LONG, REGULAR, ROUTES};
use game_mainline::rules::{self, Card, Colour, TRAIN_CARDS};
use game_mainline::{Action, Config, Mainline, Zone};

pub fn kind(c: char) -> Card {
    "pbowgykr".find(c).map(|i| Colour::ALL[i])
}

fn face(c: char) -> CardId {
    CardId(kind(c).map_or(8, |k| k.idx() as u16))
}

/// The train deck with `first` on top. The rest is spread so that no colour or locomotive clumps.
fn train_stack(first: &str) -> Vec<CardId> {
    let mut pool: Vec<CardId> = rules::deck()[..TRAIN_CARDS].to_vec();
    let mut out: Vec<CardId> = first.chars().filter(|c| *c != ' ').map(face).collect();
    for c in &out {
        let i = pool.iter().position(|p| p == c).expect("enough of that colour");
        pool.remove(i);
    }
    let n = pool.len();
    out.extend((0..n).map(|i| pool[i * 37 % n]));
    out
}

pub fn city(name: &str) -> u8 {
    CITIES.iter().position(|c| *c == name).unwrap_or_else(|| panic!("no city {name}")) as u8
}

/// The route between two cities; of a double route, the one of this colour.
pub fn route(a: &str, b: &str, colour: Option<char>) -> u8 {
    let (a, b) = (city(a), city(b));
    ROUTES
        .iter()
        .position(|r| {
            [(r.a, r.b), (r.b, r.a)].contains(&(a, b)) && colour.is_none_or(|c| r.colour == kind(c))
        })
        .expect("a route") as u8
}

/// A ticket's id.
pub fn ticket(a: &str, b: &str) -> u8 {
    let ends = [(city(a), city(b)), (city(b), city(a))];
    rules::tickets().position(|t| ends.contains(&(t.a, t.b))).expect("a ticket") as u8
}

fn ticket_stack(ids: impl Iterator<Item = usize>, first: &[u8]) -> Vec<CardId> {
    let mut out = first.to_vec();
    out.extend(ids.map(|i| i as u8).filter(|i| !first.contains(i)));
    out.into_iter().map(|i| CardId(16 + u16::from(i))).collect()
}

pub struct Table {
    pub sim: Sim<Mainline>,
}

impl Table {
    pub fn new(seats: u8, seed: u64) -> Self {
        Self { sim: Sim::new(&Config {}, seats, seed).expect("setup") }
    }

    /// `trains`: four cards for each seat, then the row, then the deck from the top.
    /// Tickets are dealt in the order given: one long to each seat, then three regular.
    pub fn stacked(seats: u8, trains: &str, longs: &[u8], regulars: &[u8]) -> Self {
        let l = LONG.len();
        let stacks = vec![
            train_stack(trains),
            ticket_stack(0..l, longs),
            ticket_stack(l..l + REGULAR.len(), regulars),
        ];
        Self { sim: Sim::stacked(&Config {}, seats, 1, stacks).expect("setup") }
    }

    /// Stacked, everyone keeps all four tickets, and turns pass (blind draws) until seat 0 is up.
    /// Hands given as seat 0's first.
    pub fn ready(seats: u8, trains: &str) -> Self {
        let mut t = Self::stacked(seats, trains, &[], &[]);
        t.keep_all();
        t
    }

    pub fn keep_all(&mut self) {
        for s in 0..self.game().seats {
            let cards = self.game().zones.cards(Zone::Offered(s)).to_vec();
            self.act(s, Action::KeepTickets { cards }).expect("keep");
        }
    }

    pub fn game(&self) -> &Mainline {
        self.sim.game()
    }

    pub fn act(&mut self, seat: Seat, a: Action) -> Result<(), RuleError> {
        self.sim.submit(seat, a).expect("no desync")
    }

    pub fn now(&self) -> Seat {
        self.game().current
    }

    /// The error code of a refused action.
    pub fn refused(&mut self, seat: Seat, a: Action) -> String {
        self.act(seat, a).expect_err("refused").code
    }

    pub fn hand(&self, seat: Seat) -> String {
        let mut v: Vec<char> = self
            .game()
            .zones
            .cards(Zone::Hand(seat))
            .iter()
            .map(|&c| letter(self.sim.table().face(c)))
            .collect();
        v.sort_unstable();
        v.into_iter().collect()
    }

    pub fn row(&self) -> String {
        let letter = |c: &Option<CardRef>| c.map_or('-', |c| letter(self.sim.table().face(c)));
        self.game().row.iter().map(letter).collect()
    }

    /// Cards of these kinds from a seat's hand.
    pub fn cards(&self, seat: Seat, kinds: &str) -> Vec<CardRef> {
        let mut out: Vec<CardRef> = vec![];
        for k in kinds.chars() {
            let c = self
                .game()
                .zones
                .cards(Zone::Hand(seat))
                .iter()
                .find(|&&c| self.sim.table().face(c) == face(k) && !out.contains(&c));
            out.push(*c.unwrap_or_else(|| panic!("seat {seat} has no spare {k}")));
        }
        out
    }

    pub fn claim(&mut self, seat: Seat, route: u8, kinds: &str) -> Result<(), RuleError> {
        let cards = self.cards(seat, kinds);
        self.act(seat, Action::Claim { route, cards })
    }

    pub fn build(&mut self, seat: Seat, at: &str, kinds: &str) -> Result<(), RuleError> {
        let cards = self.cards(seat, kinds);
        self.act(seat, Action::Build { city: city(at), cards })
    }

    pub fn points(&self, seat: Seat) -> i32 {
        self.game().player(seat).points
    }

    pub fn sk(&self, seat: Seat) -> &SeatKnowledge {
        &self.sim.peer(seat).private
    }
}

fn letter(c: CardId) -> char {
    "pbowgykr*".chars().nth(usize::from(c.0)).expect("a train card")
}

/// The game's own bot.
pub struct Driver;

impl Bot<Mainline> for Driver {
    fn choose(&mut self, g: &Mainline, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        self.pick(g, sk, legal).unwrap_or_else(|| panic!("the bot has no move"))
    }

    fn pick(&mut self, g: &Mainline, sk: &SeatKnowledge, _: &[Action]) -> Option<Action> {
        use agora_core::Game;
        g.bot(sk)
    }
}
