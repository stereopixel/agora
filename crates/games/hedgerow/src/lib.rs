//! Hedgerow: drawing wild birds to your reserve. Rules: `RULES.md`; tests cite them as `H<n>`.
//!
//! Hidden: hands, studies, the deck, and what is tucked. The engine only branches on faces in
//! [`PublicKnowledge`]: a bird is named by the action that plays it and shown before it lands. A deck's top
//! is the *front* of its zone.

mod answer;
pub mod birds;
pub mod bot;
pub mod cards;
mod check;
mod event;
mod flow;
mod legal;
mod powers;
pub mod rules;
mod scoring;
mod state;
pub mod twitcher;
mod twitcher_turn;
pub mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, Place, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, rule_error as err,
};
use birds::BIRDS;
use cards::{STUDIES, Where};
pub use event::Event;
use rules::{SEATS, TURNS};
pub use state::*;
use view::{PrivateView, PublicView};

/// Studies follow the birds in the deck of slots.
pub const STUDY_IDS: u16 = 200;

pub fn deck() -> Vec<CardId> {
    let studies = (0..STUDIES.len() as u16).map(|i| CardId(STUDY_IDS + i));
    (0..BIRDS.len() as u16).map(CardId).chain(studies).collect()
}

/// The bird on a card.
pub fn bird_id(id: CardId) -> Option<u8> {
    (usize::from(id.0) < BIRDS.len()).then_some(id.0 as u8)
}

pub fn study_id(id: CardId) -> Option<u8> {
    let i = id.0.checked_sub(STUDY_IDS)?;
    (usize::from(i) < STUDIES.len()).then_some(i as u8)
}

impl Hedgerow {
    pub fn player(&self, seat: Seat) -> &Player {
        &self.players[usize::from(seat)]
    }

    pub(crate) fn pl(&mut self, seat: Seat) -> &mut Player {
        &mut self.players[usize::from(seat)]
    }

    pub(crate) fn perch_mut(&mut self, seat: Seat, at: Spot) -> RuleResult<&mut Perch> {
        self.pl(seat).rows[at.habitat.idx()]
            .get_mut(usize::from(at.col))
            .ok_or_else(|| err("no_bird", "there is no bird there"))
    }

    /// Seats clockwise from this one.
    pub(crate) fn from(&self, seat: Seat) -> impl Iterator<Item = Seat> + use<> {
        let n = self.seats;
        (0..n).map(move |i| (seat + i) % n)
    }

    /// The face-up bird in a place of the path.
    pub fn path_bird(&self, slot: usize, pk: &PublicKnowledge) -> Option<u8> {
        self.path.get(slot).copied().flatten().and_then(|c| pk.get(c)).and_then(bird_id)
    }
}

impl Game for Hedgerow {
    const ID: &'static str = "hedgerow";
    const SEATS: (u8, u8) = SEATS;
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        deck()
    }

    /// One a roll: with every seat rolling on every one of its birds each turn, and a refill each time,
    /// a game still ends well under this.
    fn random_draws(_: &Config, seats: u8) -> usize {
        usize::from(TURNS.iter().sum::<u8>()) * usize::from(seats) * 16 + 64
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        Self::open(cfg, seats, ctx)
    }

    fn active_seats(&self) -> SeatSet {
        if self.wait {
            return SeatSet::EMPTY;
        }
        match self.phase {
            Phase::Keeping => (0..self.seats).filter(|&s| !self.player(s).kept).collect(),
            Phase::Playing => SeatSet::one(self.ask.as_ref().map_or(self.current, |j| j.seat)),
            _ => SeatSet::EMPTY,
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        match (action, self.phase) {
            (Action::Keep { birds, study, food }, Phase::Keeping) => {
                self.check_keep(seat, birds, *study, food)?;
            }
            (_, Phase::Playing) if self.ask.is_some() => self.check_answer(seat, action, pk)?,
            (Action::Use { .. }, Phase::Playing) => {}
            (Action::Play { card, bird, habitat, food, eggs }, Phase::Playing) => {
                self.check_hand(seat, &[*card])?;
                self.may_play(seat, *bird, *habitat, food, eggs)?;
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(match action {
            Action::Play { card, .. } => vec![*card],
            // H7.7: discards lie face up. A tucked card stays hidden.
            Action::Drop { cards } => cards.clone(),
            Action::Give { paid: Paid::Card(c) }
                if matches!(self.ask, Some(Job { step: Step::Extra { .. }, .. })) =>
            {
                vec![*c]
            }
            Action::Keep { birds, .. } => {
                let hand = self.zones.cards(Zone::Hand(seat)).iter();
                hand.filter(|c| !birds.contains(c)).copied().collect()
            }
            _ => vec![],
        })
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.reveals(seat, action, pk)?;
        self.act(seat, action, pk, ctx)?;
        self.run(pk, ctx)?;
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.fulfilled(results, pk, ctx)?;
        self.run(pk, ctx)?;
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        view::public(self, pk)
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        view::private(self, sk)
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return vec![];
        }
        self.legal(sk)
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let (Some(out), Some(f)) = (&self.outcome, self.finals.get(usize::from(seat))) else {
            return vec![];
        };
        let won = out.winners().any(|s| s == seat);
        let p = self.player(seat);
        let mut got = vec![];
        if won {
            got.push("hedgerow.win");
        }
        if f.total >= 100 {
            got.push("hedgerow.hundred");
        }
        if p.rows.iter().any(|r| r.len() == rules::SPACES) {
            got.push("hedgerow.full");
        }
        if p.perches().any(|(_, b)| b.tucked >= 6) {
            got.push("hedgerow.flock");
        }
        if won && self.twitcher.is_some() && self.cfg.twitcher == Keenness::Obsessed {
            got.push("hedgerow.twitcher");
        }
        got
    }
}

/// Alone: first if you beat the Twitcher, second if not (H11.8).
pub(crate) fn alone(score: i32, won: bool) -> Standings {
    Standings(vec![Place { seat: 0, score: i64::from(score), rank: if won { 1 } else { 2 } }])
}
