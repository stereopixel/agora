use serde::{Deserialize, Serialize};
use std::fmt;

/// Identity of a card: an index into the game's card list (what is printed on its face).
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct CardId(pub u16);

/// An opaque card slot. The engine moves slots between zones; which [`CardId`] a slot holds is
/// known only to viewers it has been revealed to. Shuffling permutes the contents of slots, so
/// a slot keeps its number but its face becomes unknown again.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct CardRef(pub u16);

impl CardRef {
    pub fn index(self) -> usize {
        self.0 as usize
    }
}

impl fmt::Debug for CardId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "id{}", self.0)
    }
}

impl fmt::Debug for CardRef {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "#{}", self.0)
    }
}
