//! Browser bindings for one game, wrapping [`agora_protocol::Table`]. Each game builds its own
//! WASM module from a tiny `cdylib` crate (`crates/games/<g>/wasm`) that calls
//! [`export_table!`], so a page only downloads the game it plays. Every module exports the same
//! names: a `Table` class and `buildInfo()`.
//!
//! Everything crosses the boundary as bytes (signed messages) or JSON strings (setup, actions,
//! snapshots), so the JS side needs no generated types beyond these few methods.
//!
//! - Signed messages are opaque `Uint8Array`s; [`frames`] packs several into one buffer as
//!   `u32` little-endian length + bytes, repeated.
//! - Errors are thrown as `Error`s whose message is JSON `{"code", "message"}`.

mod scripted;

pub use scripted::LocalRunner;

use agora_core::{Game, Seat, SeatSet};
use agora_crypto::sign::{PublicKeyBytes, SignatureBytes};
use agora_crypto::{SeededEntropy, hex, unhex};
use agora_protocol::wire::Signed;
use agora_protocol::{
    Activity, BuildInfo, PROTOCOL_VERSION, Received, Secrets, Stage, Table, TableConfig, Verdict,
    fingerprint,
};
use serde::Deserialize;
use serde_json::{Value, json};
use wasm_bindgen::JsError;

/// Versions of one game's module: the protocol, and an engine string naming the core and game
/// versions (`0.1.0+hearts@0.1.0`). Peers must match both to share a table.
pub fn build_info<G: Game>(game_version: &str) -> BuildInfo {
    BuildInfo {
        protocol: PROTOCOL_VERSION,
        engine: format!("{}+{}@{game_version}", agora_core::ENGINE_VERSION, G::ID),
    }
}

/// What the room agreed on before anyone sat down. JSON:
/// `{"room": "<32 hex chars>", "seats": 4, "config": {…}}`. How many random draws the game
/// may make comes from the game itself.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Setup<C> {
    room: String,
    seats: u8,
    config: C,
}

/// A failure with a stable code; crosses into JS as an `Error` whose message is its JSON.
#[derive(Debug, PartialEq, Eq)]
pub struct Fail {
    pub code: String,
    pub message: String,
}

fn error(code: &str, message: impl Into<String>) -> Fail {
    Fail { code: code.to_string(), message: message.into() }
}

impl From<Fail> for JsError {
    fn from(f: Fail) -> Self {
        JsError::new(&json!({ "code": f.code, "message": f.message }).to_string())
    }
}

fn seed(bytes: &[u8], what: &str) -> Result<[u8; 32], Fail> {
    bytes.try_into().map_err(|_| error("setup", format!("{what} must be 32 bytes")))
}

/// The signing key a seat's secret makes (hex): what an entitlement token is issued for.
pub fn seat_key(secret: &[u8]) -> Result<String, Fail> {
    Ok(hex(&Secrets::from_seed(seed(secret, "secret")?).signing_key().0))
}

/// The server's entitlement keys, JSON `[{"kid": "…", "pk": "<64 hex>"}]`; bad entries are
/// skipped.
fn server_keys(json: &str) -> Vec<(String, PublicKeyBytes)> {
    #[derive(Deserialize)]
    struct Key {
        kid: String,
        pk: String,
    }
    serde_json::from_str::<Vec<Key>>(json)
        .unwrap_or_default()
        .into_iter()
        .filter_map(|k| Some((k.kid, PublicKeyBytes(unhex::<32>(&k.pk)?))))
        .collect()
}

/// Packs messages as `u32` LE length + bytes, repeated.
pub fn frames(msgs: &[Signed]) -> Vec<u8> {
    let mut out = Vec::new();
    for m in msgs {
        let b = m.to_bytes();
        out.extend_from_slice(&(b.len() as u32).to_le_bytes());
        out.extend_from_slice(&b);
    }
    out
}

