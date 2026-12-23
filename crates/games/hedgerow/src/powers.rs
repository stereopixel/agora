//! What happens step by step: the queue of steps, the choices they stop at, and the effects powers
//! are built from (H8). No card has code of its own.

use crate::cards::{Eff, Give, On, Power, Where, bird};
use crate::rules::{self, Face, Food, Habitat};
use crate::{
    Action, Cause, Due, Event, Hedgerow, Job, Paid, Spot, Step, Zone, bird_id,
};
use agora_core::{Ctx, PublicKnowledge, RuleError, RuleResult, Seat, rule_error as err};

impl Hedgerow {
    /// Puts steps before everything else still to happen, in this order.
    pub(crate) fn next(&mut self, seat: Seat, steps: Vec<Step>) {
        for step in steps.into_iter().rev() {
            self.queue.push_front(Job { seat, step });
        }
    }

    fn ask(&mut self, seat: Seat, step: Step) {
        self.ask = Some(Job { seat, step });
    }

    /// Does what is next until something needs a choice or a result.
    pub(crate) fn run(&mut self, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        while self.ask.is_none() && self.due.is_none() {
            let Some(job) = self.queue.pop_front() else { break };
            self.step(job, pk, ctx)?;
        }
        Ok(())
    }

    /// H5.4: throw all five.
    pub(crate) fn roll(&mut self, ctx: &mut Ctx) {
        self.tray.clear();
        ctx.random(Face::ALL.len() as u32, rules::DICE as u32);
        self.due = Some(Due::Rolled);
    }

    /// Whether the deck has `n` cards, or as many as there will ever be. If not, the discards are
    /// shuffled in under it (H7.6) and `job` comes back after.
    pub(crate) fn need(&mut self, n: usize, job: &Job, ctx: &mut Ctx) -> RuleResult<bool> {
        if self.zones.len(Zone::Deck) >= n || self.zones.is_empty(Zone::Discard) {
            return Ok(true);
        }
        ctx.shuffle(self.zones.cards(Zone::Discard).to_vec());
        self.zones.move_all(Zone::Discard, Zone::Deck);
        self.due = Some(Due::Shuffled);
        self.queue.push_front(job.clone());
        Ok(false)
    }

    pub(crate) fn can_deal(&self) -> bool {
        !self.zones.is_empty(Zone::Deck) || !self.zones.is_empty(Zone::Discard)
    }

    fn take_die(&mut self, face: Face, ctx: &mut Ctx) {
        if let Some(i) = self.tray.iter().position(|f| *f == face) {
            self.tray.remove(i);
        }
        if self.tray.is_empty() {
            self.roll(ctx);
        }
    }

