//! The course of a game: setup, turns, rounds, the Twitcher's turns and the final count.

use crate::cards::{STUDIES, SURVEYS, bird, survey};
use crate::rules::{self, Face, Food, Habitat, TURNS};
use crate::twitcher::{self, Act, PLANS};
use crate::{
    Action, Cause, Config, Counting, Due, Event, Final, Hedgerow, Job, Paid, Perch, Phase, Player,
    Scored, Spot, Step, StudyScore, Twitcher, Zone, alone, bird_id, deck, study_id,
};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, Standings, Zones,
    rule_error as err,
};
use std::collections::VecDeque;

/// The ways to lay out four of the eight tiles, a side up each (H2.2).
const LAYOUTS: u32 = 8 * 7 * 6 * 5 * 16;

fn randoms(results: &[Resolved]) -> Vec<&[u32]> {
    results
        .iter()
        .filter_map(|r| match r {
            Resolved::Random { values } => Some(&values[..]),
            _ => None,
        })
        .collect()
}

/// Four different tiles and their sides from one number.
pub(crate) fn lay_out(mut n: u32) -> Vec<u8> {
    let mut tiles: Vec<u8> = (0..SURVEYS.len() as u8).collect();
    (0..rules::ROUNDS)
        .map(|_| {
            let left = tiles.len() as u32;
            let tile = tiles.remove((n % left) as usize);
            n /= left;
            let side = n % 2;
            n /= 2;
            tile * 2 + side as u8
        })
        .collect()
}

impl Hedgerow {
    pub(crate) fn open(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(rules::SEATS.0..=rules::SEATS.1).contains(&seats) {
            return Err(err("seats", "Hedgerow is for 1 to 5 players")); // H1.1
        }
        let mut zones = Zones::new(Zone::Deck, deck().len() as u16);
        let studies = zones.cards(Zone::Deck)[crate::birds::BIRDS.len()..].to_vec();
        for c in studies {
            zones.move_card(c, Zone::Deck, Zone::Studies)?;
        }
        ctx.shuffle(zones.cards(Zone::Deck).to_vec());
        ctx.shuffle(zones.cards(Zone::Studies).to_vec());
        ctx.random(LAYOUTS, 1);
        ctx.random(u32::from(seats), 1);
        ctx.random(Face::ALL.len() as u32, rules::DICE as u32);
        let player = Player {
            kept: false,
            food: [0; 5],
            rows: [vec![], vec![], vec![]],
            left: TURNS[0],
            drop: 0,
        };
        let plans = if cfg.competitive { PLANS.len() as u8 } else { twitcher::USUAL };
        let twitcher = (seats == 1).then(|| Twitcher {
            plans: (0..plans).collect(),
            deck: (0..plans).collect(),
            ..Twitcher::default()
        });
        Ok(Self {
            cfg: cfg.clone(),
            seats,
            zones,
            phase: Phase::Dealing,
            wait: true,
            due: Some(Due::Setup),
            start: 0,
            current: 0,
            round: 0,
            players: vec![player; usize::from(seats)],
            tray: vec![],
            taken: [0; 5],
            path: vec![None; rules::PATH],
            surveys: vec![],
            scored: vec![],
            queue: VecDeque::new(),
            ask: None,
            twitcher,
            events: vec![],
            history: vec![],
            finals: vec![],
            outcome: None,
        })
    }

