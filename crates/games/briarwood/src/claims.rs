//! What players have said about cards nobody else saw (R12.1): an outcry card "matches the
//! glade", and "I have no matching card". The engine can't check either when it is said, so it
//! keeps the claim until the cards are shown, and shows them all when the game ends.

use crate::cards::{self, Suit};
use agora_core::{CardId, CardRef, Seat};
use serde::{Deserialize, Serialize};

/// `seat` claims that of `cards`, at least `min` and at most `max` serve `suit` (its own suit or
/// Bird: R2.1.1).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Claim {
    pub seat: Seat,
    /// Cards not yet shown.
    pub cards: Vec<CardRef>,
    pub suit: Suit,
    pub min: u8,
    pub max: u8,
}

impl Claim {
    /// "This card matches" (R8.2.6).
    pub fn matches(seat: Seat, card: CardRef, suit: Suit) -> Self {
        Claim { seat, cards: vec![card], suit, min: 1, max: 1 }
    }

    /// "None of these match" (R8.2.6, R8.2.4).
    pub fn none(seat: Seat, cards: Vec<CardRef>, suit: Suit) -> Self {
        Claim { seat, cards, suit, min: 0, max: 0 }
    }

    /// `card` has been shown to be `face`. False if that breaks the claim.
    pub fn show(&mut self, card: CardRef, face: CardId) -> bool {
        let Some(i) = self.cards.iter().position(|&c| c == card) else { return true };
        self.cards.remove(i);
        let serves = cards::card(face).is_some_and(|d| d.suit.serves(self.suit));
        if serves {
            if self.max == 0 {
                return false;
            }
            self.max -= 1;
            self.min = self.min.saturating_sub(1);
        }
        // The cards still hidden must be able to make up the minimum.
        usize::from(self.min) <= self.cards.len()
    }

    /// The hand `cards` has been shuffled: which slot holds what is anyone's guess, so the claim
    /// now speaks of all of them. Its cards are still among them, so it keeps its minimum; the
    /// others may add to the matches.
    pub fn shuffled(&mut self, cards: &[CardRef]) {
        if !self.cards.iter().any(|c| cards.contains(c)) {
            return;
        }
        let others = cards.iter().filter(|c| !self.cards.contains(c)).count();
        let others = u8::try_from(others).unwrap_or(u8::MAX);
        self.max = self.max.saturating_add(others);
        for &c in cards {
            if !self.cards.contains(&c) {
                self.cards.push(c);
            }
        }
    }

    /// Nothing the hidden cards could show would break it.
    pub fn settled(&self) -> bool {
        self.cards.is_empty() || (self.min == 0 && usize::from(self.max) >= self.cards.len())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FOX: CardId = CardId(20);
    const RABBIT: CardId = CardId(11);
    const BIRD: CardId = CardId(0);

    #[test]
    fn a_match_must_serve() {
        let c = CardRef(1);
        assert!(Claim::matches(0, c, Suit::Fox).show(c, FOX));
        assert!(Claim::matches(0, c, Suit::Fox).show(c, BIRD));
        assert!(!Claim::matches(0, c, Suit::Fox).show(c, RABBIT));
    }

    #[test]
    fn none_means_none_bird_included() {
        let (a, b) = (CardRef(1), CardRef(2));
        let mut p = Claim::none(0, vec![a, b], Suit::Fox);
        assert!(p.show(a, RABBIT));
        assert!(!p.show(b, BIRD));
    }

    #[test]
    fn a_shuffle_loosens_the_claim_by_the_cards_it_never_spoke_of() {
        let (a, b, new) = (CardRef(1), CardRef(2), CardRef(3));
        let mut p = Claim::none(0, vec![a, b], Suit::Fox);
        p.shuffled(&[a, b, new]);
        // One of the three may be the later card.
        assert!(p.show(a, FOX));
        assert!(!p.show(b, FOX));
    }
}
