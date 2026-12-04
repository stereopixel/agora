use crate::{CardId, CardRef, Seat};
use serde::{Deserialize, Serialize};

/// What one viewer knows about which card is in which slot.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Knowledge {
    faces: Vec<Option<CardId>>,
}

impl Knowledge {
    pub fn unknown(slots: usize) -> Self {
        Self { faces: vec![None; slots] }
    }

    /// Every slot known: the face-up deck before the first shuffle.
    pub fn from_faces(faces: &[CardId]) -> Self {
        Self { faces: faces.iter().copied().map(Some).collect() }
    }

    pub fn get(&self, card: CardRef) -> Option<CardId> {
        self.faces.get(card.index()).copied().flatten()
    }

    pub fn learn(&mut self, card: CardRef, id: CardId) {
        if let Some(slot) = self.faces.get_mut(card.index()) {
            *slot = Some(id);
        }
    }

    pub fn forget(&mut self, card: CardRef) {
        if let Some(slot) = self.faces.get_mut(card.index()) {
            *slot = None;
        }
    }

    /// Slots this viewer knows.
    pub fn known(&self) -> impl Iterator<Item = (CardRef, CardId)> + '_ {
        self.faces.iter().enumerate().filter_map(|(i, f)| f.map(|id| (CardRef(i as u16), id)))
    }
}

/// What every peer knows. Identical on all peers, so engines may branch on it.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct PublicKnowledge(pub Knowledge);

impl PublicKnowledge {
    pub fn get(&self, card: CardRef) -> Option<CardId> {
        self.0.get(card)
    }
}

/// What one seat knows: everything public plus what was revealed to it privately.
/// Only for views and legal-action hints, never for state transitions.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct SeatKnowledge {
    pub seat: Seat,
    pub known: Knowledge,
}

impl SeatKnowledge {
    pub fn get(&self, card: CardRef) -> Option<CardId> {
        self.known.get(card)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn learn_forget() {
        let mut k = Knowledge::unknown(3);
        assert_eq!(k.get(CardRef(1)), None);
        k.learn(CardRef(1), CardId(7));
        assert_eq!(k.get(CardRef(1)), Some(CardId(7)));
        assert_eq!(k.known().collect::<Vec<_>>(), vec![(CardRef(1), CardId(7))]);
        k.forget(CardRef(1));
        assert_eq!(k.get(CardRef(1)), None);
        // Out-of-range slots are ignored, never panic.
        k.learn(CardRef(9), CardId(1));
        assert_eq!(k.get(CardRef(9)), None);
    }
}