    fn step(&mut self, job: Job, pk: &PublicKnowledge, ctx: &mut Ctx) -> RuleResult<()> {
        let seat = job.seat;
        match job.step.clone() {
            Step::Dice { left, .. } | Step::Any { left } if left > 0 => self.ask(seat, job.step),
            Step::Dice { .. } | Step::Any { .. } => {}
            Step::From { food, all, store } => self.from_feeder(job, (food, all, store), ctx)?,
            Step::Lay { left, on, by, single, base } => {
                let room = self.player(seat).room(on, by);
                let full: usize =
                    room.iter().map(|(_, n)| if single { 1 } else { usize::from(*n) }).sum();
                if full == 0 || left == 0 {
                    return Ok(());
                }
                // Only one way: no need to ask.
                if room.len() == 1 && !base {
                    let n = usize::from(left).min(full);
                    return self.lay(seat, &vec![room[0].0; n]);
                }
                self.ask(seat, job.step);
            }
            Step::Draw { left, .. } => {
                let any = self.path.iter().any(Option::is_some) || self.can_deal();
                if left > 0 && any {
                    self.ask(seat, job.step);
                }
            }
            Step::Extra { habitat } => {
                let p = self.player(seat);
                let able = match habitat {
                    Habitat::Copse => !self.zones.is_empty(Zone::Hand(seat)),
                    Habitat::Mere => p.eggs() > 0,
                    Habitat::Meadow => false,
                };
                if able && rules::one_more(p.row(habitat).len()) {
                    self.ask(seat, job.step);
                }
            }
            Step::Swap { spot, bird: id } => {
                if self.can_pay(seat, spot, id) {
                    self.ask(seat, job.step);
                }
            }
            Step::Confirm { .. } | Step::First | Step::Deal => self.ask(seat, job.step),
            Step::Copy { spot, hunts } => {
                let row = self.player(seat).row(spot.habitat).iter().enumerate();
                let able = |(i, p): (usize, &crate::Perch)| {
                    i != usize::from(spot.col) && bird(p.bird).copied(hunts)
                };
                if row.map(able).any(|x| x) {
                    self.ask(seat, job.step);
                }
            }
            Step::More { habitat } => {
                let p = self.player(seat);
                let col = p.row(habitat).len();
                if col < rules::SPACES
                    && p.eggs() >= rules::egg_cost(col)
                    && !self.zones.is_empty(Zone::Hand(seat))
                {
                    self.ask(seat, job.step);
                }
            }
            Step::Study => {
                if self.zones.is_empty(Zone::Offered(seat)) {
                    return self.offer_studies(job, ctx);
                }
                self.ask(seat, job.step);
            }
            Step::Drop { count } => {
                let count = count.min(self.zones.len(Zone::Hand(seat)) as u8);
                if count > 0 {
                    self.ask(seat, Step::Drop { count });
                }
            }
            Step::Move { spot } => {
                if !self.moves(seat, spot).is_empty() {
                    self.ask(seat, job.step);
                }
            }
            Step::Power { spot, bird: id, sure } => self.power(job, spot, id, sure, ctx)?,
            Step::Got { spot, bird: id } => {
                if let Eff::Swap(_, get) = bird(id).eff() {
                    self.effect(seat, spot, *get, id, ctx)?;
                }
            }
            Step::Call { spot } => {
                if let Some(id) = self.player(seat).perch(spot).map(|p| p.bird)
                    && bird(id).calls()
                {
                    self.next(seat, vec![Step::Power { spot, bird: id, sure: false }]);
                }
            }
            Step::Watch { spot } => {
                let p = self.perch_mut(seat, spot)?;
                p.watched = true;
                let id = p.bird;
                self.next(seat, vec![Step::Power { spot, bird: id, sure: false }]);
            }
            Step::Stir { cause } => self.stir(seat, cause),
            Step::DeckCard => {
                if self.need(1, &job, ctx)? {
                    self.from_deck(seat, 1, ctx)?;
                }
            }
            Step::Hunt { spot, limit } => {
                if !self.need(1, &job, ctx)? || self.zones.is_empty(Zone::Deck) {
                    return Ok(());
                }
                ctx.reveal_public(self.zones.deal(Zone::Deck, Zone::Shown, 1)?);
                self.due = Some(Due::Hunted { seat, spot, limit });
            }
            Step::Tuck { spot, count } => {
                if !self.need(usize::from(count), &job, ctx)? {
                    return Ok(());
                }
                let n = usize::from(count).min(self.zones.len(Zone::Deck));
                self.zones.deal(Zone::Deck, Zone::Tucked(seat), n)?;
                self.perch_mut(seat, spot)?.tucked += n as u8;
                self.events.push(Event::Tucked { seat, spot, count: n as u8 });
            }
            Step::End => self.end(seat),
            Step::Refill => {
                let gaps: Vec<usize> =
                    (0..self.path.len()).filter(|&i| self.path[i].is_none()).collect();
                if gaps.is_empty() || !self.need(gaps.len(), &job, ctx)? {
                    return Ok(());
                }
                let n = gaps.len().min(self.zones.len(Zone::Deck));
                let cards = self.zones.deal(Zone::Deck, Zone::Path, n)?;
                for (&i, &c) in gaps.iter().zip(&cards) {
                    self.path[i] = Some(c);
                }
                if n > 0 {
                    ctx.reveal_public(cards);
                    let slots = gaps.iter().take(n).map(|&i| i as u8).collect();
                    self.events.push(Event::Refilled { slots });
                }
            }
            Step::Plan => self.plan(ctx),
            Step::Act { .. } => self.act_plan(job, pk, ctx)?,
            Step::Next => self.next_turn(seat, ctx)?,
        }
        Ok(())
    }