/// The bodies of length-prefixed frames, up to the first truncated one.
fn bodies(mut buf: &[u8]) -> impl Iterator<Item = &[u8]> {
    std::iter::from_fn(move || {
        let (len, rest) = buf.split_first_chunk::<4>()?;
        let (body, rest) = rest.split_at_checked(u32::from_le_bytes(*len) as usize)?;
        buf = rest;
        Some(body)
    })
}

/// A log entry as bytes. An unreadable one still takes its place in the log, like any
/// dropped one.
fn entry(bytes: &[u8]) -> Signed {
    Signed::from_bytes(bytes)
        .unwrap_or(Signed { envelope: bytes.to_vec(), sig: SignatureBytes([0; 64]) })
}

/// The inverse of [`frames`]; stops at the first malformed frame.
pub fn unframe(buf: &[u8]) -> Vec<Signed> {
    bodies(buf).map_while(Signed::from_bytes).collect()
}

/// The game-independent part of every table binding.
pub struct Runner<G: Game> {
    table: Table<G>,
}

impl<G: Game> Runner<G> {
    pub fn new(setup: &str, seat: Seat, secret: &[u8], entropy: &[u8]) -> Result<Self, Fail> {
        let setup: Setup<G::Config> =
            serde_json::from_str(setup).map_err(|e| error("setup", e.to_string()))?;
        let room = unhex::<16>(&setup.room).ok_or_else(|| error("setup", "bad room id"))?;
        let (min, max) = G::SEATS;
        if setup.seats < min || setup.seats > max || seat >= setup.seats {
            return Err(error("setup", format!("{} seats, seat {seat}", setup.seats)));
        }
        let cfg = TableConfig { room, seats: setup.seats, game: setup.config };
        let secrets = Secrets::from_seed(seed(secret, "secret")?);
        let entropy = SeededEntropy::from_secret(&seed(entropy, "entropy")?, "proofs");
        Ok(Self { table: Table::resume(cfg, seat, &secrets, Box::new(entropy)) })
    }

    /// Puts the account's entitlement token in this seat's `Join` (before the first poll).
    pub fn set_badge(&mut self, token: &str) {
        self.table.set_badge(token.to_string());
    }

    /// The skins this seat asks to show, JSON `["id", …]`, put in its `Join` (before the first
    /// poll). A malformed or oversized look is sent empty.
    pub fn set_look(&mut self, look_json: &str) {
        let look: Vec<String> = serde_json::from_str(look_json).unwrap_or_default();
        self.table.set_look(look);
    }

    /// Per seat, the skins its `Join` asked to show: JSON `[["id", …], …]`.
    pub fn looks(&self) -> String {
        serde_json::to_string(&self.table.looks()).unwrap_or_else(|_| "[]".into())
    }

    /// Per seat, what its account verifiably owns: JSON `[{"items": […]} | null]`.
    pub fn badges(&self, keys_json: &str) -> String {
        let keys = server_keys(keys_json);
        let seen = self.table.badges(&keys);
        let out: Vec<Value> = seen
            .into_iter()
            .map(|c| c.map_or(Value::Null, |c| json!({ "items": c.items })))
            .collect();
        Value::Array(out).to_string()
    }

    pub fn check(&self, bytes: &[u8]) -> Option<String> {
        match Signed::from_bytes(bytes) {
            Some(m) => self.table.check(&m).err(),
            None => Some("unreadable message".into()),
        }
    }

    pub fn receive(&mut self, bytes: &[u8]) -> String {
        let m = entry(bytes);
        let (status, reason) = match self.table.receive(&m) {
            Received::Accepted => ("accepted", None),
            Received::Rejected(r) => ("rejected", Some(r)),
            Received::Dropped(r) => ("dropped", Some(r)),
            Received::Halted(r) => ("halted", Some(r)),
        };
        json!({ "status": status, "reason": reason }).to_string()
    }

    pub fn restore_outbox(&mut self, framed: &[u8]) -> u32 {
        self.table.restore_outbox(&unframe(framed)) as u32
    }

    pub fn poll(&mut self) -> Vec<u8> {
        frames(&self.table.poll())
    }

