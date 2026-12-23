//! A bot that plays towards the bird worth most per turn it takes. It sees what its seat sees.
//!
//! Everything is weighed in points at the end of the game. Food, birds in hand and eggs to spend are
//! means, so they are worth less the fewer turns are left.

use crate::cards::{Eff, Give, On, Pays, Power, STUDIES, Where, bird, survey};
use crate::legal::{eggs_for, fill};
use crate::rules::{self, Food, Habitat, TURNS, egg_cost, one_more, yields};
use crate::{Action, Hedgerow, Job, Paid, Phase, Player, Spot, Step, Zone, study_id};
use agora_core::{CardRef, SeatKnowledge};
use serde::{Deserialize, Serialize};
use std::cell::OnceCell;

/// What things are worth, in points at the end. Found by playing thousands of games against
/// itself with other values (`tests/balance.rs`, `climb`).
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Weights {
    /// A food and a bird in hand, with the whole game ahead and with none of it.
    pub food: f32,
    pub food_late: f32,
    pub card: f32,
    pub card_late: f32,
    /// A bird more in a habitat, each time it is used.
    pub longer: f32,
    /// Of all turns, those that go to each habitat.
    pub copse: f32,
    pub meadow: f32,
    pub mere: f32,
    /// Room for an egg, while there is little.
    pub room: f32,
    /// Another bird towards a study, and towards a survey.
    pub study: f32,
    pub survey: f32,
    /// How much a turn that brings the best bird closer counts.
    pub towards: f32,
    /// What a bird must be worth to be taken from the path rather than drawn blind.
    pub path: f32,
    /// Birds in hand and food beyond which more is of little use.
    pub hand: f32,
    pub larder: f32,
    /// Birds kept at the start.
    pub kept: f32,
    /// Turns later counted less than turns now.
    pub patience: f32,
}

pub const WEIGHTS: Weights = Weights {
    food: 1.387,
    food_late: 0.084,
    card: 4.102,
    card_late: 0.133,
    longer: 0.375,
    copse: 0.246,
    meadow: 0.122,
    mere: 0.031,
    room: 0.57,
    study: 1.374,
    survey: 1.473,
    towards: 1.0,
    path: 5.94,
    hand: 3.195,
    larder: 2.108,
    kept: 3.0,
    patience: 0.874,
};

struct Mind<'a> {
    w: Weights,
    g: &'a Hedgerow,
    p: &'a Player,
    sk: &'a SeatKnowledge,
    hand: Vec<(CardRef, u8)>,
    goal: OnceCell<Option<Goal>>,
    /// Turns left, this one included.
    left: f32,
    food: f32,
    card: f32,
}

/// A bird of the hand, where to put it, and how long that takes.
struct Goal {
    card: CardRef,
    bird: u8,
    habitat: Habitat,
    worth: f32,
    /// Still to find.
    lack_food: u8,
    lack_eggs: usize,
}

pub fn choose(g: &Hedgerow, sk: &SeatKnowledge) -> Option<Action> {
    choose_by(g, sk, WEIGHTS)
}

/// [`choose`] by other values, to find better ones.
pub fn choose_by(g: &Hedgerow, sk: &SeatKnowledge, w: Weights) -> Option<Action> {
    let m = Mind::new(g, sk, w);
    if g.phase == Phase::Keeping {
        return Some(m.keep());
    }
    match &g.ask {
        Some(job) => Some(m.answer(job)),
        None => Some(m.turn()),
    }
}

impl<'a> Mind<'a> {
    fn new(g: &'a Hedgerow, sk: &'a SeatKnowledge, w: Weights) -> Self {
        let p = g.player(sk.seat);
        let later: u8 = TURNS[usize::from(g.round) + 1..].iter().sum();
        let left = f32::from(p.left + later);
        let ahead = ((left - 1.0) / 25.0).powf(w.patience);
        let now =
            |early: f32, late: f32| if left <= 1.0 { 0.0 } else { late + (early - late) * ahead };
        let food = now(w.food, w.food_late);
        let card = now(w.card, w.card_late);
        Self { w, g, p, sk, hand: g.hand(sk), goal: OnceCell::new(), left, food, card }
    }

    fn row(&self, h: Habitat) -> usize {
        self.p.row(h).len()
    }

