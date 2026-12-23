//! One player's city, and the pure questions about it: what it makes, counts and is worth.

use crate::boards::{MONUMENTS, Stage};
use crate::cards::building;
use crate::effect::{Count, DISCIPLINES, Effect, Family, GoodSet, Power, Side};
use agora_core::{CardId, Seat};
use serde::{Deserialize, Serialize};

/// C9: how one conflict went.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Conflict {
    pub age: u8,
    pub foe: Seat,
    pub points: i8,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct City {
    pub monument: u8,
    /// 0 day, 1 night; `None` until it is known (C2.2).
    pub side: Option<u8>,
    /// Stages raised.
    pub stages: u8,
    pub coins: u8,
    /// In the order they were built.
    pub built: Vec<CardId>,
    /// How many of them by a chain (C4.4).
    pub chained: u8,
    /// The *Master builders* power is spent this age.
    pub gift_used: bool,
    pub conflicts: Vec<Conflict>,
}

impl City {
    /// The stages of the side in play; empty before it is known.
    pub fn board(&self) -> &'static [Stage] {
        let Some(side) = self.side else { return &[] };
        MONUMENTS[usize::from(self.monument)].sides[usize::from(side)]
    }

    pub fn next_stage(&self) -> Option<&'static Stage> {
        self.board().get(usize::from(self.stages))
    }

    pub fn has(&self, id: CardId) -> bool {
        self.built.contains(&id)
    }

    /// C4.4
    pub fn chains(&self, id: CardId) -> bool {
        let after = building(id).and_then(|b| b.after);
        after.is_some_and(|name| {
            self.built.iter().any(|&c| building(c).is_some_and(|b| b.name == name))
        })
    }

    /// Everything the city's buildings and raised stages give.
    pub fn effects(&self) -> impl Iterator<Item = &'static Effect> {
        let stages = self.board().iter().take(usize::from(self.stages)).flat_map(|s| s.effects);
        self.built.iter().filter_map(|&c| building(c)).flat_map(|b| b.effects).chain(stages)
    }

    pub fn has_power(&self, power: Power) -> bool {
        self.effects().any(|e| *e == Effect::Power { power })
    }

    fn start_good(&self) -> GoodSet {
        1 << MONUMENTS[usize::from(self.monument)].good
    }

    /// C5.1: what the neighbours may buy.
    pub fn for_sale(&self) -> Vec<GoodSet> {
        let mut out = vec![self.start_good()];
        for b in self.built.iter().filter_map(|&c| building(c)) {
            if matches!(b.family, Family::Raw | Family::Craft) {
                out.extend(b.effects.iter().flat_map(units));
            }
        }
        out
    }

    /// C4.2, C8.1: what the city makes for itself.
    pub fn makes(&self) -> Vec<GoodSet> {
        std::iter::once(self.start_good()).chain(self.effects().flat_map(units).copied()).collect()
    }

    /// C8.7: the goods this side sells for 1.
    pub fn cheap(&self, side: Side) -> GoodSet {
        self.effects().fold(0, |set, e| match e {
            Effect::Discount { goods, side: s } if *s == side || *s == Side::Both => set | goods,
            _ => set,
        })
    }

    pub fn arms(&self) -> u8 {
        self.effects().map(|e| if let Effect::Arms { n } = e { *n } else { 0 }).sum()
    }

    /// How often each discipline stands here, and how many "whichever is best" (C8.6).
    pub fn learning(&self) -> ([u8; DISCIPLINES], u8) {
        let (mut known, mut any) = ([0; DISCIPLINES], 0);
        for e in self.effects() {
            match e {
                Effect::Study { discipline } => known[*discipline as usize] += 1,
                Effect::StudyAny => any += 1,
                _ => {}
            }
        }
        (known, any)
    }

    /// C8.4, in this city alone.
    pub fn count(&self, count: Count) -> u8 {
        match count {
            Count::Family(f) => {
                self.built.iter().filter(|&&c| building(c).is_some_and(|b| b.family == f)).count()
                    as u8
            }
            Count::Stages => self.stages,
            Count::Victories => self.conflicts.iter().filter(|c| c.points > 0).count() as u8,
            Count::Chained => self.chained,
        }
    }
}

fn units(effect: &'static Effect) -> &'static [GoodSet] {
    if let Effect::Goods { units } = effect { units } else { &[] }
}
