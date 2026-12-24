//! What happened, for the table to tell.

use crate::rules::{Face, Food, Habitat, Purse};
use crate::{Paid, Spot};
use agora_core::Seat;
use serde::{Deserialize, Serialize};

/// What happened, for the table to tell. Public facts only.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Event {
    Kept {
        seat: Seat,
        birds: u8,
        /// The birds sent back, face up (H7.7).
        sent: Vec<u8>,
    },
    Rolled {
        tray: Vec<Face>,
    },
    Used {
        seat: Seat,
        habitat: Habitat,
    },
    Played {
        seat: Seat,
        bird: u8,
        spot: Spot,
        food: Purse,
        eggs: Vec<Spot>,
    },
    /// A die taken; `spot` if it was stored.
    Took {
        seat: Seat,
        face: Face,
        food: Food,
        spot: Option<Spot>,
    },
    /// Food from the supply; `spot` if it was stored.
    Gained {
        seat: Seat,
        food: Food,
        count: u8,
        spot: Option<Spot>,
    },
    Laid {
        seat: Seat,
        spots: Vec<Spot>,
    },
    DrewPath {
        seat: Seat,
        slot: u8,
        bird: u8,
    },
    DrewDeck {
        seat: Seat,
        count: u8,
    },
    /// A power starts; `bird` is whose power it is when it is copied.
    Power {
        seat: Seat,
        spot: Spot,
        bird: u8,
    },
    /// Given up for one more or for a swap: a card, a food or an egg. `bird`: the card, when it is
    /// discarded (H7.7) and not tucked.
    Gave {
        seat: Seat,
        paid: Paid,
        bird: Option<u8>,
    },
    /// Cards laid under a bird, unseen.
    Tucked {
        seat: Seat,
        spot: Spot,
        count: u8,
    },
    Hunted {
        seat: Seat,
        spot: Spot,
        bird: u8,
        caught: bool,
    },
    Searched {
        seat: Seat,
        spot: Spot,
        dice: Vec<Face>,
        food: Food,
        found: bool,
    },
    Studied {
        seat: Seat,
    },
    Dealt {
        birds: Vec<u8>,
    },
    Chose {
        seat: Seat,
        bird: u8,
    },
    Dropped {
        seat: Seat,
        birds: Vec<u8>,
    },
    Moved {
        seat: Seat,
        from: Spot,
        to: Spot,
    },
    Refilled {
        slots: Vec<u8>,
    },
    Planned {
        plan: u8,
    },
    TwitcherFed {
        face: Face,
        count: u8,
    },
    TwitcherLaid {
        count: u8,
    },
    TwitcherDrew,
    TwitcherSpotted {
        bird: u8,
        slot: u8,
    },
    TwitcherMarked {
        by: i32,
    },
    Surveyed {
        round: u8,
        counts: Vec<u8>,
        points: Vec<i32>,
    },
    Round {
        round: u8,
        start: Seat,
    },
}
