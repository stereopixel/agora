//! C10: what a city is worth, line by line, so the table can show what earned each point.

use crate::Colossi;
use crate::cards::building;
use crate::effect::{Count, DISCIPLINES, Effect, Family, Who};
use agora_core::{CardId, Seat};
use serde::{Deserialize, Serialize};

/// C10.2
pub const COINS_PER_POINT: u8 = 3;
/// C10.5
pub const FULL_SET: i32 = 7;

/// The seven ways to score, in the order they are counted.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Column {
    Conflicts,
    Treasury,
    Monument,
    Civic,
    Learning,
    Trade,
    Guilds,
}

pub const COLUMNS: [Column; 7] = [
    Column::Conflicts,
    Column::Treasury,
    Column::Monument,
    Column::Civic,
    Column::Learning,
    Column::Trade,
    Column::Guilds,
];

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Source {
    Conflict {
        age: u8,
        foe: Seat,
    },
    Coins {
        n: u8,
    },
    Stage {
        n: u8,
    },
    Building {
        id: CardId,
    },
    /// `n` of one discipline, the "whichever is best" included.
    Discipline {
        discipline: u8,
        n: u8,
    },
    Sets {
        n: u8,
    },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Line {
    pub column: Column,
    pub source: Source,
    pub points: i32,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Final {
    pub lines: Vec<Line>,
    pub total: i32,
}

impl Final {
    pub fn column(&self, column: Column) -> i32 {
        self.lines.iter().filter(|l| l.column == column).map(|l| l.points).sum()
    }
}

fn square(n: u8) -> i32 {
    i32::from(n) * i32::from(n)
}

/// C10.5
pub fn learning_points(known: &[u8; DISCIPLINES]) -> i32 {
    let sets = known.iter().min().copied().unwrap_or(0);
    known.iter().map(|&n| square(n)).sum::<i32>() + FULL_SET * i32::from(sets)
}

/// C10.5: the disciplines with each "whichever is best" placed where it gives most.
pub fn best_learning(known: [u8; DISCIPLINES], any: u8) -> [u8; DISCIPLINES] {
    if any == 0 {
        return known;
    }
    let mut best = known;
    let mut most = -1;
    for i in 0..DISCIPLINES {
        let mut with = known;
        with[i] += 1;
        let got = best_learning(with, any - 1);
        if learning_points(&got) > most {
            most = learning_points(&got);
            best = got;
        }
    }
    best
}

impl Colossi {
    /// C8.4: how many of these stand where `who` says.
    pub fn count(&self, seat: Seat, count: Count, who: Who) -> u8 {
        let mine = self.city(seat).count(count);
        let near =
            || self.city(self.left(seat)).count(count) + self.city(self.right(seat)).count(count);
        match who {
            Who::You => mine,
            Who::Neighbours => near(),
            Who::Three => mine + near(),
        }
    }

    /// The points printed on these effects, counted now.
    fn worth(&self, seat: Seat, effects: &[Effect]) -> i32 {
        effects
            .iter()
            .map(|e| match e {
                Effect::Points { n } => i32::from(*n),
                Effect::Per { count, who, points, .. } => {
                    i32::from(*points) * i32::from(self.count(seat, *count, *who))
                }
                _ => 0,
            })
            .sum()
    }

    /// C10, as things stand.
    pub fn tally(&self, seat: Seat) -> Final {
        let city = self.city(seat);
        let mut lines = Vec::new();
        let mut line = |column, source, points: i32| {
            if points != 0 {
                lines.push(Line { column, source, points });
            }
        };
        for c in &city.conflicts {
            let source = Source::Conflict { age: c.age, foe: c.foe };
            line(Column::Conflicts, source, c.points.into());
        }
        let coins = Source::Coins { n: city.coins };
        line(Column::Treasury, coins, i32::from(city.coins / COINS_PER_POINT));
        for (i, s) in city.board().iter().take(usize::from(city.stages)).enumerate() {
            let source = Source::Stage { n: i as u8 };
            line(Column::Monument, source, self.worth(seat, s.effects));
        }
        for &id in &city.built {
            let Some(b) = building(id) else { continue };
            let column = match b.family {
                Family::Trade => Column::Trade,
                Family::Guild => Column::Guilds,
                _ => Column::Civic,
            };
            line(column, Source::Building { id }, self.worth(seat, b.effects));
        }
        let (known, any) = city.learning();
        let best = best_learning(known, any);
        for (i, &n) in best.iter().enumerate() {
            line(Column::Learning, Source::Discipline { discipline: i as u8, n }, square(n));
        }
        let sets = best.iter().min().copied().unwrap_or(0);
        line(Column::Learning, Source::Sets { n: sets }, FULL_SET * i32::from(sets));
        lines.sort_by_key(|l| l.column);
        let total = lines.iter().map(|l| l.points).sum();
        Final { lines, total }
    }
}
