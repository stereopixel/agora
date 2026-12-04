//! Shared randomness nobody can steer.
//!
//! At setup each seat commits to the end of a hash chain `H^n(s)`. For every random event each
//! seat reveals the next link back towards `s`; anyone checks it hashes to the previous one.
//! Links are fixed by the commitment, so the only way to influence a roll is to refuse to
//! reveal, which stalls the table visibly.

use crate::group::{Entropy, SeededEntropy};
use serde::{Deserialize, Serialize};

fn link(x: &[u8; 32]) -> [u8; 32] {
    let mut h = blake3::Hasher::new_derive_key("agora/beacon/chain/v1");
    h.update(x);
    *h.finalize().as_bytes()
}

/// A seat's private chain. `links[0]` is the secret seed; `links[n]` is the commitment.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct HashChain {
    links: Vec<[u8; 32]>,
    used: usize,
}

impl HashChain {
    pub fn new(len: usize, e: &mut (impl Entropy + ?Sized)) -> Self {
        let mut links = Vec::with_capacity(len + 1);
        links.push(e.bytes32());
        for i in 0..len {
            let next = link(&links[i]);
            links.push(next);
        }
        Self { links, used: 0 }
    }

    pub fn commitment(&self) -> [u8; 32] {
        self.links[self.links.len() - 1]
    }

    /// Marks everything up to and including `revealed` as used (a resumed seat catching up
    /// with reveals it already sent). False if `revealed` isn't on this chain.
    pub fn skip_past(&mut self, revealed: &[u8; 32]) -> bool {
        let Some(idx) = self.links.iter().position(|l| l == revealed) else { return false };
        let used = self.links.len() - 1 - idx;
        self.used = self.used.max(used);
        true
    }

    /// The next value to reveal, or None once the chain is used up.
    pub fn reveal_next(&mut self) -> Option<[u8; 32]> {
        let idx = self.links.len().checked_sub(2 + self.used)?;
        self.used += 1;
        Some(self.links[idx])
    }
}

/// True if `revealed` is the link just before `previous` (the commitment, or the last reveal).
pub fn verify(previous: &[u8; 32], revealed: &[u8; 32]) -> bool {
    link(revealed) == *previous
}

/// `count` values in `0..bound` from every seat's reveal for one event.
pub fn draw(event: &[u8], reveals: &[[u8; 32]], bound: u32, count: u32) -> Vec<u32> {
    let mut h = blake3::Hasher::new_derive_key("agora/beacon/draw/v1");
    h.update(&(event.len() as u64).to_le_bytes());
    h.update(event);
    for r in reveals {
        h.update(r);
    }
    let mut stream = SeededEntropy::from_hasher(&h);
    (0..count).map(|_| stream.below(bound.max(1))).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::group::SeededEntropy;

    #[test]
    fn reveals_walk_back_to_the_commitment() {
        let mut chain = HashChain::new(5, &mut SeededEntropy::new(1));
        let mut prev = chain.commitment();
        for _ in 0..5 {
            let r = chain.reveal_next().expect("link");
            assert!(verify(&prev, &r));
            prev = r;
        }
        assert_eq!(chain.reveal_next(), None, "chain exhausted");
    }

    #[test]
    fn skipping_resumes_after_a_sent_reveal() {
        let mut a = HashChain::new(4, &mut SeededEntropy::new(3));
        let mut b = a.clone();
        let r1 = a.reveal_next().expect("link");
        let r2 = a.reveal_next().expect("link");
        assert!(b.skip_past(&r2));
        assert_eq!(b.reveal_next(), a.reveal_next());
        assert!(b.skip_past(&r1), "an older link never rewinds");
        assert_eq!(b.reveal_next(), a.reveal_next());
        assert!(!b.skip_past(&[0; 32]));
    }

    #[test]
    fn forged_or_reused_reveals_fail() {
        let mut chain = HashChain::new(3, &mut SeededEntropy::new(2));
        let c = chain.commitment();
        let r1 = chain.reveal_next().expect("link");
        assert!(!verify(&c, &[7; 32]));
        assert!(!verify(&r1, &r1), "a reveal can't be replayed");
    }

    #[test]
    fn draws_are_deterministic_in_range_and_depend_on_everyone() {
        let a = draw(b"e1", &[[1; 32], [2; 32]], 6, 10);
        assert_eq!(a, draw(b"e1", &[[1; 32], [2; 32]], 6, 10));
        assert!(a.iter().all(|&v| v < 6));
        assert_ne!(a, draw(b"e1", &[[1; 32], [3; 32]], 6, 10));
        assert_ne!(a, draw(b"e2", &[[1; 32], [2; 32]], 6, 10));
    }
}
