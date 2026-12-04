use crate::{CardId, CardRef, Ctx, PublicKnowledge, Resolved, Seat, SeatKnowledge, SeatSet};
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use std::fmt::{self, Debug};

/// A rule violation or malformed action. Rejected actions leave the state unchanged.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct RuleError {
    /// Stable, machine-readable (`not_your_turn`); UIs map it to text.
    pub code: String,
    pub message: String,
}

impl RuleError {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        Self { code: code.to_string(), message: message.into() }
    }

    /// An action the game's current phase doesn't take.
    pub fn wrong_phase() -> Self {
        Self::new("wrong_phase", "that isn't possible right now")
    }
}

/// [`RuleError::new`] as a function, for engines' terse `err("code", "why")`.
pub fn rule_error(code: &str, message: impl Into<String>) -> RuleError {
    RuleError::new(code, message)
}

/// True if no item appears twice (cards or lots named in one action).
pub fn distinct<T: Ord + Copy>(items: &[T]) -> bool {
    let mut v = items.to_vec();
    v.sort_unstable();
    v.windows(2).all(|w| w[0] != w[1])
}

impl fmt::Display for RuleError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for RuleError {}

pub type RuleResult<T> = Result<T, RuleError>;

/// A game's rules as a deterministic state machine.
///
/// The runtime drives it like this:
/// 1. [`Game::setup`], then fulfil the requests it made and call [`Game::resolve`], repeating
///    until a call makes no requests.
/// 2. Accept an action only from a seat in [`Game::active_seats`] while nothing is pending.
/// 3. [`Game::reveals`] validates the action's shape and names the cards it puts face up; the
///    runtime reveals them publicly, then calls [`Game::apply`] (and resolves its requests).
///
/// If `apply` returns an error the runtime restores the state from before the call, so engines
/// may mutate as they go. Engines must be deterministic: no clocks, no randomness except through
/// [`Ctx::random`], no `HashMap` iteration, and no branching on anything but their own state
/// and [`PublicKnowledge`].
pub trait Game: Clone + Debug + Serialize + DeserializeOwned {
    /// Stable identifier, used in room manifests and the signed log.
    const ID: &'static str;
    /// Smallest and largest table this game supports.
    const SEATS: (u8, u8);

    type Config: Clone + Debug + Default + Serialize + DeserializeOwned;
    type Action: Clone + Debug + PartialEq + Serialize + DeserializeOwned;
    type PublicView: Serialize;
    type PrivateView: Serialize;
    type Outcome: Clone + Debug + PartialEq + Serialize;

    /// Initial contents of every slot, face up: slot `i` holds `deck(cfg, seats)[i]`. The table
    /// size may change the components (a larger set for more players).
    fn deck(cfg: &Self::Config, seats: u8) -> Vec<CardId>;

    /// Most random draws ([`Ctx::random`]) one game can make. Each seat commits to a hash chain
    /// this long when it joins; a game that draws more is halted. Cheap to overestimate (a few
    /// thousand is fine), so games with unbounded dice should pick a generous ceiling.
    fn random_draws(_cfg: &Self::Config, _seats: u8) -> usize {
        0
    }

    fn setup(cfg: &Self::Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self>;

    /// Seats that may act now. Empty while requests are pending or once the game is over.
    fn active_seats(&self) -> SeatSet;

    /// Seats the table is waiting on: the ones a stall vote may name and the UI shows as
    /// "waiting for". Usually [`Game::active_seats`]; a free-for-all phase (everyone may trade,
    /// but only seats that haven't said "done" hold it up) narrows it.
    fn waiting(&self) -> SeatSet {
        self.active_seats()
    }

    /// True if [`Game::bot`] plays this game. Otherwise callers pick a random legal move.
    const HAS_BOT: bool = false;

    /// A bot's move for this seat, from what it knows; `None` to wait. Must only return actions
    /// the seat may take now. Used for practice tables and seats handed over to a bot.
    fn bot(&self, _sk: &SeatKnowledge) -> Option<Self::Action> {
        None
    }

    /// True while the active seats choose simultaneously and must not see each other's choices
    /// first (sealed bids, simultaneous picks). The runtime then has every active seat commit to
    /// its action before any is revealed, and applies the opened actions in seat order. Only the
    /// last of them should make requests: a shuffle or reveal in between invalidates the shares
    /// the later actions were opened with.
    fn sealed(&self) -> bool {
        false
    }

    /// Validates everything checkable without the cards' faces and returns the cards this
    /// action plays face up (revealed publicly before [`Game::apply`]).
    fn reveals(
        &self,
        seat: Seat,
        action: &Self::Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>>;

    fn apply(
        &mut self,
        seat: Seat,
        action: &Self::Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()>;

    /// Called once per fulfilled batch of requests, results in request order.
    fn resolve(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()>;

    fn public_view(&self, pk: &PublicKnowledge) -> Self::PublicView;

    fn private_view(&self, sk: &SeatKnowledge) -> Self::PrivateView;

    /// Actions this seat may take according to what it knows. A UI and bot aid: honest clients
    /// only offer these, but validity is decided by `reveals`/`apply`.
    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Self::Action>;

    fn outcome(&self) -> Option<&Self::Outcome>;

    /// Achievement ids (`<game>.<name>`) this seat earned, once [`Game::outcome`] is set. Judged
    /// from the engine's own state, which every replica shares, so every seat reports the same
    /// list for everyone. Empty while the game is running.
    fn achievements(&self, _seat: Seat) -> Vec<&'static str> {
        Vec::new()
    }
}
