use crate::Seat;
use serde::{Deserialize, Serialize};
use std::fmt;

/// A set of seats (bitmask; seats are `0..8`).
#[derive(Clone, Copy, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct SeatSet(u8);

impl SeatSet {
    pub const EMPTY: SeatSet = SeatSet(0);

    /// Just `seat` (empty for a seat past the last).
    pub fn one(seat: Seat) -> Self {
        Self(1u8.checked_shl(seat.into()).unwrap_or(0))
    }

    /// Seats `0..n`.
    pub fn all(n: u8) -> Self {
        if n >= 8 { Self(u8::MAX) } else { Self((1u8 << n) - 1) }
    }

    pub fn contains(self, seat: Seat) -> bool {
        seat < 8 && self.0 & (1 << seat) != 0
    }

    /// Adds `seat`; a seat past the last can't be in any set, so it is ignored.
    pub fn insert(&mut self, seat: Seat) {
        self.0 |= Self::one(seat).0;
    }

    pub fn remove(&mut self, seat: Seat) {
        self.0 &= !Self::one(seat).0;
    }

    pub fn is_empty(self) -> bool {
        self.0 == 0
    }

    pub fn len(self) -> usize {
        self.0.count_ones() as usize
    }

    pub fn iter(self) -> impl Iterator<Item = Seat> {
        (0..8).filter(move |&s| self.contains(s))
    }
}

impl FromIterator<Seat> for SeatSet {
    fn from_iter<I: IntoIterator<Item = Seat>>(iter: I) -> Self {
        let mut set = Self::EMPTY;
        for s in iter {
            set.insert(s);
        }
        set
    }
}

impl fmt::Debug for SeatSet {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_set().entries(self.iter()).finish()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_and_membership() {
        let s = SeatSet::all(4);
        assert_eq!(s.iter().collect::<Vec<_>>(), vec![0, 1, 2, 3]);
        assert!(!s.contains(4));
        assert_eq!(SeatSet::all(8).len(), 8);
        assert!(SeatSet::all(0).is_empty());
    }

    #[test]
    fn insert_remove() {
        let mut s = SeatSet::one(2);
        s.insert(5);
        s.remove(2);
        assert_eq!(s.iter().collect::<Vec<_>>(), vec![5]);
    }
}
