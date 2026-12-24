//! What a cost comes to with these neighbours: every way to pay it (C5.4), exactly.

use crate::effect::{Cost, GOODS, GoodSet};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// Coins to each neighbour (C5.2).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Pay {
    pub left: u8,
    pub right: u8,
}

impl Pay {
    pub fn total(self) -> u8 {
        self.left.saturating_add(self.right)
    }

    /// At least as good for the payer to both neighbours.
    fn covers(self, other: Pay) -> bool {
        self.left <= other.left && self.right <= other.right
    }
}

/// Who can supply what: the payer's own units, then what each neighbour sells and at which price.
#[derive(Clone, Debug, Default)]
pub struct Market {
    pub own: Vec<GoodSet>,
    pub left: Vec<GoodSet>,
    pub right: Vec<GoodSet>,
    /// Goods bought from that neighbour for 1 (C8.7).
    pub cheap_left: GoodSet,
    pub cheap_right: GoodSet,
}

fn price(cheap: GoodSet, good: usize) -> u8 {
    if cheap & (1 << good) != 0 { 1 } else { 2 }
}

/// What can still be missing → what has been paid by then.
type Open = BTreeMap<Cost, BTreeSet<Pay>>;

/// Each unit supplies at most one good, so going through the units one by one covers every
/// assignment.
fn supply(mut open: Open, units: &[GoodSet], pays: impl Fn(Pay, usize) -> Pay) -> Open {
    for unit in units {
        let mut next = open.clone();
        for (missing, paid) in &open {
            for good in (0..GOODS).filter(|&g| unit & (1 << g) != 0 && missing[g] > 0) {
                let mut rest = *missing;
                rest[good] -= 1;
                next.entry(rest).or_default().extend(paid.iter().map(|&p| pays(p, good)));
            }
        }
        open = next;
    }
    open
}

fn explore(cost: &Cost, market: &Market) -> Open {
    let start = Open::from([(*cost, BTreeSet::from([Pay::default()]))]);
    let mut open = supply(start, &market.own, |p, _| p);
    // Only what the city can't make is bought (C5.1): its own goods go as far as they can.
    let short = |c: &Cost| c.iter().sum::<u8>();
    let least = open.keys().map(short).min().unwrap_or(0);
    open.retain(|c, _| short(c) == least);
    if least == 0 {
        return open;
    }
    let left = |p: Pay, g| Pay { left: p.left + price(market.cheap_left, g), ..p };
    let right = |p: Pay, g| Pay { right: p.right + price(market.cheap_right, g), ..p };
    supply(supply(open, &market.left, left), &market.right, right)
}

/// C5.4: every payment that buys the missing goods, cheapest first (then the more even). Empty if
/// they can't be had at all; what the payer can afford isn't checked.
pub fn payments(cost: &Cost, market: &Market) -> Vec<Pay> {
    let paid = explore(cost, market).remove(&[0; GOODS]).unwrap_or_default();
    let mut out: Vec<Pay> = paid.into_iter().collect();
    out.sort_by_key(|p| (p.total(), p.left.abs_diff(p.right), p.left));
    out
}

/// The payments no other one beats for both neighbours at once: those anybody would choose from.
pub fn worthwhile(all: &[Pay]) -> Vec<Pay> {
    let beaten = |p: &Pay| all.iter().any(|q| q != p && q.covers(*p));
    all.iter().filter(|p| !beaten(p)).copied().collect()
}

/// The goods nobody within reach can supply, as few as possible.
pub fn missing(cost: &Cost, market: &Market) -> Cost {
    explore(cost, market).into_keys().min_by_key(|c| c.iter().sum::<u8>()).unwrap_or_default()
}