    pub fn act(&mut self, action: &str) -> Result<Vec<u8>, Fail> {
        let action: G::Action =
            serde_json::from_str(action).map_err(|e| error("action", e.to_string()))?;
        let msg = self.table.act(&action).map_err(|e| error(&e.code, e.message))?;
        Ok(msg.to_bytes())
    }

    /// Quits (a forfeit); the game ends for everyone.
    pub fn abort(&mut self, reason: &str) -> Vec<u8> {
        self.table.abort(reason).to_bytes()
    }

    /// Votes that `seats` hold up the table.
    pub fn stall(&mut self, seats: &[u8]) -> Result<Vec<u8>, Fail> {
        let set: SeatSet = seats.iter().copied().collect();
        let msg = self.table.stall(set).map_err(|e| error(&e.code, e.message))?;
        Ok(msg.to_bytes())
    }

    /// Votes to remove `seat`'s player from the table.
    pub fn kick(&mut self, seat: Seat) -> Result<Vec<u8>, Fail> {
        let msg = self.table.kick(seat).map_err(|e| error(&e.code, e.message))?;
        Ok(msg.to_bytes())
    }

    pub fn sign_note(&self, note: &[u8]) -> Vec<u8> {
        self.table.sign_note(note).0.to_vec()
    }

    pub fn verify_note(&self, seat: Seat, note: &[u8], sig: &[u8]) -> bool {
        let Ok(sig) = <[u8; 64]>::try_from(sig) else { return false };
        self.table.verify_note(seat, note, &SignatureBytes(sig))
    }

    pub fn handover(&mut self) -> Vec<u8> {
        self.table.handover().to_bytes()
    }

    pub fn digest_at(&self, len: usize) -> Option<String> {
        self.table.digest_at(len).map(|d| hex(&d))
    }

    /// The log digest if these entries (framed) were appended, without applying them: a seat
    /// checks entries a peer relays against the host's signed checkpoint first.
    pub fn digest_with(&self, framed: &[u8]) -> String {
        let d = bodies(framed)
            .fold(self.table.digest(), |d, b| agora_protocol::wire::extend(&d, &entry(b)));
        hex(&d)
    }

    /// The game's own bot, as JSON: `null` if the game has none (pick a random legal move),
    /// else `{"action": …}` with `null` meaning "wait".
    pub fn bot_action(&self) -> String {
        if !G::HAS_BOT {
            return "null".into();
        }
        let t = &self.table;
        let action = match t.game() {
            Some(g) if t.can_act() => g.bot(t.private()),
            _ => None,
        };
        json!({ "action": action }).to_string()
    }

