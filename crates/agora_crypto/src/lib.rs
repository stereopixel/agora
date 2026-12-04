//! Table cryptography: everything needed to play hidden-information games with no trusted party.
//!
//! - [`elgamal`]: cards are ElGamal ciphertexts on ristretto255 under a joint key `Y = Σ X_i`.
//!   Decrypting needs every seat's share `x_i·c1`.
//! - [`proofs`]: Schnorr proofs of key knowledge (no rogue keys) and Chaum–Pedersen DLEQ proofs
//!   that a decryption share is honest. Shares can be **public**: the shares sent to help seat p
//!   read a card are useless without p's own share `x_p·c1`. Telling which card it is from the
//!   public data means deciding whether `c2 − M − ΣD` equals `x_p·c1` given `X_p = x_p·G`: the
//!   decisional Diffie–Hellman problem, the same assumption ElGamal's secrecy rests on.
//! - [`shuffle`]: each seat permutes and re-randomizes the deck in turn, with a
//!   Terelius–Wikström proof of shuffle that every peer verifies on arrival.
//! - [`beacon`]: unbiasable shared randomness from per-seat hash chains.
//! - [`sign`]: Ed25519 signatures for the message log.
//!
//! Randomness comes in through [`Entropy`] so the crate has no platform dependencies.

pub mod beacon;
pub mod cards;
pub mod elgamal;
pub mod group;
mod hex;
pub mod proofs;
pub mod shuffle;
pub mod sign;
mod transcript;

pub use group::{Entropy, PointBytes, ScalarBytes, SeededEntropy};
pub use hex::{hex, unhex};
pub use transcript::Transcript;
