//! Signed messages. Every message carries its author's seat, a per-seat sequence number and the
//! hash of the author's previous message, so the relaying host can't forge, replay, drop-and-
//! continue or reorder one seat's messages. It also carries the author's digest of the log it had
//! seen, so a host showing different logs to different peers is caught.

use agora_core::{CardRef, Seat, SeatSet};
use agora_crypto::PointBytes;
use agora_crypto::elgamal::CiphertextBytes;
use agora_crypto::proofs::{NeqProof, Proof};
use agora_crypto::shuffle::ShuffleProof;
use agora_crypto::sign::{Keypair, PublicKeyBytes, SignatureBytes, verify};
use serde::{Deserialize, Serialize};

pub type RoomId = [u8; 16];
pub type Digest = [u8; 32];

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Envelope {
    pub room: RoomId,
    pub seat: Seat,
    /// 0 for the seat's `Join`, then +1 per message.
    pub seq: u64,
    /// Hash of this seat's previous signed message (zeros for `Join`).
    pub prev: Digest,
    /// How many log entries the author had processed when writing this…
    pub seen: u64,
    /// …and the log digest at that point.
    pub view: Digest,
    pub body: Body,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Body {
    /// Announces the seat's keys. Self-signed: the signing key inside verifies this message.
    /// `badge` optionally shows what the seat's account owns (cosmetic; see [`crate::badge`]);
    /// `look` names the skins the seat wants shown (cosmetic; the UI decides what counts).
    Join {
        signing: PublicKeyBytes,
        elgamal: PointBytes,
        key_proof: Proof,
        beacon: [u8; 32],
        badge: Option<String>,
        look: Vec<String>,
    },
    /// One seat's step of a shuffle: the re-randomized, permuted deck and a proof that it is
    /// exactly that.
    Shuffle { stage: u64, deck: Vec<CiphertextBytes>, proof: ShuffleProof },
    /// Decryption shares this seat owes for the current reveal.
    Shares { stage: u64, shares: Vec<Share> },
    /// Before a privately held card is shown to another seat, its holder re-randomizes it with a
    /// proof that the card didn't change. Without this the shares already public for it plus
    /// the holder's new one would open it for everyone (e.g. every card passed in Hearts).
    Rekey { stage: u64, cards: Vec<Rekeyed> },
    /// The holder's answers for a match round: for each card it holds, whether it shows the
    /// tested face, with a proof either way. Nothing else about the card leaks.
    Match { stage: u64, answers: Vec<Answer> },
    /// The next link of this seat's randomness chain.
    Beacon { stage: u64, reveal: [u8; 32] },
    /// Commitment to an action in a sealed phase: `digest` hashes the salt and the action, and
    /// `sealed` is both encrypted to the author's own secret, so a reloaded seat can still open
    /// it. Nobody else learns anything until the author sends the matching `Action`.
    Commit { digest: Digest, sealed: Vec<u8> },
    /// A game action (JSON, so games can use any serde representation), with the author's shares
    /// for the cards it plays face up. `salt` opens the author's `Commit` in a sealed phase.
    Action { action: Vec<u8>, shares: Vec<Share>, salt: Option<[u8; 32]> },
    /// The author quits and forfeits; the game ends for everyone.
    Abort { reason: String },
    /// A vote that `seats` are holding up the table (gone, or refusing to move). Once every
    /// other seat still played by a person has voted for the same seats, the game ends: they
    /// forfeit if the voters are a majority of those people, else nobody wins.
    Stall { seats: SeatSet },
    /// The author leaves and publishes its seat's secret seed, so a bot can play the seat on.
    /// Everything that seat held becomes readable by everyone.
    Handover { seed: [u8; 32] },
    /// A vote to remove `seat`'s player from the table. Once every other seat still played by
    /// a person has voted for the same seat, it is removed: its actions are refused from then on
    /// and its client is expected to hand the seat to a bot ([`Body::Handover`]). Until it does,
    /// the table waits on it, so the stall vote can end the game with it forfeiting.
    Kick { seat: Seat },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Rekeyed {
    pub card: CardRef,
    pub ct: CiphertextBytes,
    /// DLEQ proof that `(c1' − c1, c2' − c2) = r·(G, Y)` for one `r`: same card, fresh randomness.
    pub proof: Proof,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Answer {
    pub card: CardRef,
    pub verdict: ProofVerdict,
}

/// With `Q = c2 − (the other seats' shares) − P` for the tested face `P`, the holder's own share
/// `x·c1` equals `Q` exactly when the card is `P`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum ProofVerdict {
    /// DLEQ proof that `log_G(X) = log_{c1}(Q)`.
    Hit(Proof),
    /// Proof that `Q ≠ x·c1`.
    Miss(NeqProof),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Share {
    pub card: CardRef,
    pub share: PointBytes,
    pub proof: Proof,
}

/// What travels: the encoded envelope and its signature.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Signed {
    pub envelope: Vec<u8>,
    pub sig: SignatureBytes,
}

/// Prefix of what a seat signs for a log message, so no other signature by its key (a mesh
/// note, a badge) can ever pass as one.
const ENVELOPE_DOMAIN: &[u8] = b"agora/envelope/v1\0";

fn signed_bytes(envelope: &[u8]) -> Vec<u8> {
    [ENVELOPE_DOMAIN, envelope].concat()
}

impl Signed {
    pub fn seal(envelope: &Envelope, key: &Keypair) -> Self {
        let bytes = postcard::to_allocvec(envelope).expect("envelope encodes");
        let sig = key.sign(&signed_bytes(&bytes));
        Self { envelope: bytes, sig }
    }

    pub fn open(&self) -> Option<Envelope> {
        postcard::from_bytes(&self.envelope).ok()
    }

    pub fn verify(&self, key: &PublicKeyBytes) -> bool {
        verify(key, &signed_bytes(&self.envelope), &self.sig)
    }

    /// Identity of this message for `prev` chaining and log digests.
    pub fn hash(&self) -> Digest {
        let mut h = blake3::Hasher::new_derive_key("agora/message/v1");
        h.update(&self.envelope);
        h.update(&self.sig.0);
        *h.finalize().as_bytes()
    }

    pub fn to_bytes(&self) -> Vec<u8> {
        postcard::to_allocvec(self).expect("message encodes")
    }

    pub fn from_bytes(bytes: &[u8]) -> Option<Self> {
        postcard::from_bytes(bytes).ok()
    }
}

/// The digest of the empty log, from a digest of everything the table was configured with.
pub fn genesis(table: &Digest) -> Digest {
    let mut h = blake3::Hasher::new_derive_key("agora/log/v1");
    h.update(table);
    *h.finalize().as_bytes()
}

pub fn extend(digest: &Digest, entry: &Signed) -> Digest {
    let mut h = blake3::Hasher::new_derive_key("agora/log/v1");
    h.update(digest);
    h.update(&entry.hash());
    *h.finalize().as_bytes()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn signed_round_trip_and_tamper() {
        let key = Keypair::from_seed([1; 32]);
        let env = Envelope {
            room: [9; 16],
            seat: 2,
            seq: 5,
            prev: [3; 32],
            seen: 7,
            view: [4; 32],
            body: Body::Abort { reason: "bye".into() },
        };
        let s = Signed::seal(&env, &key);
        assert!(s.verify(&key.public()));
        assert_eq!(s.open(), Some(env));
        assert_eq!(Signed::from_bytes(&s.to_bytes()), Some(s.clone()));
        let mut t = s.clone();
        t.envelope[3] ^= 1;
        assert!(!t.verify(&key.public()));
        assert_ne!(t.hash(), s.hash());
    }
}
