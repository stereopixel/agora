//! Test harness: a simulated table with stacked deals and cards named like "QS".
#![allow(dead_code)]

use agora_core::{CardId, CardRef, Game, RuleError, Seat};
use agora_sim::Sim;
use game_hearts::cards::{Suit, parse, rank_of, suit_of};
use game_hearts::{Action, Config, Hearts};

pub fn ids(s: &str) -> Vec<CardId> {
    s.split_whitespace().map(|c| parse(c).unwrap_or_else(|| panic!("bad card {c}"))).collect()
}

pub fn name(id: CardId) -> String {
    let r = match rank_of(id) {
        10 => 'T',
        11 => 'J',
        12 => 'Q',
        13 => 'K',
        14 => 'A',
        n => (b'0' + n) as char,
    };
    let s = match suit_of(id) {
        Suit::Clubs => 'C',
        Suit::Diamonds => 'D',
        Suit::Spades => 'S',
        Suit::Hearts => 'H',
    };
    format!("{r}{s}")
}

pub struct Table {
    pub sim: Sim<Hearts>,
}

impl Table {
    /// Deals these hands for hand 1 (which passes left).
    pub fn dealt(hands: [&str; 4]) -> Self {
        Self::dealt_with(hands, Config::default())
    }

    pub fn dealt_with(hands: [&str; 4], cfg: Config) -> Self {
        let stack: Vec<CardId> = hands.iter().flat_map(|h| ids(h)).collect();
        assert_eq!(stack.len(), 52, "a deal is 52 cards");
        let sim = Sim::stacked(&cfg, 4, 1, vec![stack]).expect("setup");
        Self { sim }
    }

    /// Hands are `after_pass` once the first pass is done: each seat receives the first three
    /// cards listed for it, from its right-hand neighbour.
    pub fn playing(after_pass: [&str; 4]) -> Self {
        Self::playing_with(after_pass, Config::default())
    }

    pub fn playing_with(after_pass: [&str; 4], cfg: Config) -> Self {
        let fin: Vec<Vec<CardId>> = after_pass.iter().map(|h| ids(h)).collect();
        let received: Vec<Vec<CardId>> = fin.iter().map(|h| h[..3].to_vec()).collect();
        let before: Vec<String> = (0..4)
            .map(|s| {
                let gives = &received[(s + 1) % 4];
                fin[s][3..].iter().chain(gives).map(|&c| name(c)).collect::<Vec<_>>().join(" ")
            })
            .collect();
        let mut t = Self::dealt_with([&before[0], &before[1], &before[2], &before[3]], cfg);
        for s in 0..4u8 {
            let gives: Vec<String> =
                received[(s as usize + 1) % 4].iter().map(|&c| name(c)).collect();
            t.pass(s, [&gives[0], &gives[1], &gives[2]]).expect("pass");
        }
        assert_eq!(t.sim.game().public_view(t.sim.public()).phase, "firstLead");
        t
    }

    pub fn find(&self, seat: Seat, card: &str) -> CardRef {
        let id = parse(card).expect("card");
        *self
            .sim
            .game()
            .hand(seat)
            .iter()
            .find(|&&c| self.sim.table().face(c) == id)
            .unwrap_or_else(|| panic!("seat {seat} doesn't hold {card}"))
    }

    pub fn play(&mut self, seat: Seat, card: &str) -> Result<(), RuleError> {
        let card = self.find(seat, card);
        self.sim.submit(seat, Action::Play { card }).expect("no desync")
    }

    /// R8.2: "I don't hold the 2♣".
    pub fn decline(&mut self, seat: Seat) -> Result<(), RuleError> {
        self.sim.submit(seat, Action::NoTwoOfClubs).expect("no desync")
    }

    pub fn pass(&mut self, seat: Seat, cards: [&str; 3]) -> Result<(), RuleError> {
        let cards = cards.map(|c| self.find(seat, c));
        self.sim.submit(seat, Action::Pass { cards }).expect("no desync")
    }

    /// Cards `seat` may legally play, by name, sorted.
    pub fn legal(&self, seat: Seat) -> Vec<String> {
        let peer = self.sim.peer(seat);
        let mut out: Vec<String> = peer
            .game
            .legal_actions(&peer.private)
            .into_iter()
            .filter_map(|a| match a {
                Action::Play { card } => Some(name(self.sim.table().face(card))),
                Action::Pass { .. } | Action::NoTwoOfClubs => None,
            })
            .collect();
        out.sort();
        out
    }

    pub fn sorted(cards: &str) -> Vec<String> {
        let mut v: Vec<String> = cards.split_whitespace().map(String::from).collect();
        v.sort();
        v
    }
}

/// Scenario A (after the pass): seat 2 holds only point cards.
pub const A: [&str; 4] = [
    "2C 3D 4D 5D 6D 7D 8D 9D TD JD QD KD AD",
    "3C 4C 5C 2S 3S 4S 5S 6S 7S 8S 9S TS JS",
    "2H 3H 4H 5H 6H 7H 8H 9H TH JH QH KH QS",
    "6C 7C 8C 9C TC JC QC KC AC KS AS AH 2D",
];

/// Scenario B (after the pass): seat 1 and seat 3 are void in clubs but hold safe cards.
pub const B: [&str; 4] = [
    "2C 3D 4D 5D 6D 7D 8D 9D TD JD QD KD AD",
    "2S 3S 4S 5S 6S 7S 8S 9S TS JS KS AS 2H",
    "3C 4C 5C 6C 7C 8C 9C TC JC QC KC AC 3H",
    "QS 4H 5H 6H 7H 8H 9H TH JH QH KH AH 2D",
];
