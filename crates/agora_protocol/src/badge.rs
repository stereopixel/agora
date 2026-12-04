//! Entitlement badges: how a seat shows the table what its account owns, with no server in the
//! game.
//!
//! When a player sits down, the server signs a **token** for that seat's signing key:
//! `base64url(payload) "." base64url(sig)`, where `payload` is JSON [`Claims`] and `sig` is the
//! server's Ed25519 signature over [`TOKEN_DOMAIN`] ‖ payload. The seat puts it in its signed
//! `Join`. So:
//! - a seat key is fresh for every table, so a token is good at one seat of one table only, and
//!   says nothing that links the player to any other table;
//! - the host can't strip or swap a badge (it is inside the seat's signed `Join`);
//! - a token names no account and only the items the seat's look uses.
//!
//! Badges are cosmetic, so a bad one is *ignored*, never a reason to refuse a message: a key
//! rotation or an expired token must not halt a table.

use agora_crypto::hex;
use agora_crypto::sign::{PublicKeyBytes, SignatureBytes, verify as verify_sig};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD as B64;
use serde::{Deserialize, Serialize};

/// Prefix of what the server signs (the server must use the same bytes).
pub const TOKEN_DOMAIN: &[u8] = b"agora-ent-v1\0";
/// Largest token a `Join` may carry.
pub const MAX_TOKEN_BYTES: usize = 4096;
const MAX_ITEMS: usize = 64;
const MAX_ITEM_CHARS: usize = 64;

/// What the server vouches for.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Claims {
    /// Which server key signed it.
    pub kid: String,
    /// The seat signing key it was issued for, hex.
    pub key: String,
    pub items: Vec<String>,
}

/// The claims of a seat's badge, if the server signed the token for this seat key. `keys` are
/// the server's `(kid, key)` pairs. There is no expiry: the seat key is fresh for every table,
/// so the token is good there only, and every peer must judge it the same whenever it looks.
pub fn verify(
    token: &str,
    keys: &[(String, PublicKeyBytes)],
    seat_key: &PublicKeyBytes,
) -> Option<Claims> {
    if token.len() > MAX_TOKEN_BYTES {
        return None;
    }
    let (payload, sig) = token.split_once('.')?;
    let payload = B64.decode(payload).ok()?;
    let sig: [u8; 64] = B64.decode(sig).ok()?.try_into().ok()?;
    let claims: Claims = serde_json::from_slice(&payload).ok()?;
    let (_, key) = keys.iter().find(|(kid, _)| *kid == claims.kid)?;
    if !verify_sig(key, &[TOKEN_DOMAIN, &payload].concat(), &SignatureBytes(sig)) {
        return None;
    }
    let sane = claims.key == hex(&seat_key.0)
        && claims.items.len() <= MAX_ITEMS
        && claims.items.iter().all(|i| !i.is_empty() && i.chars().count() <= MAX_ITEM_CHARS);
    sane.then_some(claims)
}

/// Issues a token the way the server does. For tests; the server has its own copy in
/// TypeScript, checked against this one by a shared fixture.
#[cfg(any(test, feature = "adversary"))]
pub fn issue(server: &agora_crypto::sign::Keypair, claims: &Claims) -> String {
    let payload = serde_json::to_vec(claims).expect("claims encode");
    let sig = server.sign(&[TOKEN_DOMAIN, &payload].concat());
    format!("{}.{}", B64.encode(&payload), B64.encode(sig.0))
}

#[cfg(test)]
mod tests {
    use super::*;
    use agora_crypto::sign::Keypair;

    struct Fx {
        server: Keypair,
        keys: Vec<(String, PublicKeyBytes)>,
        seat_key: PublicKeyBytes,
        claims: Claims,
    }

    fn fx() -> Fx {
        let server = Keypair::from_seed([1; 32]);
        let seat_key = Keypair::from_seed([3; 32]).public();
        let claims =
            Claims { kid: "k1".into(), key: hex(&seat_key.0), items: vec!["back-ember".into()] };
        Fx { keys: vec![("k1".into(), server.public())], server, seat_key, claims }
    }

    fn token(f: &Fx) -> String {
        issue(&f.server, &f.claims)
    }

    #[test]
    fn a_good_badge_verifies() {
        let f = fx();
        let c = verify(&token(&f), &f.keys, &f.seat_key).expect("valid");
        assert_eq!(c.items, vec!["back-ember".to_string()]);
    }

    #[test]
    fn a_token_from_another_key_or_kid_is_ignored() {
        let f = fx();
        let other = vec![("k1".to_string(), Keypair::from_seed([9; 32]).public())];
        assert!(verify(&token(&f), &other, &f.seat_key).is_none());
        let renamed = vec![("k2".to_string(), f.server.public())];
        assert!(verify(&token(&f), &renamed, &f.seat_key).is_none());
    }

    #[test]
    fn a_tampered_payload_is_ignored() {
        let f = fx();
        let mut more = f.claims.clone();
        more.items.push("table-felt".into());
        let forged = issue(&Keypair::from_seed([9; 32]), &more);
        let (payload, _) = forged.split_once('.').expect("dot");
        let t = token(&f);
        let (_, sig) = t.split_once('.').expect("dot");
        assert!(verify(&format!("{payload}.{sig}"), &f.keys, &f.seat_key).is_none());
    }

    /// A token copied to another seat, or to another table (where the seat key differs).
    #[test]
    fn a_token_only_works_for_its_seat_key() {
        let f = fx();
        let other_seat_key = Keypair::from_seed([5; 32]).public();
        assert!(verify(&token(&f), &f.keys, &other_seat_key).is_none());
    }

    /// A token the server's own TypeScript signed (server/tests/unit/lib.test.ts writes it):
    /// the two sides agree on the format byte for byte.
    #[test]
    fn verifies_a_token_the_server_signed() {
        #[derive(Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct Fixture {
            server_seed: String,
            kid: String,
            seat_seed: String,
            token: String,
        }
        let f: Fixture = serde_json::from_str(include_str!("../tests/fixtures/entitlement.json"))
            .expect("fixture");
        let unhex = |s: &str| agora_crypto::unhex::<32>(s).expect("32 bytes of hex");
        let keys = vec![(f.kid, Keypair::from_seed(unhex(&f.server_seed)).public())];
        let seat_key = Keypair::from_seed(unhex(&f.seat_seed)).public();
        let c = verify(&f.token, &keys, &seat_key).expect("server token verifies");
        assert_eq!(c.items, vec!["back-ember".to_string(), "table-felt".to_string()]);
    }

    #[test]
    fn oversized_or_odd_claims_are_ignored() {
        let f = fx();
        let mut c = f.claims.clone();
        c.items = vec!["x".repeat(MAX_ITEM_CHARS + 1)];
        assert!(verify(&issue(&f.server, &c), &f.keys, &f.seat_key).is_none());
    }
}
