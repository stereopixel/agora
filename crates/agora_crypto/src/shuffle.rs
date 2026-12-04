//! Verifiable shuffles of encrypted decks.
//!
//! Each seat in turn permutes the deck and re-randomizes every ciphertext. If at least one
//! shuffler is honest, nobody knows the final order. Every shuffle carries a zero-knowledge
//! proof that its output is a permutation and re-randomization of its input (no card swapped,
//! duplicated or dropped), and every peer checks it as soon as the shuffle arrives.
//!
//! The proof is the Terelius–Wikström proof of a shuffle, in the form specified by CHVote
//! (Haenni et al., "CHVote Protocol Specification", `GenShuffleProof`/`CheckShuffleProof`),
//! written additively over ristretto255:
//!
//! 1. Commit to the permutation matrix: `c[ψ(i)] = r[ψ(i)]·G + H_i`, with independent
//!    generators `H_i` nobody knows discrete logs of.
//! 2. Challenges `u_j` (one per input) are hashed from the statement and `c`. Let `u'_i = u[ψ(i)]`.
//! 3. A commitment chain `ĉ_i = r̂_i·G + u'_i·ĉ_{i-1}` (from `ĉ_{-1} = H`) proves `Π u' = Π u`.
//! 4. One Schnorr-style proof shows, with shared responses `s'_i` for `u'_i`:
//!    `Σc − ΣH_i` opens to 0 in the `H`s (each column used once), `ĉ_last − (Πu)·H` opens to 0,
//!    `Σ u_j·c_j` commits to `u'`, and `Σ u'_i·output_i = Σ u_j·input_j + r̃·(G, Y)`.
//!
//! Together these hold for random `u` only if the output is a re-encrypted permutation of the
//! input. Proving and verifying are linear in the deck size (a few multi-scalar multiplications).

use crate::elgamal::Ciphertext;
use crate::group::{Entropy, PointBytes, ScalarBytes, hash_to_point};
use curve25519_dalek::ristretto::RistrettoBasepointTable;
use curve25519_dalek::traits::{Identity, MultiscalarMul, VartimeMultiscalarMul};
use curve25519_dalek::{RistrettoPoint, Scalar};
use serde::{Deserialize, Serialize};

/// The joint public key, with a precomputed table: re-randomizing is the hot loop of shuffling.
pub struct JointKey {
    point: RistrettoPoint,
    table: RistrettoBasepointTable,
}

impl JointKey {
    pub fn new(point: RistrettoPoint) -> Self {
        Self { point, table: RistrettoBasepointTable::create(&point) }
    }

    pub fn point(&self) -> &RistrettoPoint {
        &self.point
    }

