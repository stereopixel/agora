//! Whether an action may be done, before any hidden card is shown.

use crate::birds::BIRDS;
use crate::cards::{self, Where, bird};
use crate::rules::{self, Food, Habitat, Purse};
use crate::{Action, Hedgerow, Job, Paid, Player, Spot, Step, Zone};
use agora_core::{
    CardRef, PublicKnowledge, RuleError, RuleResult, Seat, distinct, rule_error as err,
};

impl Hedgerow {
    /// H4: whether `seat` may play this bird here for this price.
    pub fn may_play(
        &self,
        seat: Seat,
        id: u8,
        habitat: Habitat,
        food: &Purse,
        eggs: &[Spot],
    ) -> RuleResult<()> {
        let b = BIRDS.get(usize::from(id)).ok_or_else(|| err("no_bird", "no such bird"))?;
        let p = self.player(seat);
        let col = p.row(habitat).len();
        if !b.lives_in(habitat) {
            return Err(err("wrong_habitat", "that bird doesn't live there"));
        }
        if col >= rules::SPACES {
            return Err(err("habitat_full", "that habitat is full"));
        }
        if food.iter().zip(&p.food).any(|(pay, have)| pay > have) {
            return Err(err("no_food", "you don't have that food"));
        }
        if !b.cost.paid_by(food) {
            return Err(err("wrong_food", "that isn't what the bird costs"));
        }
        if eggs.len() != rules::egg_cost(col) {
            let n = rules::egg_cost(col);
            return Err(err("wrong_eggs", format!("this space costs {n} eggs")));
        }
        for at in eggs {
            let need = eggs.iter().filter(|e| *e == at).count();
            if p.perch(*at).is_none_or(|b| usize::from(b.eggs) < need) {
                return Err(err("no_egg", "there is no egg there to pay with"));
            }
        }
        Ok(())
    }

    pub(crate) fn check_hand(&self, seat: Seat, cards: &[CardRef]) -> RuleResult<()> {
        if !distinct(cards) || cards.iter().any(|&c| !self.zones.contains(Zone::Hand(seat), c)) {
            return Err(err("not_in_hand", "choose birds in your hand, each once"));
        }
        Ok(())
    }

    pub(crate) fn check_keep(
        &self,
        seat: Seat,
        birds: &[CardRef],
        study: CardRef,
        food: &Purse,
    ) -> RuleResult<()> {
        self.check_hand(seat, birds)?;
        if !self.zones.contains(Zone::Offered(seat), study) {
            return Err(err("not_offered", "keep one of your two studies"));
        }
        if food.iter().any(|&n| n > 1) || usize::from(rules::total(food)) + birds.len() != 5 {
            return Err(err("wrong_food", "give back one food for each bird you keep"));
        }
        Ok(())
    }

