//! How the game went, for the results (D14.12): each seat's Prestige as every turn ended, and where
//! it came from. Counted from public payments as they happen; nothing in the rules reads it, and it
//! stays out of the state's hash.

use agora_core::Seat;
use serde::Serialize;

/// Where a seat's Prestige came from.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sources {
    pub contracts: u16,
    pub objectives: u16,
    /// Taken by hazard nobody blocked.
    pub hazard: u16,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tally {
    pub from: Vec<Sources>,
    /// Prestige by seat, as each turn ended.
    pub turns: Vec<Vec<u8>>,
}

impl Tally {
    pub fn new(seats: u8) -> Self {
        Self { from: vec![Sources::default(); seats as usize], turns: Vec::new() }
    }

    pub(crate) fn of(&mut self, seat: Seat) -> &mut Sources {
        &mut self.from[seat as usize]
    }
}
