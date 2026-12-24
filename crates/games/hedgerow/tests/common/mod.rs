//! Test harness: a table with stacked decks. Birds and studies are named.
#![allow(dead_code)]

use agora_core::{CardId, CardRef, Game, RuleError, Seat, SeatKnowledge};
use agora_sim::{Bot, Sim};
use game_hedgerow::birds::BIRDS;
use game_hedgerow::cards::STUDIES;
use game_hedgerow::rules::{Food, Habitat, Purse};
use game_hedgerow::{Action, Config, Event, Hedgerow, Perch, STUDY_IDS, Spot, Step, Zone};

#[allow(unused_imports)]
pub use game_hedgerow::rules::Habitat::{Copse, Meadow, Mere};

pub fn bird(name: &str) -> u8 {
    BIRDS.iter().position(|b| b.name == name).unwrap_or_else(|| panic!("no bird {name}")) as u8
}

pub fn study(name: &str) -> u8 {
    STUDIES.iter().position(|s| s.name == name).unwrap_or_else(|| panic!("no study {name}")) as u8
}

pub fn spot(habitat: Habitat, col: u8) -> Spot {
    Spot { habitat, col }
}

/// The deck with these birds on top; the rest in order.
fn birds(first: &[&str]) -> Vec<CardId> {
    let mut ids: Vec<u8> = vec![];
    for id in first.iter().map(|n| bird(n)) {
        if !ids.contains(&id) {
            ids.push(id);
        }
    }
    let rest: Vec<u8> = (0..BIRDS.len() as u8).filter(|i| !ids.contains(i)).collect();
    ids.extend(rest);
    ids.into_iter().map(|i| CardId(u16::from(i))).collect()
}

pub fn studies(first: &[&str]) -> Vec<CardId> {
    let mut ids: Vec<u8> = first.iter().map(|n| study(n)).collect();
    let rest: Vec<u8> = (0..STUDIES.len() as u8).filter(|i| !ids.contains(i)).collect();
    ids.extend(rest);
    ids.into_iter().map(|i| CardId(STUDY_IDS + u16::from(i))).collect()
}

pub struct Table {
    pub sim: Sim<Hedgerow>,
}

impl Table {
    pub fn new(seats: u8, seed: u64) -> Self {
        Self { sim: Sim::new(&Config::default(), seats, seed).expect("setup") }
    }

    /// Birds in the order dealt: five to each seat, then the path, then the deck from the top.
    pub fn stacked(seats: u8, seed: u64, first: &[&str]) -> Self {
        Self::with(&Config::default(), seats, seed, first, &[])
    }

    pub fn with(cfg: &Config, seats: u8, seed: u64, first: &[&str], held: &[&str]) -> Self {
        let stacks = vec![birds(first), studies(held)];
        Self { sim: Sim::stacked(cfg, seats, seed, stacks).expect("setup") }
    }

    pub fn game(&self) -> &Hedgerow {
        self.sim.game()
    }

    pub fn act(&mut self, seat: Seat, a: Action) -> Result<(), RuleError> {
        self.sim.submit(seat, a).expect("no desync")
    }

    pub fn ok(&mut self, seat: Seat, a: Action) {
        self.act(seat, a.clone()).unwrap_or_else(|e| panic!("{a:?}: {e}"));
    }

    /// The error code of a refused action.
    pub fn refused(&mut self, seat: Seat, a: Action) -> String {
        let before = agora_core::state_hash(self.game());
        let code = self.act(seat, a).expect_err("refused").code;
        assert_eq!(before, agora_core::state_hash(self.game()), "a refused action changes nothing");
        code
    }

    pub fn now(&self) -> Seat {
        self.game().current
    }

    /// Everyone keeps all five birds and so no food.
    pub fn keep_all(&mut self) {
        for s in 0..self.game().seats {
            let birds = self.game().zones.cards(Zone::Hand(s)).to_vec();
            let study = self.game().zones.cards(Zone::Offered(s))[0];
            self.ok(s, Action::Keep { birds, study, food: [0; 5] });
        }
    }

