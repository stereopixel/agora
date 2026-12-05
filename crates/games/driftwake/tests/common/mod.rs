//! The scenario harness: it knows every face (its shuffles leave slots where they are), so a
//! test clears a player's deck and deals the exact cards it needs.
#![allow(dead_code)]

use agora_core::{
    CardId, CardRef, Ctx, Game, Knowledge, PublicKnowledge, Request, Resolved, RuleResult, Seat,
};
use game_driftwake::cards::{self, CREW_BASE, Crew, Kind, Mod};
use game_driftwake::*;
use std::collections::VecDeque;

pub const R: u16 = 0;
pub const T_: u16 = 1;
pub const S: u16 = 2;
pub const D1: u16 = 3;
pub const D2: u16 = 4;
pub const D3: u16 = 5;
pub const M: u16 = 6;

pub fn crew_face(c: Crew) -> u16 {
    CREW_BASE + c as u16
}

pub fn ship_part_id(m: Mod) -> u8 {
    m as u8
}

pub fn contract_id(name: &str) -> u8 {
    cards::CONTRACTS
        .iter()
        .find(|j| j.name == name)
        .unwrap_or_else(|| panic!("no contract {name}"))
        .id
}

/// Die values that roll these faces (D1.6: 0, 0, 1, 1, 2, 2).
pub fn die(face: u8) -> u32 {
    u32::from(face) * 2
}

pub struct T {
    pub g: Driftwake,
    pub pk: PublicKnowledge,
    pub dice: VecDeque<u32>,
    next: u32,
}

impl T {
    /// A table past setup: seat 0 is Mission Leader, in Planning; everyone kept their first two
    /// objectives.
    pub fn new(seats: u8) -> Self {
        Self::with(Config::default(), seats)
    }

    pub fn with(cfg: Config, seats: u8) -> Self {
        let deck = Driftwake::deck(&cfg, seats);
        let mut ctx = Ctx::new();
        let g = Driftwake::setup(&cfg, seats, &mut ctx).expect("setup");
        let mut t = T {
            g,
            pk: PublicKnowledge(Knowledge::from_faces(&deck)),
            dice: VecDeque::new(),
            next: 1,
        };
        // Board and Armory draws, then the first-Mission Leader dice: seat 0 rolls all 0s, others 2s.
        t.dice.extend((0..30).map(|i| i * 7 + 3));
        if seats > 1 {
            t.dice.extend((0..u32::from(seats) * 4).map(|i| if i < 4 { 0 } else { 5 }));
        }
        t.settle(ctx.take());
        for s in 0..seats {
            let drop = t.g.zones.cards(Zone::Objectives(s))[2];
            t.ok(s, Action::KeepObjectives { drop });
        }
        assert_eq!(t.g.mission_leader, 0);
        assert!(matches!(t.g.phase, Phase::Planning { .. }));
        t
    }

    pub fn settle(&mut self, mut reqs: Vec<Request>) {
        while !reqs.is_empty() {
            let results: Vec<Resolved> = reqs
                .iter()
                .map(|r| match r {
                    Request::Shuffle { cards } => Resolved::Shuffled { cards: cards.clone() },
                    Request::Reveal { cards, to } => {
                        Resolved::Revealed { cards: cards.clone(), to: *to }
                    }
                    Request::Random { bound, count } => Resolved::Random {
                        values: (0..*count)
                            .map(|_| {
                                self.dice.pop_front().unwrap_or_else(|| {
                                    self.next =
                                        self.next.wrapping_mul(1_103_515_245).wrapping_add(12_345);
                                    self.next >> 4
                                }) % bound
                            })
                            .collect(),
                    },
                    Request::Match { .. } => unreachable!("no matching in Driftwake"),
                })
                .collect();
            let mut ctx = Ctx::new();
            self.g.resolve(&results, &self.pk, &mut ctx).expect("resolve");
            reqs = ctx.take();
        }
    }

    pub fn act(&mut self, seat: Seat, a: Action) -> RuleResult<()> {
        self.g.reveals(seat, &a, &self.pk)?;
        let backup = self.g.clone();
        let mut ctx = Ctx::new();
        match self.g.apply(seat, &a, &self.pk, &mut ctx) {
            Ok(()) => {
                self.settle(ctx.take());
                Ok(())
            }
            Err(e) => {
                self.g = backup;
                Err(e)
            }
        }
    }

    pub fn ok(&mut self, seat: Seat, a: Action) {
        let d = format!("{a:?}");
        self.act(seat, a).unwrap_or_else(|e| panic!("{d}: {e}"));
    }

    pub fn refused(&mut self, seat: Seat, a: Action) -> String {
        let d = format!("{a:?}");
        match self.act(seat, a) {
            Ok(()) => panic!("{d} was accepted"),
            Err(e) => e.code,
        }
    }

    pub fn face(&self, c: CardRef) -> u16 {
        self.pk.get(c).expect("known").0
    }

    pub fn shown(&self, c: CardRef) -> Shown {
        Shown { card: c, face: self.face(c) }
    }

