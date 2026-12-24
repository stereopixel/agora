//! What the bot answers in the middle of a turn.

use super::Mind;
use crate::cards::{Eff, Give, Pays, STUDIES, bird};
use crate::legal::fill;
use crate::rules::{self, Food, Habitat, one_more};
use crate::{Action, Job, Paid, Spot, Step, Zone, study_id};
use agora_core::CardRef;

impl Mind<'_> {
    pub(super) fn answer(&self, job: &Job) -> Action {
        let g = self.g;
        let eggs = |but: Option<Spot>| {
            let some = self.p.perches().filter(|(at, b)| b.eggs > 0 && Some(*at) != but);
            some.max_by_key(|(_, b)| b.eggs).map(|(at, _)| at)
        };
        let least_wanted = || {
            let some = Food::ALL.into_iter().filter(|f| self.p.food[f.idx()] > 0);
            some.min_by(|a, b| self.wants(*a).total_cmp(&self.wants(*b)))
        };
        match &job.step {
            Step::Dice { .. } => self.die(),
            Step::From { .. } => Action::Reroll,
            Step::Any { .. } => {
                let best =
                    Food::ALL.into_iter().max_by(|a, b| self.wants(*a).total_cmp(&self.wants(*b)));
                Action::Pick { food: best.unwrap_or(Food::Seed) }
            }
            Step::Lay { left, on, by, single, base } => {
                let room = self.p.room(*on, *by);
                let full: usize =
                    room.iter().map(|(_, n)| if *single { 1 } else { usize::from(*n) }).sum();
                let n = usize::from(*left).min(full);
                let more = *base && one_more(self.row(Habitat::Meadow)) && full > n;
                let pay = least_wanted().filter(|_| more);
                Action::Lay { spots: fill(&room, n + usize::from(pay.is_some()), 0, *single), pay }
            }
            Step::Draw { .. } => self.draw(),
            Step::Extra { habitat: Habitat::Copse } => match self.spare_card() {
                Some(c) if self.food > 0.3 => Action::Give { paid: Paid::Card(c) },
                _ => Action::Skip,
            },
            Step::Extra { .. } => match eggs(None) {
                Some(at) if self.left > 12.0 && self.hand.len() < 2 => {
                    Action::Give { paid: Paid::Egg(at) }
                }
                _ => Action::Skip,
            },
            Step::Swap { spot, bird: id } => {
                let Eff::Swap(give, get) = bird(*id).eff() else { return Action::Skip };
                let gain = self.eff(*get, spot.habitat);
                let paid = match give {
                    Give::Tuck => self
                        .spare_card()
                        .or_else(|| self.worst_card().filter(|_| gain >= 0.5).map(|c| c.1))
                        .map(Paid::Card),
                    Give::Food(f) => {
                        let keep = self.wants(f) > 2.0 && self.left > 3.0;
                        (!keep).then_some(Paid::Food(f))
                    }
                    Give::Any => least_wanted().filter(|_| gain > 0.0).map(Paid::Food),
                    Give::Egg => eggs(Some(*spot)).filter(|_| gain > 1.0).map(Paid::Egg),
                };
                paid.map_or(Action::Skip, |paid| Action::Give { paid })
            }
            Step::Confirm { .. } => Action::Yes,
            Step::First => Action::First { seat: self.sk.seat },
            Step::Copy { spot, hunts } => {
                let row = self.p.perches().filter(|(at, b)| {
                    at.habitat == spot.habitat && at != spot && bird(b.bird).copied(*hunts)
                });
                let value = |b: &crate::Perch| self.eff(bird(b.bird).eff(), spot.habitat);
                let best = row.max_by(|a, b| value(a.1).total_cmp(&value(b.1)));
                best.map_or(Action::Skip, |(spot, _)| Action::Copy { spot })
            }
            Step::More { habitat } => {
                let goals = self.all_goals().into_iter().filter(|x| {
                    x.habitat == *habitat && x.lack_food == 0 && x.lack_eggs == 0 && x.worth > 0.0
                });
                let best = goals.max_by(|a, b| a.worth.total_cmp(&b.worth));
                best.and_then(|x| self.play(&x)).unwrap_or(Action::Skip)
            }
            Step::Study => self.study(),
            Step::Deal => {
                let table = g.zones.cards(Zone::Table).iter().copied();
                let value = |c: &CardRef| {
                    self.sk.get(*c).and_then(crate::bird_id).map_or(0.0, |b| self.wanted(b))
                };
                let best = table.max_by(|a, b| value(a).total_cmp(&value(b)));
                best.map_or(Action::Skip, |card| Action::Choose { card })
            }
            Step::Drop { count } => {
                let mut all: Vec<(f32, CardRef)> =
                    self.hand.iter().map(|&(c, b)| (self.wanted(b), c)).collect();
                all.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
                Action::Drop { cards: all.iter().take(usize::from(*count)).map(|x| x.1).collect() }
            }
            Step::Move { spot } => {
                // Towards the emptier habitat, if it helps.
                let to = g.moves(self.sk.seat, *spot);
                let best = to.into_iter().min_by_key(|h| self.row(*h));
                let helps = |h: &Habitat| self.row(*h) + 1 < self.row(spot.habitat);
                best.filter(helps).map_or(Action::Skip, |habitat| Action::Move { habitat })
            }
            _ => Action::Skip,
        }
    }

    fn die(&self) -> Action {
        let mut best: Option<(f32, Action)> = None;
        for &face in &self.g.tray {
            for food in face.foods() {
                let w = self.wants(food);
                if best.as_ref().is_none_or(|b| w > b.0 + 1e-4) {
                    best = Some((w, Action::Take { face, food }));
                }
            }
        }
        match best {
            Some((w, a)) if w > 1.0 || !rules::alike(&self.g.tray) => a,
            _ if rules::alike(&self.g.tray) => Action::Reroll,
            Some((_, a)) => a,
            None => Action::Skip,
        }
    }

    /// What a bird not yet in hand is worth to it.
    fn wanted(&self, id: u8) -> f32 {
        let homes = Habitat::ALL.into_iter().filter(|h| bird(id).lives_in(*h));
        let open = homes.filter(|h| self.row(*h) < rules::SPACES);
        let w = open.map(|h| self.worth(id, h)).fold(0.0, f32::max);
        w - f32::from(bird(id).cost.meals())
    }

    fn draw(&self) -> Action {
        let mut best = None;
        for slot in 0..self.g.path.len() {
            let known = self.g.path[slot].and_then(|c| self.sk.get(c)).and_then(crate::bird_id);
            let Some(id) = known else { continue };
            let w = self.wanted(id);
            if best.is_none_or(|(b, _)| w > b + 1e-4) {
                best = Some((w, slot));
            }
        }
        match best {
            // Better than most of what the deck holds, or there is no deck.
            Some((w, slot)) if w > self.w.path || !self.g.can_deal() => {
                Action::DrawPath { slot: slot as u8 }
            }
            _ if self.g.can_deal() => Action::DrawDeck,
            _ => Action::Skip,
        }
    }

    fn study(&self) -> Action {
        let offered = self.g.zones.cards(Zone::Offered(self.sk.seat)).iter().copied();
        let value = |c: &CardRef| {
            let Some(s) = self.sk.get(*c).and_then(study_id) else { return 0.0 };
            let s = &STUDIES[usize::from(s)];
            let count = f32::from(s.ask.count(&self.p.rows));
            let grown = count + self.left / 8.0;
            match s.pays {
                Pays::Each(n) => n as f32 * grown,
                Pays::Steps([(a, x), (b, y)]) => {
                    if grown >= f32::from(b) {
                        y as f32
                    } else if grown >= f32::from(a) {
                        x as f32
                    } else {
                        grown / f32::from(a)
                    }
                }
            }
        };
        let best = offered.max_by(|a, b| value(a).total_cmp(&value(b)));
        best.map_or(Action::Skip, |card| Action::Choose { card })
    }
}
