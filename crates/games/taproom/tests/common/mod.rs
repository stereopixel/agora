//! The scenario harness: shuffles leave slots where they are and dice come from a script, so a
//! test knows every face and every roll. Turn 1 starts on its own: each seat's deck is
//! `[R2 R2 R2 R2 R1 R1 R1 Server Table Brewer]` with the Brewer on top.
#![allow(dead_code)]

use agora_core::{
    CardId, CardRef, Ctx, Game, Knowledge, PublicKnowledge, Request, Resolved, RuleResult, Seat,
};
use game_taproom::cards::{self, Kind, NOBLE, REGULAR_1, REGULAR_2};
use game_taproom::rules::Space;
use game_taproom::*;
use std::collections::VecDeque;

pub struct T {
    pub g: Taproom,
    pub pk: PublicKnowledge,
    pub faces: Vec<CardId>,
    /// Scripted die values, 1 to 6, consumed in order; then a fixed pseudo-random run.
    pub dice: VecDeque<u8>,
    next: u32,
}

/// Dice for the first turn: one coloured die per seat (a Server is drawn), then each seat's
/// coaster of four.
pub fn roll(coloured: &[u8], coasters: &[[u8; 4]]) -> Vec<u8> {
    let mut v = coloured.to_vec();
    for c in coasters {
        v.extend_from_slice(c);
    }
    v
}

impl T {
    /// A table at the start of turn 1's draft with these dice; everyone keeps their draw.
    pub fn new(seats: u8, dice: &[u8]) -> Self {
        let mut t = Self::custom(seats, dice, &[]);
        t.keep_all();
        t
    }

    /// Turn 1 with these decks (top first) stacked before anyone draws; stops at the Counter
    /// Guest decision.
    pub fn custom(seats: u8, dice: &[u8], decks: &[Vec<CardId>]) -> Self {
        let cfg = Config::default();
        let faces = cards::deck(seats);
        let mut ctx = Ctx::new();
        let g = Taproom::setup(&cfg, seats, &mut ctx).expect("setup");
        let mut t = T {
            g,
            pk: PublicKnowledge(Knowledge::from_faces(&faces)),
            faces,
            dice: dice.iter().copied().collect(),
            next: 7,
        };
        for (s, d) in decks.iter().enumerate() {
            t.stack(s as Seat, d);
        }
        t.settle(ctx.take());
        t
    }

    pub fn keep_all(&mut self) {
        for s in 0..self.g.seats {
            if self.g.active_seats().contains(s) {
                self.ok(s, Action::Keep);
            }
        }
    }

    /// Plays whatever it takes to reach the start of `turn`'s draft or choice with the least
    /// action: first option, keep, first die, no placing, done.
    pub fn skip_to(&mut self, turn: u8) {
        while self.g.turn < turn
            || (self.g.turn == turn && !matches!(self.g.phase, Phase::Bonus | Phase::Draft))
        {
            if self.g.phase == Phase::Over {
                return;
            }
            let seat = self.g.active_seats().iter().next().expect("someone can act");
            let a = match self.g.phase {
                Phase::Bonus if self.g.turn == 8 => {
                    let tile =
                        *cards::Tile::ALL.iter().find(|t| !self.p(seat).is_up(**t)).expect("tile");
                    Action::FreeUpgrade { tile }
                }
                Phase::Bonus => Action::Choose { option: 0 },
                Phase::Draw => Action::Keep,
                Phase::Draft => Action::Pick { index: 0 },
                Phase::Plan => Action::Ready,
                Phase::Serve => Action::Done,
                p => panic!("stuck in {p:?}"),
            };
            self.ok(seat, a);
        }
    }

    /// Two seats with plain dice: each seat ends up with a coloured 6 and whites 1, 2, 5, 5
    /// (identical coasters, so the draft hands both seats the same dice).
    pub fn two() -> Self {
        Self::new(2, &roll(&[6, 6], &[[1, 2, 5, 5], [1, 2, 5, 5]]))
    }

