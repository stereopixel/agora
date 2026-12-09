//! Pure rule functions: where a die may go (T3), what the spaces pay (T4) and what upgrades cost
//! (T5). No state, so the engine, the bot and the tests all read the same rules.

use crate::cards::{Tile, noble_cost};
use serde::{Deserialize, Serialize};

pub const SEATS: (u8, u8) = (2, 4);
/// Most dice of a seat's own colour (T2.3).
pub const MAX_COLOURED: u8 = 3;
pub const WHITE_DICE: usize = 4;
pub const BASE_TABLES: usize = 3;
/// Thalers and Beer kept at the end of your turn, by Safe / Beer Storage (T8.1).
pub const KEEP_BASE: u16 = 2;
pub const KEEP_UPGRADED: u16 = 5;

/// An action space a die can sit on (T3).
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Space {
    /// The card at table `index` (T3.3: for a stack of Nobles, the top one).
    Table {
        index: u8,
    },
    Cashbox,
    Brewer,
    Barrel,
    Monk,
}

impl Space {
    /// A "1x" space takes one die, and only once a turn (T3.1, T3.4). Brewer and Monk take any
    /// number.
    pub fn once(self) -> bool {
        !matches!(self, Space::Brewer | Space::Monk)
    }
}

/// A die in a seat's tavern this turn.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Die {
    pub id: u8,
    pub value: u8,
    /// White dice come from the draft; the others are in the seat's colour.
    pub white: bool,
    pub at: Option<Space>,
}

/// Dishwasher steps a die of `value` needs to sit on `space` (T3.2), or `None` if it can't.
/// `need` is the face the table's card asks for; only a table space has one.
pub fn boost(space: Space, value: u8, need: Option<u8>) -> Option<u8> {
    match space {
        Space::Table { .. } => need.and_then(|n| n.checked_sub(value)),
        Space::Cashbox | Space::Barrel => Some(0),
        Space::Brewer => match value {
            1 | 6 => Some(0),
            2..=5 => Some(6 - value),
            _ => None,
        },
        Space::Monk => 5u8.checked_sub(value),
    }
}

/// Beer a die on the Brewer earns (T4.3): `cards` Brewer cards drawn this turn.
pub fn brewer_beer(upgraded: bool, cards: u8) -> u16 {
    (if upgraded { 2 } else { 1 }) + u16::from(cards)
}

/// Thalers to upgrade `tile` after returning `returns` cards (T5.3), never below 0.
pub fn upgrade_cost(tile: Tile, returns: u8) -> u16 {
    let off = tile.discount().map_or(0, |(_, d)| u16::from(d) * u16::from(returns));
    u16::from(tile.cost()).saturating_sub(off)
}

/// The most cards worth returning: those that still lower the cost.
pub fn useful_returns(tile: Tile, have: u8) -> u8 {
    match tile.discount() {
        Some((_, d)) => {
            let need = tile.cost().div_ceil(d);
            have.min(need)
        }
        None => 0,
    }
}

/// Next Monastery space after `pos` (T4.6: 22 wraps to the start, 0).
pub fn next_space(pos: u8) -> u8 {
    if pos >= crate::cards::MONASTERY_LAST { 0 } else { pos + 1 }
}

pub fn noble_beer(n: u8) -> Option<u16> {
    noble_cost(n).map(u16::from)
}

/// Where the Moon bonus of turn `turn` is a choice (T9): the two options, by turn.
pub fn turn_choice(turn: u8) -> bool {
    matches!(turn, 2 | 3 | 5 | 7)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dishwasher_steps() {
        let t = Space::Table { index: 0 };
        assert_eq!(boost(t, 4, Some(5)), Some(1), "T3.2: one higher");
        assert_eq!(boost(t, 3, Some(5)), Some(2), "T3.2: several on one die");
        assert_eq!(boost(t, 6, Some(5)), None, "T3.2: never down");
        assert_eq!(boost(Space::Brewer, 6, None), Some(0));
        assert_eq!(boost(Space::Brewer, 5, None), Some(1), "5 counts as 6");
        assert_eq!(boost(Space::Brewer, 1, None), Some(0));
        assert_eq!(boost(Space::Monk, 4, None), Some(1));
        assert_eq!(boost(Space::Monk, 6, None), None, "6 never becomes 5");
    }

    #[test]
    fn special_offer() {
        assert_eq!(upgrade_cost(Tile::Dishwasher, 1), 6, "T5.3 rulebook example");
        assert_eq!(upgrade_cost(Tile::Dishwasher, 5), 0, "never below 0");
        assert_eq!(upgrade_cost(Tile::Brewer, 0), 18);
        assert_eq!(upgrade_cost(Tile::Brewer, 2), 6);
        assert_eq!(upgrade_cost(Tile::Safe, 3), 6, "no discount for a Safe");
        assert_eq!(useful_returns(Tile::Brewer, 5), 3);
    }
}