    pub fn snapshot(&self) -> String {
        let t = &self.table;
        let stage = match t.stage() {
            Stage::Done { reason, verdict } => {
                let (cheaters, abandoned, no_contest) = match verdict {
                    Verdict::Clean => (vec![], vec![], false),
                    Verdict::Cheated(seat) => (vec![*seat], vec![], false),
                    Verdict::Abandoned(seats) => (vec![], seats.iter().collect(), false),
                    Verdict::NoContest => (vec![], vec![], true),
                };
                json!({
                    "kind": "done",
                    "reason": reason,
                    "cheaters": cheaters,
                    "abandoned": abandoned,
                    "noContest": no_contest,
                })
            }
            Stage::Halted(reason) => json!({ "kind": "halted", "reason": reason }),
            Stage::Joining => json!({ "kind": "joining" }),
            Stage::Batch(_) | Stage::Idle => json!({ "kind": "playing" }),
        };
        let activity = match t.activity() {
            Activity::Joining => "joining",
            Activity::Shuffling => "shuffling",
            Activity::Revealing => "revealing",
            Activity::Drawing => "drawing",
            Activity::Playing => "playing",
            Activity::Done => "done",
            Activity::Halted => "halted",
        };
        let waiting: Vec<Seat> = t.waiting_on().iter().collect();
        let game = t.game();
        let legal = match game {
            Some(g) if t.can_act() => g.legal_actions(t.private()),
            _ => vec![],
        };
        // Once the game has an outcome: what each seat earned (the same on every replica).
        let achievements: Vec<Vec<&str>> = match game {
            Some(g) if g.outcome().is_some() => {
                (0..t.seat_keys().len() as Seat).map(|s| g.achievements(s)).collect()
            }
            _ => vec![],
        };
        let rejections: Vec<Value> = t
            .rejections()
            .iter()
            .rev()
            .take(10)
            .map(|(seat, reason)| json!({ "seat": seat, "reason": reason }))
            .collect();
        json!({
            "me": t.me(),
            "stage": stage,
            "activity": activity,
            "waitingOn": waiting,
            "logLen": t.log_len(),
            "digest": hex(&t.digest()),
            "fingerprints": t.seat_keys().iter().map(|k| k.as_ref().map(fingerprint)).collect::<Vec<_>>(),
            "public": game.map(|g| g.public_view(t.public())),
            "private": game.map(|g| g.private_view(t.private())),
            "legal": legal,
            "achievements": achievements,
            "rejections": rejections,
            "rejectionCount": t.rejections().len(),
            "handedOver": t.handed_over().iter().collect::<Vec<Seat>>(),
            "kicked": t.kicked().iter().collect::<Vec<Seat>>(),
            "kick": t.kick_vote().map(|v| json!({
                "seat": v.seat,
                "voted": v.voted.iter().collect::<Vec<Seat>>(),
                "needed": v.needed.iter().collect::<Vec<Seat>>(),
            })),
            "stall": t.stall_vote().map(|v| json!({
                "seats": v.seats.iter().collect::<Vec<Seat>>(),
                "voted": v.voted.iter().collect::<Vec<Seat>>(),
                "needed": v.needed.iter().collect::<Vec<Seat>>(),
            })),
        })
        .to_string()
    }
}

