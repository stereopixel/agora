//! Surveys at the end of each round (H9) and the final count (H10, H11.8).

use crate::cards::{STUDIES, bird, survey};
use crate::twitcher;
use crate::{
    Counting, Event, Final, Hedgerow, Perch, Phase, Scored, StudyScore, Zone, alone, rules,
    study_id,
};
use agora_core::{PublicKnowledge, RuleResult, Seat, Standings, rule_error as err};

impl Hedgerow {
    /// H9.1
    pub(crate) fn survey(&mut self) {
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
    pub(crate) fn count(&mut self, pk: &PublicKnowledge) -> RuleResult<()> {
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
}
