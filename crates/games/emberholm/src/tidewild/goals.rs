//! The goal scenarios (`TIDEWILD.md` T14–T17). Each puts **spots** on its map (hexes) and gives
//! points for what players gain there. They share one shape: what each spot still holds (`left`)
//! and what each seat has gained (`tally`); only how a tally grows and what it scores differ.
//!
//! | Goal     | Spots      | `left`          | grows on                     | points           |
//! | -------- | ---------- | --------------- | ---------------------------- | ---------------- |
//! | Weavers  | land hexes | cloth (6)       | the spot's number rolled     | 1 per 2 cloth    |
//! | Kin      | sea hexes  | kin there (1)   | a ship onto a side of it     | 1 per kin        |
//! | Works    | one land   | (unused)        | `Work`, paid, beside it      | 1 per stage, +2  |
//! | Keeps    | sea hexes  | walls (3)       | `Raid`, paid, a ship beside  | 2 per keep       |

use super::{TideAction, TideEvent};
use crate::Emberholm;
use crate::rules::Counts;
use agora_core::{CardRef, PublicKnowledge, RuleResult, Seat, rule_error as err};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Goal {
    /// T14
    Weavers,
    /// T15
    Kin,
    /// T16
    Works,
    /// T17
    Keeps,
}

/// T14: cloth on each loom.
pub const LOOM_CLOTH: u8 = 6;
/// T16
pub const STAGES: u8 = 5;
/// T16: 1 brick, 1 grain, 1 ore.
pub const STAGE_COST: Counts = Counts::of([0, 1, 0, 1, 1]);
/// T17
pub const WALLS: u8 = 3;
/// T17: 1 grain, 1 ore.
pub const RAID_COST: Counts = Counts::of([0, 0, 0, 1, 1]);

/// A goal scenario's state: public.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalState {
    pub goal: Goal,
    /// The spots' hexes.
    pub spots: Vec<u8>,
    /// Per spot, what it still holds.
    pub left: Vec<u8>,
    /// Per seat, what it has gained.
    pub tally: Vec<u8>,
    /// T17: a raid was made this turn.
    pub raided: bool,
}

impl GoalState {
    pub fn new(goal: Goal, spots: Vec<u8>, seats: u8) -> Self {
        let full = match goal {
            Goal::Weavers => LOOM_CLOTH,
            Goal::Kin => 1,
            Goal::Works => 0,
            Goal::Keeps => WALLS,
        };
        Self {
            goal,
            left: vec![full; spots.len()],
            spots,
            tally: vec![0; seats as usize],
            raided: false,
        }
    }

    /// The points `seat` has from it.
    pub fn points(&self, seat: Seat) -> u8 {
        let n = self.tally[seat as usize];
        match self.goal {
            Goal::Weavers => n / 2,
            Goal::Kin => n,
            Goal::Works => n + if n >= STAGES { 2 } else { 0 },
            Goal::Keeps => 2 * n,
        }
    }
}

impl Emberholm {
    fn goal(&self) -> Option<&GoalState> {
        self.tidewild()?.goal.as_ref()
    }

    fn goal_mut(&mut self) -> RuleResult<&mut GoalState> {
        self.t_mut()?.goal.as_mut().ok_or_else(|| err("no_goal", "this scenario has no goal"))
    }

    /// The points `seat` has from the scenario's goal.
    pub fn goal_points(&self, seat: Seat) -> u8 {
        self.goal().map_or(0, |g| g.points(seat))
    }

    /// T14: a roll of `roll` pays the looms' cloth, in seat order from the roller.
    pub(crate) fn weave(&mut self, roll: u8) {
        let Some(g) = self.goal().filter(|g| g.goal == Goal::Weavers) else { return };
        let mut gains = Vec::new();
        let mut left = g.left.clone();
        for (i, &h) in g.spots.iter().enumerate() {
            if self.tokens[h as usize] != Some(roll) || h == self.robber {
                continue;
            }
            for k in 0..self.seats {
                let seat = (self.current + k) % self.seats;
                for &c in &self.map().hexes[h as usize].corners {
                    let Some(b) = self.buildings[c as usize].filter(|b| b.owner == seat) else {
                        continue;
                    };
                    let n = (if b.city { 2 } else { 1 }).min(left[i]);
                    left[i] -= n;
                    if n > 0 {
                        gains.push((seat, h, n));
                    }
                }
            }
        }
        if let Some(t) = self.tide.as_deref_mut()
            && let Some(g) = t.goal.as_mut()
        {
            g.left = left;
            for &(seat, _, n) in &gains {
                g.tally[seat as usize] += n;
            }
        }
        for (seat, hex, n) in gains {
            self.tide_log(TideEvent::Cloth { seat, hex, n });
        }
    }

