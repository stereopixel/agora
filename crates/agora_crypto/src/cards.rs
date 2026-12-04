//! Card faces as group elements.

use crate::group::{PointBytes, hash_to_point};
use curve25519_dalek::RistrettoPoint;
use std::collections::BTreeMap;

/// Maps a game's card ids to points and back. Points are hashed from the game id and the card
/// id, so nobody knows discrete-log relations between them.
#[derive(Clone, Debug)]
pub struct CardCodec {
    points: BTreeMap<u16, RistrettoPoint>,
    ids: BTreeMap<PointBytes, u16>,
}

impl CardCodec {
    pub fn new(game_id: &str, card_ids: impl IntoIterator<Item = u16>) -> Self {
        let mut points = BTreeMap::new();
        let mut ids = BTreeMap::new();
        for id in card_ids {
            let p = points.entry(id).or_insert_with(|| {
                let mut msg = game_id.as_bytes().to_vec();
                msg.push(0);
                msg.extend_from_slice(&id.to_le_bytes());
                hash_to_point("agora/card/v1", &msg)
            });
            ids.insert(PointBytes::encode(p), id);
        }
        Self { points, ids }
    }

    pub fn point(&self, id: u16) -> Option<RistrettoPoint> {
        self.points.get(&id).copied()
    }

    /// None if the point isn't any card: a wrong decryption, or a substituted ciphertext.
    pub fn id(&self, p: &RistrettoPoint) -> Option<u16> {
        self.ids.get(&PointBytes::encode(p)).copied()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids_round_trip_and_differ_per_game() {
        let a = CardCodec::new("hearts", 0..52);
        for id in 0..52 {
            assert_eq!(a.point(id).and_then(|p| a.id(&p)), Some(id));
        }
        let b = CardCodec::new("other", 0..52);
        assert_ne!(a.point(0), b.point(0));
        assert_eq!(b.point(0).and_then(|p| a.id(&p)), None);
    }

    #[test]
    fn duplicate_ids_share_a_point() {
        let c = CardCodec::new("g", [3, 3, 4]);
        assert_eq!(c.point(3).and_then(|p| c.id(&p)), Some(3));
    }
}