    /// The requests that were out are done.
    pub(crate) fn fulfilled(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        let rolls = randoms(results);
        let faces = |v: &[u32]| v.iter().map(|&n| Face::rolled(n)).collect::<Vec<_>>();
        let last = rolls.last().copied().unwrap_or(&[]);
        match self.due.take() {
            None | Some(Due::Shuffled) => {}
            Some(Due::Setup) => {
                let [layout, start, dice] = rolls[..] else {
                    return Err(err("bad_results", "three draws set the game up"));
                };
                self.surveys = lay_out(layout[0]);
                self.start = start[0] as Seat;
                self.current = self.start;
                self.tray = faces(dice);
                if self.twitcher.is_some() {
                    self.show_study(ctx);
                } else {
                    self.deal(ctx)?;
                }
            }
            Some(Due::TwitcherStudy) => {
                let top = self.zones.cards(Zone::Studies)[0];
                let id = pk.get(top).and_then(study_id);
                let id =
                    id.ok_or_else(|| err("hidden_card", "the Twitcher's study isn't shown"))?;
                if STUDIES[usize::from(id)].for_twitcher() {
                    self.zones.move_card(top, Zone::Studies, Zone::TwitcherStudy)?;
                    if let Some(t) = &mut self.twitcher {
                        t.study = id;
                    }
                    // H11.1: the ones they couldn't use go back in.
                    ctx.shuffle(self.zones.cards(Zone::Studies).to_vec());
                    self.deal(ctx)?;
                } else {
                    self.zones.move_card(top, Zone::Studies, Zone::Studies)?;
                    self.show_study(ctx);
                }
            }
            Some(Due::Rolled) => {
                self.tray = faces(last);
                self.events.push(Event::Rolled { tray: self.tray.clone() });
            }
            Some(Due::Searched { seat, spot, food }) => {
                // H8.7: one, however many show it.
                let dice = faces(last);
                let found = dice.iter().any(|f| f.gives(food));
                if found {
                    self.perch_mut(seat, spot)?.stored[food.idx()] += 1;
                }
                self.events.push(Event::Searched { seat, spot, dice, food, found });
            }
            Some(Due::Hunted { seat, spot, limit }) => self.hunted(seat, spot, limit, pk)?,
            Some(Due::Planned) => {
                let n = last.first().copied().unwrap_or(0) as usize;
                if let Some(t) = &mut self.twitcher {
                    let plan = t.deck.remove(n);
                    self.events.push(Event::Planned { plan });
                    let acts = PLANS[usize::from(plan)].rounds[usize::from(self.round)];
                    let jobs = (0..acts.len() as u8).map(|act| Step::Act { plan, act });
                    self.next(0, jobs.collect());
                }
            }
            Some(Due::Studies) => self.count(pk)?,
        }
        Ok(())
    }

    fn show_study(&mut self, ctx: &mut Ctx) {
        ctx.reveal_public(vec![self.zones.cards(Zone::Studies)[0]]);
        self.due = Some(Due::TwitcherStudy);
    }

    /// H2.1, H2.3
    fn deal(&mut self, ctx: &mut Ctx) -> RuleResult<()> {
        for s in 0..self.seats {
            let birds = self.zones.deal(Zone::Deck, Zone::Hand(s), rules::DEALT)?;
            let studies = self.zones.deal(Zone::Studies, Zone::Offered(s), rules::STUDIES_DEALT)?;
            ctx.reveal_to(s, birds);
            ctx.reveal_to(s, studies);
        }
        let path = self.zones.deal(Zone::Deck, Zone::Path, rules::PATH)?;
        ctx.reveal_public(path.clone());
        self.path = path.into_iter().map(Some).collect();
        self.phase = Phase::Keeping;
        Ok(())
    }

    /// H2.4, H2.5
    fn keep(
        &mut self,
        seat: Seat,
        birds: &[CardRef],
        study: CardRef,
        food: rules::Purse,
    ) -> RuleResult<()> {
        for c in self.zones.cards(Zone::Hand(seat)).to_vec() {
            if !birds.contains(&c) {
                self.zones.move_card(c, Zone::Hand(seat), Zone::Discard)?;
            }
        }
        self.zones.move_card(study, Zone::Offered(seat), Zone::Held(seat))?;
        self.zones.move_all(Zone::Offered(seat), Zone::StudyDiscard);
        let p = self.pl(seat);
        p.food = food;
        p.kept = true;
        self.events.push(Event::Kept { seat, birds: birds.len() as u8 });
        if self.players.iter().all(|p| p.kept) {
            self.phase = Phase::Playing;
        }
        Ok(())
    }