    /// How often a habitat will still be used.
    fn uses(&self, h: Habitat) -> f32 {
        let share = match h {
            Habitat::Copse => self.w.copse,
            Habitat::Meadow => self.w.meadow,
            Habitat::Mere => self.w.mere,
        };
        let more = 0.02 * self.row(h) as f32;
        (self.left - 1.0) * (share + more)
    }

    fn room_left(&self) -> f32 {
        self.p.room(Where::Any, None).iter().map(|(_, n)| f32::from(*n)).sum()
    }

    /// What an effect is worth once, for a bird in habitat `h`.
    fn eff(&self, e: Eff, h: Habitat) -> f32 {
        let n = |n: u8| f32::from(n);
        let others = f32::from(self.g.seats - 1);
        let fewest =
            |h: Habitat| (0..self.g.seats).all(|s| self.g.player(s).row(h).len() >= self.row(h));
        match e {
            Eff::Nothing => 0.0,
            Eff::Food(_, k) => self.food * n(k),
            Eff::Any(k) | Eff::Die(k) => self.food * 1.15 * n(k),
            Eff::DieOf(_) => self.food * 0.65,
            Eff::AllDice(_) => self.food * 1.2,
            Eff::StoreDie(f) => {
                if matches!(f, Food::Grub | Food::Seed) {
                    0.75
                } else {
                    0.55
                }
            }
            Eff::Store(_, k) | Eff::Tuck(k) => n(k),
            Eff::Egg(Where::Here, k) => 0.8 * n(k),
            Eff::Egg(_, k) => 0.95 * n(k),
            Eff::EggEach(nest) => {
                let now = self.p.room(Where::Nest(nest), None).len() as f32;
                now + 1.0
            }
            Eff::AllEgg(_) => 1.5 - 0.35 * others.min(2.0),
            Eff::Draw(k) => self.card * n(k),
            Eff::DrawDrop(k) => self.card * 0.4 * n(k),
            Eff::DealRound => self.card * 1.8,
            Eff::Search(_) => 0.42,
            Eff::Hunt(limit) => (f32::from(limit) / 110.0).min(0.95),
            Eff::FewestDie(h) => {
                if fewest(h) {
                    self.food
                } else {
                    0.1
                }
            }
            Eff::FewestDraw(h) => {
                if fewest(h) {
                    self.card
                } else {
                    0.1
                }
            }
            Eff::AllFood(_) => self.food * 0.6,
            Eff::AllDraw => self.card * 0.6,
            Eff::AllDie => self.food * 0.7,
            Eff::Swap(give, get) => {
                let loss = match give {
                    Give::Food(_) => self.food * 1.2,
                    Give::Any => self.food * 0.6,
                    Give::Tuck => self.card - 1.0,
                    Give::Egg => 1.0,
                };
                (self.eff(*get, h) - loss).max(0.1)
            }
            Eff::Copy | Eff::CopyHunt => {
                let hunts = e == Eff::CopyHunt;
                let row = self.p.row(h).iter().map(|b| bird(b.bird)).filter(|b| b.copied(hunts));
                row.map(|b| self.eff(b.eff(), h)).fold(0.0, f32::max)
            }
            Eff::More => 2.0,
            Eff::Study => 2.6,
            Eff::Move => 0.15,
        }
    }

    /// Points a bird would be worth by the end, played now in `h`.
    fn worth(&self, id: u8, h: Habitat) -> f32 {
        let b = bird(id);
        let mut w = b.points as f32;
        w += match b.power {
            Power::None => 0.0,
            Power::Arrives(e) => self.eff(e, h),
            Power::Calls(e) => self.eff(e, h) * self.uses(h),
            Power::Watches(on, e) => {
                let others = f32::from(self.g.seats.max(2) - 1).min(2.0);
                let often = match on {
                    On::Play(_) => 0.12,
                    On::Lay => 0.3,
                    On::Hunt => 0.15,
                    On::Takes(_) => 0.12,
                } * others;
                self.eff(e, h) * often.min(0.8) * (self.left - 1.0)
            }
        };
        // A longer row gives more, half a thing a use; and there is more room for eggs.
        w += self.w.longer * self.uses(h);
        let short = (3.0 - self.room_left()).max(0.0);
        w += f32::from(b.room).min(short + 1.0) * self.w.room * (self.left / 10.0).min(1.0);
        w + self.goals(id, h)
    }

