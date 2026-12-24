//! What a choice in the middle of a turn does, once `check` has let it through.

use crate::rules::Habitat;
use crate::{Action, Event, Hedgerow, Job, Paid, Spot, Step, Zone, bird_id};
use agora_core::{CardRef, Ctx, PublicKnowledge, RuleError, RuleResult, Seat, rule_error as err};

impl Hedgerow {
    pub(crate) fn lay(&mut self, seat: Seat, spots: &[Spot]) -> RuleResult<()> {
        for &at in spots {
            self.perch_mut(seat, at)?.eggs += 1;
        }
        if !spots.is_empty() {
            self.events.push(Event::Laid { seat, spots: spots.to_vec() });
        }
        Ok(())
    }

    /// The answer to what was asked, already checked.
    pub(crate) fn answer(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Some(Job { step, .. }) = self.ask.take() else { return Err(RuleError::wrong_phase()) };
        match (action, step) {
            (Action::Skip, _) => {}
            (Action::Reroll, step) => {
                self.next(seat, vec![step]);
                self.roll(ctx);
            }
            (Action::Take { face, food }, Step::Dice { left, base }) => {
                self.pl(seat).food[food.idx()] += 1;
                if base {
                    self.taken[food.idx()] += 1;
                }
                self.events.push(Event::Took { seat, face: *face, food: *food, spot: None });
                self.next(seat, vec![Step::Dice { left: left - 1, base }]);
                self.take_die(*face, ctx);
            }
            (Action::Pick { food }, Step::Any { left }) => {
                self.gain(seat, *food, 1);
                self.next(seat, vec![Step::Any { left: left - 1 }]);
            }
            (Action::Lay { spots, pay }, _) => {
                if let Some(f) = pay {
                    self.pay(seat, Paid::Food(*f), None, pk)?;
                }
                self.lay(seat, spots)?;
            }
            (Action::DrawPath { slot }, Step::Draw { left, drop }) => {
                self.pl(seat).drop += u8::from(drop);
                let slot = usize::from(*slot);
                let id = self.path_bird(slot, pk);
                let (Some(card), Some(bird)) = (self.path[slot].take(), id) else {
                    return Err(err("empty_slot", "there is no bird there"));
                };
                self.zones.move_card(card, Zone::Path, Zone::Hand(seat))?;
                self.events.push(Event::DrewPath { seat, slot: slot as u8, bird });
                self.next(seat, vec![Step::Draw { left: left - 1, drop }]);
            }
            (Action::DrawDeck, Step::Draw { left, drop }) => {
                self.pl(seat).drop += u8::from(drop);
                self.next(seat, vec![Step::DeckCard, Step::Draw { left: left - 1, drop }]);
            }
            (Action::Give { paid }, Step::Extra { habitat }) => {
                self.pay(seat, *paid, None, pk)?;
                let more = match habitat {
                    Habitat::Copse => Step::Dice { left: 1, base: true },
                    _ => Step::Draw { left: 1, drop: false },
                };
                self.next(seat, vec![more]);
            }
            (Action::Give { paid }, Step::Swap { spot, bird: id }) => {
                let under = matches!(paid, Paid::Card(_)).then_some(spot);
                self.pay(seat, *paid, under, pk)?;
                self.next(seat, vec![Step::Got { spot, bird: id }]);
            }
            (Action::Yes, Step::Confirm { spot, bird }) => {
                self.next(seat, vec![Step::Power { spot, bird, sure: true }]);
            }
            (Action::First { seat: first }, Step::First) => {
                let all: Vec<Seat> = self.from(*first).collect();
                for s in all.into_iter().rev() {
                    self.next(s, vec![Step::Dice { left: 1, base: false }]);
                }
            }
            (Action::Copy { spot: at }, Step::Copy { spot, .. }) => {
                let id = self.perch_mut(seat, *at)?.bird;
                self.next(seat, vec![Step::Power { spot, bird: id, sure: false }]);
            }
            (Action::Play { .. }, Step::More { .. }) => self.play(seat, action, pk, false)?,
            (Action::Choose { card }, Step::Study) => {
                self.zones.move_card(*card, Zone::Offered(seat), Zone::Held(seat))?;
                self.zones.move_all(Zone::Offered(seat), Zone::StudyDiscard);
                self.events.push(Event::Studied { seat });
            }
            (Action::Choose { card }, Step::Deal) => {
                self.zones.move_card(*card, Zone::Table, Zone::Hand(seat))?;
                self.chose(seat, *card, pk);
                // The last one is the first player's too (H8.11).
                if !self.queue.front().is_some_and(|j| j.step == Step::Deal) {
                    let first = (seat + 1) % self.seats;
                    for c in self.zones.cards(Zone::Table).to_vec() {
                        self.zones.move_card(c, Zone::Table, Zone::Hand(first))?;
                        self.chose(first, c, pk);
                    }
                }
            }
            (Action::Drop { cards }, _) => {
                let birds = cards.iter().filter_map(|&c| pk.get(c)).filter_map(bird_id).collect();
                for &c in cards {
                    self.zones.move_card(c, Zone::Hand(seat), Zone::Discard)?;
                }
                self.events.push(Event::Dropped { seat, birds });
            }
            (Action::Move { habitat }, Step::Move { spot }) => {
                let p = self.pl(seat);
                let perch = p.rows[spot.habitat.idx()].pop();
                let row = &mut p.rows[habitat.idx()];
                let to = Spot { habitat: *habitat, col: row.len() as u8 };
                row.extend(perch);
                self.events.push(Event::Moved { seat, from: spot, to });
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(())
    }

    fn chose(&mut self, seat: Seat, card: CardRef, pk: &PublicKnowledge) {
        if let Some(bird) = pk.get(card).and_then(bird_id) {
            self.events.push(Event::Chose { seat, bird });
        }
    }
}