/// Generates one game's WASM exports: a `Table` class and `buildInfo()`. Call it once, from the
/// game's `cdylib` crate: `agora_wasm::export_table!(game_hearts::Hearts);`
#[macro_export]
macro_rules! export_table {
    ($game:ty) => {
        use ::wasm_bindgen::prelude::*;

        /// Build info as JSON: `{"protocol":1,"engine":"0.1.0+hearts@0.1.0"}`.
        #[wasm_bindgen(js_name = buildInfo)]
        pub fn build_info() -> String {
            let info = $crate::build_info::<$game>(env!("CARGO_PKG_VERSION"));
            serde_json::to_string(&info).expect("build info encodes")
        }

        /// The signing key (hex) a seat's 32-byte secret makes, for an entitlement token.
        #[wasm_bindgen(js_name = seatKey)]
        pub fn seat_key(secret: &[u8]) -> Result<String, JsError> {
            Ok($crate::seat_key(secret)?)
        }

        #[wasm_bindgen]
        pub struct Table($crate::Runner<$game>);

        #[wasm_bindgen]
        impl Table {
            /// `secret`: the seat's stored 32-byte seed. `entropy`: 32 fresh random bytes.
            #[wasm_bindgen(constructor)]
            pub fn new(
                setup: &str,
                seat: u8,
                secret: &[u8],
                entropy: &[u8],
            ) -> Result<Table, JsError> {
                Ok(Self($crate::Runner::new(setup, seat, secret, entropy)?))
            }

            /// Shows the account's entitlement `token` (issued for this seat's key) in its
            /// `Join`. Call before the first `poll`.
            #[wasm_bindgen(js_name = setBadge)]
            pub fn set_badge(&mut self, token: &str) {
                self.0.set_badge(token)
            }

            /// The skins this seat asks to show (JSON `["id", …]`), in its `Join`. Call before
            /// the first `poll`.
            #[wasm_bindgen(js_name = setLook)]
            pub fn set_look(&mut self, look: &str) {
                self.0.set_look(look)
            }

            /// Per seat, the skins its `Join` asked to show: JSON `[["id", …], …]` (unchecked).
            pub fn looks(&self) -> String {
                self.0.looks()
            }

            /// Per seat, what its account verifiably owns: JSON `[{"items": […]} | null]`.
            /// `keys`: the server's keys, JSON `[{"kid", "pk"}]`; `now`: Unix seconds.
            pub fn badges(&self, keys: &str) -> String {
                self.0.badges(keys)
            }

            /// Null if the host may log this message next, else why not.
            pub fn check(&self, msg: &[u8]) -> Option<String> {
                self.0.check(msg)
            }

            /// Applies the next log entry. Returns JSON `{"status", "reason"}`.
            pub fn receive(&mut self, msg: &[u8]) -> String {
                self.0.receive(msg)
            }

            /// After replaying the log on resume: our sent-but-unlogged messages (framed).
            #[wasm_bindgen(js_name = restoreOutbox)]
            pub fn restore_outbox(&mut self, framed: &[u8]) -> u32 {
                self.0.restore_outbox(framed)
            }

            /// Messages this seat owes now (framed).
            pub fn poll(&mut self) -> Vec<u8> {
                self.0.poll()
            }

            /// Signs a game action (JSON). Throws a rule error.
            pub fn act(&mut self, action: &str) -> Result<Vec<u8>, JsError> {
                Ok(self.0.act(action)?)
            }

            /// Quits the game (a forfeit); it ends for everyone.
            pub fn abort(&mut self, reason: &str) -> Vec<u8> {
                self.0.abort(reason)
            }

            /// Votes that `seats` are holding up the table. Throws if they aren't.
            pub fn stall(&mut self, seats: &[u8]) -> Result<Vec<u8>, JsError> {
                Ok(self.0.stall(seats)?)
            }

            /// Leaves, publishing this seat's secret so a bot can take over.
            pub fn handover(&mut self) -> Vec<u8> {
                self.0.handover()
            }

            /// Votes to remove a seat's player from the table.
            pub fn kick(&mut self, seat: u8) -> Result<Vec<u8>, JsError> {
                Ok(self.0.kick(seat)?)
            }

            /// Signs a peer-to-peer note (not a log message) with this seat's key.
            #[wasm_bindgen(js_name = signNote)]
            pub fn sign_note(&self, note: &[u8]) -> Vec<u8> {
                self.0.sign_note(note)
            }

            /// Checks a note signed by `seat`.
            #[wasm_bindgen(js_name = verifyNote)]
            pub fn verify_note(&self, seat: u8, note: &[u8], sig: &[u8]) -> bool {
                self.0.verify_note(seat, note, sig)
            }

            /// Hex log digest after `len` entries.
            #[wasm_bindgen(js_name = digestAt)]
            pub fn digest_at(&self, len: usize) -> Option<String> {
                self.0.digest_at(len)
            }

            /// The digest after appending these (framed) entries, without applying them.
            #[wasm_bindgen(js_name = digestWith)]
            pub fn digest_with(&self, framed: &[u8]) -> String {
                self.0.digest_with(framed)
            }

            /// Everything a UI needs, as JSON.
            pub fn snapshot(&self) -> String {
                self.0.snapshot()
            }

            /// The game's bot move for this seat: `null` (no bot) or `{"action": … | null}`.
            #[wasm_bindgen(js_name = botAction)]
            pub fn bot_action(&self) -> String {
                self.0.bot_action()
            }
        }

        /// Deterministic, crypto-free local table for scripted tutorials.
        #[wasm_bindgen]
        pub struct ScriptedTable($crate::LocalRunner<$game>);

        #[wasm_bindgen]
        impl ScriptedTable {
            #[wasm_bindgen(constructor)]
            pub fn new(setup: &str, script: &str) -> Result<ScriptedTable, JsError> {
                Ok(Self($crate::LocalRunner::new(setup, script)?))
            }

            pub fn act(&mut self, seat: u8, action: &str) -> Result<(), JsError> {
                Ok(self.0.act(seat, action)?)
            }

            pub fn snapshot(&self, seat: u8) -> Result<String, JsError> {
                Ok(self.0.snapshot(seat)?)
            }
        }
    };
}

#[cfg(test)]
mod tests;
