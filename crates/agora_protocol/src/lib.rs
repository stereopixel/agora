//! The table protocol every peer runs: signed messages ([`wire`]) and the [`Table`] runtime that
//! turns an engine's requests into cryptographic rounds and replays the host-ordered log.

pub mod badge;
mod table;
pub mod wire;

#[cfg(feature = "adversary")]
pub use table::Cheats;
pub use table::{
    Activity, KickVote, MAX_LOOK, MAX_LOOK_ID, Received, Secrets, Stage, StallVote, Table,
    TableConfig, Verdict,
};

use serde::{Deserialize, Serialize};

/// Bump on any wire-format change; peers with a different version are rejected in `hello`.
pub const PROTOCOL_VERSION: u32 = 11;

/// A short, human-comparable name for a seat's signing key ("K7QX-M2PA"). Players read these
/// to each other to confirm the host seated the right people.
pub fn fingerprint(key: &agora_crypto::sign::PublicKeyBytes) -> String {
    const ALPHABET: &[u8; 32] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let mut h = blake3::Hasher::new_derive_key("agora/fingerprint/v1");
    h.update(&key.0);
    let bytes = h.finalize();
    let mut out = String::with_capacity(9);
    for (i, b) in bytes.as_bytes().iter().take(8).enumerate() {
        if i == 4 {
            out.push('-');
        }
        out.push(ALPHABET[(b % 32) as usize] as char);
    }
    out
}

/// Versions a peer reports when joining a room.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildInfo {
    pub protocol: u32,
    pub engine: String,
}
