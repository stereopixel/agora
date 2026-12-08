//! The scenario harness: it knows every face (its shuffles leave slots where they are), so a
//! test deals the exact cards it needs with `give` and sets the board directly.
#![allow(dead_code)]

use agora_core::{
    CardId, CardRef, Ctx, Game, Knowledge, PublicKnowledge, Request, Resolved, RuleResult, Seat,
};
use game_briarwood::*;
use std::collections::{BTreeMap, VecDeque};

pub const SAW: Seat = 0;
pub const EYRIE: Seat = 1;

// Card faces (R10).
pub const BIRD_AMBUSH: u16 = 0;
pub const BARK_ARMOUR: u16 = 1;
pub const NO_QUARTER: u16 = 4;
pub const GRAND_CLAIM: u16 = 7;
pub const TUNNELLERS: u16 = 8;
pub const LONG_WALK: u16 = 11;
pub const RABBIT_EXCHANGE: u16 = 13;
pub const BOOTMAKER: u16 = 14;
pub const WAR_BURROW: u16 = 15;
pub const WRATH_RABBIT: u16 = 17;
pub const FOX_AMBUSH: u16 = 20;
pub const SMITHY: u16 = 21;
pub const FOX_KETTLE: u16 = 27;
pub const HIGHWAY_ROBBERY: u16 = 28;
pub const TITHE_REEVE: u16 = 29;
pub const WALKING_BOOTS: u16 = 30;
pub const MOUSE_KETTLE: u16 = 38;
pub const EAVESDROPPERS: u16 = 32;
pub const PATHFINDERS: u16 = 39;

pub struct T {
    pub g: Briarwood,
    pub pk: PublicKnowledge,
    pub dice: VecDeque<u32>,
    /// Private reveals, per seat, in order.
    pub shown: Vec<Vec<CardRef>>,
    /// Who each privately dealt card was last dealt to: only that seat can play it.
    pub holder: BTreeMap<u16, Seat>,
}

impl T {
    pub fn new(cfg: Config) -> Self {
        Self::seated(cfg, 2)
    }

    pub fn seated(cfg: Config, seats: u8) -> Self {
        let deck = Briarwood::deck(&cfg, seats);
        let mut ctx = Ctx::new();
        let g = Briarwood::setup(&cfg, seats, &mut ctx).expect("setup");
        let mut t = T {
            g,
            pk: PublicKnowledge(Knowledge::from_faces(&deck)),
            dice: VecDeque::new(),
            shown: vec![vec![]; usize::from(seats)],
            holder: BTreeMap::new(),
        };
        t.settle(ctx.take());
        t
    }

    /// Both factions set up as the module doc says; the Eyrie is to move.
    pub fn playing() -> Self {
        let mut t = Self::new(Config::default());
        // R5.1.1: the draws give turn order [1, 0]; picks run from the last player.
        assert_eq!(t.g.order, vec![1, 0]);
        t.ok(0, Action::Pick { faction: Faction::Marquise });
        t.ok(1, Action::Pick { faction: Faction::Eyrie });
        t.ok(0, Action::PlaceDam { glade: 0 });
        t.ok(0, Action::PlaceWorks { works: Works::Mill, glade: 0 });
        t.ok(0, Action::PlaceWorks { works: Works::Workshop, glade: 1 });
        t.ok(0, Action::PlaceWorks { works: Works::Lodge, glade: 4 });
        t.ok(1, Action::Lord { lord: Lord::Architect });
        assert_eq!(t.g.phase, Phase::Playing);
        t
    }

