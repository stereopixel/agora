//! Game engine core.
//!
//! A game is a deterministic state machine ([`Game`]) that every peer runs over the same ordered
//! log of actions. Engines never see a hidden card's value: cards are opaque [`CardRef`] slots,
//! and the only values an engine may branch on come from [`PublicKnowledge`], which is identical
//! on every peer. When the rules need a shuffle, a reveal or a random number, the engine asks the
//! runtime through [`Ctx`]; the runtime does the (cryptographic) work and calls
//! [`Game::resolve`].
//!
//! Hidden rules that can't be checked when a card is played ("you must follow suit") are
//! enforced after the fact with [`AbsenceClaims`]: playing off-suit asserts you hold no card of
//! the led suit, and playing one later is caught as a revoke.

mod card;
mod claims;
mod ctx;
mod game;
mod hash;
mod knowledge;
mod seats;
mod standings;
pub mod trade;
mod zones;

pub use card::{CardId, CardRef};
pub use claims::AbsenceClaims;
pub use ctx::{Audience, Ctx, Request, Resolved};
pub use game::{Game, RuleError, RuleResult, distinct, rule_error};
pub use hash::{StateHash, state_hash};
pub use knowledge::{Knowledge, PublicKnowledge, SeatKnowledge};
pub use seats::SeatSet;
pub use standings::{Place, Standings};
pub use zones::Zones;

/// A player's seat at the table, `0..seats`.
pub type Seat = u8;

/// Most seats any game may declare.
pub const MAX_SEATS: usize = 8;

/// Engine crate version, surfaced in the UI for debugging desyncs.
pub const ENGINE_VERSION: &str = env!("CARGO_PKG_VERSION");

// SeatSet is a u8 bitmask.
const _: () = assert!(MAX_SEATS <= 8);
