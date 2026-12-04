use crate::{CardId, Seat};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// Cards each seat has asserted it does not hold.
///
/// Many rules depend on a hidden hand ("follow suit if you can"). The engine can't check them
/// when the card is played, so playing off-suit records a claim instead: "I hold no clubs".
/// Every card is eventually seen, and playing a card you claimed not to have is a revoke.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct AbsenceClaims {
    absent: BTreeMap<Seat, BTreeSet<CardId>>,
}

impl AbsenceClaims {
    pub fn claim(&mut self, seat: Seat, cards: impl IntoIterator<Item = CardId>) {
        self.absent.entry(seat).or_default().extend(cards);
    }

    /// True if `seat` asserted it doesn't hold `card`: showing it now is a revoke.
    pub fn contradicts(&self, seat: Seat, card: CardId) -> bool {
        self.absent.get(&seat).is_some_and(|s| s.contains(&card))
    }

    pub fn clear(&mut self) {
        self.absent.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn claims_are_per_seat() {
        let mut c = AbsenceClaims::default();
        c.claim(1, [CardId(3), CardId(4)]);
        assert!(c.contradicts(1, CardId(3)));
        assert!(!c.contradicts(0, CardId(3)));
        assert!(!c.contradicts(1, CardId(5)));
        c.clear();
        assert!(!c.contradicts(1, CardId(3)));
    }
}