    /// `ct + (r·G, r·Y)`.
    pub fn rerandomize(&self, ct: &Ciphertext, r: &Scalar) -> Ciphertext {
        Ciphertext { c1: ct.c1 + RistrettoPoint::mul_base(r), c2: ct.c2 + r * &self.table }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct ShuffleProof {
    /// Permutation commitment, one per input card.
    pub commitments: Vec<PointBytes>,
    /// Commitment chain, one per output card.
    pub chain: Vec<PointBytes>,
    pub challenge: ScalarBytes,
    pub s: [ScalarBytes; 4],
    pub s_hat: Vec<ScalarBytes>,
    pub s_prime: Vec<ScalarBytes>,
}

/// `H` and `H_0..H_{n-1}`: independent generators for the permutation commitment.
fn generators(n: usize) -> (RistrettoPoint, Vec<RistrettoPoint>) {
    let h = hash_to_point("agora/shuffle/generator/v1", b"h");
    let hs = (0..n as u64)
        .map(|i| hash_to_point("agora/shuffle/generator/v1", &i.to_le_bytes()))
        .collect();
    (h, hs)
}

fn random_permutation(n: usize, e: &mut (impl Entropy + ?Sized)) -> Vec<usize> {
    let mut perm: Vec<usize> = (0..n).collect();
    for i in (1..n).rev() {
        let j = e.below(i as u32 + 1) as usize;
        perm.swap(i, j);
    }
    perm
}

/// Hashes the statement: who proves what about which decks under which key.
fn statement(
    context: &[u8],
    key: &RistrettoPoint,
    input: &[Ciphertext],
    output: &[Ciphertext],
) -> blake3::Hasher {
    let mut h = blake3::Hasher::new_derive_key("agora/shuffle/proof/v1");
    h.update(&(context.len() as u64).to_le_bytes());
    h.update(context);
    h.update(&(input.len() as u64).to_le_bytes());
    h.update(&PointBytes::encode(key).0);
    for ct in input.iter().chain(output) {
        let enc = ct.encode();
        h.update(&enc.c1.0);
        h.update(&enc.c2.0);
    }
    h
}

fn scalars(h: &blake3::Hasher, label: &[u8], n: usize) -> Vec<Scalar> {
    let mut h = h.clone();
    h.update(label);
    let mut xof = h.finalize_xof();
    (0..n)
        .map(|_| {
            let mut wide = [0u8; 64];
            xof.fill(&mut wide);
            Scalar::from_bytes_mod_order_wide(&wide)
        })
        .collect()
}

/// The per-input challenges `u_j`, fixed once the permutation is committed.
fn challenges(statement: &blake3::Hasher, commitments: &[PointBytes]) -> Vec<Scalar> {
    let mut h = statement.clone();
    for c in commitments {
        h.update(&c.0);
    }
    scalars(&h, b"u", commitments.len())
}

fn final_challenge(
    statement: &blake3::Hasher,
    commitments: &[PointBytes],
    chain: &[PointBytes],
    t: &[RistrettoPoint],
) -> Scalar {
    let mut h = statement.clone();
    for p in commitments.iter().chain(chain) {
        h.update(&p.0);
    }
    for p in t {
        h.update(&PointBytes::encode(p).0);
    }
    scalars(&h, b"c", 1)[0]
}

/// Shuffles `input` and proves it. `context` binds the proof to one table, step and seat.
pub fn shuffle(
    input: &[Ciphertext],
    key: &JointKey,
    context: &[u8],
    e: &mut (impl Entropy + ?Sized),
) -> (Vec<Ciphertext>, ShuffleProof) {
    let n = input.len();
    let g = |s: &Scalar| RistrettoPoint::mul_base(s);
    let (h, hs) = generators(n);

    // output[i] = input[ψ(i)] + r̃_i·(G, Y).
    let psi = random_permutation(n, e);
    let r_tilde: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
    let output: Vec<Ciphertext> =
        (0..n).map(|i| key.rerandomize(&input[psi[i]], &r_tilde[i])).collect();

    // 1. c[ψ(i)] = r[ψ(i)]·G + H_i.
    let r: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
    let mut commitments = vec![RistrettoPoint::identity(); n];
    for i in 0..n {
        commitments[psi[i]] = g(&r[psi[i]]) + hs[i];
    }
    let commitments: Vec<PointBytes> = commitments.iter().map(PointBytes::encode).collect();

    // 2.
    let stmt = statement(context, key.point(), input, &output);
    let u = challenges(&stmt, &commitments);
    let u_prime: Vec<Scalar> = psi.iter().map(|&j| u[j]).collect();

    // 3. ĉ_i = r̂_i·G + u'_i·ĉ_{i-1}.
    let r_hat: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
    let mut chain = Vec::with_capacity(n);
    let mut prev = h;
    for i in 0..n {
        prev = g(&r_hat[i]) + u_prime[i] * prev;
        chain.push(prev);
    }

    // Openings: Σc − ΣH = r̄·G; ĉ_last − (Πu)·H = r̂·G; Σu·c = r'·G + Σu'·H; and the
    // re-encryption randomness r̃ = Σ r̃_i·u'_i.
    let r_bar: Scalar = r.iter().sum();
    let mut v = vec![Scalar::ONE; n];
    for i in (1..n).rev() {
        v[i - 1] = u_prime[i] * v[i];
    }
    let r_hat_sum: Scalar = r_hat.iter().zip(&v).map(|(a, b)| a * b).sum();
    let r_prime: Scalar = r.iter().zip(&u).map(|(a, b)| a * b).sum();
    let r_tilde_sum: Scalar = r_tilde.iter().zip(&u_prime).map(|(a, b)| a * b).sum();

    // 4. Commitments to fresh randomness (constant-time: these touch secrets).
    let w: [Scalar; 4] = std::array::from_fn(|_| e.scalar());
    let w_hat: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
    let w_prime: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
    let t1 = g(&w[0]);
    let t2 = g(&w[1]);
    let t3 = g(&w[2]) + RistrettoPoint::multiscalar_mul(&w_prime, &hs);
    let t41 = RistrettoPoint::multiscalar_mul(&w_prime, output.iter().map(|ct| ct.c2))
        - w[3] * key.point();
    let t42 = RistrettoPoint::multiscalar_mul(&w_prime, output.iter().map(|ct| ct.c1)) - g(&w[3]);
    let mut t = vec![t1, t2, t3, t41, t42];
    let mut prev = h;
    for i in 0..n {
        t.push(g(&w_hat[i]) + w_prime[i] * prev);
        prev = chain[i];
    }

    let chain: Vec<PointBytes> = chain.iter().map(PointBytes::encode).collect();
    let c = final_challenge(&stmt, &commitments, &chain, &t);
    let enc = |s: Scalar| ScalarBytes::encode(&s);
    let proof = ShuffleProof {
        challenge: enc(c),
        s: [
            enc(w[0] - c * r_bar),
            enc(w[1] - c * r_hat_sum),
            enc(w[2] - c * r_prime),
            enc(w[3] - c * r_tilde_sum),
        ],
        s_hat: (0..n).map(|i| enc(w_hat[i] - c * r_hat[i])).collect(),
        s_prime: (0..n).map(|i| enc(w_prime[i] - c * u_prime[i])).collect(),
        commitments,
        chain,
    };
    (output, proof)
}

/// Checks that `output` is a shuffle of `input` under `key`.
pub fn verify(
    input: &[Ciphertext],
    output: &[Ciphertext],
    proof: &ShuffleProof,
    key: &RistrettoPoint,
    context: &[u8],
) -> bool {
    verify_inner(input, output, proof, key, context).unwrap_or(false)
}

fn verify_inner(
    input: &[Ciphertext],
    output: &[Ciphertext],
    proof: &ShuffleProof,
    key: &RistrettoPoint,
    context: &[u8],
) -> Option<bool> {
    let n = input.len();
    let lengths = [proof.commitments.len(), proof.chain.len(), proof.s_hat.len()];
    if output.len() != n || proof.s_prime.len() != n || lengths.iter().any(|&l| l != n) {
        return Some(false);
    }
    let points = |v: &[PointBytes]| v.iter().map(PointBytes::decode).collect::<Option<Vec<_>>>();
    let scalars = |v: &[ScalarBytes]| v.iter().map(ScalarBytes::decode).collect::<Option<Vec<_>>>();
    let commitments = points(&proof.commitments)?;
    let chain = points(&proof.chain)?;
    let s_hat = scalars(&proof.s_hat)?;
    let s_prime = scalars(&proof.s_prime)?;
    let s = scalars(&proof.s)?;
    let c = proof.challenge.decode()?;
    let (h, hs) = generators(n);
    let g = RistrettoPoint::mul_base;

    let stmt = statement(context, key, input, output);
    let u = challenges(&stmt, &proof.commitments);
    let u_prod: Scalar = u.iter().product();
    let last = chain.last().copied().unwrap_or(h);

    // t1' = c·(Σc − ΣH) + s1·G
    let c_bar = commitments.iter().sum::<RistrettoPoint>() - hs.iter().sum::<RistrettoPoint>();
    let t1 = c * c_bar + g(&s[0]);
    // t2' = c·(ĉ_last − Πu·H) + s2·G
    let t2 = c * (last - u_prod * h) + g(&s[1]);
    // t3' = c·Σu_j·c_j + s3·G + Σ s'_i·H_i
    let cu: Vec<Scalar> = u.iter().map(|x| c * x).collect();
    let t3 = RistrettoPoint::vartime_multiscalar_mul(
        cu.iter().chain(&s_prime),
        commitments.iter().chain(&hs),
    ) + g(&s[2]);
    // t4' = c·Σu_j·input_j − s4·(Y, G) + Σ s'_i·output_i
    let t41 = RistrettoPoint::vartime_multiscalar_mul(
        cu.iter().chain(&s_prime).chain([&-s[3]]),
        input.iter().map(|ct| ct.c2).chain(output.iter().map(|ct| ct.c2)).chain([*key]),
    );
    let t42 = RistrettoPoint::vartime_multiscalar_mul(
        cu.iter().chain(&s_prime),
        input.iter().map(|ct| ct.c1).chain(output.iter().map(|ct| ct.c1)),
    ) - g(&s[3]);
    let mut t = vec![t1, t2, t3, t41, t42];
    // t̂_i' = c·ĉ_i + ŝ_i·G + s'_i·ĉ_{i-1}
    let mut prev = h;
    for i in 0..n {
        t.push(
            RistrettoPoint::vartime_multiscalar_mul([c, s_prime[i]], [chain[i], prev])
                + g(&s_hat[i]),
        );
        prev = chain[i];
    }
    Some(final_challenge(&stmt, &proof.commitments, &proof.chain, &t) == c)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cards::CardCodec;
    use crate::elgamal::joint_key;
    use crate::group::SeededEntropy;

    fn setup(n: usize) -> (Vec<Scalar>, JointKey, CardCodec, Vec<Ciphertext>) {
        let mut e = SeededEntropy::new(n as u64);
        let xs: Vec<Scalar> = (0..n).map(|_| e.scalar()).collect();
        let y = joint_key(&xs.iter().map(RistrettoPoint::mul_base).collect::<Vec<_>>());
        let codec = CardCodec::new("t", 0..20);
        let deck = (0..20).filter_map(|i| codec.point(i)).map(Ciphertext::open).collect();
        (xs, JointKey::new(y), codec, deck)
    }

    fn decrypt_all(deck: &[Ciphertext], xs: &[Scalar], codec: &CardCodec) -> Vec<u16> {
        deck.iter()
            .map(|ct| {
                let shares: Vec<_> = xs.iter().map(|x| ct.share(x)).collect();
                codec.id(&ct.combine(&shares)).expect("a card")
            })
            .collect()
    }

    #[test]
    fn chained_shuffles_keep_the_cards_and_verify() {
        let (xs, key, codec, deck) = setup(4);
        let mut e = SeededEntropy::new(9);
        let mut cur = deck;
        for seat in 0..4u8 {
            let (out, proof) = shuffle(&cur, &key, &[seat], &mut e);
            assert!(verify(&cur, &out, &proof, key.point(), &[seat]));
            cur = out;
        }
        let mut ids = decrypt_all(&cur, &xs, &codec);
        assert_ne!(ids, (0..20).collect::<Vec<_>>(), "order changed");
        ids.sort();
        assert_eq!(ids, (0..20).collect::<Vec<_>>(), "same cards");
    }

    #[test]
    fn tiny_decks() {
        let (_, key, codec, _) = setup(2);
        let mut e = SeededEntropy::new(3);
        for n in 0..3u16 {
            let deck: Vec<Ciphertext> =
                (0..n).filter_map(|i| codec.point(i)).map(Ciphertext::open).collect();
            let (out, proof) = shuffle(&deck, &key, b"ctx", &mut e);
            assert!(verify(&deck, &out, &proof, key.point(), b"ctx"), "{n} cards");
        }
    }

    #[test]
    fn substitution_duplication_and_reuse_are_caught() {
        let (_, key, codec, deck) = setup(3);
        let y = key.point();
        let mut e = SeededEntropy::new(4);
        let (out, proof) = shuffle(&deck, &key, b"ctx", &mut e);
        assert!(verify(&deck, &out, &proof, y, b"ctx"));

        // Replacing one card with a fresh encryption of a card the cheater chose.
        let mut cheat = out.clone();
        cheat[5] = key.rerandomize(&Ciphertext::open(codec.point(0).expect("card")), &e.scalar());
        assert!(!verify(&deck, &cheat, &proof, y, b"ctx"));

        // Duplicating a card (re-randomized, so it isn't visibly a copy).
        let mut dup = out.clone();
        dup[3] = key.rerandomize(&out[4], &e.scalar());
        assert!(!verify(&deck, &dup, &proof, y, b"ctx"));

        // Swapping two output cards without fixing the proof.
        let mut swapped = out.clone();
        swapped.swap(0, 1);
        assert!(!verify(&deck, &swapped, &proof, y, b"ctx"));

        // A proof doesn't move to another table/step/seat, input, or key.
        assert!(!verify(&deck, &out, &proof, y, b"other"));
        let (other_out, _) = shuffle(&deck, &key, b"ctx", &mut e);
        assert!(!verify(&other_out, &out, &proof, y, b"ctx"));
        let other_key = RistrettoPoint::mul_base(&e.scalar());
        assert!(!verify(&deck, &out, &proof, &other_key, b"ctx"));

        // Truncated decks and proofs.
        assert!(!verify(&deck, &out[1..], &proof, y, b"ctx"));
        let mut short = proof.clone();
        short.s_hat.pop();
        assert!(!verify(&deck, &out, &short, y, b"ctx"));
    }

    #[test]
    fn a_cheater_with_its_own_proof_still_fails() {
        // A rigged output, and a proof computed honestly for a *different* output: the best a
        // cheater without a forgery can do.
        let (_, key, codec, deck) = setup(2);
        let mut e = SeededEntropy::new(5);
        let (mut out, proof) = shuffle(&deck, &key, b"ctx", &mut e);
        out[0] = key.rerandomize(&Ciphertext::open(codec.point(7).expect("card")), &e.scalar());
        assert!(!verify(&deck, &out, &proof, key.point(), b"ctx"));
    }

    #[test]
    fn every_proof_field_is_load_bearing() {
        let (_, key, _, deck) = setup(3);
        let y = key.point();
        let mut e = SeededEntropy::new(6);
        let (out, proof) = shuffle(&deck, &key, b"ctx", &mut e);
        fn bump_p(p: &mut PointBytes) {
            let moved = p.decode().expect("point") + RistrettoPoint::mul_base(&Scalar::ONE);
            *p = PointBytes::encode(&moved);
        }
        fn bump_s(s: &mut ScalarBytes) {
            *s = ScalarBytes::encode(&(s.decode().expect("scalar") + Scalar::ONE));
        }
        let mutations: [fn(&mut ShuffleProof); 12] = [
            |p| bump_p(&mut p.commitments[2]),
            |p| p.commitments.swap(0, 1),
            |p| bump_p(&mut p.chain[4]),
            |p| bump_s(&mut p.challenge),
            |p| bump_s(&mut p.s[0]),
            |p| bump_s(&mut p.s[1]),
            |p| bump_s(&mut p.s[2]),
            |p| bump_s(&mut p.s[3]),
            |p| bump_s(&mut p.s_hat[7]),
            |p| bump_s(&mut p.s_prime[9]),
            |p| p.s_prime[0] = ScalarBytes([0xff; 32]),
            |p| p.chain[0] = PointBytes([0xff; 32]),
        ];
        for (i, mutate) in mutations.iter().enumerate() {
            let mut bad = proof.clone();
            mutate(&mut bad);
            assert!(!verify(&deck, &out, &bad, y, b"ctx"), "mutation {i} accepted");
        }
    }
}
