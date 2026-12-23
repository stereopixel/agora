//! A tiny test game: each seat is dealt one hidden card, everyone shows it (simultaneously),
//! and a random roll picks among the tied highest.
#![allow(dead_code)]

use agora_core::*;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct HighCard {
    pub seats: u8,
    pub zones: Zones<Zone>,
    pub phase: Phase,
    pub shown: Vec<Option<CardId>>,
    pub winner: Option<Seat>,
    /// Set by the `Flaky` variant to prove desyncs are caught.
    pub flaky: bool,
    pub lax: bool,
    /// Seats show their cards sealed: committed first, opened together.
    pub sealed: bool,
    pub clash: bool,
    pub noise: u64,
    /// With `Config::matching`: whether each seat's card is face 0, from a match round.
    pub matched: Option<Vec<bool>>,
    pub matching: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Deck,
    Hand(Seat),
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub enum Phase {
    Dealing,
    Matching,
    Showing,
    Rolling,
    Done,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub enum Action {
    Show(CardRef),
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Config {
    pub flaky: bool,
    /// `reveals` doesn't check the card is in the actor's hand (a buggy engine).
    pub lax: bool,
    pub sealed: bool,
    /// Seat 1 is refused while exactly one card is shown: another seat's action spoils its own.
    pub clash: bool,
    /// Declares no random draws (but still rolls): the table must halt.
    pub undeclared_draws: bool,
    /// Faces alternate 0, 1, 0, 1…; after the deal every hand is matched against face 0.
    pub matching: bool,
    /// After the deal, the top card left in the deck is shown to seat 1 and then to seat 2,
    /// both in the deal's batch.
    pub peek: bool,
}

static NOISE: AtomicU64 = AtomicU64::new(0);

impl Game for HighCard {
    const ID: &'static str = "test-high-card";
    const SEATS: (u8, u8) = (2, 4);
    type Config = Config;
    type Action = Action;
    type PublicView = Vec<Option<CardId>>;
    type PrivateView = Vec<CardId>;
    type Outcome = Seat;

    fn deck(cfg: &Config, _: u8) -> Vec<CardId> {
        (0..10).map(|i| CardId(if cfg.matching { i % 2 } else { i })).collect()
    }

    fn random_draws(cfg: &Config, _: u8) -> usize {
        if cfg.undeclared_draws { 0 } else { 1 }
    }

    fn sealed(&self) -> bool {
        self.sealed && self.phase == Phase::Showing
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        let mut zones = Zones::new(Zone::Deck, 10);
        ctx.shuffle(zones.cards(Zone::Deck).to_vec());
        for s in 0..seats {
            let dealt = zones.deal(Zone::Deck, Zone::Hand(s), 1)?;
            ctx.reveal_to(s, dealt);
        }
        if cfg.peek {
            let top = zones.cards(Zone::Deck)[0];
            ctx.reveal_to(1, vec![top]);
            ctx.reveal_to(2, vec![top]);
        }
        Ok(Self {
            seats,
            zones,
            phase: Phase::Dealing,
            shown: vec![None; seats as usize],
            winner: None,
            flaky: cfg.flaky,
            lax: cfg.lax,
            sealed: cfg.sealed,
            clash: cfg.clash,
            noise: 0,
            matched: None,
            matching: cfg.matching,
        })
    }

    fn active_seats(&self) -> SeatSet {
        match self.phase {
            Phase::Showing => {
                (0..self.seats).filter(|&s| self.shown[s as usize].is_none()).collect()
            }
            _ => SeatSet::EMPTY,
        }
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        _: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        let Action::Show(card) = action;
        if !self.lax && !self.zones.contains(Zone::Hand(seat), *card) {
            return Err(RuleError::new("not_your_card", "that card isn't in your hand"));
        }
        Ok(vec![*card])
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Action::Show(card) = action;
        let id = pk.get(*card).ok_or_else(|| RuleError::new("not_revealed", "card not face up"))?;
        if self.clash && seat == 1 && self.shown.iter().flatten().count() == 1 {
            return Err(RuleError::new("clash", "somebody else was first"));
        }
        self.shown[seat as usize] = Some(id);
        if self.flaky {
            self.noise = NOISE.fetch_add(1, Ordering::Relaxed);
        }
        if self.shown.iter().all(Option::is_some) {
            self.phase = Phase::Rolling;
            ctx.random(self.seats as u32, 1);
        }
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        _: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match self.phase {
            Phase::Dealing if self.matching => {
                let hands: Vec<CardRef> = (0..self.seats)
                    .flat_map(|s| self.zones.cards(Zone::Hand(s)).to_vec())
                    .collect();
                ctx.matching(hands, CardId(0));
                self.phase = Phase::Matching;
            }
            Phase::Dealing => self.phase = Phase::Showing,
            Phase::Matching => {
                let Some(Resolved::Matched { hits, .. }) = results.first() else {
                    return Err(RuleError::new("bad_resolution", "expected a match"));
                };
                self.matched = Some(hits.clone());
                self.phase = Phase::Showing;
            }
            Phase::Rolling => {
                let Some(Resolved::Random { values }) = results.first() else {
                    return Err(RuleError::new("bad_resolution", "expected a roll"));
                };
                let best = self.shown.iter().flatten().max().copied();
                let tied: Vec<Seat> =
                    (0..self.seats).filter(|&s| self.shown[s as usize] == best).collect();
                self.winner = Some(tied[values[0] as usize % tied.len()]);
                self.phase = Phase::Done;
            }
            _ => return Err(RuleError::new("unexpected_resolution", "nothing pending")),
        }
        Ok(())
    }

    fn public_view(&self, _: &PublicKnowledge) -> Self::PublicView {
        self.shown.clone()
    }

    fn private_view(&self, sk: &SeatKnowledge) -> Self::PrivateView {
        self.zones.cards(Zone::Hand(sk.seat)).iter().filter_map(|&c| sk.get(c)).collect()
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return vec![];
        }
        self.zones.cards(Zone::Hand(sk.seat)).iter().map(|&c| Action::Show(c)).collect()
    }

    fn outcome(&self) -> Option<&Seat> {
        self.winner.as_ref()
    }
}
