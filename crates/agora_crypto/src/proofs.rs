//! Zero-knowledge proofs (Fiat–Shamir, compact `(c, s)` form).

use crate::group::{Entropy, PointBytes, ScalarBytes};
use crate::transcript::Transcript;
use curve25519_dalek::{RistrettoPoint, Scalar, traits::Identity};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Proof {
    pub c: ScalarBytes,
    pub s: ScalarBytes,
}

/// Schnorr proof that the publisher of `X = x·G` knows `x`. Binding it to `context` (room and
/// seat) stops a seat copying someone else's key, and knowing `x` rules out rogue joint keys.
pub fn prove_key(x: &Scalar, context: &[u8], e: &mut (impl Entropy + ?Sized)) -> Proof {
    let big_x = RistrettoPoint::mul_base(x);
    let k = e.scalar();
    let r = RistrettoPoint::mul_base(&k);
    let c = key_challenge(context, &big_x, &r);
    Proof { c: ScalarBytes::encode(&c), s: ScalarBytes::encode(&(k + c * x)) }
}

pub fn verify_key(big_x: &RistrettoPoint, context: &[u8], proof: &Proof) -> bool {
    let (Some(c), Some(s)) = (proof.c.decode(), proof.s.decode()) else { return false };
    let r = RistrettoPoint::mul_base(&s) - c * big_x;
    key_challenge(context, big_x, &r) == c
}

fn key_challenge(context: &[u8], big_x: &RistrettoPoint, r: &RistrettoPoint) -> Scalar {
    let mut t = Transcript::new("agora/proof/key/v1");
    t.append("ctx", context)
        .append("X", &PointBytes::encode(big_x).0)
        .append("R", &PointBytes::encode(r).0);
    t.challenge("c")
}

/// Chaum–Pedersen proof that `log_G(X) = log_H(D)`: the decryption share `D = x·c1` was made
/// with the same secret as the published key `X = x·G` (here `H = c1`).
pub fn prove_dleq(
    x: &Scalar,
    h: &RistrettoPoint,
    context: &[u8],
    e: &mut (impl Entropy + ?Sized),
) -> (RistrettoPoint, Proof) {
    let big_x = RistrettoPoint::mul_base(x);
    let d = x * h;
    let k = e.scalar();
    let (a, b) = (RistrettoPoint::mul_base(&k), k * h);
    let c = dleq_challenge(context, &big_x, h, &d, &a, &b);
    (d, Proof { c: ScalarBytes::encode(&c), s: ScalarBytes::encode(&(k + c * x)) })
}

pub fn verify_dleq(
    big_x: &RistrettoPoint,
    h: &RistrettoPoint,
    d: &RistrettoPoint,
    context: &[u8],
    proof: &Proof,
) -> bool {
    let (Some(c), Some(s)) = (proof.c.decode(), proof.s.decode()) else { return false };
    let a = RistrettoPoint::mul_base(&s) - c * big_x;
    let b = s * h - c * d;
    dleq_challenge(context, big_x, h, d, &a, &b) == c
}

fn dleq_challenge(
    context: &[u8],
    big_x: &RistrettoPoint,
    h: &RistrettoPoint,
    d: &RistrettoPoint,
    a: &RistrettoPoint,
    b: &RistrettoPoint,
) -> Scalar {
    let mut t = Transcript::new("agora/proof/dleq/v1");
    t.append("ctx", context);
    for (label, p) in [("X", big_x), ("H", h), ("D", d), ("A", a), ("B", b)] {
        t.append(label, &PointBytes::encode(p).0);
    }
    t.challenge("c")
}

/// Proof that `Q ≠ x·H` for the `x` behind `X = x·G` (Camenisch–Shoup inequality of discrete
/// logs). With `H = c1` and `Q` a card's ciphertext stripped of every other seat's share and of a
/// face `P`, it shows the holder's card is *not* `P` without saying what it is: `Z = α·(Q − x·H)`
/// for a random `α` is a random point unless the card is `P`, when it is the identity and no
/// proof exists.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct NeqProof {
    pub z: PointBytes,
    pub c: ScalarBytes,
    pub s1: ScalarBytes,
    pub s2: ScalarBytes,
}

/// None when `Q = x·H` (the statement is false).
pub fn prove_neq(
    x: &Scalar,
    h: &RistrettoPoint,
    q: &RistrettoPoint,
    context: &[u8],
    e: &mut (impl Entropy + ?Sized),
) -> Option<NeqProof> {
    let alpha = loop {
        let a = e.scalar();
        if a != Scalar::ZERO {
            break a;
        }
    };
    let z = alpha * (q - x * h);
    if z == RistrettoPoint::identity() {
        return None;
    }
    let beta = alpha * x;
    let big_x = RistrettoPoint::mul_base(x);
    let (k1, k2) = (e.scalar(), e.scalar());
    let t1 = k1 * q - k2 * h;
    let t2 = k1 * big_x - RistrettoPoint::mul_base(&k2);
    let c = neq_challenge(context, &big_x, h, q, &z, &t1, &t2);
    Some(NeqProof {
        z: PointBytes::encode(&z),
        c: ScalarBytes::encode(&c),
        s1: ScalarBytes::encode(&(k1 + c * alpha)),
        s2: ScalarBytes::encode(&(k2 + c * beta)),
    })
}