    /// T15: a ship of `seat`'s now on `side` takes home any kin waiting beside it.
    pub(crate) fn rescue(&mut self, seat: Seat, side: u8) {
        let Some(g) = self.goal().filter(|g| g.goal == Goal::Kin) else { return };
        let hexes = &self.map().sides[side as usize].hexes;
        let found: Vec<usize> =
            (0..g.spots.len()).filter(|&i| g.left[i] > 0 && hexes.contains(&g.spots[i])).collect();
        for i in found {
            let hex = match self.tide.as_deref_mut().and_then(|t| t.goal.as_mut()) {
                Some(g) => {
                    g.left[i] = 0;
                    g.tally[seat as usize] += 1;
                    g.spots[i]
                }
                None => return,
            };
            self.tide_log(TideEvent::Rescued { seat, hex });
        }
    }

    /// T16: `seat` may build its next stage now (cost aside).
    pub fn can_work(&self, seat: Seat) -> bool {
        let Some(g) = self.goal().filter(|g| g.goal == Goal::Works) else { return false };
        g.tally[seat as usize] < STAGES
            && g.spots.iter().any(|&h| {
                self.map().hexes[h as usize]
                    .corners
                    .iter()
                    .any(|&c| self.buildings[c as usize].is_some_and(|b| b.owner == seat))
            })
    }

    /// T17: keeps `seat` may raid now (cost aside).
    pub fn raids(&self, seat: Seat) -> Vec<u8> {
        let Some(g) = self.goal().filter(|g| g.goal == Goal::Keeps && !g.raided) else {
            return vec![];
        };
        let ships = self.ships().unwrap_or(&[]);
        (0..g.spots.len())
            .filter(|&i| {
                g.left[i] > 0
                    && self.map().hexes[g.spots[i] as usize]
                        .sides
                        .iter()
                        .any(|&s| ships.get(s as usize).copied().flatten() == Some(seat))
            })
            .map(|i| g.spots[i])
            .collect()
    }

    pub(crate) fn goal_check(
        &self,
        seat: Seat,
        act: &TideAction,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        match act {
            TideAction::Work { pay } => {
                if !self.can_work(seat) {
                    return Err(err(
                        "no_work",
                        "build stages from a settlement or city beside the works (T16)",
                    ));
                }
                self.paying(crate::Zone::Hand(seat), pay, &STAGE_COST, pk)
            }
            TideAction::Raid { hex, pay } => {
                if !self.raids(seat).contains(hex) {
                    return Err(err(
                        "no_raid",
                        "raid a standing keep beside your ship, once a turn (T17)",
                    ));
                }
                self.paying(crate::Zone::Hand(seat), pay, &RAID_COST, pk)
            }
            _ => Err(agora_core::RuleError::wrong_phase()),
        }
    }

    pub(crate) fn goal_apply(
        &mut self,
        seat: Seat,
        act: &TideAction,
        pk: &PublicKnowledge,
    ) -> RuleResult<()> {
        match act {
            TideAction::Work { pay } => {
                self.pay(seat, pay, &STAGE_COST, pk)?;
                let g = self.goal_mut()?;
                g.tally[seat as usize] += 1;
                let stage = g.tally[seat as usize];
                self.tide_log(TideEvent::Stage { seat, stage });
            }
            TideAction::Raid { hex, pay } => {
                self.pay(seat, pay, &RAID_COST, pk)?;
                let g = self.goal_mut()?;
                let i = g
                    .spots
                    .iter()
                    .position(|h| h == hex)
                    .ok_or_else(|| err("no_raid", "no keep there"))?;
                g.left[i] -= 1;
                g.raided = true;
                let left = g.left[i];
                if left == 0 {
                    g.tally[seat as usize] += 1;
                }
                self.tide_log(TideEvent::Raided { seat, hex: *hex, left });
            }
            _ => return Err(agora_core::RuleError::wrong_phase()),
        }
        Ok(())
    }
}