    /// Puts every card of `seat`'s deck back in the supply (crew back in the crew deck).
    pub fn clear(&mut self, seat: Seat) {
        for z in [Zone::Hand(seat), Zone::Draw(seat), Zone::Discard(seat), Zone::Play(seat)] {
            for c in self.g.zones.cards(z).to_vec() {
                let f = self.face(c);
                let to = match Kind::from_face(f) {
                    Some(k) => Zone::Supply(k),
                    None => Zone::CrewDeck,
                };
                self.g.zones.move_card(c, z, to).expect("clear");
            }
        }
        let p = &mut self.g.players[seat as usize];
        p.kinds = [0; 7];
        p.crew.clear();
    }

    fn take(&mut self, face: u16, to: Zone, seat: Seat) -> CardRef {
        let from = match Kind::from_face(face) {
            Some(k) => vec![Zone::Supply(k)],
            None => vec![Zone::CrewDeck, Zone::CrewRow, Zone::MercDeck, Zone::MercRow],
        };
        for z in from {
            if let Some(&c) =
                self.g.zones.cards(z).iter().find(|&&c| self.pk.get(c) == Some(CardId(face)))
            {
                self.g.zones.move_card(c, z, to).expect("take");
                // Hands and draw piles are hidden: nobody has seen these faces.
                if matches!(to, Zone::Hand(_) | Zone::Draw(_)) {
                    self.g.faces.remove(&c.0);
                }
                let p = &mut self.g.players[seat as usize];
                match Kind::from_face(face) {
                    Some(k) => p.kinds[k.idx()] += 1,
                    None => p.crew.push((face - CREW_BASE) as u8),
                }
                return c;
            }
        }
        panic!("no card {face} left");
    }

    /// Deals a card with `face` into `seat`'s hand.
    pub fn give(&mut self, seat: Seat, face: u16) -> Shown {
        let card = self.take(face, Zone::Hand(seat), seat);
        Shown { card, face }
    }

    /// A clean hand of exactly these cards (nothing in the draw or discard piles).
    pub fn hand(&mut self, seat: Seat, faces: &[u16]) -> Vec<Shown> {
        self.clear(seat);
        faces.iter().map(|&f| self.give(seat, f)).collect()
    }

    /// Puts cards on `seat`'s draw pile, the first on top.
    pub fn stack(&mut self, seat: Seat, faces: &[u16]) {
        let under = self.g.zones.cards(Zone::Draw(seat)).to_vec();
        for &c in &under {
            self.g.zones.move_card(c, Zone::Draw(seat), Zone::Box).expect("lift");
        }
        for &f in faces {
            self.take(f, Zone::Draw(seat), seat);
        }
        for c in under {
            self.g.zones.move_card(c, Zone::Box, Zone::Draw(seat)).expect("put back");
        }
    }

    /// Puts cards on `seat`'s discard pile (public).
    pub fn discard(&mut self, seat: Seat, faces: &[u16]) -> Vec<CardRef> {
        faces
            .iter()
            .map(|&f| {
                let c = self.take(f, Zone::Discard(seat), seat);
                self.g.faces.insert(c.0, f);
                c
            })
            .collect()
    }

    pub fn install(&mut self, seat: Seat, m: Mod) {
        self.g.players[seat as usize].ship_parts.push(ship_part_id(m));
    }

    /// Sets a Board slot.
    pub fn contract(&mut self, slot: u8, name: &str) {
        self.g.board[slot as usize] = Some(contract_id(name));
    }

    /// The Mission Leader takes the contract in slot 0 alone, with these dice faces.
    pub fn solo(&mut self, name: &str, dice: &[u8]) {
        self.contract(0, name);
        self.dice.extend(dice.iter().map(|&d| die(d)));
        let c = self.g.mission_leader;
        self.ok(c, Action::Solo { slot: 0 });
    }

    pub fn run(&self) -> &Run {
        self.g.run().expect("a contract is running")
    }

    pub fn work(&self, seat: Seat) -> &Work {
        self.run().work(seat).expect("participant")
    }

    pub fn left(&self) -> [u16; 5] {
        let mut ctx = Ctx::new();
        let _ = &mut ctx;
        let v = self.g.public_view(&self.pk);
        v.run.expect("run").left
    }

    pub fn play(&mut self, seat: Seat, card: Shown) {
        self.ok(seat, Action::Play { card, how: How::default() });
    }

    pub fn play_how(&mut self, seat: Seat, card: Shown, how: How) {
        self.ok(seat, Action::Play { card, how });
    }

    pub fn pass(&mut self, seat: Seat) {
        self.ok(seat, Action::Pass { to: None });
    }

    pub fn prestige(&self, seat: Seat) -> u8 {
        self.g.players[seat as usize].prestige
    }

    pub fn credits(&self, seat: Seat) -> u16 {
        self.g.players[seat as usize].credits
    }

    pub fn phase(&self) -> &'static str {
        game_driftwake::view::phase_name(&self.g.phase)
    }
}