    /// What it does for the studies and the surveys to come.
    fn goals(&self, id: u8, h: Habitat) -> f32 {
        let mut w = 0.0;
        for &c in self.g.zones.cards(Zone::Held(self.sk.seat)) {
            let Some(s) = self.sk.get(c).and_then(study_id) else { continue };
            let s = &STUDIES[usize::from(s)];
            if s.ask.meets(bird(id)) == Some(true) {
                let each = match s.pays {
                    Pays::Each(n) => n as f32,
                    Pays::Steps([_, (_, p)]) => p as f32 / 5.0,
                };
                w += self.w.study * each;
            }
        }
        for &s in self.g.surveys.iter().skip(usize::from(self.g.round)) {
            use crate::cards::Ask;
            let ask = survey(s);
            if ask.meets(bird(id)) == Some(true) || ask == Ask::BirdsIn(h) {
                w += self.w.survey;
            }
        }
        w
    }

    /// Every bird of the hand in every habitat it could go to.
    fn all_goals(&self) -> Vec<Goal> {
        let mut out = vec![];
        for &(card, id) in &self.hand {
            for h in Habitat::ALL {
                let col = self.row(h);
                if !bird(id).lives_in(h) || col >= rules::SPACES {
                    continue;
                }
                let lack_eggs = egg_cost(col).saturating_sub(self.p.eggs());
                let mut lack_food = 0;
                let mut purse = self.p.food;
                let cost = &bird(id).cost;
                while cost.payment(&purse).is_none() {
                    // The food it wants most: what it shows and we have least of.
                    let want = Food::ALL.iter().max_by_key(|f| {
                        let i = f.idx();
                        i16::from(cost.food[i]) * 4 - i16::from(purse[i]) * 3
                    });
                    purse[want.map_or(0, |f| f.idx())] += 1;
                    lack_food += 1;
                }
                let spent = cost.payment(&purse).map_or(0, |p| rules::total(&p));
                let worth =
                    self.worth(id, h) - egg_cost(col) as f32 - f32::from(spent) * self.food * 0.6;
                out.push(Goal { card, bird: id, habitat: h, worth, lack_food, lack_eggs });
            }
        }
        out
    }

    /// Turns until a goal is on the table.
    fn turns(&self, g: &Goal) -> f32 {
        let dice = f32::from(yields(Habitat::Copse, self.row(Habitat::Copse)));
        let eggs = f32::from(yields(Habitat::Meadow, self.row(Habitat::Meadow)));
        1.0 + (f32::from(g.lack_food) / dice).ceil() + (g.lack_eggs as f32 / eggs).ceil()
    }

    /// The best goal by what it gives a turn.
    fn best(&self) -> Option<&Goal> {
        self.goal.get_or_init(|| self.find_best()).as_ref()
    }

    fn find_best(&self) -> Option<Goal> {
        let goals = self.all_goals().into_iter().filter(|g| self.turns(g) <= self.left);
        goals.max_by(|a, b| {
            let rate = |g: &Goal| g.worth / self.turns(g);
            rate(a).total_cmp(&rate(b))
        })
    }

    /// More of what there is plenty of helps less.
    fn full(&self, have: f32, enough: f32) -> f32 {
        (1.0 + (enough - have) * 0.25).clamp(0.2, 1.3)
    }

    /// What using a habitat gives by itself: its gain and its birds' calls.
    fn using(&self, h: Habitat) -> f32 {
        let calls: f32 = self
            .p
            .row(h)
            .iter()
            .map(|b| bird(b.bird))
            .filter(|b| b.calls())
            .map(|b| self.eff(b.eff(), h))
            .sum();
        let n = f32::from(yields(h, self.row(h)));
        calls
            + match h {
                Habitat::Copse => {
                    self.food * n * self.full(f32::from(rules::total(&self.p.food)), self.w.larder)
                }
                Habitat::Meadow => {
                    let spare = f32::from(rules::total(&self.p.food).min(1));
                    let more = if one_more(self.row(h)) { spare } else { 0.0 };
                    (n + more).min(self.room_left())
                }
                Habitat::Mere => self.card * n * self.full(self.hand.len() as f32, self.w.hand),
            }
    }

    fn play(&self, g: &Goal) -> Option<Action> {
        let food = bird(g.bird).cost.payment(&self.p.food)?;
        let eggs = eggs_for(self.p, egg_cost(self.row(g.habitat)))?;
        Some(Action::Play { card: g.card, bird: g.bird, habitat: g.habitat, food, eggs })
    }

