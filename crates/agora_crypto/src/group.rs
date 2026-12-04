use curve25519_dalek::{RistrettoPoint, Scalar, ristretto::CompressedRistretto};
use serde::{Deserialize, Serialize};

/// A compressed ristretto255 point as it travels on the wire. Decoding validates it.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub struct PointBytes(pub [u8; 32]);

/// A canonical scalar encoding. Decoding rejects non-canonical bytes.
#[derive(Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct ScalarBytes(pub [u8; 32]);

impl std::fmt::Debug for PointBytes {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "P({:02x}{:02x}{:02x}{:02x}…)", self.0[0], self.0[1], self.0[2], self.0[3])
    }
}

impl std::fmt::Debug for ScalarBytes {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "S({:02x}{:02x}…)", self.0[0], self.0[1])
    }
}

impl PointBytes {
    pub fn encode(p: &RistrettoPoint) -> Self {
        Self(p.compress().to_bytes())
    }

    pub fn decode(&self) -> Option<RistrettoPoint> {
        CompressedRistretto(self.0).decompress()
    }
}

impl ScalarBytes {
    pub fn encode(s: &Scalar) -> Self {
        Self(s.to_bytes())
    }

    pub fn decode(&self) -> Option<Scalar> {
        Option::from(Scalar::from_canonical_bytes(self.0))
    }
}

/// A source of cryptographically secure random bytes (`crypto.getRandomValues` in the browser).
pub trait Entropy {
    fn fill(&mut self, out: &mut [u8]);

    fn scalar(&mut self) -> Scalar {
        let mut wide = [0u8; 64];
        self.fill(&mut wide);
        Scalar::from_bytes_mod_order_wide(&wide)
    }

    fn bytes32(&mut self) -> [u8; 32] {
        let mut b = [0u8; 32];
        self.fill(&mut b);
        b
    }

    /// Uniform in `0..n` (`n > 0`), by rejection sampling.
    fn below(&mut self, n: u32) -> u32 {
        let zone = u32::MAX - (u32::MAX % n);
        loop {
            let mut b = [0u8; 4];
            self.fill(&mut b);
            let x = u32::from_le_bytes(b);
            if x < zone {
                return x % n;
            }
        }
    }
}

/// Deterministic entropy from a seed (blake3 XOF). With a `u64` seed it is for tests and
/// simulations only; with a secret 32-byte seed from the platform's secure random source
/// ([`SeededEntropy::from_secret`]) it is a proper CSPRNG.
pub struct SeededEntropy(blake3::OutputReader);

impl SeededEntropy {
    pub fn new(seed: u64) -> Self {
        let mut h = blake3::Hasher::new_derive_key("agora/seeded-entropy/v1");
        h.update(&seed.to_le_bytes());
        Self(h.finalize_xof())
    }

    /// A stream keyed by a secret seed, separated by `label` so one seed can feed several
    /// independent streams.
    pub fn from_secret(seed: &[u8; 32], label: &str) -> Self {
        let mut h = blake3::Hasher::new_keyed(seed);
        h.update(b"agora/secret-entropy/v1/");
        h.update(label.as_bytes());
        Self(h.finalize_xof())
    }

    /// The stream a finished hash (e.g. a beacon draw's inputs) extends to.
    pub(crate) fn from_hasher(h: &blake3::Hasher) -> Self {
        Self(h.finalize_xof())
    }
}

impl Entropy for SeededEntropy {
    fn fill(&mut self, out: &mut [u8]) {
        self.0.fill(out);
    }
}

/// Maps arbitrary bytes to a group element nobody knows the discrete log of.
pub fn hash_to_point(domain: &str, msg: &[u8]) -> RistrettoPoint {
    let mut h = blake3::Hasher::new_derive_key(domain);
    h.update(msg);
    let mut wide = [0u8; 64];
    h.finalize_xof().fill(&mut wide);
    RistrettoPoint::from_uniform_bytes(&wide)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn point_and_scalar_round_trip() {
        let mut e = SeededEntropy::new(1);
        let s = e.scalar();
        let p = RistrettoPoint::mul_base(&s);
        assert_eq!(PointBytes::encode(&p).decode(), Some(p));
        assert_eq!(ScalarBytes::encode(&s).decode(), Some(s));
    }

    #[test]
    fn invalid_encodings_are_rejected() {
        assert_eq!(ScalarBytes([0xff; 32]).decode(), None, "non-canonical scalar");
        assert_eq!(PointBytes([0xff; 32]).decode(), None, "not a ristretto point");
    }

    #[test]
    fn below_is_in_range() {
        let mut e = SeededEntropy::new(2);
        assert!((0..1000).all(|_| e.below(7) < 7));
    }
}