    /// Dice of one food from the feeder (H8.5): taken if they are there; if not, and the dice are
    /// all alike, there is a roll to try first (H5.5).
    fn from_feeder(
        &mut self,
        job: Job,
        (food, all, store): (Food, bool, Option<Spot>),
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let mut dice: Vec<Face> = self.tray.iter().copied().filter(|f| f.gives(food)).collect();
        if dice.is_empty() {
            if rules::alike(&self.tray) {
                self.ask(job.seat, job.step);
            }
            return Ok(());
        }
        // Its own face first: the two-food one is worth leaving.
        dice.sort_unstable_by_key(|f| *f != Face::of(food));
        if !all {
            dice.truncate(1);
        }
        for &face in &dice {
            if let Some(i) = self.tray.iter().position(|f| *f == face) {
                self.tray.remove(i);
            }
            if let Some(spot) = store {
                self.perch_mut(job.seat, spot)?.stored[food.idx()] += 1;
            } else {
                self.pl(job.seat).food[food.idx()] += 1;
            }
            self.events.push(Event::Took { seat: job.seat, face, food, spot: store });
        }
        if self.tray.is_empty() {
            self.roll(ctx);
        }
        Ok(())
    }

    fn from_deck(&mut self, seat: Seat, n: usize, ctx: &mut Ctx) -> RuleResult<()> {
        let n = n.min(self.zones.len(Zone::Deck));
        if n > 0 {
            ctx.reveal_to(seat, self.zones.deal(Zone::Deck, Zone::Hand(seat), n)?);
            self.events.push(Event::DrewDeck { seat, count: n as u8 });
        }
        Ok(())
    }

    /// H8.14. When the pile is short its discards are shuffled into it.
    fn offer_studies(&mut self, job: Job, ctx: &mut Ctx) -> RuleResult<()> {
        let seat = job.seat;
        if self.zones.len(Zone::Studies) < 2 && !self.zones.is_empty(Zone::StudyDiscard) {
            ctx.shuffle(self.zones.cards(Zone::StudyDiscard).to_vec());
            self.zones.move_all(Zone::StudyDiscard, Zone::Studies);
            self.due = Some(Due::Shuffled);
            self.queue.push_front(job);
            return Ok(());
        }
        let n = self.zones.len(Zone::Studies).min(2);
        if n > 0 {
            ctx.reveal_to(seat, self.zones.deal(Zone::Studies, Zone::Offered(seat), n)?);
            self.ask(seat, job.step);
        }
        Ok(())
    }

    pub(crate) fn hunted(
        &mut self,
        seat: Seat,
        spot: Spot,
        limit: u16,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        let card = self.zones.cards(Zone::Shown).first().copied();
        let card = card.ok_or_else(|| err("no_card", "nothing was turned over"))?;
        let id = pk.get(card).and_then(bird_id);
        let id = id.ok_or_else(|| err("hidden_card", "the card isn't shown"))?;
        let caught = bird(id).span < limit;
        if caught {
            self.zones.move_card(card, Zone::Shown, Zone::Tucked(seat))?;
            self.perch_mut(seat, spot)?.tucked += 1;
        } else {
            self.zones.move_card(card, Zone::Shown, Zone::Discard)?;
        }
        self.events.push(Event::Hunted { seat, spot, bird: id, caught });
        if caught {
            self.next(seat, vec![Step::Stir { cause: Cause::Hunt }]);
        }
        Ok(())
    }

    /// H8.1, H12.2: other players' watching birds, clockwise. The Twitcher's turn stirs yours.
    fn stir(&mut self, seat: Seat, cause: Cause) {
        let his = self.twitcher.is_some();
        // Alone, only the Twitcher is another player, and his turn is when yours is over.
        if his && !self.twitching() {
            return;
        }
        let mut jobs = vec![];
        for s in self.from(seat).skip(usize::from(!his)) {
            for (spot, p) in self.player(s).perches() {
                let Power::Watches(on, _) = bird(p.bird).power else { continue };
                let seen = match (on, cause) {
                    (_, Cause::All) => true,
                    (On::Play(h), Cause::Play(at)) => h == at,
                    (On::Lay, Cause::Lay) | (On::Hunt, Cause::Hunt) => true,
                    (On::Takes(f), Cause::Feed) => self.taken[f.idx()] > 0,
                    _ => false,
                };
                if seen && !p.watched {
                    jobs.push(Job { seat: s, step: Step::Watch { spot } });
                }
            }
        }
        for j in jobs.into_iter().rev() {
            self.queue.push_front(j);
        }
    }

