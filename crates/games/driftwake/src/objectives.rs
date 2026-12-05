//! What each player did this turn, and the objectives it meets (D10).

use crate::cards::{self, ContractKind, Goal, Maker};
use crate::{Driftwake, Mode, Phase};
use agora_core::Seat;
use serde::{Deserialize, Serialize};

/// A player's part in this turn's contract (D10.3: only their own cards and doings).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContractFeat {
    pub kind: Option<ContractKind>,
    pub success: bool,
    /// D10.3: a participant other than the Mission Leader.
    pub ally: bool,
    /// D10.4: no allies and no hired hands.
    pub alone: bool,
    /// Every player took part.
    pub everyone: bool,
    /// Hired hands were used (D13.2).
    pub hired: bool,
    pub dice: u8,
    pub damage: u16,
    pub reactors: u8,
    pub thrusters: u8,
    pub shields: u8,
    pub crew: u8,
    pub damage_cards: u8,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Feats {
    pub contract: Option<ContractFeat>,
    /// D10.5: a ship part was installed this turn.
    pub installed: bool,
    /// Refit: a ship part was replaced with 4 installed.
    pub refit: bool,
}

impl Driftwake {
    fn makers(&self, seat: Seat, m: Maker) -> usize {
        self.players[seat as usize]
            .ship_parts
            .iter()
            .filter(|&&i| cards::ship_part_def(i).maker == m)
            .count()
    }

    /// D10.6: is `goal` met by `seat` this turn?
    pub fn met(&self, seat: Seat, goal: Goal) -> bool {
        let f = &self.feats[seat as usize];
        let solo = self.mode() == Mode::Solo;
        let j = f.contract.unwrap_or_default();
        let did = f.contract.is_some();
        let won = did && j.success;
        let kind = |k: ContractKind| won && j.kind == Some(k);
        let loyal = |m: Maker, n: usize| f.installed && self.makers(seat, m) >= n;
        match goal {
            Goal::Daring => won && j.dice >= 2,
            Goal::Broadside => did && j.damage >= 5,
            Goal::Overdrive => did && j.reactors >= 4,
            Goal::BareHull => kind(ContractKind::Rescue) && j.shields == 0,
            Goal::LeanRun => kind(ContractKind::Haul) && j.thrusters == 0,
            Goal::HandsOff => kind(ContractKind::Bounty) && j.damage_cards == 0,
            Goal::Patchwork => {
                f.installed
                    && [Maker::Marrow, Maker::Hollins, Maker::Kestrel, Maker::Veil]
                        .iter()
                        .all(|&m| self.makers(seat, m) >= 1)
            }
            Goal::LoneGun => kind(ContractKind::Bounty) && j.alone,
            Goal::MarrowLoyalist => loyal(Maker::Marrow, 3),
            Goal::DeepPockets => {
                seat == self.mission_leader && self.players[seat as usize].credits >= 8
            }
            Goal::FullMuster => did && j.crew >= 3,
            Goal::KestrelLoyalist => loyal(Maker::Kestrel, 3),
            Goal::SoloHaul => kind(ContractKind::Haul) && j.alone,
            Goal::Afterburn => did && j.thrusters >= 3,
            // D13.2: solo, "ally" means hired hands.
            Goal::Turncoat => did && !j.success && if solo { j.hired } else { j.ally },
            Goal::Pathfinder => kind(ContractKind::Survey) && j.alone,
            Goal::HoldTheLine => did && j.shields >= 3,
            Goal::HalcyonLoyalist => loyal(Maker::Halcyon, 2),
            Goal::VeilLoyalist => loyal(Maker::Veil, 3),
            Goal::HollinsLoyalist => loyal(Maker::Hollins, 3),
            Goal::Refit => f.refit,
            Goal::GrandFleet => won && if solo { j.hired } else { j.everyone },
            Goal::LoneRescuer => kind(ContractKind::Rescue) && j.alone,
        }
    }

    /// Could `seat` claim anything now? Asked of every player at the end of the turn; public.
    pub fn may_claim(&self, seat: Seat) -> bool {
        !self.zones.is_empty(crate::Zone::Objectives(seat))
            && cards::OBJECTIVES.iter().any(|a| self.met(seat, a.goal))
    }
}

/// Achievement ids (`web/src/lib/profile/achievements.ts`), judged once the game is over.
pub fn achievements(g: &Driftwake, seat: Seat) -> Vec<&'static str> {
    let Some(o) = &g.outcome else { return vec![] };
    if g.phase != Phase::Over || g.revoked == Some(seat) {
        return vec![];
    }
    let p = &g.players[seat as usize];
    let mut out = vec![];
    if g.mode() == Mode::Solo {
        if g.solo_score() >= 250 {
            out.push("driftwake.legend");
        }
    } else if o.winners.contains(&seat) {
        out.push("driftwake.win");
    }
    if p.claimed.len() >= 3 {
        out.push("driftwake.ambitious");
    }
    if p.claimed.iter().any(|&a| cards::OBJECTIVES[a as usize].goal == Goal::GrandFleet) {
        out.push("driftwake.grand-fleet");
    }
    if p.ship_parts.len() == crate::rules::SOCKETS {
        out.push("driftwake.full-refit");
    }
    out
}
