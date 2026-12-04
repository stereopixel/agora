//! Pure rule functions, tested directly.

use crate::cards::{QUEEN_OF_SPADES, Suit, points, rank_of, suit_of};
use agora_core::{CardId, Seat};
use serde::{Deserialize, Serialize};

pub const SEATS: u8 = 4;

/// R3.1
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PassDirection {
    Left,
    Right,
    Across,
    Hold,
}

impl PassDirection {
    /// `hand` counts from 0.
    pub fn for_hand(hand: u32) -> Self {
        [Self::Left, Self::Right, Self::Across, Self::Hold][(hand % 4) as usize]
    }

    /// Who receives the cards `seat` passes (None when holding).
    pub fn receiver(self, seat: Seat) -> Option<Seat> {
        let offset = match self {
            Self::Left => 1,
            Self::Across => 2,
            Self::Right => 3,
            Self::Hold => return None,
        };
        Some((seat + offset) % SEATS)
    }
}

/// R4.5: index into `cards` (play order) of the highest card of the suit led.
pub fn trick_winner_index(cards: &[CardId]) -> usize {
    let Some(&lead) = cards.first() else { return 0 };
    let led = suit_of(lead);
    cards
        .iter()
        .enumerate()
        .filter(|(_, c)| suit_of(**c) == led)
        .max_by_key(|(_, c)| rank_of(**c))
        .map_or(0, |(i, _)| i)
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HandResult {
    pub points: [u32; 4],
    /// R5.2: the seat that shot the moon.
    pub moon: Option<Seat>,
    /// R7.2: the seat that revoked.
    pub revoke: Option<Seat>,
    /// Who took the Q♠ (none after a revoke).
    pub queen: Option<Seat>,
}

/// R5.1, R5.2: points for a completed hand from the cards each seat took.
pub fn score_hand(taken: &[Vec<CardId>; 4]) -> HandResult {
    let raw: [u32; 4] = std::array::from_fn(|s| taken[s].iter().map(|&c| points(c)).sum());
    let queen = taken.iter().position(|t| t.contains(&QUEEN_OF_SPADES)).map(|s| s as Seat);
    match raw.iter().position(|&p| p == 26) {
        Some(moon) => HandResult {
            points: std::array::from_fn(|s| if s == moon { 0 } else { 26 }),
            moon: Some(moon as Seat),
            revoke: None,
            queen,
        },
        None => HandResult { points: raw, moon: None, revoke: None, queen },
    }
}

/// R7.2
pub fn revoke_result(offender: Seat) -> HandResult {
    HandResult {
        points: std::array::from_fn(|s| if s == offender as usize { 26 } else { 0 }),
        moon: None,
        revoke: Some(offender),
        queen: None,
    }
}

pub fn is_heart(id: CardId) -> bool {
    suit_of(id) == Suit::Hearts
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cards::{all_cards, parse};

    fn cards(s: &str) -> Vec<CardId> {
        s.split_whitespace().map(|c| parse(c).expect("card")).collect()
    }

    #[test]
    fn pass_direction_cycles() {
        // R3.1
        let dirs: Vec<_> = (0..8).map(PassDirection::for_hand).collect();
        use PassDirection::*;
        assert_eq!(dirs, vec![Left, Right, Across, Hold, Left, Right, Across, Hold]);
        assert_eq!(Left.receiver(3), Some(0));
        assert_eq!(Right.receiver(0), Some(3));
        assert_eq!(Across.receiver(1), Some(3));
        assert_eq!(Hold.receiver(1), None);
    }

    #[test]
    fn highest_of_led_suit_wins() {
        // R4.5: off-suit cards never win, however high.
        assert_eq!(trick_winner_index(&cards("5C AS 9C AH")), 2);
        assert_eq!(trick_winner_index(&cards("KD 2D AD 3D")), 2);
        assert_eq!(trick_winner_index(&cards("2C 3H 4S 5D")), 0);
    }

    #[test]
    fn hand_points_sum_to_26() {
        // R5.1
        let all: Vec<CardId> = all_cards().collect();
        let taken: [Vec<CardId>; 4] = std::array::from_fn(|s| all[s * 13..(s + 1) * 13].to_vec());
        let r = score_hand(&taken);
        assert_eq!(r.points.iter().sum::<u32>(), 26);
        assert_eq!(r.moon, None);
    }

    #[test]
    fn shooting_the_moon() {
        // R5.2
        let mut taken: [Vec<CardId>; 4] = Default::default();
        for c in all_cards() {
            let s = if points(c) > 0 { 2 } else { (c.0 % 4) as usize };
            taken[s].push(c);
        }
        let r = score_hand(&taken);
        assert_eq!(r.points, [26, 26, 0, 26]);
        assert_eq!(r.moon, Some(2));
    }

    #[test]
    fn revoke_charges_offender_only() {
        // R7.2
        assert_eq!(revoke_result(1).points, [0, 26, 0, 0]);
    }
}