    pub fn settle(&mut self, mut reqs: Vec<Request>) {
        while !reqs.is_empty() {
            let results: Vec<Resolved> = reqs
                .iter()
                .map(|r| match r {
                    Request::Shuffle { cards } => {
                        for &c in cards {
                            self.pk.0.forget(c);
                        }
                        Resolved::Shuffled { cards: cards.clone() }
                    }
                    Request::Reveal { cards, to } => {
                        for &c in cards {
                            self.pk.0.learn(c, self.faces[c.index()]);
                        }
                        Resolved::Revealed { cards: cards.clone(), to: *to }
                    }
                    Request::Random { bound, count } => Resolved::Random {
                        values: (0..*count)
                            .map(|_| match self.dice.pop_front() {
                                Some(d) => u32::from(d - 1),
                                None => {
                                    self.next =
                                        self.next.wrapping_mul(1_103_515_245).wrapping_add(12_345);
                                    (self.next >> 4) % bound
                                }
                            })
                            .collect(),
                    },
                    Request::Match { .. } => unreachable!("no matching in Taproom"),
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

    pub fn p(&self, seat: Seat) -> &Player {
        self.g.player(seat)
    }

    pub fn phase(&self) -> Phase {
        self.g.phase
    }

    // ---- driving a turn ----

    /// Every seat takes the first die of its coaster until the draft is over.
    pub fn draft(&mut self) {
        while self.g.phase == Phase::Draft {
            for s in 0..self.g.seats {
                if self.g.active_seats().contains(s) {
                    self.ok(s, Action::Pick { index: 0 });
                }
            }
        }
    }

    pub fn die(&self, seat: Seat, value: u8) -> u8 {
        self.p(seat)
            .dice
            .iter()
            .find(|d| d.value == value && d.at.is_none())
            .unwrap_or_else(|| {
                panic!("seat {seat} has no free die showing {value}: {:?}", self.p(seat).dice)
            })
            .id
    }

    pub fn place(&mut self, seat: Seat, value: u8, space: Space) {
        let die = self.die(seat, value);
        self.ok(seat, Action::Place { die, space });
    }

    pub fn ready_all(&mut self) {
        for s in 0..self.g.seats {
            self.ok(s, Action::Ready);
        }
    }

    /// Draft, then everyone is ready with nothing placed: seat `start` serves with empty pools.
    pub fn serve(&mut self) {
        self.draft();
        self.ready_all();
        assert_eq!(self.phase(), Phase::Serve);
    }

    pub fn remove(&mut self, seat: Seat, value: u8, space: Space) {
        let id = self
            .p(seat)
            .dice
            .iter()
            .find(|d| d.value == value && d.at == Some(space))
            .unwrap_or_else(|| panic!("no die {value} on {space:?}"))
            .id;
        self.ok(seat, Action::Remove { die: id });
    }

    // ---- cards ----

    /// Puts cards with these faces on top of `seat`'s deck, the first listed on top.
    pub fn stack(&mut self, seat: Seat, faces: &[CardId]) {
        for c in self.g.zones.cards(Zone::Deck(seat)).to_vec() {
            self.g.zones.move_card(c, Zone::Deck(seat), Zone::Box).expect("lift");
        }
        for &f in faces.iter().rev() {
            self.take(f, Zone::Deck(seat));
        }
    }

    /// Any card with `face` from the supply, the Guest piles, the Nobles or the box, into `to`.
    pub fn take(&mut self, face: CardId, to: Zone) -> CardRef {
        let homes: Vec<Zone> = match Kind::of_face(face) {
            Some(k) => vec![Zone::Supply(k), Zone::Box],
            None if face == NOBLE => vec![Zone::Nobles, Zone::Box],
            None if face == REGULAR_1 || face == REGULAR_2 => vec![Zone::Box],
            None => vec![Zone::Pile3, Zone::GuestDraw, Zone::Display, Zone::Box],
        };
        for z in homes {
            if let Some(&c) = self.g.zones.cards(z).iter().find(|&&c| self.faces[c.index()] == face)
            {
                self.g.zones.move_card(c, z, to).expect("take");
                if matches!(to, Zone::Deck(_)) {
                    self.pk.0.forget(c); // hidden in the deck until drawn
                } else {
                    self.pk.0.learn(c, face);
                }
                return c;
            }
        }
        panic!("no card with face {face:?} left");
    }
}

pub fn kind(k: Kind) -> CardId {
    k.face()
}
pub const NOB: CardId = NOBLE;
pub const R1: CardId = REGULAR_1;
pub const R2: CardId = REGULAR_2;
/// The Guest face with this cost, die and bonus index in `cards::GUESTS`.
pub fn guest(i: usize) -> CardId {
    cards::guest_face(i)
}