    /// A choice in the middle of a turn: whether this answers what is asked.
    pub(crate) fn check_answer(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        let Some(Job { step, .. }) = &self.ask else { return Err(RuleError::wrong_phase()) };
        let p = self.player(seat);
        match (action, step) {
            (Action::Skip, Step::Drop { .. } | Step::Study | Step::Deal) => {
                Err(err("must_choose", "choose first"))
            }
            (Action::Skip | Action::Yes, Step::Confirm { .. }) | (Action::Skip, _) => Ok(()),
            (Action::Take { face, food }, Step::Dice { .. }) => {
                if !self.tray.contains(face) || !face.gives(*food) {
                    return Err(err("no_die", "no die in the feeder shows that"));
                }
                Ok(())
            }
            (Action::Reroll, Step::Dice { .. } | Step::From { .. }) => {
                if !rules::alike(&self.tray) {
                    return Err(err("no_reroll", "the dice don't all show the same"));
                }
                Ok(())
            }
            (Action::Pick { .. }, Step::Any { .. }) => Ok(()),
            (Action::Lay { spots, pay }, Step::Lay { left, on, by, single, base }) => {
                self.check_lay(p, spots, *pay, (*left, *on, *by, *single, *base))
            }
            (Action::DrawPath { slot }, Step::Draw { .. }) => self
                .path_bird(usize::from(*slot), pk)
                .map(|_| ())
                .ok_or_else(|| err("empty_slot", "there is no bird there")),
            (Action::DrawDeck, Step::Draw { .. }) => {
                if !self.can_deal() {
                    return Err(err("empty_deck", "there is no bird left to draw"));
                }
                Ok(())
            }
            (Action::Give { paid }, Step::Extra { habitat }) => match (paid, habitat) {
                (Paid::Card(c), Habitat::Copse) => self.check_hand(seat, &[*c]),
                (Paid::Egg(at), Habitat::Mere) => self.check_egg(seat, *at, None),
                _ => Err(err("wrong_price", "that isn't the price")),
            },
            (Action::Give { paid }, Step::Swap { spot, bird: b }) => {
                self.check_price(seat, *paid, *spot, *b)
            }
            (Action::First { seat }, Step::First) if *seat < self.seats => Ok(()),
            (Action::Copy { spot: at }, Step::Copy { spot, hunts }) => {
                let ok = at.habitat == spot.habitat
                    && at != spot
                    && p.perch(*at).is_some_and(|o| bird(o.bird).copied(*hunts));
                if ok { Ok(()) } else { Err(err("no_copy", "that power can't be copied")) }
            }
            (Action::Play { card, bird, habitat, food, eggs }, Step::More { habitat: h }) => {
                if habitat != h {
                    return Err(err("wrong_habitat", "play it in the same habitat"));
                }
                self.check_hand(seat, &[*card])?;
                self.may_play(seat, *bird, *habitat, food, eggs)
            }
            (Action::Choose { card }, Step::Study) => {
                if !self.zones.contains(Zone::Offered(seat), *card) {
                    return Err(err("not_offered", "choose one of the two"));
                }
                Ok(())
            }
            (Action::Choose { card }, Step::Deal) => {
                if !self.zones.contains(Zone::Table, *card) {
                    return Err(err("not_offered", "choose one of the birds dealt"));
                }
                Ok(())
            }
            (Action::Drop { cards }, Step::Drop { count }) => {
                self.check_hand(seat, cards)?;
                if cards.len() != usize::from(*count) {
                    return Err(err("wrong_count", format!("drop {count}")));
                }
                Ok(())
            }
            (Action::Move { habitat }, Step::Move { spot }) => {
                if !self.moves(seat, *spot).contains(habitat) {
                    return Err(err("no_move", "it can't move there"));
                }
                Ok(())
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn check_lay(
        &self,
        p: &Player,
        spots: &[Spot],
        pay: Option<Food>,
        (left, on, by, single, base): (u8, Where, Option<Spot>, bool, bool),
    ) -> RuleResult<()> {
        if let Some(f) = pay {
            if !base || !rules::one_more(p.row(Habitat::Meadow).len()) {
                return Err(err("no_extra", "you can't buy one more here"));
            }
            if p.food[f.idx()] == 0 {
                return Err(err("no_food", "you don't have that food"));
            }
        }
        let n = usize::from(left) + usize::from(pay.is_some());
        let room = p.room(on, by);
        let full: usize = room.iter().map(|(_, n)| if single { 1 } else { usize::from(*n) }).sum();
        if spots.len() != n.min(full) || (pay.is_some() && n > full) {
            return Err(err("wrong_eggs", format!("lay {} eggs", n.min(full))));
        }
        for at in spots {
            let here = spots.iter().filter(|s| *s == at).count();
            let fits = room.iter().find(|(s, _)| s == at).map_or(0, |(_, n)| usize::from(*n));
            if here > fits || (single && here > 1) {
                return Err(err("no_room", "there is no room for that egg"));
            }
        }
        Ok(())
    }

    /// An egg to pay with, not from the bird at `but`.
    fn check_egg(&self, seat: Seat, at: Spot, but: Option<Spot>) -> RuleResult<()> {
        if Some(at) == but || self.player(seat).perch(at).is_none_or(|p| p.eggs == 0) {
            return Err(err("no_egg", "there is no egg there to give"));
        }
        Ok(())
    }

    fn check_price(&self, seat: Seat, paid: Paid, spot: Spot, id: u8) -> RuleResult<()> {
        use cards::{Eff, Give};
        let Eff::Swap(give, _) = bird(id).eff() else { return Err(RuleError::wrong_phase()) };
        let food = |f: Food| {
            if self.player(seat).food[f.idx()] == 0 {
                return Err(err("no_food", "you don't have that food"));
            }
            Ok(())
        };
        match (give, paid) {
            (Give::Tuck, Paid::Card(c)) => self.check_hand(seat, &[c]),
            (Give::Egg, Paid::Egg(at)) => self.check_egg(seat, at, Some(spot)),
            (Give::Any, Paid::Food(f)) => food(f),
            (Give::Food(want), Paid::Food(f)) if want == f => food(f),
            _ => Err(err("wrong_price", "that isn't the price")),
        }
    }
}
