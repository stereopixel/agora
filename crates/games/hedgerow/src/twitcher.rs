//! The Twitcher, who plays against you when you are alone (H11): his plans and his survey counts.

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
    /// What he does, by round.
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
    Plan { rounds: [&[Draw], &[Spot], &[Lay(2)], &[Lay(4)]], gone: None },
    Plan { rounds: [&[Spot, Mark], &[Draw], &[Draw, Mark], &[Lay(3), Stir]], gone: None },
    Plan { rounds: [&[WET], &[Lay(2)], &[Spot, Mark], &[Draw, Mark]], gone: None },
    Plan { rounds: [&[DRY, Mark], &[WILD], &[Lay(3)], &[Spot, Mark]], gone: None },
    Plan { rounds: [&[Lay(1)], &[Spot, Mark], &[WET], &[Lay(4), Unmark]], gone: None },
    Plan { rounds: [&[Draw, Stir], &[Lay(2), Mark], &[Draw], &[Spot]], gone: None },
    Plan { rounds: [&[Spot], &[HUNGRY, Mark], &[Lay(2), Mark], &[Draw]], gone: None },
    Plan { rounds: [&[WILD], &[Lay(1)], &[Spot, Unmark], &[Lay(3), Mark]], gone: Some(2) },
    Plan { rounds: [&[Lay(1), Mark], &[Draw, Stir], &[HUNGRY], &[Draw]], gone: Some(1) },
    Plan { rounds: [&[HUNGRY], &[DRY], &[Lay(2), Stir], &[Lay(3)]], gone: Some(0) },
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

/// H11.6: what he counts in a survey before his markers.
pub fn base(ask: Ask, round: usize) -> i32 {
    let by = |n: [i32; ROUNDS]| n[round];
    match ask {
        Ask::BirdsIn(_) | Ask::Small(_) => by([1, 2, 3, 4]),
        Ask::EggsIn(_) => by([1, 2, 4, 6]),
        Ask::Emptiest => by([0, 1, 1, 2]),
        Ask::Stored | Ask::Tucked => by([0, 1, 2, 3]),
        Ask::Kinds => by([2, 3, 5, 6]),
        _ => by([1, 1, 2, 3]),
    }
}