    /// A seat's card of this bird.
    pub fn card(&self, seat: Seat, name: &str) -> CardRef {
        let hand = self.game().zones.cards(Zone::Hand(seat));
        let want = CardId(u16::from(bird(name)));
        *hand
            .iter()
            .find(|&&c| self.sim.table().face(c) == want)
            .unwrap_or_else(|| panic!("seat {seat} doesn't hold {name}"))
    }

    pub fn sk(&self, seat: Seat) -> &SeatKnowledge {
        &self.sim.peer(seat).private
    }

    /// The birds of the discard pile, as everyone sees it.
    pub fn discards(&self) -> Vec<u8> {
        self.game().public_view(&self.sim.peer(0).public).discards
    }

    pub fn legal(&self, seat: Seat) -> Vec<Action> {
        self.game().legal_actions(self.sk(seat))
    }

    /// Changes every replica alike: a position a test starts from.
    pub fn arrange(&mut self, f: impl Fn(&mut Hedgerow)) {
        self.sim.arrange(f);
    }

    /// Gives a seat plenty of every food.
    pub fn feed(&mut self, seat: Seat) {
        self.arrange(|g| g.players[usize::from(seat)].food = [9; 5]);
    }

    /// Puts a bird from `seat`'s hand straight into its reserve, with these eggs.
    pub fn place(&mut self, seat: Seat, name: &str, habitat: Habitat, eggs: u8) -> Spot {
        let card = self.card(seat, name);
        let id = bird(name);
        let col = self.game().player(seat).row(habitat).len() as u8;
        self.sim.show(card);
        self.arrange(|g| {
            g.zones.move_card(card, Zone::Hand(seat), Zone::Reserve(seat)).expect("in hand");
            let perch = Perch { card, bird: id, eggs, stored: [0; 5], tucked: 0, watched: false };
            g.players[usize::from(seat)].rows[habitat.idx()].push(perch);
        });
        spot(habitat, col)
    }

    pub fn play(
        &mut self,
        seat: Seat,
        name: &str,
        habitat: Habitat,
        food: Purse,
        eggs: &[Spot],
    ) -> Result<(), RuleError> {
        let card = self.card(seat, name);
        self.act(seat, Action::Play { card, bird: bird(name), habitat, food, eggs: eggs.to_vec() })
    }

    pub fn use_habitat(&mut self, seat: Seat, habitat: Habitat) {
        self.ok(seat, Action::Use { habitat });
    }

    pub fn perch(&self, seat: Seat, at: Spot) -> &Perch {
        self.game().player(seat).perch(at).expect("a bird there")
    }

    pub fn food(&self, seat: Seat, f: Food) -> u8 {
        self.game().player(seat).food[f.idx()]
    }

    pub fn hand(&self, seat: Seat) -> usize {
        self.game().zones.len(Zone::Hand(seat))
    }

    /// What is being asked, and of whom.
    pub fn asked(&self) -> Option<(Seat, Step)> {
        self.game().ask.clone().map(|j| (j.seat, j.step))
    }

    pub fn events(&self) -> &[Event] {
        &self.game().events
    }

    /// Says no to whatever is asked until nothing is (or takes the first move where it must choose).
    pub fn decline(&mut self) {
        while let Some((seat, _)) = self.asked() {
            let legal = self.legal(seat);
            let a = legal.iter().find(|a| **a == Action::Skip).unwrap_or(&legal[0]).clone();
            self.ok(seat, a);
        }
    }

    /// Takes turns that do as little as possible until it is `seat`'s, or the round ends.
    pub fn until(&mut self, seat: Seat) {
        while self.now() != seat {
            let now = self.now();
            self.use_habitat(now, Meadow);
            self.decline();
        }
    }
}

/// The game's own bot.
pub struct Driver;

impl Bot<Hedgerow> for Driver {
    fn choose(&mut self, g: &Hedgerow, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        self.pick(g, sk, legal).unwrap_or_else(|| panic!("the bot has no move"))
    }

    fn pick(&mut self, g: &Hedgerow, sk: &SeatKnowledge, _: &[Action]) -> Option<Action> {
        g.bot(sk)
    }
}