    pub fn settle(&mut self, mut reqs: Vec<Request>) {
        while !reqs.is_empty() {
            let results: Vec<Resolved> = reqs
                .iter()
                .map(|r| match r {
                    Request::Shuffle { cards } => Resolved::Shuffled { cards: cards.clone() },
                    Request::Reveal { cards, to } => {
                        if let agora_core::Audience::Seat(s) = to {
                            self.shown[*s as usize].extend(cards);
                            self.holder.extend(cards.iter().map(|c| (c.0, *s)));
                        }
                        Resolved::Revealed { cards: cards.clone(), to: *to }
                    }
                    Request::Random { bound, count } => Resolved::Random {
                        values: (0..*count)
                            .map(|_| self.dice.pop_front().unwrap_or(0) % bound)
                            .collect(),
                    },
                    Request::Match { cards, face } => Resolved::Matched {
                        cards: cards.clone(),
                        hits: cards.iter().map(|&c| self.pk.get(c) == Some(*face)).collect(),
                    },
                })
                .collect();
            let mut ctx = Ctx::new();
            self.g.resolve(&results, &self.pk, &mut ctx).expect("resolve");
            reqs = ctx.take();
        }
    }

    pub fn act(&mut self, seat: Seat, a: Action) -> RuleResult<()> {
        for c in self.g.reveals(seat, &a, &self.pk)? {
            // Cards a test placed by hand have no holder.
            if let Some(&h) = self.holder.get(&c.0)
                && !self.g.faces.contains_key(&c.0)
            {
                assert_eq!(h, seat, "{a:?} shows a card dealt to seat {h}");
            }
        }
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

    /// A copy to try something on.
    pub fn fork(&self) -> T {
        T {
            g: self.g.clone(),
            pk: self.pk.clone(),
            dice: VecDeque::new(),
            shown: vec![vec![]; usize::from(self.g.seats)],
            holder: self.holder.clone(),
        }
    }

    /// Moves a deck card with `face` into `seat`'s hand.
    pub fn give(&mut self, seat: Seat, face: u16) -> Played {
        let card = *self
            .g
            .zones
            .cards(Zone::Deck)
            .iter()
            .find(|&&c| self.pk.get(c) == Some(CardId(face)))
            .unwrap_or_else(|| panic!("no {face} left in the deck"));
        self.g.zones.move_card(card, Zone::Deck, Zone::Hand(seat)).expect("give");
        self.holder.insert(card.0, seat);
        Played { card, face }
    }

    /// Puts a persistent card in `seat`'s play area.
    pub fn in_play(&mut self, seat: Seat, face: u16) -> CardRef {
        let p = self.give(seat, face);
        self.g.zones.move_card(p.card, Zone::Hand(seat), Zone::Area(seat)).expect("area");
        self.g.faces.insert(p.card.0, face);
        p.card
    }

    pub fn empty_hands(&mut self) {
        for s in 0..self.g.seats {
            for c in self.g.hand(s).to_vec() {
                self.g.zones.move_card(c, Zone::Hand(s), Zone::Deck).expect("empty");
            }
        }
    }

    /// Starts `seat`'s turn at `stage` (Day: three actions, crafting open).
    pub fn turn(&mut self, seat: Seat, stage: Stage) {
        let day = stage == Stage::Day;
        self.g.turn = Some(Turn {
            seat,
            stage,
            used: vec![],
            activated: vec![0; self.g.glades.len()],
            actions: if day { 3 } else { 0 },
            crafting: day,
            recruited: false,
            ferried: false,
            cleared: false,
            column: 0,
            todo: vec![],
        });
        self.g.prompts.clear();
        self.g.battle = None;
    }

    pub fn set(&mut self, glade: u8, f: Faction, warriors: u8) {
        self.g.glades[glade as usize].warriors[f.idx()] = warriors;
    }

    pub fn w(&self, glade: u8, f: Faction) -> u8 {
        self.g.glades[glade as usize].warriors_of(f)
    }

    pub fn score(&self, seat: Seat) -> i32 {
        self.g.players[seat as usize].score
    }

    pub fn stage(&self) -> Stage {
        self.g.turn.as_ref().expect("turn").stage
    }

    pub fn prompt(&self) -> Option<Prompt> {
        self.g.prompts.first().cloned()
    }
}
