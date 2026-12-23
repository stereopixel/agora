//! What a cost comes to with these neighbours: every payment worth choosing (C5.4), exactly.

use crate::effect::{Cost, GOODS, GoodSet};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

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

/// Keeps the payments no other one covers.
fn add(front: &mut Vec<Pay>, pay: Pay) {
    if front.iter().any(|p| p.covers(pay)) {
        return;
    }
    front.retain(|p| !pay.covers(*p));
    front.push(pay);
}

fn price(cheap: GoodSet, good: usize) -> u8 {
    if cheap & (1 << good) != 0 { 1 } else { 2 }
}

/// What is still missing → the best ways to have got there. Each unit supplies at most one good,
/// so going through the units one by one covers every assignment.
fn explore(cost: &Cost, market: &Market) -> BTreeMap<Cost, Vec<Pay>> {
    let mut open: BTreeMap<Cost, Vec<Pay>> = BTreeMap::from([(*cost, vec![Pay::default()])]);
    let own = market.own.iter().map(|&u| (u, 0, 0));
    let left = market.left.iter().map(|&u| (u, 1, market.cheap_left));
    let right = market.right.iter().map(|&u| (u, 2, market.cheap_right));
    for (unit, from, cheap) in own.chain(left).chain(right) {
        if open.get(&[0; GOODS]).is_some_and(|p| p[..] == [Pay::default()]) {
            break; // Nothing beats free.
        }
        let mut next = open.clone();
        for (missing, pays) in &open {
            for good in (0..GOODS).filter(|&g| unit & (1 << g) != 0 && missing[g] > 0) {
                let mut rest = *missing;
                rest[good] -= 1;
                let front = next.entry(rest).or_default();
                for &(mut pay) in pays {
                    match from {
                        1 => pay.left += price(cheap, good),
                        2 => pay.right += price(cheap, good),
                        _ => {}
                    }
                    add(front, pay);
                }
            }
        }
        open = next;
    }
    open
}

/// C5.4: every payment that isn't beaten for both neighbours at once, cheapest first (then the
/// more even). Empty if the goods can't be had at all; what the payer can afford isn't checked.
pub fn payments(cost: &Cost, market: &Market) -> Vec<Pay> {
    let mut out = explore(cost, market).remove(&[0; GOODS]).unwrap_or_default();
    out.sort_by_key(|p| (p.total(), p.left.abs_diff(p.right), p.left));
    out
}

/// The goods nobody within reach can supply, as few as possible.
pub fn missing(cost: &Cost, market: &Market) -> Cost {
    explore(cost, market).into_keys().min_by_key(|c| c.iter().sum::<u8>()).unwrap_or_default()
}
