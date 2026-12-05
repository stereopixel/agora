//! What players say about cards nobody else saw (D14.4): "no Reactor in my hand" for a start
//! draw (D7.10.1), "neither card is a Damage card" for Cobb Varga. Every such card is shown when
//! the contract's hands are discarded (D8.4.1), so each claim is settled within the contract; a false one
//! forfeits the game.

use crate::cards::Kind;
use agora_core::{CardRef, Seat};
use serde::{Deserialize, Serialize};

/// `seat` claims none of `cards` is one of `kinds`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Claim {
    pub seat: Seat,
    /// Cards not yet shown.
    pub cards: Vec<CardRef>,
    pub kinds: Vec<Kind>,
}

impl Claim {
    pub fn none(seat: Seat, cards: Vec<CardRef>, kinds: &[Kind]) -> Self {
        Claim { seat, cards, kinds: kinds.to_vec() }
    }

    /// `card` has been shown to be `face`. False if that breaks the claim.
    pub fn show(&mut self, card: CardRef, face: u16) -> bool {
        let Some(i) = self.cards.iter().position(|&c| c == card) else { return true };
        self.cards.remove(i);
        !Kind::from_face(face).is_some_and(|k| self.kinds.contains(&k))
    }

    pub fn settled(&self) -> bool {
        self.cards.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_shown_card_of_a_named_kind_breaks_it() {
        let (a, b) = (CardRef(1), CardRef(2));
        let mut c = Claim::none(0, vec![a, b], &[Kind::Reactor]);
        assert!(c.show(a, Kind::Shield.id().0));
        assert!(!c.settled());
        assert!(!c.show(b, Kind::Reactor.id().0));
        assert!(c.settled());
    }

    #[test]
    fn crew_never_breaks_it() {
        let mut c =
            Claim::none(0, vec![CardRef(1)], &[Kind::Damage1, Kind::Damage2, Kind::Damage3]);
        assert!(c.show(CardRef(1), 105));
    }

    #[test]
    fn other_cards_dont_matter() {
        let mut c = Claim::none(0, vec![CardRef(1)], &[Kind::Reactor]);
        assert!(c.show(CardRef(9), Kind::Reactor.id().0));
        assert!(!c.settled());
    }
}