    /// Whether the Twitcher is having his turn: only `Next` is left after his last refill.
    fn twitching(&self) -> bool {
        !self.queue.iter().any(|j| matches!(j.step, Step::End | Step::Plan))
    }

    /// Whether others gain too, so it asks first (H12.7).
    fn shares(&self, e: Eff) -> bool {
        self.seats > 1
            && matches!(
                e,
                Eff::AllFood(_)
                    | Eff::AllDraw
                    | Eff::AllEgg(_)
                    | Eff::DealRound
                    | Eff::FewestDie(_)
                    | Eff::FewestDraw(_)
            )
    }

    fn power(
        &mut self,
        job: Job,
        spot: Spot,
        id: u8,
        sure: bool,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let e = bird(id).eff();
        if !sure && self.shares(e) {
            self.ask(job.seat, Step::Confirm { spot, bird: id });
            return Ok(());
        }
        self.events.push(Event::Power { seat: job.seat, spot, bird: id });
        self.effect(job.seat, spot, e, id, ctx)
    }

    fn effect(
        &mut self,
        seat: Seat,
        spot: Spot,
        e: Eff,
        id: u8,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let nest = |n| Where::Nest(n);
        let lay = |left, on, single| Step::Lay { left, on, by: Some(spot), single, base: false };
        let from = |food, all, store| Step::From { food, all, store };
        let one = |g: &mut Self, step| g.next(seat, vec![step]);
        match e {
            Eff::Nothing => {}
            Eff::Food(f, n) => self.gain(seat, f, n),
            Eff::Any(left) => one(self, Step::Any { left }),
            Eff::Die(left) => one(self, Step::Dice { left, base: false }),
            Eff::DieOf(f) => one(self, from(f, false, None)),
            Eff::AllDice(f) => one(self, from(f, true, None)),
            Eff::StoreDie(f) => one(self, from(f, false, Some(spot))),
            Eff::Store(food, count) => {
                self.perch_mut(seat, spot)?.stored[food.idx()] += count;
                self.events.push(Event::Gained { seat, food, count, spot: Some(spot) });
            }
            Eff::Egg(on, n) => one(self, lay(n, on, false)),
            Eff::EggEach(n) => {
                let spots: Vec<Spot> =
                    self.player(seat).room(nest(n), None).into_iter().map(|(at, _)| at).collect();
                self.lay(seat, &spots)?;
            }
            Eff::AllEgg(n) => {
                let all: Vec<Seat> = self.from(seat).collect();
                for s in all.into_iter().rev() {
                    self.next(s, vec![lay(if s == seat { 2 } else { 1 }, nest(n), true)]);
                }
            }
            Eff::Draw(left) => one(self, Step::Draw { left, drop: false }),
            Eff::DrawDrop(left) => one(self, Step::Draw { left, drop: true }),
            Eff::DealRound => {
                let n = usize::from(self.seats) + 1;
                let job = Job { seat, step: Step::Power { spot, bird: id, sure: true } };
                if self.zones.len(Zone::Deck) < n && !self.need(n, &job, ctx)? {
                    // It comes back once the discards are in: say it only once.
                    self.events.pop();
                    return Ok(());
                }
                let n = n.min(self.zones.len(Zone::Deck));
                ctx.reveal_public(self.zones.deal(Zone::Deck, Zone::Table, n)?);
                let all: Vec<Seat> = self.from(seat).take(n).collect();
                for s in all.into_iter().rev() {
                    self.next(s, vec![Step::Deal]);
                }
            }
            Eff::Search(food) => {
                let out = rules::DICE - self.tray.len();
                if out > 0 {
                    ctx.random(Face::ALL.len() as u32, out as u32);
                    self.due = Some(Due::Searched { seat, spot, food });
                }
            }
            Eff::Hunt(limit) => one(self, Step::Hunt { spot, limit }),
            Eff::FewestDie(h) => self.fewest(seat, h, Step::Dice { left: 1, base: false }),
            Eff::FewestDraw(h) => self.fewest(seat, h, Step::Draw { left: 1, drop: false }),
            Eff::AllFood(f) => {
                for s in self.from(seat) {
                    self.gain(s, f, 1);
                }
            }
            Eff::AllDraw => {
                let all: Vec<Seat> = self.from(seat).collect();
                for s in all.into_iter().rev() {
                    self.next(s, vec![Step::DeckCard]);
                }
            }
            Eff::AllDie if self.seats == 1 => one(self, Step::Dice { left: 1, base: false }),
            Eff::AllDie => one(self, Step::First),
            Eff::Tuck(count) => one(self, Step::Tuck { spot, count }),
            Eff::Swap(..) => one(self, Step::Swap { spot, bird: id }),
            Eff::Copy => one(self, Step::Copy { spot, hunts: false }),
            Eff::CopyHunt => one(self, Step::Copy { spot, hunts: true }),
            Eff::More => one(self, Step::More { habitat: spot.habitat }),
            Eff::Study => one(self, Step::Study),
            Eff::Move => one(self, Step::Move { spot }),
        }
        Ok(())
    }

