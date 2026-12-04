//! Ed25519 signatures for log messages.

use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct PublicKeyBytes(pub [u8; 32]);

impl std::fmt::Debug for PublicKeyBytes {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "pk({:02x}{:02x}{:02x}…)", self.0[0], self.0[1], self.0[2])
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct SignatureBytes(#[serde(with = "sig_serde")] pub [u8; 64]);

impl std::fmt::Debug for SignatureBytes {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "sig({:02x}{:02x}…)", self.0[0], self.0[1])
    }
}

mod sig_serde {
    use serde::{Deserialize, Deserializer, Serializer, de::Error};

    pub fn serialize<S: Serializer>(b: &[u8; 64], s: S) -> Result<S::Ok, S::Error> {
        s.serialize_bytes(b)
    }

    pub fn deserialize<'de, D: Deserializer<'de>>(d: D) -> Result<[u8; 64], D::Error> {
        let v: Vec<u8> = Deserialize::deserialize(d)?;
        v.try_into().map_err(|_| D::Error::custom("signature must be 64 bytes"))
    }
}

pub struct Keypair(SigningKey);

impl Keypair {
    pub fn from_seed(seed: [u8; 32]) -> Self {
        Self(SigningKey::from_bytes(&seed))
    }

    pub fn public(&self) -> PublicKeyBytes {
        PublicKeyBytes(self.0.verifying_key().to_bytes())
    }

    pub fn sign(&self, msg: &[u8]) -> SignatureBytes {
        SignatureBytes(self.0.sign(msg).to_bytes())
    }
}

/// Strict verification (rejects small-order keys and malleable signatures).
pub fn verify(pk: &PublicKeyBytes, msg: &[u8], sig: &SignatureBytes) -> bool {
    VerifyingKey::from_bytes(&pk.0)
        .is_ok_and(|vk| vk.verify_strict(msg, &Signature::from_bytes(&sig.0)).is_ok())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sign_verify_and_tamper() {
        let k = Keypair::from_seed([7; 32]);
        let sig = k.sign(b"hello");
        assert!(verify(&k.public(), b"hello", &sig));
        assert!(!verify(&k.public(), b"hellp", &sig));
        let other = Keypair::from_seed([8; 32]);
        assert!(!verify(&other.public(), b"hello", &sig));
        let mut bad = sig;
        bad.0[3] ^= 1;
        assert!(!verify(&k.public(), b"hello", &bad));
    }
}
