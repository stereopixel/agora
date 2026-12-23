//! The Twitcher, who plays against you when you are alone (H11): their plans and survey counts.

use crate::cards::Ask;
use crate::rules::{Face, ROUNDS};
use serde::Serialize;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase", tag = "type", content = "of")]
pub enum Act {
    Lay(u8),
    Feed([Face; 6]),
    Draw,
    Spot,
    /// One more, or one fewer, in the round's survey.
    Mark,
    Unmark,
    Stir,
}

#[derive(Clone, Copy, Debug, Serialize)]
pub struct Plan {
    /// What they do, by round.
    pub rounds: [&'static [Act]; ROUNDS],
    /// Leaves the game after this round (0-based; H11.7).
    pub gone: Option<u8>,
}

use Act::{Draw, Feed, Lay, Mark, Spot, Stir, Unmark};
use Face::{Berry, Either, Fish, Grub, Seed, Vole};

const WET: Act = Feed([Fish, Grub, Either, Vole, Berry, Seed]);
const DRY: Act = Feed([Seed, Berry, Either, Grub, Vole, Fish]);
const WILD: Act = Feed([Vole, Fish, Berry, Seed, Grub, Either]);
const HUNGRY: Act = Feed([Either, Grub, Seed, Berry, Fish, Vole]);

/// The usual ten, then the one a harder game adds.
pub const PLANS: [Plan; 11] = [
    Plan { rounds: [&[Draw], &[Spot], &[Lay(2)], &[Lay(3)]], gone: None },
    Plan { rounds: [&[Spot, Mark], &[Draw], &[Lay(1)], &[Lay(2), Stir]], gone: None },
    Plan { rounds: [&[WET], &[Lay(2)], &[Spot, Mark], &[Draw, Mark]], gone: None },
    Plan { rounds: [&[DRY, Mark], &[WILD], &[Lay(2)], &[Spot, Mark]], gone: None },
    Plan { rounds: [&[Lay(1)], &[Spot, Mark], &[WET], &[Lay(3), Unmark]], gone: None },
    Plan { rounds: [&[Draw, Stir], &[Lay(1), Mark], &[Draw], &[Spot]], gone: None },
    Plan { rounds: [&[Spot], &[HUNGRY, Mark], &[Lay(1)], &[Draw]], gone: None },
    Plan { rounds: [&[WILD], &[Lay(1)], &[Spot, Unmark], &[Lay(2)]], gone: Some(2) },
    Plan { rounds: [&[Lay(1), Mark], &[Draw, Stir], &[HUNGRY], &[Lay(2)]], gone: Some(1) },
    Plan { rounds: [&[HUNGRY], &[DRY], &[Lay(1), Stir], &[Lay(2)]], gone: Some(0) },
    Plan {
        rounds: [
            &[Lay(1), Mark],
            &[Lay(1), Mark, Mark],
            &[Lay(2), Mark, Mark],
            &[Lay(3), Mark, Mark],
        ],
        gone: None,
    },
];

/// The plans of an ordinary game.
pub const USUAL: u8 = 10;
/// H11.9
pub const FOOD: u32 = 2;

/// H11.6: what they count in a survey before their markers.
pub fn base(ask: Ask, round: usize) -> i32 {
    let by = |n: [i32; ROUNDS]| n[round];
    match ask {
        Ask::BirdsIn(_) => by([0, 1, 2, 2]),
        Ask::Small(_) => by([0, 1, 2, 3]),
        Ask::EggsIn(_) => by([0, 1, 2, 3]),
        Ask::Emptiest => by([0, 0, 1, 1]),
        Ask::Kinds => by([1, 2, 3, 4]),
        _ => by([0, 0, 1, 2]),
    }
}
