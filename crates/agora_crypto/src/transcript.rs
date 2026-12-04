use curve25519_dalek::Scalar;

/// Fiat–Shamir transcript over blake3. Every append is length-prefixed and labelled, and each
/// transcript starts from a domain-separated key, so proofs from one context can't be replayed
/// in another.
#[derive(Clone)]
pub struct Transcript(blake3::Hasher);

impl Transcript {
    pub fn new(domain: &str) -> Self {
        Self(blake3::Hasher::new_derive_key(domain))
    }

    pub fn append(&mut self, label: &str, data: &[u8]) -> &mut Self {
        self.0.update(&(label.len() as u64).to_le_bytes());
        self.0.update(label.as_bytes());
        self.0.update(&(data.len() as u64).to_le_bytes());
        self.0.update(data);
        self
    }

    pub fn challenge(&self, label: &str) -> Scalar {
        let mut h = self.0.clone();
        h.update(label.as_bytes());
        let mut wide = [0u8; 64];
        h.finalize_xof().fill(&mut wide);
        Scalar::from_bytes_mod_order_wide(&wide)
    }
}
