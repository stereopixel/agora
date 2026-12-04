//! Times a 52-card shuffle proof: `cargo run --release -p agora_crypto --example shuffle_bench`.

use agora_crypto::cards::CardCodec;
use agora_crypto::elgamal::Ciphertext;
use agora_crypto::shuffle::{JointKey, shuffle, verify};
use agora_crypto::{Entropy, SeededEntropy};
use curve25519_dalek::RistrettoPoint;
use std::time::Instant;

fn main() {
    let mut e = SeededEntropy::new(1);
    let key = JointKey::new(RistrettoPoint::mul_base(&e.scalar()));
    let codec = CardCodec::new("bench", 0..52);
    let deck: Vec<Ciphertext> =
        (0..52).filter_map(|i| codec.point(i)).map(Ciphertext::open).collect();
    let t = Instant::now();
    let (out, proof) = shuffle(&deck, &key, b"bench", &mut e);
    let prove = t.elapsed();
    let t = Instant::now();
    assert!(verify(&deck, &out, &proof, key.point(), b"bench"));
    let check = t.elapsed();
    let size = proof.commitments.len() * 32 * 4 + 32 * 5;
    println!("52 cards: prove {prove:?}, verify {check:?}, proof ≈ {size} bytes");
}