    /// An action already checked by `reveals`.
    pub(crate) fn act(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        if self.ask.is_some() {
            return self.answer(seat, action, pk, ctx);
        }
        match action {
            Action::Keep { birds, study, food } => self.keep(seat, birds, *study, *food),
            Action::Use { habitat } => {
                self.use_habitat(seat, *habitat);
                Ok(())
            }
            Action::Play { .. } => {
                self.play(seat, action, pk, true)?;
                self.next_end(seat);
                Ok(())
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn next_end(&mut self, seat: Seat) {
        self.queue.push_back(Job { seat, step: Step::End });
    }

    /// H5, H6, H7
    fn use_habitat(&mut self, seat: Seat, habitat: Habitat) {
        self.events.push(Event::Used { seat, habitat });
        self.taken = [0; 5];
        let birds = self.player(seat).row(habitat).len();
        let left = rules::yields(habitat, birds);
        let mut steps = match habitat {
            Habitat::Copse => vec![
                Step::Dice { left, base: true },
                Step::Extra { habitat },
                Step::Stir { cause: Cause::Feed },
            ],
            Habitat::Meadow => vec![
                Step::Lay { left, on: crate::Where::Any, by: None, single: false, base: true },
                Step::Stir { cause: Cause::Lay },
            ],
            Habitat::Mere => vec![Step::Draw { left, drop: false }, Step::Extra { habitat }],
        };
        // From the right to the left (H5.3).
        steps.extend((0..birds as u8).rev().map(|col| Step::Call { spot: Spot { habitat, col } }));
        steps.push(Step::End);
        self.queue.extend(steps.into_iter().map(|step| Job { seat, step }));
    }

    /// H4. `turn`: by the action of a turn, which watching birds may see (H8.16).
    pub(crate) fn play(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        turn: bool,
    ) -> RuleResult<()> {
        let Action::Play { card, bird: id, habitat, food, eggs } = action else {
            return Err(RuleError::wrong_phase());
        };
        if pk.get(*card).and_then(bird_id) != Some(*id) {
            return Err(err("wrong_card", "that card is another bird"));
        }
        for &at in eggs {
            self.perch_mut(seat, at)?.eggs -= 1;
        }
        let p = self.pl(seat);
        for (have, pay) in p.food.iter_mut().zip(food) {
            *have -= pay;
        }
        let row = &mut p.rows[habitat.idx()];
        let spot = Spot { habitat: *habitat, col: row.len() as u8 };
        row.push(Perch {
            card: *card,
            bird: *id,
            eggs: 0,
            stored: [0; 5],
            tucked: 0,
            watched: false,
        });
        self.zones.move_card(*card, Zone::Hand(seat), Zone::Reserve(seat))?;
        self.events.push(Event::Played { seat, bird: *id, spot, food: *food, eggs: eggs.clone() });
        let mut steps = vec![];
        if turn {
            steps.push(Step::Stir { cause: Cause::Play(*habitat) });
        }
        if matches!(bird(*id).power, crate::cards::Power::Arrives(_)) {
            steps.push(Step::Power { spot, bird: *id, sure: false });
        }
        self.next(seat, steps);
        Ok(())
    }

    /// The end of a turn: drop, fill the path, then whoever is next.
    pub(crate) fn end(&mut self, seat: Seat) {
        let p = self.pl(seat);
        let drop = std::mem::take(&mut p.drop);
        p.left -= 1;
        let mut steps = vec![];
        if drop > 0 {
            steps.push(Step::Drop { count: drop });
        }
        steps.push(Step::Refill);
        if self.twitcher.is_some() {
            steps.extend([Step::Plan, Step::Refill]);
        }
        steps.push(Step::Next);
        self.next(seat, steps);
    }

    pub(crate) fn next_turn(&mut self, seat: Seat, ctx: &mut Ctx) -> RuleResult<()> {
        if self.players.iter().any(|p| p.left > 0) {
            self.begin((seat + 1) % self.seats);
            return Ok(());
        }
        self.survey();
        // H9.2
        for c in self.path.iter_mut().filter_map(Option::take) {
            self.zones.move_card(c, Zone::Path, Zone::Discard)?;
        }
        if usize::from(self.round) + 1 == rules::ROUNDS {
            for s in 0..self.seats {
                ctx.reveal_public(self.zones.cards(Zone::Held(s)).to_vec());
            }
            self.phase = Phase::Scoring;
            self.due = Some(Due::Studies);
            return Ok(());
        }
        // H11.7
        if let Some(t) = &mut self.twitcher {
            t.plans.retain(|&p| PLANS[usize::from(p)].gone != Some(self.round));
            t.deck = t.plans.clone();
            t.marks = 0;
        }
        self.round += 1;
        for p in &mut self.players {
            p.left = TURNS[usize::from(self.round)];
        }
        self.start = (self.start + 1) % self.seats;
        self.events.push(Event::Round { round: self.round, start: self.start });
        self.begin(self.start);
        self.next(self.start, vec![Step::Refill]);
        Ok(())
    }

    fn begin(&mut self, seat: Seat) {
        self.current = seat;
        for p in self.pl(seat).rows.iter_mut().flatten() {
            p.watched = false;
        }
    }

    /// H9.1
    fn survey(&mut self) {
        let round = usize::from(self.round);
        let ask = survey(self.surveys[round]);
        let mut counts: Vec<u8> = self.players.iter().map(|p| ask.count(&p.rows)).collect();
        if let Some(t) = &self.twitcher {
            let most = if matches!(ask, crate::cards::Ask::BirdsIn(_)) { 5 } else { i32::MAX };
            // H11.6
            counts.push((twitcher::base(ask, round) + t.marks).clamp(0, most) as u8);
        }
        let points = match self.cfg.surveys {
            Counting::Most => rules::most_points(&counts, round),
            Counting::Each => rules::each_points(&counts),
        };
        self.events.push(Event::Surveyed {
            round: self.round,
            counts: counts.clone(),
            points: points.clone(),
        });
        self.scored.push(Scored { counts, points });
        let mut now: Vec<i32> = (0..self.seats).map(|s| self.tally(s)).collect();
        now.extend(self.twitcher_points());
        self.history.push(now);
    }

    /// Points on the table: all but the studies.
    pub(crate) fn tally(&self, seat: Seat) -> i32 {
        let f = self.score(seat, vec![]);
        f.total
    }

    fn score(&self, seat: Seat, studies: Vec<StudyScore>) -> Final {
        let p = self.player(seat);
        let sum = |f: &dyn Fn(&Perch) -> i32| p.perches().map(|(_, b)| f(b)).sum::<i32>();
        let birds = sum(&|b| bird(b.bird).points);
        let eggs = sum(&|b| i32::from(b.eggs));
        let stored = sum(&|b| i32::from(rules::total(&b.stored)));
        let tucked = sum(&|b| i32::from(b.tucked));
        let surveys = self.scored.iter().map(|s| s.points[usize::from(seat)]).sum::<i32>();
        let total = birds
            + eggs
            + stored
            + tucked
            + surveys
            + studies.iter().map(|s| s.points).sum::<i32>();
        let food = i32::from(rules::total(&p.food));
        Final { birds, studies, surveys, eggs, stored, tucked, total, food }
    }

    /// H11.8
    pub fn twitcher_points(&self) -> Option<i32> {
        let t = self.twitcher.as_ref()?;
        let surveys: i32 = self.scored.iter().filter_map(|s| s.points.last()).sum();
        let spotted: i32 = t.spotted.iter().map(|&b| bird(b).points).sum();
        let unseen = i32::from(t.unseen) * self.cfg.twitcher.points();
        Some(surveys + spotted + unseen + i32::from(t.eggs))
    }

    /// H10
    fn count(&mut self, pk: &PublicKnowledge) -> RuleResult<()> {
        for s in 0..self.seats {
            let mut studies = vec![];
            for &c in self.zones.cards(Zone::Held(s)) {
                let study = pk.get(c).and_then(study_id);
                let study = study.ok_or_else(|| err("hidden_card", "a study isn't shown"))?;
                let def = &STUDIES[usize::from(study)];
                let count = def.ask.count(&self.player(s).rows);
                studies.push(StudyScore { study, count, points: def.points(count) });
            }
            self.finals.push(self.score(s, studies));
        }
        let ranks = self.finals.iter().enumerate();
        self.outcome = Some(match self.twitcher_points() {
            Some(theirs) => {
                let mine = &self.finals[0];
                // H11.9, H10.2: still level is a shared win.
                let won = (mine.total, mine.food) >= (theirs, twitcher::FOOD as i32);
                alone(mine.total, won)
            }
            None => Standings::ranked_by(
                ranks.map(|(s, f)| (s as Seat, (f.total, f.food), i64::from(f.total))),
            ),
        });
        self.phase = Phase::Over;
        Ok(())
    }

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

    /// Give up what was offered.
    pub(crate) fn pay(&mut self, seat: Seat, paid: Paid, under: Option<Spot>) -> RuleResult<()> {
        match paid {
            Paid::Card(c) => {
                if let Some(spot) = under {
                    self.zones.move_card(c, Zone::Hand(seat), Zone::Tucked(seat))?;
                    self.perch_mut(seat, spot)?.tucked += 1;
                } else {
                    self.zones.move_card(c, Zone::Hand(seat), Zone::Discard)?;
                }
            }
            Paid::Food(f) => self.pl(seat).food[f.idx()] -= 1,
            Paid::Egg(at) => self.perch_mut(seat, at)?.eggs -= 1,
        }
        self.events.push(Event::Gave { seat, paid });
        if let (Paid::Card(_), Some(spot)) = (paid, under) {
            self.events.push(Event::Tucked { seat, spot, count: 1 });
        }
        Ok(())
    }

    pub(crate) fn gain(&mut self, seat: Seat, food: Food, count: u8) {
        self.pl(seat).food[food.idx()] += count;
        self.events.push(Event::Gained { seat, food, count, spot: None });
    }
}
