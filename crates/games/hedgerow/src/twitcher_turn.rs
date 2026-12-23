//! The Twitcher's turn: a plan, one thing on it at a time (H11.2).

use crate::cards::{STUDIES, bird};
use crate::rules::{self, Habitat};
use crate::twitcher::{Act, PLANS};
use crate::{Cause, Due, Event, Hedgerow, Job, Step, Zone};
use agora_core::{Ctx, PublicKnowledge, RuleError, RuleResult};

impl Hedgerow {
    /// H11.2: the next of the Twitcher's plans.
    pub(crate) fn plan(&mut self, ctx: &mut Ctx) {
        if let Some(t) = &self.twitcher {
            ctx.random(t.deck.len() as u32, 1);
            self.due = Some(Due::Planned);
        }
    }

    /// One thing on it. The queue is their whole turn.
    pub(crate) fn act_plan(
        &mut self,
        job: Job,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let Step::Act { plan, act } = job.step else { return Err(RuleError::wrong_phase()) };
        let act = PLANS[usize::from(plan)].rounds[usize::from(self.round)][usize::from(act)];
        let Some(t) = &mut self.twitcher else { return Err(RuleError::wrong_phase()) };
        match act {
            Act::Lay(count) => {
                t.eggs += count;
                self.events.push(Event::TwitcherLaid { count });
                self.next(0, vec![Step::Stir { cause: Cause::Lay }]);
            }
            Act::Feed(order) => {
                // All alike and more than one roll away: they always roll first.
                if rules::alike(&self.tray) {
                    self.roll(ctx);
                    self.next(0, vec![job.step]);
                    return Ok(());
                }
                if let Some(face) = order.into_iter().find(|f| self.tray.contains(f)) {
                    let count = self.tray.iter().filter(|f| **f == face).count() as u8;
                    self.tray.retain(|f| *f != face);
                    self.taken = [0; 5];
                    for f in face.foods() {
                        self.taken[f.idx()] = count;
                    }
                    self.events.push(Event::TwitcherFed { face, count });
                    self.next(0, vec![Step::Stir { cause: Cause::Feed }]);
                }
            }
            Act::Draw => {
                for c in self.path.iter_mut().filter_map(Option::take) {
                    self.zones.move_card(c, Zone::Path, Zone::Discard)?;
                }
                if !self.need(1, &job, ctx)? {
                    return Ok(());
                }
                self.unseen()?;
            }
            Act::Spot => {
                let ask = STUDIES[usize::from(t.study)].ask;
                let fit: Vec<(usize, u8)> = (0..rules::PATH)
                    .filter_map(|i| self.path_bird(i, pk).map(|b| (i, b)))
                    .filter(|&(_, b)| ask.meets(bird(b)) == Some(true))
                    .collect();
                let best = fit.iter().rev().max_by_key(|(_, b)| bird(*b).points).copied();
                let Some((slot, id)) = best else {
                    if !self.need(1, &job, ctx)? {
                        return Ok(());
                    }
                    return self.unseen();
                };
                for (i, _) in fit {
                    if let Some(c) = self.path[i].take() {
                        let to = if i == slot { Zone::Twitcher } else { Zone::Discard };
                        self.zones.move_card(c, Zone::Path, to)?;
                    }
                }
                if let Some(t) = &mut self.twitcher {
                    t.spotted.push(id);
                }
                self.events.push(Event::TwitcherSpotted { bird: id, slot: slot as u8 });
                let home = Habitat::ALL[usize::from(bird(id).homes[0])];
                self.next(0, vec![Step::Stir { cause: Cause::Play(home) }]);
            }
            Act::Mark | Act::Unmark => {
                let by = if act == Act::Mark { 1 } else { -1 };
                // Nothing to take away: nothing happens.
                if t.marks + by >= 0 {
                    t.marks += by;
                    self.events.push(Event::TwitcherMarked { by });
                }
            }
            Act::Stir => self.next(0, vec![Step::Stir { cause: Cause::All }]),
        }
        Ok(())
    }

    fn unseen(&mut self) -> RuleResult<()> {
        if self.zones.is_empty(Zone::Deck) {
            return Ok(());
        }
        self.zones.deal(Zone::Deck, Zone::Twitcher, 1)?;
        if let Some(t) = &mut self.twitcher {
            t.unseen += 1;
        }
        self.events.push(Event::TwitcherDrew);
        Ok(())
    }
}