pub fn verify_neq(
    big_x: &RistrettoPoint,
    h: &RistrettoPoint,
    q: &RistrettoPoint,
    context: &[u8],
    proof: &NeqProof,
) -> bool {
    let (Some(z), Some(c), Some(s1), Some(s2)) =
        (proof.z.decode(), proof.c.decode(), proof.s1.decode(), proof.s2.decode())
    else {
        return false;
    };
    // Z = identity would be α = 0 (then β = 0 too) or Q = x·H.
    if z == RistrettoPoint::identity() {
        return false;
    }
    let t1 = s1 * q - s2 * h - c * z;
    let t2 = s1 * big_x - RistrettoPoint::mul_base(&s2);
    neq_challenge(context, big_x, h, q, &z, &t1, &t2) == c
}

fn neq_challenge(
    context: &[u8],
    big_x: &RistrettoPoint,
    h: &RistrettoPoint,
    q: &RistrettoPoint,
    z: &RistrettoPoint,
    t1: &RistrettoPoint,
    t2: &RistrettoPoint,
) -> Scalar {
    let mut t = Transcript::new("agora/proof/neq/v1");
    t.append("ctx", context);
    for (label, p) in [("X", big_x), ("H", h), ("Q", q), ("Z", z), ("T1", t1), ("T2", t2)] {
        t.append(label, &PointBytes::encode(p).0);
    }
    t.challenge("c")
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::group::SeededEntropy;

    #[test]
    fn key_proofs_verify_and_bind_context() {
        let mut e = SeededEntropy::new(1);
        for _ in 0..20 {
            let x = e.scalar();
            let big_x = RistrettoPoint::mul_base(&x);
            let p = prove_key(&x, b"room/seat0", &mut e);
            assert!(verify_key(&big_x, b"room/seat0", &p));
            assert!(!verify_key(&big_x, b"room/seat1", &p), "replayed under another seat");
            let other = RistrettoPoint::mul_base(&e.scalar());
            assert!(!verify_key(&other, b"room/seat0", &p), "proof for a different key");
        }
    }

    #[test]
    fn dleq_proofs_catch_wrong_shares() {
        let mut e = SeededEntropy::new(2);
        for _ in 0..20 {
            let x = e.scalar();
            let big_x = RistrettoPoint::mul_base(&x);
            let h = RistrettoPoint::mul_base(&e.scalar());
            let (d, p) = prove_dleq(&x, &h, b"slot7", &mut e);
            assert!(verify_dleq(&big_x, &h, &d, b"slot7", &p));
            assert!(!verify_dleq(&big_x, &h, &d, b"slot8", &p), "moved to another slot");
            let bogus = d + RistrettoPoint::mul_base(&Scalar::ONE);
            assert!(!verify_dleq(&big_x, &h, &bogus, b"slot7", &p), "tampered share");
            let other_h = RistrettoPoint::mul_base(&e.scalar());
            assert!(!verify_dleq(&big_x, &other_h, &d, b"slot7", &p), "other ciphertext");
        }
    }

    #[test]
    fn malformed_proofs_fail_closed() {
        let mut e = SeededEntropy::new(3);
        let x = e.scalar();
        let big_x = RistrettoPoint::mul_base(&x);
        let mut p = prove_key(&x, b"c", &mut e);
        p.s = ScalarBytes([0xff; 32]);
        assert!(!verify_key(&big_x, b"c", &p));
    }
    #[test]
    fn neq_proofs_show_a_card_is_not_a_face() {
        let mut e = SeededEntropy::new(4);
        for _ in 0..20 {
            let x = e.scalar();
            let big_x = RistrettoPoint::mul_base(&x);
            let h = RistrettoPoint::mul_base(&e.scalar());
            let other = RistrettoPoint::mul_base(&e.scalar());
            // Q = x·H + (M − P): the holder's card M isn't the tested face P.
            let q = x * h + other;
            let p = prove_neq(&x, &h, &q, b"slot3", &mut e).expect("a proof");
            assert!(verify_neq(&big_x, &h, &q, b"slot3", &p));
            assert!(!verify_neq(&big_x, &h, &q, b"slot4", &p), "moved to another slot");
            assert!(!verify_neq(&big_x, &h, &(q + other), b"slot3", &p), "another statement");
            let wrong_key = RistrettoPoint::mul_base(&e.scalar());
            assert!(!verify_neq(&wrong_key, &h, &q, b"slot3", &p), "someone else's key");
            // When the card is the face there is no proof, and a forged one fails.
            let equal = x * h;
            assert!(prove_neq(&x, &h, &equal, b"slot3", &mut e).is_none());
            let mut forged = p;
            forged.z = PointBytes::encode(&RistrettoPoint::identity());
            assert!(!verify_neq(&big_x, &h, &equal, b"slot3", &forged));
            assert!(!verify_neq(&big_x, &h, &equal, b"slot3", &p));
        }
    }
}