    fn turn(&self) -> Action {
        let best = self.best();
        let mut worth: Vec<(f32, Action)> =
            Habitat::ALL.into_iter().map(|h| (self.using(h), Action::Use { habitat: h })).collect();
        if let Some(g) = best {
            let rate = self.w.towards * g.worth / self.turns(g);
            if g.lack_food > 0 {
                worth[0].0 += rate;
            } else if g.lack_eggs > 0 {
                worth[1].0 += rate;
            } else if let Some(a) = self.play(g) {
                worth.push((g.worth, a));
            }
        } else if self.left > 2.0 && self.hand.is_empty() {
            worth[2].0 += 2.0;
        }
        // First of equals, so the choice never depends on order of evaluation.
        let mut pick = 0;
        for i in 1..worth.len() {
            if worth[i].0 > worth[pick].0 + 1e-4 {
                pick = i;
            }
        }
        worth.swap_remove(pick).1
    }

    /// H2.4: each bird kept costs a food; keep the ones the rest of the food can bring in.
    fn keep(&self) -> Action {
        let score = |id: u8| {
            let b = bird(id);
            let homes = Habitat::ALL.into_iter().filter(|h| b.lives_in(*h));
            let w = homes.map(|h| self.worth(id, h)).fold(0.0, f32::max);
            w - 1.6 * f32::from(b.cost.meals())
        };
        let mut hand: Vec<(f32, CardRef, u8)> =
            self.hand.iter().map(|&(c, b)| (score(b), c, b)).collect();
        hand.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(&b.1)));
        let kept = &hand[..hand.len().min(self.w.kept.round() as usize)];
        let birds: Vec<CardRef> = kept.iter().map(|h| h.1).collect();
        let want = |i: usize| kept.iter().map(|h| u32::from(bird(h.2).cost.food[i])).sum::<u32>();
        let mut foods: Vec<usize> = (0..5).collect();
        foods.sort_by_key(|&i| std::cmp::Reverse(want(i)));
        let mut food = [0; 5];
        for &i in foods.iter().take(5 - birds.len()) {
            food[i] = 1;
        }
        let offered = self.g.zones.cards(Zone::Offered(self.sk.seat));
        // The study more of the kept birds meet.
        let fits = |c: CardRef| {
            let s = self.sk.get(c).and_then(study_id).map(|s| STUDIES[usize::from(s)].ask);
            let meets = |b: u8| s.and_then(|a| a.meets(bird(b))) == Some(true);
            kept.iter().filter(|h| meets(h.2)).count()
        };
        let study = offered.iter().copied().max_by_key(|&c| (fits(c), std::cmp::Reverse(c)));
        Action::Keep { birds, study: study.unwrap_or(offered[0]), food }
    }

    /// How much a food is wanted: the best goal's lack first, then what there is least of.
    fn wants(&self, f: Food) -> f32 {
        let i = f.idx();
        let have = f32::from(self.p.food[i]);
        let lack = self.best().map_or(0.0, |g| {
            let need = f32::from(bird(g.bird).cost.food[i]);
            (need - have).max(0.0) * 3.0
        });
        let hand: f32 = self.hand.iter().map(|h| f32::from(bird(h.1).cost.food[i].min(1))).sum();
        lack + hand * 0.3 - have * 0.4
    }

    fn worst_card(&self) -> Option<(f32, CardRef)> {
        let w = |id: u8| {
            let homes = Habitat::ALL.into_iter().filter(|h| bird(id).lives_in(*h));
            homes
                .filter(|h| self.row(*h) < rules::SPACES)
                .map(|h| self.worth(id, h))
                .fold(0.0, f32::max)
        };
        let all = self.hand.iter().map(|&(c, b)| (w(b) - f32::from(bird(b).cost.meals()), c));
        all.min_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)))
    }

    /// A card is worth keeping only if there are turns to play it.
    fn spare_card(&self) -> Option<CardRef> {
        let most = (self.left / 3.0).ceil() as usize;
        let (w, c) = self.worst_card()?;
        (self.hand.len() > most.min(4) || self.left < 5.0 || w < 1.5).then_some(c)
    }

    fn answer(&self, job: &Job) -> Action {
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
