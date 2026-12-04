//! ElGamal over ristretto255 with a joint key. A card `M` under joint key `Y` is
//! `(c1, c2) = (r·G, M + r·Y)`; with `Y = Σ x_i·G`, decrypting needs every `x_i·c1`.

use crate::group::PointBytes;
use curve25519_dalek::{RistrettoPoint, Scalar, traits::Identity};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Ciphertext {
    pub c1: RistrettoPoint,
    pub c2: RistrettoPoint,
}

/// Wire form of a [`Ciphertext`].
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct CiphertextBytes {
    pub c1: PointBytes,
    pub c2: PointBytes,
}

impl Ciphertext {
    /// A face-up card: encrypted with randomness 0, so anyone can read it until re-randomized.
    pub fn open(m: RistrettoPoint) -> Self {
        Self { c1: RistrettoPoint::identity(), c2: m }
    }

    /// Same plaintext, fresh randomness: unlinkable to the input without knowing `r`.
    pub fn rerandomize(&self, r: &Scalar, joint_key: &RistrettoPoint) -> Self {
        Self { c1: self.c1 + RistrettoPoint::mul_base(r), c2: self.c2 + r * joint_key }
    }

    /// This seat's decryption share `x·c1`.
    pub fn share(&self, x: &Scalar) -> RistrettoPoint {
        x * self.c1
    }

    /// The plaintext once every share is in.
    pub fn combine<'a>(
        &self,
        shares: impl IntoIterator<Item = &'a RistrettoPoint>,
    ) -> RistrettoPoint {
        shares.into_iter().fold(self.c2, |m, d| m - d)
    }

    pub fn encode(&self) -> CiphertextBytes {
        CiphertextBytes { c1: PointBytes::encode(&self.c1), c2: PointBytes::encode(&self.c2) }
    }
}

impl CiphertextBytes {
    pub fn decode(&self) -> Option<Ciphertext> {
        Some(Ciphertext { c1: self.c1.decode()?, c2: self.c2.decode()? })
    }
}

/// Sum of public keys.
pub fn joint_key<'a>(keys: impl IntoIterator<Item = &'a RistrettoPoint>) -> RistrettoPoint {
    keys.into_iter().fold(RistrettoPoint::identity(), |acc, k| acc + k)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::group::{Entropy, SeededEntropy, hash_to_point};

    fn table(n: usize, e: &mut SeededEntropy) -> (Vec<Scalar>, RistrettoPoint) {
        let xs: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
        let pks: Vec<RistrettoPoint> = xs.iter().map(RistrettoPoint::mul_base).collect();
        (xs, joint_key(&pks))
    }

    #[test]
    fn all_shares_decrypt_any_rerandomization() {
        let mut e = SeededEntropy::new(1);
        for n in 2..=6 {
            let (xs, y) = table(n, &mut e);
            let m = hash_to_point("test", &[n as u8]);
            let mut ct = Ciphertext::open(m);
            for _ in 0..n {
                ct = ct.rerandomize(&e.scalar(), &y);
            }
            let shares: Vec<RistrettoPoint> = xs.iter().map(|x| ct.share(x)).collect();
            assert_eq!(ct.combine(&shares), m);
        }
    }

    #[test]
    fn missing_any_one_share_hides_the_card() {
        let mut e = SeededEntropy::new(2);
        let (xs, y) = table(4, &mut e);
        let m = hash_to_point("test", b"queen");
        let ct = Ciphertext::open(m).rerandomize(&e.scalar(), &y);
        for skip in 0..4 {
            let shares: Vec<RistrettoPoint> = xs
                .iter()
                .enumerate()
                .filter(|(i, _)| *i != skip)
                .map(|(_, x)| ct.share(x))
                .collect();
            assert_ne!(ct.combine(&shares), m, "decrypted without seat {skip}");
        }
    }

    #[test]
    fn open_cards_read_without_shares_and_hide_after_rerandomizing() {
        let mut e = SeededEntropy::new(3);
        let (_, y) = table(3, &mut e);
        let m = hash_to_point("test", b"x");
        let open = Ciphertext::open(m);
        assert_eq!(open.combine([]), m);
        let hidden = open.rerandomize(&e.scalar(), &y);
        assert_ne!(hidden.c2, m);
        assert_eq!(hidden.encode().decode(), Some(hidden));
    }
}
