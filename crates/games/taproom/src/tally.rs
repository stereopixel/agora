//! How the game is going, for the table to show (T11.2): each seat's points so far and, once it is
//! over, evening by evening. Counted as cards and money change hands, all of it public, so no deck
//! is ever looked into before the count shows them all. Nothing in the rules reads it, and it stays out of the state's hash.

use crate::cards::Kind;
use agora_core::{CardId, Seat};
use serde::{Deserialize, Serialize};

/// A seat's points so far, by the kind of card they are on.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Worth {
    pub nobles: u16,
    pub guests: u16,
    /// Tavern cards.
    pub staff: u16,
}

impl Worth {
    pub fn total(&self) -> u16 {
        self.nobles + self.guests + self.staff
    }
}

/// One evening, by seat.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Evening {
    /// Points as it closed.
    pub points: Vec<u16>,
    /// Thalers and Beer it brought in.
    pub thalers: Vec<u16>,
    pub beer: Vec<u16>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tally {
    pub worth: Vec<Worth>,
    pub evenings: Vec<Evening>,
    /// The faces of every card each seat ended with, in order: empty until the count (T11.1), which
    /// fills it from the cards shown to everyone.
    pub cards: Vec<Vec<CardId>>,
    /// Thalers and Beer earned this evening.
    #[serde(skip)]
    pub(crate) earned: Vec<(u16, u16)>,
}

impl Tally {
    pub fn new(seats: u8) -> Self {
        // T1.3: a Server, a Table and a Brewer; Regulars are worth nothing.
        let staff =
            [Kind::Server, Kind::Table, Kind::Brewer].iter().map(|k| u16::from(k.vp())).sum();
        Self {
            worth: vec![Worth { nobles: 0, guests: 0, staff }; seats as usize],
            evenings: Vec::new(),
            cards: Vec::new(),
            earned: vec![(0, 0); seats as usize],
        }
    }

    pub(crate) fn of(&mut self, seat: Seat) -> Option<&mut Worth> {
        self.worth.get_mut(seat as usize)
    }

    pub(crate) fn earn(&mut self, seat: Seat, thalers: u16, beer: u16) {
        if let Some(e) = self.earned.get_mut(seat as usize) {
            e.0 += thalers;
            e.1 += beer;
        }
    }

    pub(crate) fn close_evening(&mut self) {
        self.evenings.push(Evening {
            points: self.worth.iter().map(Worth::total).collect(),
            thalers: self.earned.iter().map(|e| e.0).collect(),
            beer: self.earned.iter().map(|e| e.1).collect(),
        });
        self.earned.fill((0, 0));
    }
}
