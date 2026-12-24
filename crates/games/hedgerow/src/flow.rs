//! The course of a game: setup, turns and rounds.

use crate::cards::{STUDIES, SURVEYS, bird};
use crate::rules::{self, Face, Food, Habitat, TURNS};
use crate::twitcher::{self, PLANS};
use crate::{
    Action, Cause, Config, Due, Event, Hedgerow, Job, Paid, Perch, Phase, Player, Spot, Step,
    Twitcher, Zone, bird_id, deck, study_id,
};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, Zones, rule_error as err,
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
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        let mut sent = vec![];
        for c in self.zones.cards(Zone::Hand(seat)).to_vec() {
            if !birds.contains(&c) {
                self.zones.move_card(c, Zone::Hand(seat), Zone::Discard)?;
                sent.extend(pk.get(c).and_then(bird_id));
            }
        }
        self.zones.move_card(study, Zone::Offered(seat), Zone::Held(seat))?;
        self.zones.move_all(Zone::Offered(seat), Zone::StudyDiscard);
        let p = self.pl(seat);
        p.food = food;
        p.kept = true;
        self.events.push(Event::Kept { seat, birds: birds.len() as u8, sent });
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
            Action::Keep { birds, study, food } => self.keep(seat, birds, *study, *food, pk),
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

    /// Give up what was offered.
    pub(crate) fn pay(
        &mut self,
        seat: Seat,
        paid: Paid,
        under: Option<Spot>,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        let mut bird = None;
        match paid {
            Paid::Card(c) => {
                if let Some(spot) = under {
                    self.zones.move_card(c, Zone::Hand(seat), Zone::Tucked(seat))?;
                    self.perch_mut(seat, spot)?.tucked += 1;
                } else {
                    self.zones.move_card(c, Zone::Hand(seat), Zone::Discard)?;
                    bird = pk.get(c).and_then(bird_id);
                }
            }
            Paid::Food(f) => self.pl(seat).food[f.idx()] -= 1,
            Paid::Egg(at) => self.perch_mut(seat, at)?.eggs -= 1,
        }
        self.events.push(Event::Gave { seat, paid, bird });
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
