//! The 52-card deck. `CardId = suit * 13 + (rank - 2)`, suits in [`Suit`] order.

use agora_core::CardId;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Suit {
    Clubs,
    Diamonds,
    Spades,
    Hearts,
}

impl Suit {
    pub const ALL: [Suit; 4] = [Suit::Clubs, Suit::Diamonds, Suit::Spades, Suit::Hearts];
}

/// Ranks run 2..=14 (J=11, Q=12, K=13, A=14).
pub type Rank = u8;

pub const DECK_SIZE: u16 = 52;

pub fn card(suit: Suit, rank: Rank) -> CardId {
    debug_assert!((2..=14).contains(&rank));
    CardId(suit as u16 * 13 + (rank as u16 - 2))
}

pub fn suit_of(id: CardId) -> Suit {
    Suit::ALL[(id.0 / 13) as usize % 4]
}

pub fn rank_of(id: CardId) -> Rank {
    (id.0 % 13) as u8 + 2
}

pub const TWO_OF_CLUBS: CardId = CardId(0);
pub const QUEEN_OF_SPADES: CardId = CardId(2 * 13 + 10);

/// R5.1: hearts 1, Q♠ 13, everything else 0.
pub fn points(id: CardId) -> u32 {
    if id == QUEEN_OF_SPADES {
        13
    } else if suit_of(id) == Suit::Hearts {
        1
    } else {
        0
    }
}

pub fn all_cards() -> impl Iterator<Item = CardId> {
    (0..DECK_SIZE).map(CardId)
}

/// Face as `{id, suit, rank}` for views.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Face {
    pub id: CardId,
    pub suit: Suit,
    pub rank: Rank,
}

impl From<CardId> for Face {
    fn from(id: CardId) -> Self {
        Face { id, suit: suit_of(id), rank: rank_of(id) }
    }
}

/// Parses "2C", "TD", "QS", "AH" (tests and debugging).
pub fn parse(s: &str) -> Option<CardId> {
    let mut chars = s.chars();
    let rank = match chars.next()? {
        c @ '2'..='9' => c as u8 - b'0',
        'T' => 10,
        'J' => 11,
        'Q' => 12,
        'K' => 13,
        'A' => 14,
        _ => return None,
    };
    let suit = match chars.next()? {
        'C' => Suit::Clubs,
        'D' => Suit::Diamonds,
        'S' => Suit::Spades,
        'H' => Suit::Hearts,
        _ => return None,
    };
    chars.next().is_none().then(|| card(suit, rank))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encoding_round_trips() {
        for id in all_cards() {
            assert_eq!(card(suit_of(id), rank_of(id)), id);
        }
        assert_eq!(parse("2C"), Some(TWO_OF_CLUBS));
        assert_eq!(parse("QS"), Some(QUEEN_OF_SPADES));
        assert_eq!(parse("AH"), Some(card(Suit::Hearts, 14)));
        assert_eq!(parse("1C"), None);
        assert_eq!(parse("2CX"), None);
    }

    #[test]
    fn deck_holds_26_points() {
        // R5.1
        assert_eq!(all_cards().map(points).sum::<u32>(), 26);
        assert_eq!(points(QUEEN_OF_SPADES), 13);
        assert_eq!(points(parse("KS").expect("card")), 0);
    }
}