    /// H8.9
    fn fewest(&mut self, seat: Seat, h: Habitat, step: Step) {
        let birds = |s: Seat| self.player(s).row(h).len();
        // The Twitcher has no reserve and takes no part (H11.5).
        let least = (0..self.seats).map(birds).min().unwrap_or(0);
        let who: Vec<Seat> = self.from(seat).filter(|&s| birds(s) == least).collect();
        for s in who.into_iter().rev() {
            self.next(s, vec![step.clone()]);
        }
    }

    pub(crate) fn can_pay(&self, seat: Seat, spot: Spot, id: u8) -> bool {
        let Eff::Swap(give, _) = bird(id).eff() else { return false };
        let p = self.player(seat);
        match give {
            Give::Food(f) => p.food[f.idx()] > 0,
            Give::Any => rules::total(&p.food) > 0,
            Give::Tuck => !self.zones.is_empty(Zone::Hand(seat)),
            Give::Egg => p.perches().any(|(at, b)| at != spot && b.eggs > 0),
        }
    }

    /// H8.15: where the bird at `spot` may move.
    pub fn moves(&self, seat: Seat, spot: Spot) -> Vec<Habitat> {
        let p = self.player(seat);
        let row = p.row(spot.habitat);
        let Some(b) = p.perch(spot).filter(|_| usize::from(spot.col) + 1 == row.len()) else {
            return vec![];
        };
        Habitat::ALL
            .into_iter()
            .filter(|&h| h != spot.habitat)
            .filter(|&h| bird(b.bird).lives_in(h) && p.row(h).len() < rules::SPACES)
            .collect()
    }

    fn lay(&mut self, seat: Seat, spots: &[Spot]) -> RuleResult<()> {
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
                    self.pay(seat, Paid::Food(*f), None)?;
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
                self.pay(seat, *paid, None)?;
                let more = match habitat {
                    Habitat::Copse => Step::Dice { left: 1, base: true },
                    _ => Step::Draw { left: 1, drop: false },
                };
                self.next(seat, vec![more]);
            }
            (Action::Give { paid }, Step::Swap { spot, bird: id }) => {
                let under = matches!(paid, Paid::Card(_)).then_some(spot);
                self.pay(seat, *paid, under)?;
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
                for &c in cards {
                    self.zones.move_card(c, Zone::Hand(seat), Zone::Discard)?;
                }
                self.events.push(Event::Dropped { seat, count: cards.len() as u8 });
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

    fn chose(&mut self, seat: Seat, card: agora_core::CardRef, pk: &PublicKnowledge) {
        if let Some(bird) = pk.get(card).and_then(bird_id) {
            self.events.push(Event::Chose { seat, bird });
        }
    }
}
