//! The per-peer table runtime.
//!
//! Every peer feeds the same host-ordered log into its [`Table`] with [`Table::receive`], and
//! sends whatever [`Table::poll`] says it owes. Everything derived from the log (seats' keys,
//! ciphertexts, public shares, the game state, the current stage) is identical on every honest
//! peer; only the seat's own secrets and private knowledge differ.
//!
//! An engine request becomes a round:
//! - **Shuffle**: seats permute and re-randomize the cards one after another, in seat order.
//!   Each step carries a shuffle proof that every peer checks on arrival; a bad one ends the
//!   table at once with that seat named as the cheater.
//! - **Reveal**: every seat that owes a decryption share posts it with a DLEQ proof. Shares are
//!   public: for a card revealed to seat p, everyone sees the other seats' shares, but without
//!   p's own share (`x_p·c1`) they're useless.
//! - **Random**: every seat reveals the next link of its hash chain.
//! - **Match**: the holder of each card says whether it shows a given face, with a DLEQ proof
//!   (it does: the card becomes public) or an inequality proof (it doesn't: nothing else leaks).
//!
//! - **Rekey**: before a privately held card is revealed to another seat (a Hearts pass), its
//!   holder re-randomizes it with a proof, so the shares already public for it are useless.
//!
//! An action may only show cards dealt to its author. It carries the author's shares for them,
//! so a card dealt to you can be played in one message. In a sealed phase ([`Game::sealed`])
//! every active seat first commits to its action; the actions are opened once all are in.

use crate::PROTOCOL_VERSION;
use crate::badge::{self, Claims, MAX_TOKEN_BYTES};

/// Most skin ids a `Join`'s look may name.
pub const MAX_LOOK: usize = 8;
/// Longest skin id in a look.
pub const MAX_LOOK_ID: usize = 64;

/// A look is at most [`MAX_LOOK`] ids, each 1–[`MAX_LOOK_ID`] of `a-z`, `0-9` and `-`.
fn valid_look(look: &[String]) -> bool {
    look.len() <= MAX_LOOK
        && look.iter().all(|id| {
            (1..=MAX_LOOK_ID).contains(&id.len())
                && id.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        })
}
use crate::wire::{
    Answer, Body, Digest, Envelope, ProofVerdict, Rekeyed, RoomId, Share, Signed, extend, genesis,
};
use agora_core::{
    Audience, CardId, CardRef, Ctx, ENGINE_VERSION, Game, Knowledge, PublicKnowledge, Request,
    Resolved, RuleError, Seat, SeatKnowledge, SeatSet,
};
use agora_crypto::beacon::{self, HashChain};
use agora_crypto::cards::CardCodec;
use agora_crypto::elgamal::{Ciphertext, CiphertextBytes, joint_key};
use agora_crypto::proofs::{prove_dleq, prove_key, prove_neq, verify_dleq, verify_key, verify_neq};
use agora_crypto::shuffle::{self, JointKey, ShuffleProof};
use agora_crypto::sign::{Keypair, PublicKeyBytes};
use agora_crypto::{Entropy, PointBytes, SeededEntropy};
use curve25519_dalek::{RistrettoPoint, Scalar};
use std::collections::{BTreeMap, BTreeSet, VecDeque};

/// Largest signed message a peer accepts (a shuffle of a few hundred cards fits easily).
pub const MAX_MESSAGE_BYTES: usize = 1 << 20;
/// Largest action payload (JSON) and sealed commitment.
const MAX_ACTION_BYTES: usize = 64 * 1024;
/// Longest abort reason.
const MAX_REASON_CHARS: usize = 200;

/// Why a seat voted off the table can't act until it hands over.
const REMOVED: &str = "this seat was voted off the table; it can only hand over to a bot";

pub struct TableConfig<G: Game> {
    pub room: RoomId,
    pub seats: u8,
    pub game: G::Config,
}

impl<G: Game> Clone for TableConfig<G> {
    fn clone(&self) -> Self {
        Self { room: self.room, seats: self.seats, game: self.game.clone() }
    }
}

/// A seat's long-term secrets for one table (signing key, ElGamal key, randomness chain), all
/// derived from one seed. Store the seed and a reloaded client can resume its seat by replaying
/// the log with [`Table::resume`].
#[derive(Clone)]
pub struct Secrets([u8; 32]);

impl Secrets {
    pub fn generate(e: &mut (impl Entropy + ?Sized)) -> Self {
        Self(e.bytes32())
    }

    pub fn from_seed(seed: [u8; 32]) -> Self {
        Self(seed)
    }

    pub fn seed(&self) -> [u8; 32] {
        self.0
    }

    fn stream(&self, label: &str) -> SeededEntropy {
        SeededEntropy::from_secret(&self.0, label)
    }

    /// The seat signing key this seed makes: what an entitlement token is issued for.
    pub fn signing_key(&self) -> PublicKeyBytes {
        self.signer().public()
    }

    fn signer(&self) -> Keypair {
        Keypair::from_seed(self.stream("signing").bytes32())
    }

    fn elgamal(&self) -> Scalar {
        self.stream("elgamal").scalar()
    }

    fn chain(&self, draws: usize) -> HashChain {
        HashChain::new(draws, &mut self.stream("beacon"))
    }

    fn seal_key(&self) -> [u8; 32] {
        self.stream("seal").bytes32()
    }
}

impl std::fmt::Debug for Secrets {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("Secrets(..)")
    }
}

/// How a table ended.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Verdict {
    Clean,
    /// The seat caught cheating (a proof that failed, a bad commitment).
    Cheated(Seat),
    /// These seats forfeit: one quit, or the others voted that they held up the table.
    Abandoned(SeatSet),
    /// The others voted to end the game but weren't a majority of the people still playing:
    /// it ends without a winner and nobody forfeits.
    NoContest,
}

/// The leading vote to end the game because some seats hold up the table.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct StallVote {
    /// Who the vote is about.
    pub seats: SeatSet,
    /// Who has voted for exactly these seats.
    pub voted: SeatSet,
    /// Everyone who must vote for the game to end.
    pub needed: SeatSet,
}

/// The leading vote to remove a player from the table.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct KickVote {
    /// Who the vote is about.
    pub seat: Seat,
    /// Who has voted to remove that seat.
    pub voted: SeatSet,
    /// Everyone who must vote for the seat to be removed.
    pub needed: SeatSet,
}

/// What the table is waiting for, coarsely.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Activity {
    Joining,
    Shuffling,
    Revealing,
    Drawing,
    /// Waiting for a player's move.
    Playing,
    Done,
    Halted,
}

/// What happened to one log entry.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Received {
    /// Taken into the log. An action that shows cards is applied only once they are open, so
    /// the engine may still refuse it then: that lands in [`Table::rejections`], not here.
    Accepted,
    /// Authentic, but invalid now (out of turn, bad proof, illegal move). It still counts in the
    /// author's message chain.
    Rejected(String),
    /// Not authentic: bad signature, replayed, out of sequence, or unreadable. Ignored entirely.
    Dropped(String),
    /// The table can't continue (e.g. the host showed peers different logs).
    Halted(String),
}

#[derive(Clone, Debug, PartialEq)]
pub enum Stage<A> {
    /// Waiting for every seat's keys.
    Joining,
    Batch(Batch<A>),
    /// Waiting for an action from an active seat.
    Idle,
    /// The game ended (`reason` is None), was aborted, or caught a cheater.
    Done {
        reason: Option<String>,
        verdict: Verdict,
    },
    Halted(String),
}

#[derive(Clone, Debug, PartialEq)]
pub struct Batch<A> {
    requests: Vec<Request>,
    idx: usize,
    results: Vec<Resolved>,
    work: Option<Work>,
    then: Then<A>,
}

#[derive(Clone, Debug, PartialEq)]
enum Then<A> {
    Resolve,
    Apply { seat: Seat, action: A },
}

#[derive(Clone, Debug, PartialEq)]
enum Work {
    Shuffle {
        stage: u64,
        cards: Vec<CardRef>,
        next: Seat,
        deck: Vec<Ciphertext>,
    },
    Reveal {
        stage: u64,
        reveals: Vec<(Vec<CardRef>, Audience)>,
        owed: BTreeMap<Seat, BTreeSet<CardRef>>,
    },
    Random {
        stage: u64,
        bound: u32,
        count: u32,
        reveals: BTreeMap<Seat, [u8; 32]>,
    },
    /// Holders answering whether their cards show `face`.
    Match {
        stage: u64,
        cards: Vec<CardRef>,
        face: CardId,
        owed: BTreeMap<Seat, BTreeSet<CardRef>>,
        hits: BTreeMap<CardRef, bool>,
    },
    /// Holders re-randomizing cards about to be shown to another seat.
    Rekey {
        stage: u64,
        owed: BTreeMap<Seat, BTreeSet<CardRef>>,
    },
}

/// One sealed phase: who must commit, the commitments, and the actions opened so far.
#[derive(Clone, Debug, Default)]
struct SealedRound {
    seats: SeatSet,
    commits: BTreeMap<Seat, Digest>,
    /// Each commitment's sealed bytes and message seq, so a seat handed over before opening
    /// can be opened by everyone from its published seed.
    sealed: BTreeMap<Seat, (u64, Vec<u8>)>,
    opened: BTreeMap<Seat, Opened>,
}

impl SealedRound {
    fn committing(&self) -> bool {
        self.commits.len() < self.seats.len()
    }
}

#[derive(Clone, Debug)]
struct Opened {
    action: Vec<u8>,
    shares: Vec<Share>,
}

/// Our own committed action, kept until it is opened.
#[derive(Clone, Debug)]
struct MySeal {
    action: Vec<u8>,
    salt: [u8; 32],
    opened: bool,
}

/// Why a message can't be the next log entry.
enum Unfit {
    /// Not authentic or out of order: ignored.
    Drop(String),
    /// The author saw a different log: the host equivocated.
    Fork(String),
}

#[derive(Clone, Debug)]
struct SeatState {
    signing: Option<PublicKeyBytes>,
    elgamal: Option<RistrettoPoint>,
    beacon_prev: [u8; 32],
    next_seq: u64,
    last: Digest,
    /// Set once the seat's player left and published its seed: every replica plays it from
    /// then on, and nothing it signs is accepted any more.
    handed: Option<Handed>,
    /// What the seat's account owns, as it showed in its `Join` (unverified).
    badge: Option<String>,
    /// The skins the seat asked to show in its `Join` (unchecked: the UI resolves ownership).
    look: Vec<String>,
    /// The others voted this seat's player off the table ([`Body::Kick`]).
    kicked: bool,
}

/// A seat handed over to a bot. Its seed is public, so every replica derives the same secrets
/// and plays the seat identically: its shares, beacon links and match answers are computed, its
/// shuffle turn is skipped, and its moves come from [`Game::bot`] (or a legal action picked from
/// the log digest). Nobody signs for it: a seed anyone knows can't vouch for anything.
#[derive(Clone, Debug)]
struct Handed {
    x: Scalar,
    chain: HashChain,
    seal_key: [u8; 32],
    /// What the seat knows, as its own replica would.
    known: Knowledge,
}

/// Most moves handed-over seats may make after one log entry; more means a bot that never
/// stops, and the table halts rather than spin.
const MAX_BOT_MOVES: usize = 10_000;

#[derive(Clone, Debug)]
struct Slot {
    ct: Ciphertext,
    shares: BTreeMap<Seat, RistrettoPoint>,
}

/// Ways a seat can misbehave, for adversarial tests.
#[cfg(feature = "adversary")]
#[derive(Default)]
pub struct Cheats {
    /// Rewrites this seat's shuffle output after it was proved, before it is sent (e.g. to
    /// substitute a card).
    #[allow(clippy::type_complexity)]
    pub shuffle: Option<Box<dyn FnMut(&mut Vec<Ciphertext>, &RistrettoPoint, &CardCodec)>>,
    /// Sends decryption shares that don't match their proofs.
    pub corrupt_shares: bool,
    /// Lets `act` show cards that weren't dealt to this seat.
    pub show_any_card: bool,
    /// "Re-randomizes" with r = 0, so the old public shares would still open the card.
    pub lazy_rekey: bool,
    /// Opens a sealed action with different bytes than were committed to.
    pub switch_sealed: bool,
    /// Commits with a sealed copy that doesn't open to the committed action.
    pub garble_seal: bool,
    /// Answers match rounds the other way round ("no grain here").
    pub lie_matches: bool,
    /// Commits to a sealed action without checking that the rules allow it.
    pub commit_anything: bool,
}

pub struct Table<G: Game> {
    #[cfg(feature = "adversary")]
    pub cheats: Cheats,
    cfg: TableConfig<G>,
    me: Seat,
    codec: CardCodec,
    entropy: Box<dyn Entropy>,

    // Secrets.
    secrets: Secrets,
    seal_key: [u8; 32],
    signer: Keypair,
    x: Scalar,
    chain: HashChain,

    // Our outgoing chain.
    my_seq: u64,
    my_prev: Digest,
    sent: BTreeSet<u64>,
    sent_join: bool,
    /// Goes into our `Join`.
    my_badge: Option<String>,
    /// Goes into our `Join`.
    my_look: Vec<String>,
    alarm: Option<String>,
    sent_alarm: bool,
    my_seal: Option<MySeal>,

    // Derived from the log, identical on every honest peer.
    seats: Vec<SeatState>,
    joint: Option<JointKey>,
    digests: Vec<Digest>,
    slots: Vec<Slot>,
    game: Option<G>,
    public: PublicKnowledge,
    private: SeatKnowledge,
    stage: Stage<G::Action>,
    next_stage: u64,
    /// Random draws started (each uses one link of every seat's chain).
    draws: usize,
    sealed: Option<SealedRound>,
    /// Opened sealed actions waiting to be applied, in seat order.
    queue: VecDeque<(Seat, Opened)>,
    /// The game and what everyone knew when the queued actions were committed to: what they are
    /// judged by, whatever the others' actions did meanwhile.
    committed_to: Option<(G, PublicKnowledge)>,
    /// Each seat's current vote that some seats are holding up the table.
    stall_votes: Vec<Option<SeatSet>>,
    /// Each seat's current vote to remove a player.
    kick_votes: Vec<Option<Seat>>,
    rejections: Vec<(Seat, String)>,
}

/// Everything peers must agree on before the first message. A host that gave peers different
/// configs (or a peer on another protocol or engine version) shows up as a log fork.
fn table_digest<G: Game>(cfg: &TableConfig<G>) -> Digest {
    let mut h = blake3::Hasher::new_derive_key("agora/table/v1");
    let game_cfg = serde_json::to_vec(&cfg.game).expect("config encodes");
    h.update(&PROTOCOL_VERSION.to_le_bytes());
    for part in [ENGINE_VERSION.as_bytes(), G::ID.as_bytes(), &cfg.room, &game_cfg] {
        h.update(&(part.len() as u64).to_le_bytes());
        h.update(part);
    }
    h.update(&[cfg.seats]);
    h.update(&(G::random_draws(&cfg.game, cfg.seats) as u64).to_le_bytes());
    *h.finalize().as_bytes()
}

/// Room-bound context for a seat's key proof.
fn key_context(room: &RoomId, seat: Seat) -> Vec<u8> {
    let mut c = room.to_vec();
    c.extend_from_slice(b"/key/");
    c.push(seat);
    c
}

/// What a proof about one card is bound to: the table, its purpose, the card and the exact
/// ciphertext (so it can't be reused after a shuffle or rekey), plus anything else it is about.
fn card_context(
    room: &RoomId,
    tag: &[u8],
    card: CardRef,
    ct: &Ciphertext,
    extra: &[u8],
) -> Vec<u8> {
    let enc = ct.encode();
    [room.as_slice(), tag, &card.0.to_le_bytes(), extra, &enc.c1.0, &enc.c2.0].concat()
}

/// A share is bound to the ciphertext it decrypts.
fn share_context(room: &RoomId, card: CardRef, ct: &Ciphertext) -> Vec<u8> {
    card_context(room, b"/share/", card, ct, &[])
}

/// A rekey proof is bound to the ciphertext it replaces.
fn rekey_context(room: &RoomId, card: CardRef, ct: &Ciphertext) -> Vec<u8> {
    card_context(room, b"/rekey/", card, ct, &[])
}

/// A match answer is also bound to the face it was asked about.
fn match_context(room: &RoomId, card: CardRef, ct: &Ciphertext, face: CardId) -> Vec<u8> {
    card_context(room, b"/match/", card, ct, &face.0.to_le_bytes())
}

/// What a sealed commitment hashes.
fn commit_digest(room: &RoomId, seat: Seat, salt: &[u8; 32], action: &[u8]) -> Digest {
    let mut h = blake3::Hasher::new_derive_key("agora/commit/v1");
    h.update(room);
    h.update(&[seat]);
    h.update(salt);
    h.update(action);
    *h.finalize().as_bytes()
}

/// Encrypts (or decrypts) a sealed action to its author: a keystream from the seat's own secret
/// and the message's sequence number, so it is never reused.
fn seal_stream(key: &[u8; 32], seq: u64, data: &mut [u8]) {
    let mut h = blake3::Hasher::new_keyed(key);
    h.update(b"agora/seal/v1");
    h.update(&seq.to_le_bytes());
    let mut ks = vec![0u8; data.len()];
    h.finalize_xof().fill(&mut ks);
    for (d, k) in data.iter_mut().zip(ks) {
        *d ^= k;
    }
}

/// Checks a handover's seed really is that seat's secret.
fn seed_matches(
    seed: &[u8; 32],
    signing: Option<PublicKeyBytes>,
    elgamal: Option<RistrettoPoint>,
) -> bool {
    let s = Secrets::from_seed(*seed);
    signing == Some(s.signer().public()) && elgamal == Some(RistrettoPoint::mul_base(&s.elgamal()))
}

/// What a note signature covers: a domain no log envelope can start with, the table and the
/// signer's seat.
fn note_bytes(room: &RoomId, seat: Seat, note: &[u8]) -> Vec<u8> {
    let mut c = b"agora/mesh-note/v1\0".to_vec();
    c.extend_from_slice(room);
    c.push(seat);
    c.extend_from_slice(note);
    c
}

fn shuffle_context(room: &RoomId, stage: u64, seat: Seat) -> Vec<u8> {
    let mut c = room.to_vec();
    c.extend_from_slice(b"/shuffle/");
    c.extend_from_slice(&stage.to_le_bytes());
    c.push(seat);
    c
}

impl<G: Game> Table<G> {
    /// A new seat with fresh secrets drawn from `entropy`.
    pub fn new(cfg: TableConfig<G>, me: Seat, mut entropy: Box<dyn Entropy>) -> Self {
        let secrets = Secrets::generate(&mut *entropy);
        Self::resume(cfg, me, &secrets, entropy)
    }

    /// A seat with known secrets: a fresh one, or one coming back after a reload. To resume,
    /// [`Table::receive`] the whole log and [`Table::restore_outbox`] the messages that were sent
    /// but not yet logged *before* the first [`Table::poll`], so nothing is signed twice.
    /// `entropy` is only used for proof randomness.
    pub fn resume(
        cfg: TableConfig<G>,
        me: Seat,
        secrets: &Secrets,
        entropy: Box<dyn Entropy>,
    ) -> Self {
        let deck = G::deck(&cfg.game, cfg.seats);
        let codec = CardCodec::new(G::ID, deck.iter().map(|c| c.0));
        let slots = deck
            .iter()
            .map(|id| Slot {
                ct: Ciphertext::open(codec.point(id.0).unwrap_or_default()),
                shares: BTreeMap::new(),
            })
            .collect();
        let signer = secrets.signer();
        let x = secrets.elgamal();
        let chain = secrets.chain(G::random_draws(&cfg.game, cfg.seats));
        let seal_key = secrets.seal_key();
        let n_seats = cfg.seats as usize;
        let seat_state = SeatState {
            signing: None,
            elgamal: None,
            beacon_prev: [0; 32],
            next_seq: 0,
            last: [0; 32],
            handed: None,
            badge: None,
            look: Vec::new(),
            kicked: false,
        };
        Self {
            #[cfg(feature = "adversary")]
            cheats: Cheats::default(),
            seats: vec![seat_state; cfg.seats as usize],
            digests: vec![genesis(&table_digest(&cfg))],
            public: PublicKnowledge(Knowledge::from_faces(&deck)),
            private: SeatKnowledge { seat: me, known: Knowledge::from_faces(&deck) },
            cfg,
            me,
            codec,
            entropy,
            secrets: secrets.clone(),
            seal_key,
            signer,
            x,
            chain,
            my_seq: 0,
            my_prev: [0; 32],
            sent: BTreeSet::new(),
            sent_join: false,
            my_badge: None,
            my_look: Vec::new(),
            alarm: None,
            sent_alarm: false,
            my_seal: None,
            joint: None,
            slots,
            game: None,
            stage: Stage::Joining,
            next_stage: 0,
            draws: 0,
            sealed: None,
            queue: VecDeque::new(),
            committed_to: None,
            stall_votes: vec![None; n_seats],
            kick_votes: vec![None; n_seats],
            rejections: Vec::new(),
        }
    }

    // ---- accessors ------------------------------------------------------------------------

    pub fn me(&self) -> Seat {
        self.me
    }

    pub fn game(&self) -> Option<&G> {
        self.game.as_ref()
    }

    pub fn public(&self) -> &PublicKnowledge {
        &self.public
    }

    pub fn private(&self) -> &SeatKnowledge {
        &self.private
    }

    pub fn stage(&self) -> &Stage<G::Action> {
        &self.stage
    }

    pub fn log_len(&self) -> usize {
        self.digests.len() - 1
    }

    pub fn digest(&self) -> Digest {
        self.digests[self.digests.len() - 1]
    }

    /// The log digest after the first `len` entries (`len == 0`: the genesis digest). Peers
    /// compare these to agree on a common prefix when the host changes.
    pub fn digest_at(&self, len: usize) -> Option<Digest> {
        self.digests.get(len).copied()
    }

    /// What the table is doing right now, for status lines.
    pub fn activity(&self) -> Activity {
        match &self.stage {
            Stage::Joining => Activity::Joining,
            Stage::Idle => Activity::Playing,
            Stage::Batch(b) => match &b.work {
                Some(Work::Shuffle { .. }) => Activity::Shuffling,
                Some(Work::Reveal { .. } | Work::Rekey { .. } | Work::Match { .. }) => {
                    Activity::Revealing
                }
                Some(Work::Random { .. }) => Activity::Drawing,
                None => Activity::Playing,
            },
            Stage::Done { .. } => Activity::Done,
            Stage::Halted(_) => Activity::Halted,
        }
    }

    /// Authentic messages that were refused, with the reason (for UIs and tests).
    pub fn rejections(&self) -> &[(Seat, String)] {
        &self.rejections
    }

    /// The signing key each seat joined with (None until it has). UIs show a short fingerprint
    /// of these so players can confirm, out of band, that nobody else took their seat.
    pub fn seat_keys(&self) -> Vec<Option<PublicKeyBytes>> {
        self.seats.iter().map(|s| s.signing).collect()
    }

    /// The current ciphertext of a slot (tests).
    #[cfg(any(test, feature = "adversary"))]
    pub fn ciphertext(&self, card: CardRef) -> Option<Ciphertext> {
        self.slots.get(card.index()).map(|s| s.ct)
    }

    /// Public decryption shares posted for a slot's current ciphertext (tests).
    #[cfg(any(test, feature = "adversary"))]
    pub fn shares(&self, card: CardRef) -> Vec<(Seat, RistrettoPoint)> {
        self.slots
            .get(card.index())
            .map_or_else(Vec::new, |s| s.shares.iter().map(|(&seat, &d)| (seat, d)).collect())
    }

    #[cfg(any(test, feature = "adversary"))]
    pub fn codec(&self) -> &CardCodec {
        &self.codec
    }

    /// Seats the table is waiting on right now (for timeouts and "waiting for…" UI).
    pub fn waiting_on(&self) -> SeatSet {
        let mut waiting = self.waiting_on_game();
        if matches!(self.stage, Stage::Batch(_) | Stage::Idle) {
            // A removed player's seat holds the table until it is handed to a bot.
            for s in self.removed().iter() {
                waiting.insert(s);
            }
        }
        waiting
    }

    fn waiting_on_game(&self) -> SeatSet {
        let n = self.cfg.seats;
        match &self.stage {
            Stage::Joining => {
                (0..n).filter(|&s| self.seats[s as usize].signing.is_none()).collect()
            }
            Stage::Idle => {
                let active = self.game.as_ref().map_or(SeatSet::EMPTY, Game::waiting);
                match &self.sealed {
                    // Handed-over seats commit by themselves once the people have.
                    Some(r) if r.committing() => r
                        .seats
                        .iter()
                        .filter(|&s| {
                            !r.commits.contains_key(&s) && self.seats[s as usize].handed.is_none()
                        })
                        .collect(),
                    Some(r) => r.seats.iter().filter(|s| !r.opened.contains_key(s)).collect(),
                    None => active,
                }
            }
            Stage::Batch(b) => match &b.work {
                Some(Work::Shuffle { next, .. }) => SeatSet::one(*next),
                Some(
                    Work::Reveal { owed, .. } | Work::Rekey { owed, .. } | Work::Match { owed, .. },
                ) => owed.iter().filter(|(_, c)| !c.is_empty()).map(|(&s, _)| s).collect(),
                Some(Work::Random { reveals, .. }) => {
                    (0..n).filter(|s| !reveals.contains_key(s)).collect()
                }
                None => SeatSet::EMPTY,
            },
            Stage::Done { .. } | Stage::Halted(_) => SeatSet::EMPTY,
        }
    }

    /// True if this seat may choose an action now (its turn, and in a sealed phase not yet
    /// committed). UIs offer moves only then.
    pub fn can_act(&self) -> bool {
        if !matches!(self.stage, Stage::Idle) || !self.queue.is_empty() {
            return false;
        }
        let Some(game) = &self.game else { return false };
        let st = &self.seats[self.me as usize];
        if !game.active_seats().contains(self.me) || st.handed.is_some() || st.kicked {
            return false;
        }
        if game.sealed() {
            let committed = self.sealed.as_ref().is_some_and(|r| r.commits.contains_key(&self.me));
            let pending = self.my_seal.as_ref().is_some_and(|m| !m.opened);
            return !committed && !pending;
        }
        true
    }

    /// Seats whose players left and handed their seat to a bot.
    pub fn handed_over(&self) -> SeatSet {
        self.seats_where(|st| st.handed.is_some())
    }

    /// Seats whose players the others voted off the table (handed over to a bot or not).
    pub fn kicked(&self) -> SeatSet {
        self.seats_where(|st| st.kicked)
    }

    /// Seats voted off the table that haven't handed over yet: their actions are refused and
    /// the table waits on them.
    fn removed(&self) -> SeatSet {
        self.seats_where(|st| st.kicked && st.handed.is_none())
    }

    /// Signs a note outside the log (peer-to-peer handshakes) with this seat's key. Notes are
    /// bound to the table and can never be mistaken for a log message.
    pub fn sign_note(&self, note: &[u8]) -> agora_crypto::sign::SignatureBytes {
        self.signer.sign(&note_bytes(&self.cfg.room, self.me, note))
    }

    /// Checks a note signed by `seat` (false until that seat has joined).
    pub fn verify_note(
        &self,
        seat: Seat,
        note: &[u8],
        sig: &agora_crypto::sign::SignatureBytes,
    ) -> bool {
        let Some(key) = self.seats.get(seat as usize).and_then(|s| s.signing) else {
            return false;
        };
        agora_crypto::sign::verify(&key, &note_bytes(&self.cfg.room, seat, note), sig)
    }

    /// Shows what this seat's account owns in its `Join`: the server's `token` for this seat's
    /// signing key ([`Secrets::signing_key`]). Call before the first [`Table::poll`]; later calls
    /// (the `Join` is out) do nothing.
    pub fn set_badge(&mut self, token: String) {
        if !self.sent_join {
            self.my_badge = Some(token);
        }
    }

    /// The skins this seat asks to show, in its `Join`. Call before the first [`Table::poll`];
    /// later calls do nothing. A look over [`MAX_LOOK`] ids or with an odd id is sent empty.
    pub fn set_look(&mut self, look: Vec<String>) {
        if !self.sent_join {
            self.my_look = if valid_look(&look) { look } else { Vec::new() };
        }
    }

    /// Each seat's look as its `Join` gave it (empty before it joined). Cosmetic and unchecked:
    /// whether a seat may show a skin is the UI's call, from [`Table::badges`].
    pub fn looks(&self) -> Vec<Vec<String>> {
        self.seats.iter().map(|s| s.look.clone()).collect()
    }

    /// Each seat's verified badge claims (`None`: no badge, or one that doesn't check out).
    /// `keys` are the server's `(kid, key)` pairs.
    pub fn badges(&self, keys: &[(String, PublicKeyBytes)]) -> Vec<Option<Claims>> {
        self.seats
            .iter()
            .map(|s| badge::verify(s.badge.as_ref()?, keys, s.signing.as_ref()?))
            .collect()
    }

    /// The seats whose state satisfies `pred`.
    fn seats_where(&self, pred: impl Fn(&SeatState) -> bool) -> SeatSet {
        (0..self.cfg.seats).filter(|&s| pred(&self.seats[s as usize])).collect()
    }

    fn handed(&self) -> impl Iterator<Item = (Seat, &Handed)> {
        self.seats.iter().enumerate().filter_map(|(s, st)| Some((s as Seat, st.handed.as_ref()?)))
    }

    /// True if every seat but `seat` has posted its share for `card`: the card was dealt to
    /// `seat` privately (or is already public).
    fn dealt_to(&self, seat: Seat, card: CardRef) -> bool {
        self.slots.get(card.index()).is_some_and(|slot| {
            (0..self.cfg.seats).filter(|&s| s != seat).all(|s| slot.shares.contains_key(&s))
        })
    }

    // ---- outgoing ---------------------------------------------------------------------------

    fn seal(&mut self, body: Body) -> Signed {
        let env = Envelope {
            room: self.cfg.room,
            seat: self.me,
            seq: self.my_seq,
            prev: self.my_prev,
            seen: self.log_len() as u64,
            view: self.digest(),
            body,
        };
        let signed = Signed::seal(&env, &self.signer);
        self.my_seq += 1;
        self.my_prev = signed.hash();
        signed
    }

    /// Messages this seat owes the table now. Each is produced once; send them all to the host.
    pub fn poll(&mut self) -> Vec<Signed> {
        let mut out = Vec::new();
        if self.seats[self.me as usize].handed.is_some() {
            return out;
        }
        if !self.sent_join {
            self.sent_join = true;
            let ctx = key_context(&self.cfg.room, self.me);
            let body = Body::Join {
                signing: self.signer.public(),
                elgamal: PointBytes::encode(&RistrettoPoint::mul_base(&self.x)),
                key_proof: prove_key(&self.x, &ctx, &mut *self.entropy),
                beacon: self.chain.commitment(),
                badge: self.my_badge.take(),
                look: std::mem::take(&mut self.my_look),
            };
            out.push(self.seal(body));
        }
        if let (Some(reason), false, Stage::Batch(_) | Stage::Idle) =
            (&self.alarm, self.sent_alarm, &self.stage)
        {
            self.sent_alarm = true;
            let body = Body::Abort { reason: reason.clone() };
            out.push(self.seal(body));
        }
        let mut owed: Option<Body> = None;
        if let Stage::Batch(Batch { work: Some(work), .. }) = &self.stage {
            match work {
                Work::Shuffle { stage, next, deck, .. }
                    if *next == self.me && !self.sent.contains(stage) =>
                {
                    if let Some(joint) = &self.joint {
                        let ctx = shuffle_context(&self.cfg.room, *stage, self.me);
                        let (output, proof) =
                            shuffle::shuffle(deck, joint, &ctx, &mut *self.entropy);
                        #[cfg(feature = "adversary")]
                        let output = {
                            let mut output = output;
                            if let Some(cheat) = self.cheats.shuffle.as_mut() {
                                cheat(&mut output, joint.point(), &self.codec);
                            }
                            output
                        };
                        owed = Some(Body::Shuffle {
                            stage: *stage,
                            deck: output.iter().map(Ciphertext::encode).collect(),
                            proof,
                        });
                        self.sent.insert(*stage);
                    }
                }
                Work::Reveal { stage, owed: debts, .. } if !self.sent.contains(stage) => {
                    if let Some(cards) = debts.get(&self.me).filter(|c| !c.is_empty()) {
                        let cards: Vec<CardRef> = cards.iter().copied().collect();
                        let stage = *stage;
                        owed = Some(Body::Shares { stage, shares: self.my_shares(&cards) });
                        self.sent.insert(stage);
                    }
                }
                Work::Random { stage, reveals, .. }
                    if !reveals.contains_key(&self.me) && !self.sent.contains(stage) =>
                {
                    let stage = *stage;
                    self.sent.insert(stage);
                    // The table halts before a draw past the declared count, so this is there.
                    if let Some(reveal) = self.chain.reveal_next() {
                        owed = Some(Body::Beacon { stage, reveal });
                    }
                }
                Work::Match { stage, face, owed: debts, .. } if !self.sent.contains(stage) => {
                    if let Some(cards) = debts.get(&self.me).filter(|c| !c.is_empty()) {
                        let (stage, face) = (*stage, *face);
                        let cards: Vec<CardRef> = cards.iter().copied().collect();
                        let answers = self.my_answers(&cards, face);
                        owed = Some(Body::Match { stage, answers });
                        self.sent.insert(stage);
                    }
                }
                Work::Rekey { stage, owed: debts } if !self.sent.contains(stage) => {
                    if let (Some(cards), Some(joint)) =
                        (debts.get(&self.me).filter(|c| !c.is_empty()), &self.joint)
                    {
                        let stage = *stage;
                        let mut out = Vec::new();
                        for &card in cards {
                            let old = self.slots[card.index()].ct;
                            let r = self.entropy.scalar();
                            #[cfg(feature = "adversary")]
                            let r = if self.cheats.lazy_rekey { Scalar::ZERO } else { r };
                            let new = joint.rerandomize(&old, &r);
                            let ctx = rekey_context(&self.cfg.room, card, &old);
                            let (_, proof) =
                                prove_dleq(&r, joint.point(), &ctx, &mut *self.entropy);
                            out.push(Rekeyed { card, ct: new.encode(), proof });
                        }
                        owed = Some(Body::Rekey { stage, cards: out });
                        self.sent.insert(stage);
                    }
                }
                _ => {}
            }
        }
        if owed.is_none() {
            owed = self.open_my_seal();
        }
        if let Some(body) = owed {
            out.push(self.seal(body));
        }
        out
    }

    /// Opens our committed action once every seat in the sealed round has committed.
    fn open_my_seal(&mut self) -> Option<Body> {
        let round = self.sealed.as_ref()?;
        if round.committing() || !round.commits.contains_key(&self.me) {
            return None;
        }
        let seal = self.my_seal.as_ref().filter(|m| !m.opened)?.clone();
        // The shares for the cards it shows are made now: until every commitment is in, nothing
        // about the action may leak.
        let cards = serde_json::from_slice::<G::Action>(&seal.action)
            .ok()
            .and_then(|a| self.game.as_ref()?.reveals(self.me, &a, &self.public).ok())
            .unwrap_or_default();
        let mine: Vec<CardRef> = cards
            .into_iter()
            .filter(|c| self.slots.get(c.index()).is_some_and(|s| !s.shares.contains_key(&self.me)))
            .collect();
        let shares = self.my_shares(&mine);
        if let Some(m) = self.my_seal.as_mut() {
            m.opened = true;
        }
        #[cfg(feature = "adversary")]
        let seal = {
            let mut seal = seal;
            if self.cheats.switch_sealed {
                seal.action.push(b' ');
            }
            seal
        };
        Some(Body::Action { action: seal.action, shares, salt: Some(seal.salt) })
    }

    fn my_shares(&mut self, cards: &[CardRef]) -> Vec<Share> {
        cards
            .iter()
            .map(|&card| {
                let ct = self.slots[card.index()].ct;
                let ctx = share_context(&self.cfg.room, card, &ct);
                let (d, proof) = prove_dleq(&self.x, &ct.c1, &ctx, &mut *self.entropy);
                #[cfg(feature = "adversary")]
                let d = if self.cheats.corrupt_shares {
                    d + RistrettoPoint::mul_base(&Scalar::ONE)
                } else {
                    d
                };
                Share { card, share: PointBytes::encode(&d), proof }
            })
            .collect()
    }

    /// `Q = c2 − (every other seat's share) − P`: equal to our share `x·c1` iff the card is `P`.
    fn match_target(&self, card: CardRef, holder: Seat, face: CardId) -> Option<RistrettoPoint> {
        let slot = &self.slots[card.index()];
        let p = self.codec.point(face.0)?;
        let others = slot.shares.iter().filter(|(s, _)| **s != holder).map(|(_, d)| d);
        Some(slot.ct.combine(others) - p)
    }

    fn my_answers(&mut self, cards: &[CardRef], face: CardId) -> Vec<Answer> {
        let mut out = Vec::new();
        for &card in cards {
            let ct = self.slots[card.index()].ct;
            let ctx = match_context(&self.cfg.room, card, &ct, face);
            let Some(q) = self.match_target(card, self.me, face) else { continue };
            #[allow(unused_mut)]
            let mut hit = q == self.x * ct.c1;
            #[cfg(feature = "adversary")]
            if self.cheats.lie_matches {
                hit = !hit;
            }
            let verdict = if hit {
                ProofVerdict::Hit(prove_dleq(&self.x, &ct.c1, &ctx, &mut *self.entropy).1)
            } else {
                // Only a lying seat (adversary tests) gets None here; send a proof that fails.
                let q2 = q + RistrettoPoint::mul_base(&Scalar::ONE);
                match prove_neq(&self.x, &ct.c1, &q, &ctx, &mut *self.entropy) {
                    Some(p) => ProofVerdict::Miss(p),
                    None => match prove_neq(&self.x, &ct.c1, &q2, &ctx, &mut *self.entropy) {
                        Some(p) => ProofVerdict::Miss(p),
                        None => continue,
                    },
                }
            };
            out.push(Answer { card, verdict });
        }
        out
    }

    /// Builds this seat's action message, including its shares for the cards it plays face up.
    /// In a sealed phase this is a commitment; the action itself goes out from [`Table::poll`]
    /// once every active seat has committed.
    pub fn act(&mut self, action: &G::Action) -> Result<Signed, RuleError> {
        if !matches!(self.stage, Stage::Idle) {
            return Err(RuleError::new("not_ready", "the table is busy"));
        }
        let game = self.game.as_ref().ok_or_else(|| RuleError::new("not_ready", "no game"))?;
        if !self.can_act() {
            return Err(RuleError::new("not_your_turn", "it isn't your turn"));
        }
        if game.sealed() {
            #[cfg(feature = "adversary")]
            let check = !self.cheats.commit_anything;
            #[cfg(not(feature = "adversary"))]
            let check = true;
            if check {
                // What the others will judge it by, with the faces only this seat knows yet.
                self.judge(self.me, action, (game, &self.public), &self.private.known)?;
            }
            let bytes =
                serde_json::to_vec(action).map_err(|e| RuleError::new("encode", e.to_string()))?;
            if bytes.len() > MAX_ACTION_BYTES - 32 {
                return Err(RuleError::new("too_large", "that action is too large"));
            }
            let salt = self.entropy.bytes32();
            let digest = commit_digest(&self.cfg.room, self.me, &salt, &bytes);
            let mut sealed = [salt.as_slice(), &bytes].concat();
            seal_stream(&self.seal_key, self.my_seq, &mut sealed);
            #[cfg(feature = "adversary")]
            if self.cheats.garble_seal {
                sealed[0] ^= 1;
            }
            self.my_seal = Some(MySeal { action: bytes, salt, opened: false });
            return Ok(self.seal(Body::Commit { digest, sealed }));
        }
        let cards = game.reveals(self.me, action, &self.public)?;
        #[cfg(feature = "adversary")]
        let check = !self.cheats.show_any_card;
        #[cfg(not(feature = "adversary"))]
        let check = true;
        if let Some(card) = cards.iter().find(|&&c| check && !self.dealt_to(self.me, c)) {
            return Err(RuleError::new(
                "not_dealt_to_you",
                format!("an action can only show cards dealt to you ({card:?} isn't)"),
            ));
        }
        let mine: Vec<CardRef> = cards
            .into_iter()
            .filter(|c| !self.slots[c.index()].shares.contains_key(&self.me))
            .collect();
        let shares = self.my_shares(&mine);
        let bytes =
            serde_json::to_vec(action).map_err(|e| RuleError::new("encode", e.to_string()))?;
        Ok(self.seal(Body::Action { action: bytes, shares, salt: None }))
    }

    /// Quits the game, which ends it for everyone; this seat forfeits.
    pub fn abort(&mut self, reason: &str) -> Signed {
        self.sent_alarm = true;
        let reason: String = reason.chars().take(MAX_REASON_CHARS).collect();
        self.seal(Body::Abort { reason })
    }

    /// Votes that `seats` are holding up the table (see [`Body::Stall`]). Refused unless the
    /// table is waiting on all of them.
    pub fn stall(&mut self, seats: SeatSet) -> Result<Signed, RuleError> {
        self.stall_allowed(self.me, seats).map_err(|e| RuleError::new("stall", e))?;
        Ok(self.seal(Body::Stall { seats }))
    }

    /// Votes to remove `seat`'s player from the table (see [`Body::Kick`]).
    pub fn kick(&mut self, seat: Seat) -> Result<Signed, RuleError> {
        self.kick_allowed(self.me, seat).map_err(|e| RuleError::new("kick", e))?;
        Ok(self.seal(Body::Kick { seat }))
    }

    /// Leaves the table, publishing this seat's secrets so a bot can play it on. Everything the
    /// seat holds becomes readable by everyone.
    pub fn handover(&mut self) -> Signed {
        self.sent_alarm = true;
        let seed = self.secrets.seed();
        self.seal(Body::Handover { seed })
    }

    // ---- incoming ---------------------------------------------------------------------------

    /// Processes the next entry of the host-ordered log.
    pub fn receive(&mut self, signed: &Signed) -> Received {
        let result = self.receive_inner(signed);
        let next = extend(&self.digest(), signed);
        self.digests.push(next);
        if let Received::Rejected(reason) = &result
            && let Some(env) = signed.open()
        {
            self.rejections.push((env.seat, reason.clone()));
        }
        result
    }

    fn receive_inner(&mut self, signed: &Signed) -> Received {
        if let Stage::Halted(reason) = &self.stage {
            return Received::Halted(reason.clone());
        }
        let env = match self.authenticate(signed) {
            Ok(env) => env,
            Err(Unfit::Drop(reason)) => return Received::Dropped(reason),
            Err(Unfit::Fork(reason)) => return self.halt(reason),
        };
        let hash = signed.hash();
        let state = &mut self.seats[env.seat as usize];
        state.next_seq += 1;
        state.last = hash;
        if env.seat == self.me {
            self.note_own(&env, hash);
        }

        let result = self.process(env.seat, env.seq, env.body);
        self.autoplay();
        // Only a message every peer accepted shows its author is here.
        if result.is_ok() {
            self.clear_stall_votes(env.seat);
            self.settle_votes();
        }
        match result {
            Ok(()) => match &self.stage {
                Stage::Halted(reason) => Received::Halted(reason.clone()),
                _ => Received::Accepted,
            },
            Err(reason) => Received::Rejected(reason),
        }
    }

    /// Would [`Table::receive`] take this message as the next log entry? A sequencing host
    /// checks with this so it never logs what every peer would drop, or a message claiming a
    /// view of the log that would halt the table.
    pub fn check(&self, signed: &Signed) -> Result<(), String> {
        if let Stage::Halted(reason) = &self.stage {
            return Err(reason.clone());
        }
        match self.authenticate(signed) {
            Ok(_) => Ok(()),
            Err(Unfit::Drop(r) | Unfit::Fork(r)) => Err(r),
        }
    }

    /// Signature, per-seat ordering, a valid `Join` first, and the author's view of the log.
    fn authenticate(&self, signed: &Signed) -> Result<Envelope, Unfit> {
        let drop = |r: &str| Unfit::Drop(r.to_string());
        if signed.envelope.len() > MAX_MESSAGE_BYTES {
            return Err(drop("message too large"));
        }
        let env = signed.open().ok_or_else(|| drop("unreadable message"))?;
        if env.room != self.cfg.room {
            return Err(drop("wrong room"));
        }
        let seat = self.seats.get(env.seat as usize).ok_or_else(|| drop("no such seat"))?;
        if seat.handed.is_some() {
            // Its seed is public: anyone could sign as it now.
            return Err(drop("this seat was handed to a bot"));
        }

        // A seat's first message must be a valid Join, which is self-signed: until then there
        // is no identity to hold anything against, so a bad one is dropped rather than letting
        // it claim the seat.
        let key = match (&env.body, seat.signing) {
            (Body::Join { signing, .. }, None) => *signing,
            (_, Some(key)) => key,
            (_, None) => return Err(drop("seat hasn't joined")),
        };
        if !signed.verify(&key) {
            return Err(drop("bad signature"));
        }
        if env.seq != seat.next_seq || env.prev != seat.last {
            return Err(Unfit::Drop(format!(
                "out of sequence: seat {} message {} (expected {})",
                env.seat, env.seq, seat.next_seq
            )));
        }
        if seat.signing.is_none() {
            self.check_join(env.seat, &env.body).map_err(Unfit::Drop)?;
        }

        // The author's view of the log must be a prefix of ours.
        let here = self.log_len() as u64;
        if env.seen > here || self.digests[env.seen as usize] != env.view {
            return Err(Unfit::Fork(format!(
                "seat {} saw a different log at entry {} (equivocating host?)",
                env.seat, env.seen
            )));
        }
        Ok(env)
    }

    /// Catches our outgoing state up with a message of ours that this instance didn't seal (we
    /// are a resumed seat replaying the log or our unsent outbox).
    fn note_own(&mut self, env: &Envelope, hash: Digest) {
        if env.seq < self.my_seq {
            return;
        }
        self.my_seq = env.seq + 1;
        self.my_prev = hash;
        match &env.body {
            Body::Join { .. } => self.sent_join = true,
            Body::Shuffle { stage, .. }
            | Body::Shares { stage, .. }
            | Body::Match { stage, .. }
            | Body::Rekey { stage, .. } => {
                self.sent.insert(*stage);
            }
            Body::Beacon { stage, reveal } => {
                self.sent.insert(*stage);
                self.chain.skip_past(reveal);
            }
            Body::Abort { .. } | Body::Handover { .. } => self.sent_alarm = true,
            Body::Stall { .. } | Body::Kick { .. } => {}
            Body::Commit { sealed, .. } => {
                // Recover what we committed to, so a reloaded seat can still open it.
                let mut plain = sealed.clone();
                seal_stream(&self.seal_key, env.seq, &mut plain);
                if plain.len() >= 32 {
                    let (salt, action) = plain.split_at(32);
                    let salt: [u8; 32] = salt.try_into().unwrap_or([0; 32]);
                    self.my_seal = Some(MySeal { action: action.to_vec(), salt, opened: false });
                }
            }
            Body::Action { salt: Some(_), .. } => {
                if let Some(m) = self.my_seal.as_mut() {
                    m.opened = true;
                }
            }
            Body::Action { salt: None, .. } => {}
        }
    }

    /// Tells a resumed seat about messages it sent that aren't in the log yet, in order, so it
    /// carries on after them instead of signing different ones in their place. Messages already
    /// in the log are skipped. Returns how many continued our chain; resend those to the host.
    pub fn restore_outbox(&mut self, pending: &[Signed]) -> usize {
        let mut taken = 0;
        for signed in pending {
            let Some(env) = signed.open() else { break };
            if env.seat == self.me && env.seq < self.my_seq {
                continue; // Already in the log.
            }
            let ours = env.room == self.cfg.room
                && env.seat == self.me
                && env.seq == self.my_seq
                && env.prev == self.my_prev
                && signed.verify(&self.signer.public());
            if !ours {
                break;
            }
            self.note_own(&env, signed.hash());
            taken += 1;
        }
        taken
    }

    fn halt(&mut self, reason: String) -> Received {
        self.stage = Stage::Halted(reason.clone());
        Received::Halted(reason)
    }

    /// Validates a seat's first message.
    fn check_join(&self, author: Seat, body: &Body) -> Result<(), String> {
        let Body::Join { elgamal, key_proof, badge, look, .. } = body else {
            return Err("seat hasn't joined".into());
        };
        if badge.as_ref().is_some_and(|b| b.len() > MAX_TOKEN_BYTES) {
            return Err("badge too large".into());
        }
        if !valid_look(look) {
            return Err("look too large".into());
        }
        if !matches!(self.stage, Stage::Joining) {
            return Err("joining is over".into());
        }
        let x = elgamal.decode().ok_or("invalid key")?;
        if x == RistrettoPoint::default() {
            return Err("identity key".into());
        }
        if !verify_key(&x, &key_context(&self.cfg.room, author), key_proof) {
            return Err("bad key proof".into());
        }
        Ok(())
    }

    fn process(&mut self, author: Seat, seq: u64, body: Body) -> Result<(), String> {
        match body {
            Body::Join { signing, elgamal, beacon, badge, look, .. } => {
                if self.seats[author as usize].signing.is_some() {
                    return Err("already joined".into());
                }
                if author == self.me && signing != self.signer.public() {
                    self.stage = Stage::Halted(format!(
                        "another key took my seat ({author}): the host let someone else in"
                    ));
                    return Ok(());
                }
                let s = &mut self.seats[author as usize];
                s.signing = Some(signing);
                s.elgamal = elgamal.decode();
                s.beacon_prev = beacon;
                s.badge = badge;
                s.look = look;
                if self.seats.iter().all(|s| s.elgamal.is_some()) {
                    self.start_game();
                }
                Ok(())
            }
            Body::Shuffle { stage, deck, proof } => self.on_shuffle(author, stage, &deck, &proof),
            Body::Shares { stage, shares } => self.on_shares(author, stage, &shares),
            Body::Rekey { stage, cards } => self.on_rekey(author, stage, &cards),
            Body::Match { stage, answers } => self.on_match(author, stage, &answers),
            Body::Beacon { stage, reveal } => self.on_beacon(author, stage, reveal),
            Body::Commit { digest, sealed } => self.on_commit(author, seq, digest, sealed),
            Body::Action { action, shares, salt } => self.on_action(author, action, shares, salt),
            Body::Abort { reason } => self.on_abort(author, &reason),
            Body::Stall { seats } => self.on_stall(author, seats),
            Body::Handover { seed } => self.on_handover(author, &seed),
            Body::Kick { seat } => self.on_kick(author, seat),
        }
    }

    fn on_abort(&mut self, author: Seat, reason: &str) -> Result<(), String> {
        if self.removed().contains(author) {
            // Quitting would end the game for everyone; a removed seat hands over instead.
            return Err(REMOVED.into());
        }
        if reason.chars().count() > MAX_REASON_CHARS {
            return Err("reason too long".into());
        }
        match self.stage {
            Stage::Batch(_) | Stage::Idle => {}
            Stage::Joining => {
                self.stage = Stage::Halted(format!("seat {author} left: {reason}"));
                return Ok(());
            }
            _ => return Err("nothing to abort".into()),
        }
        self.end(
            Some(format!("seat {author}: {reason}")),
            Verdict::Abandoned(SeatSet::one(author)),
        );
        Ok(())
    }

    /// Seats still played by a person (not handed over to a bot, not voted off the table).
    fn people(&self) -> SeatSet {
        self.seats_where(|st| st.handed.is_none() && !st.kicked)
    }

    fn kick_allowed(&self, voter: Seat, seat: Seat) -> Result<(), String> {
        if !matches!(self.stage, Stage::Batch(_) | Stage::Idle) {
            return Err("no game in progress".into());
        }
        let people = self.people();
        if !people.contains(voter) {
            return Err("only a seat played by a person votes".into());
        }
        // With two people left, one could throw the other out alone (and then win the stall
        // vote alone): it takes two others agreeing. Two players end a stalled game by vote.
        if people.len() < 3 {
            return Err("removing a player takes at least two others".into());
        }
        if seat == voter {
            return Err("can't vote to remove yourself".into());
        }
        if !people.contains(seat) {
            return Err(format!("seat {seat} isn't played by a person"));
        }
        Ok(())
    }

    fn on_kick(&mut self, author: Seat, seat: Seat) -> Result<(), String> {
        self.kick_allowed(author, seat)?;
        self.kick_votes[author as usize] = Some(seat);
        Ok(())
    }

    /// Acts on any vote that is now complete. Runs after every accepted message: a vote can
    /// complete by someone voting, or by the voters still needed leaving (handing over, kicked).
    fn settle_votes(&mut self) {
        if !matches!(self.stage, Stage::Batch(_) | Stage::Idle) {
            return;
        }
        let people = self.people();
        if people.len() >= 3
            && let Some(seat) = (0..self.cfg.seats).find(|&s| {
                people.contains(s)
                    && people.iter().all(|v| v == s || self.kick_votes[v as usize] == Some(s))
            })
        {
            self.seats[seat as usize].kicked = true;
            // Votes about the removed seat are done; its own votes no longer count.
            for v in &mut self.kick_votes {
                if *v == Some(seat) {
                    *v = None;
                }
            }
            self.kick_votes[seat as usize] = None;
            self.stall_votes[seat as usize] = None;
        }
        let people = self.people();
        let complete = self.stall_votes.iter().flatten().copied().find(|&seats| {
            let voters: Vec<Seat> = people.iter().filter(|&v| !seats.contains(v)).collect();
            !voters.is_empty()
                && voters.iter().all(|&v| self.stall_votes[v as usize] == Some(seats))
        });
        if let Some(seats) = complete {
            let voters = people.iter().filter(|&v| !seats.contains(v)).count();
            let names: Vec<String> = seats.iter().map(|s| s.to_string()).collect();
            let reason =
                format!("the others voted to end the game: seat {} held it up", names.join(", "));
            let verdict = if voters * 2 > people.len() {
                Verdict::Abandoned(seats)
            } else {
                Verdict::NoContest
            };
            self.end(Some(reason), verdict);
        }
    }

    /// The vote to remove a player with the most voters, if anyone has voted. Votes from or
    /// about seats no longer played by a person don't count.
    pub fn kick_vote(&self) -> Option<KickVote> {
        let people = self.people();
        let mut best: Option<KickVote> = None;
        for seat in self.kick_votes.iter().flatten().copied() {
            if !people.contains(seat) {
                continue;
            }
            let voted: SeatSet =
                people.iter().filter(|&s| self.kick_votes[s as usize] == Some(seat)).collect();
            if best.is_none_or(|b| voted.len() > b.voted.len()) {
                let needed = people.iter().filter(|&s| s != seat).collect();
                best = Some(KickVote { seat, voted, needed });
            }
        }
        best
    }

    fn stall_allowed(&self, voter: Seat, seats: SeatSet) -> Result<(), String> {
        if !matches!(self.stage, Stage::Batch(_) | Stage::Idle) {
            return Err("no game in progress".into());
        }
        if !self.people().contains(voter) {
            return Err("a seat played by a bot doesn't vote".into());
        }
        let waiting = self.waiting_on();
        if seats.is_empty() || seats.contains(voter) || seats.iter().any(|s| !waiting.contains(s)) {
            return Err(format!("{seats:?} aren't all holding up the table"));
        }
        Ok(())
    }

    fn on_stall(&mut self, author: Seat, seats: SeatSet) -> Result<(), String> {
        self.stall_allowed(author, seats)?;
        self.stall_votes[author as usize] = Some(seats);
        Ok(())
    }

    /// The vote to end the game with the most voters, if anyone has voted. Only votes from
    /// seats still played by a person count.
    pub fn stall_vote(&self) -> Option<StallVote> {
        let people = self.people();
        let mut best: Option<StallVote> = None;
        for seats in self.stall_votes.iter().flatten() {
            let voted: SeatSet =
                people.iter().filter(|&s| self.stall_votes[s as usize] == Some(*seats)).collect();
            if voted.is_empty() {
                continue;
            }
            if best.is_none_or(|b| voted.len() > b.voted.len()) {
                let needed = people.iter().filter(|&s| !seats.contains(s)).collect();
                best = Some(StallVote { seats: *seats, voted, needed });
            }
        }
        best
    }

    /// Drops votes against `author` (it just showed it is here) and votes about seats the
    /// table no longer waits on.
    fn clear_stall_votes(&mut self, author: Seat) {
        let waiting = self.waiting_on();
        // A removed seat proves nothing by talking: only handing over frees the table.
        let here = !self.removed().contains(author);
        for v in &mut self.stall_votes {
            if v.is_some_and(|s| {
                (here && s.contains(author)) || s.iter().any(|x| !waiting.contains(x))
            }) {
                *v = None;
            }
        }
    }

    fn on_handover(&mut self, author: Seat, seed: &[u8; 32]) -> Result<(), String> {
        if !matches!(self.stage, Stage::Batch(_) | Stage::Idle) {
            return Err("no game in progress".into());
        }
        let st = &self.seats[author as usize];
        if st.handed.is_some() {
            return Err("already handed over".into());
        }
        if !seed_matches(seed, st.signing, st.elgamal) {
            return Err("that isn't this seat's secret".into());
        }
        let secrets = Secrets::from_seed(*seed);
        let x = secrets.elgamal();
        let mut chain = secrets.chain(G::random_draws(&self.cfg.game, self.cfg.seats));
        // Links it already revealed are spent.
        chain.skip_past(&st.beacon_prev);
        let mut known = self.public.0.clone();
        for i in 0..self.slots.len() {
            let card = CardRef(i as u16);
            if known.get(card).is_none()
                && let Some(id) = self.decrypt_as(card, author, &x)
            {
                known.learn(card, id);
            }
        }
        let seal_key = secrets.seal_key();
        self.seats[author as usize].handed = Some(Handed { x, chain, seal_key, known });
        // A bot doesn't vote.
        self.stall_votes[author as usize] = None;
        self.kick_votes[author as usize] = None;
        // Whatever it owes right now is filled in at once.
        self.pump();
        Ok(())
    }

    fn on_commit(
        &mut self,
        author: Seat,
        seq: u64,
        digest: Digest,
        sealed: Vec<u8>,
    ) -> Result<(), String> {
        if self.removed().contains(author) {
            return Err(REMOVED.into());
        }
        if sealed.len() > MAX_ACTION_BYTES {
            return Err("commitment too large".into());
        }
        let game = self.game.as_ref().ok_or("no game")?;
        if !matches!(self.stage, Stage::Idle) || !self.queue.is_empty() || !game.sealed() {
            return Err("nothing to commit to".into());
        }
        let active = game.active_seats();
        let round =
            self.sealed.get_or_insert_with(|| SealedRound { seats: active, ..Default::default() });
        if !round.committing() {
            return Err("commitments are closed".into());
        }
        if !round.seats.contains(author) || round.commits.contains_key(&author) {
            return Err("not expecting a commitment from this seat".into());
        }
        round.commits.insert(author, digest);
        round.sealed.insert(author, (seq, sealed));
        Ok(())
    }

    fn on_rekey(&mut self, author: Seat, stage: u64, cards: &[Rekeyed]) -> Result<(), String> {
        let Stage::Batch(Batch { work: Some(Work::Rekey { stage: s, owed }), .. }) = &self.stage
        else {
            return Err("no rekey in progress".into());
        };
        if *s != stage {
            return Err("stale rekey".into());
        }
        owes_exactly(owed, author, cards.iter().map(|c| c.card), "rekeyed cards")?;
        let joint = *self.joint.as_ref().ok_or("no joint key")?.point();
        let mut fresh = Vec::new();
        for r in cards {
            let old = self.slots[r.card.index()].ct;
            let new = r.ct.decode().ok_or("invalid ciphertext")?;
            let (d1, d2) = (new.c1 - old.c1, new.c2 - old.c2);
            // r = 0 would leave the old shares valid.
            if d1 == RistrettoPoint::default() {
                return Err(format!("{:?} wasn't re-randomized", r.card));
            }
            let ctx = rekey_context(&self.cfg.room, r.card, &old);
            if !verify_dleq(&d1, &joint, &d2, &ctx, &r.proof) {
                return Err(format!("bad rekey proof for {:?}", r.card));
            }
            fresh.push((r.card, new));
        }
        for (card, ct) in fresh {
            let slot = &mut self.slots[card.index()];
            slot.ct = ct;
            slot.shares.clear();
        }
        if let Stage::Batch(Batch { work: Some(Work::Rekey { owed, .. }), .. }) = &mut self.stage {
            owed.remove(&author);
        }
        self.pump();
        Ok(())
    }

    fn on_match(&mut self, author: Seat, stage: u64, answers: &[Answer]) -> Result<(), String> {
        let Stage::Batch(Batch { work: Some(Work::Match { stage: s, owed, face, .. }), .. }) =
            &self.stage
        else {
            return Err("no match in progress".into());
        };
        if *s != stage {
            return Err("stale match".into());
        }
        let face = *face;
        owes_exactly(owed, author, answers.iter().map(|a| a.card), "answers")?;
        let key = self.seats[author as usize].elgamal.ok_or("no key")?;
        let mut found = Vec::new();
        for a in answers {
            let ct = self.slots[a.card.index()].ct;
            let q = self.match_target(a.card, author, face).ok_or("not a card face")?;
            let ctx = match_context(&self.cfg.room, a.card, &ct, face);
            let ok = match &a.verdict {
                ProofVerdict::Hit(p) => verify_dleq(&key, &ct.c1, &q, &ctx, p),
                ProofVerdict::Miss(p) => verify_neq(&key, &ct.c1, &q, &ctx, p),
            };
            if !ok {
                return Err(format!("bad match proof for {:?}", a.card));
            }
            found.push((a.card, matches!(a.verdict, ProofVerdict::Hit(_)), q));
        }
        if let Stage::Batch(Batch { work: Some(Work::Match { owed, hits, .. }), .. }) =
            &mut self.stage
        {
            owed.remove(&author);
            for &(card, hit, _) in &found {
                hits.insert(card, hit);
            }
        }
        // A hit's proof is the holder's share for it: the card is now open to everyone.
        for (card, hit, q) in found {
            if hit {
                self.slots[card.index()].shares.insert(author, q);
            }
        }
        self.pump();
        Ok(())
    }

    fn start_game(&mut self) {
        let keys: Vec<RistrettoPoint> = self.seats.iter().filter_map(|s| s.elgamal).collect();
        self.joint = Some(JointKey::new(joint_key(&keys)));
        let mut ctx = Ctx::new();
        match G::setup(&self.cfg.game, self.cfg.seats, &mut ctx) {
            Ok(game) => {
                self.game = Some(game);
                self.next(ctx.take());
            }
            Err(e) => self.stage = Stage::Halted(format!("setup failed: {e}")),
        }
    }

    fn on_shuffle(
        &mut self,
        author: Seat,
        stage: u64,
        deck: &[CiphertextBytes],
        proof: &ShuffleProof,
    ) -> Result<(), String> {
        let Stage::Batch(Batch {
            work: Some(Work::Shuffle { stage: s, next, deck: cur, .. }), ..
        }) = &mut self.stage
        else {
            return Err("no shuffle in progress".into());
        };
        if *s != stage || *next != author {
            return Err("not this seat's shuffle".into());
        }
        let output: Option<Vec<Ciphertext>> = deck.iter().map(CiphertextBytes::decode).collect();
        let joint = self.joint.as_ref().ok_or("no joint key")?;
        let ctx = shuffle_context(&self.cfg.room, stage, author);
        let valid = output
            .as_ref()
            .is_some_and(|out| shuffle::verify(cur, out, proof, joint.point(), &ctx));
        let (Some(output), true) = (output, valid) else {
            let reason = format!("seat {author}'s shuffle is not a shuffle of the deck");
            self.end(Some(reason.clone()), Verdict::Cheated(author));
            return Err(reason);
        };
        *cur = output;
        *next += 1;
        self.pump();
        Ok(())
    }

    fn on_shares(&mut self, author: Seat, stage: u64, shares: &[Share]) -> Result<(), String> {
        let Stage::Batch(Batch { work: Some(Work::Reveal { stage: s, owed, .. }), .. }) =
            &self.stage
        else {
            return Err("no reveal in progress".into());
        };
        if *s != stage {
            return Err("stale reveal".into());
        }
        owes_exactly(owed, author, shares.iter().map(|s| s.card), "shares")?;
        let verified = self.verify_shares(author, shares)?;
        for (card, d) in verified {
            self.slots[card.index()].shares.insert(author, d);
        }
        if let Stage::Batch(Batch { work: Some(Work::Reveal { owed, .. }), .. }) = &mut self.stage {
            owed.remove(&author);
        }
        self.pump();
        Ok(())
    }

    fn verify_shares(
        &self,
        author: Seat,
        shares: &[Share],
    ) -> Result<Vec<(CardRef, RistrettoPoint)>, String> {
        let key = self.seats[author as usize].elgamal.ok_or("no key")?;
        shares
            .iter()
            .map(|s| {
                let slot = self.slots.get(s.card.index()).ok_or("no such card")?;
                let d = s.share.decode().ok_or("invalid share")?;
                let ctx = share_context(&self.cfg.room, s.card, &slot.ct);
                if verify_dleq(&key, &slot.ct.c1, &d, &ctx, &s.proof) {
                    Ok((s.card, d))
                } else {
                    Err(format!("bad share proof for {:?}", s.card))
                }
            })
            .collect()
    }

    fn on_beacon(&mut self, author: Seat, stage: u64, reveal: [u8; 32]) -> Result<(), String> {
        let prev = self.seats[author as usize].beacon_prev;
        let Stage::Batch(Batch { work: Some(Work::Random { stage: s, reveals, .. }), .. }) =
            &mut self.stage
        else {
            return Err("no random draw in progress".into());
        };
        if *s != stage || reveals.contains_key(&author) {
            return Err("not expecting this reveal".into());
        }
        if !beacon::verify(&prev, &reveal) {
            return Err("reveal doesn't match the seat's chain".into());
        }
        reveals.insert(author, reveal);
        self.seats[author as usize].beacon_prev = reveal;
        self.pump();
        Ok(())
    }

    fn on_action(
        &mut self,
        author: Seat,
        action: Vec<u8>,
        shares: Vec<Share>,
        salt: Option<[u8; 32]>,
    ) -> Result<(), String> {
        if action.len() > MAX_ACTION_BYTES {
            return Err("action too large".into());
        }
        if self.removed().contains(author) {
            return Err(REMOVED.into());
        }
        let sealed_phase = self.game.as_ref().is_some_and(Game::sealed);
        let Some(salt) = salt else {
            if sealed_phase {
                return Err("this phase is sealed: commit first".into());
            }
            return self.apply_action(author, &action, &shares);
        };
        // Opening a commitment.
        let room = self.cfg.room;
        let round = self.sealed.as_mut().ok_or("nothing was committed")?;
        if round.committing() {
            return Err("commitments aren't all in yet".into());
        }
        let digest = round.commits.get(&author).ok_or("this seat didn't commit")?;
        if round.opened.contains_key(&author) {
            return Err("already opened".into());
        }
        if commit_digest(&room, author, &salt, &action) != *digest {
            return Err("action doesn't match its commitment".into());
        }
        round.opened.insert(author, Opened { action, shares });
        self.finish_round();
        Ok(())
    }

    /// Applies a sealed round's actions once every commitment is opened.
    fn finish_round(&mut self) {
        if self
            .sealed
            .as_ref()
            .is_some_and(|r| !r.committing() && r.opened.len() == r.commits.len())
        {
            let round = self.sealed.take().unwrap_or_default();
            let Some(game) = self.game.clone() else { return };
            let refused = round
                .opened
                .iter()
                .find_map(|(&seat, o)| Some((seat, self.check_opening(seat, o, &game).err()?)));
            self.committed_to = Some((game, self.public.clone()));
            if let Some((seat, reason)) = refused {
                self.blame_opening(seat, reason);
                return;
            }
            self.queue.extend(round.opened);
            self.drain_queue();
        }
    }

    /// Everything about an opened action that can be told before any of the round is applied.
    /// A handed-over seat's move is worked out by every peer: nothing to hold against anyone.
    fn check_opening(&self, seat: Seat, opened: &Opened, game: &G) -> Result<(), String> {
        if self.seats[seat as usize].handed.is_some() {
            return Ok(());
        }
        let action: G::Action =
            serde_json::from_slice(&opened.action).map_err(|_| "unreadable action")?;
        let cards = game.reveals(seat, &action, &self.public).map_err(|e| e.to_string())?;
        if let Some(card) = cards.iter().find(|&&c| !self.dealt_to(seat, c)) {
            return Err(format!("{card:?} wasn't dealt to this seat"));
        }
        self.shares_for(seat, &cards, &opened.shares).map(|_| ())
    }

    /// Whether the rules allow `action` in the state `base`, if its cards show what `faces` says.
    fn judge(
        &self,
        seat: Seat,
        action: &G::Action,
        (game, public): (&G, &PublicKnowledge),
        faces: &Knowledge,
    ) -> Result<(), RuleError> {
        let cards = game.reveals(seat, action, public)?;
        let mut public = public.clone();
        for card in cards {
            if !self.dealt_to(seat, card) {
                return Err(RuleError::new(
                    "not_dealt_to_you",
                    format!("an action can only show cards dealt to you ({card:?} isn't)"),
                ));
            }
            if let Some(id) = faces.get(card) {
                public.0.learn(card, id);
            }
        }
        game.clone().apply(seat, action, &public, &mut Ctx::new())
    }

    /// An opened action that was never allowed ends the table: its author knows everyone else's
    /// by now, and choosing again is what sealing prevents. Honest clients can't commit to one
    /// ([`Table::act`] judges it the same way first).
    fn blame_opening(&mut self, seat: Seat, reason: String) {
        self.rejections.push((seat, reason.clone()));
        let reason = format!("seat {seat} committed to an action the rules refuse: {reason}");
        self.end(Some(reason), Verdict::Cheated(seat));
    }

    /// An opened action failed to apply. Its author is to blame only if it would have failed on
    /// its own too (a card that isn't what the action said); otherwise it is asked again.
    fn refuse_opening(&mut self, seat: Seat, action: &G::Action, reason: String) {
        let alone = self
            .committed_to
            .as_ref()
            .map(|(game, public)| self.judge(seat, action, (game, public), &self.public.0));
        match alone {
            Some(Err(e)) if self.seats[seat as usize].handed.is_none() => {
                self.blame_opening(seat, e.to_string());
            }
            _ => self.rejections.push((seat, reason)),
        }
    }

    /// Applies opened sealed actions one after another; continues after any requests they
    /// make have been fulfilled.
    fn drain_queue(&mut self) {
        while matches!(self.stage, Stage::Idle) {
            let Some((seat, opened)) = self.queue.pop_front() else {
                self.committed_to = None;
                return;
            };
            if let Err(reason) = self.apply_action(seat, &opened.action, &opened.shares) {
                self.rejections.push((seat, reason));
            }
        }
    }

    fn apply_action(&mut self, author: Seat, bytes: &[u8], shares: &[Share]) -> Result<(), String> {
        if !matches!(self.stage, Stage::Idle) {
            return Err("the table is busy".into());
        }
        let game = self.game.as_ref().ok_or("no game")?;
        if !game.active_seats().contains(author) {
            return Err("not this seat's turn".into());
        }
        let action: G::Action = serde_json::from_slice(bytes).map_err(|_| "unreadable action")?;
        let cards = game.reveals(author, &action, &self.public).map_err(|e| e.to_string())?;
        // Otherwise an action could make the other seats' clients reveal a card they hold.
        if let Some(card) = cards.iter().find(|&&c| !self.dealt_to(author, c)) {
            return Err(format!("{card:?} wasn't dealt to this seat"));
        }
        for (card, d) in self.shares_for(author, &cards, shares)? {
            self.slots[card.index()].shares.insert(author, d);
        }
        let requests = if cards.is_empty() {
            vec![]
        } else {
            vec![Request::Reveal { cards, to: Audience::Public }]
        };
        self.begin(requests, Then::Apply { seat: author, action });
        Ok(())
    }

    /// The author's shares for the cards its action shows: the ones it sent, checked, or for a
    /// handed-over seat worked out here.
    fn shares_for(
        &self,
        author: Seat,
        cards: &[CardRef],
        shares: &[Share],
    ) -> Result<Vec<(CardRef, RistrettoPoint)>, String> {
        let missing: BTreeSet<CardRef> = cards
            .iter()
            .copied()
            .filter(|c| !self.slots[c.index()].shares.contains_key(&author))
            .collect();
        if let Some(h) = &self.seats[author as usize].handed {
            return Ok(missing
                .iter()
                .map(|&c| (c, self.slots[c.index()].ct.share(&h.x)))
                .collect());
        }
        let given: BTreeSet<CardRef> = shares.iter().map(|s| s.card).collect();
        if given != missing || given.len() != shares.len() {
            return Err("action shares don't match the cards it plays".into());
        }
        self.verify_shares(author, shares)
    }

    // ---- handed-over seats ------------------------------------------------------------------

    /// Plays every handed-over seat that may act, until none has a move. Runs after each log
    /// entry, identically on every replica.
    fn autoplay(&mut self) {
        for _ in 0..MAX_BOT_MOVES {
            if !matches!(self.stage, Stage::Idle) || !self.queue.is_empty() {
                return;
            }
            let Some(game) = &self.game else { return };
            let active = game.active_seats();
            if game.sealed() {
                if !self.seal_handed(active) {
                    return;
                }
                continue;
            }
            let Some((seat, action)) = self
                .handed()
                .filter(|(s, _)| active.contains(*s))
                .find_map(|(s, _)| Some((s, self.bot_move(s)?)))
            else {
                return;
            };
            let refused = self.rejections.len();
            let bytes = serde_json::to_vec(&action).expect("action encodes");
            if let Err(e) = self.apply_action(seat, &bytes, &[]) {
                self.rejections.push((seat, e));
            }
            if self.rejections.len() > refused {
                return; // A bot that tries an illegal move tries again after the next entry.
            }
        }
        self.stage = Stage::Halted("a handed-over seat's bot never stopped".into());
    }

    /// Commits (and opens) a sealed round's handed-over seats. True if anything changed.
    fn seal_handed(&mut self, active: SeatSet) -> bool {
        let round =
            self.sealed.get_or_insert_with(|| SealedRound { seats: active, ..Default::default() });
        let todo: Vec<Seat> = round
            .seats
            .iter()
            .filter(|s| self.seats[*s as usize].handed.is_some() && !round.opened.contains_key(s))
            .collect();
        let mut opened = Vec::new();
        for seat in todo {
            let round = self.sealed.as_ref().expect("just made");
            let h = self.seats[seat as usize].handed.as_ref().expect("handed");
            // Committed before handing over: open it from the seed.
            let own = round.sealed.get(&seat).and_then(|(seq, sealed)| {
                let mut plain = sealed.clone();
                seal_stream(&h.seal_key, *seq, &mut plain);
                let (salt, action) = plain.split_at_checked(32)?;
                let salt: [u8; 32] = salt.try_into().ok()?;
                let digest = commit_digest(&self.cfg.room, seat, &salt, action);
                (round.commits.get(&seat) == Some(&digest)).then(|| action.to_vec())
            });
            if let Some(action) = own {
                opened.push((seat, None, action));
                continue;
            }
            // Otherwise (no commitment, or one that doesn't open) a bot's move, only once every
            // person has committed: everyone can work out a bot's choice, so nobody may see it
            // before choosing their own.
            let everyone = round
                .seats
                .iter()
                .all(|s| self.seats[s as usize].handed.is_some() || round.commits.contains_key(&s));
            if everyone && let Some(a) = self.bot_move(seat) {
                opened.push((seat, Some([0; 32]), serde_json::to_vec(&a).expect("action encodes")));
            }
        }
        if opened.is_empty() {
            return false;
        }
        let round = self.sealed.as_mut().expect("just made");
        for (seat, commit, action) in opened {
            if let Some(d) = commit {
                round.commits.insert(seat, d);
            }
            round.opened.insert(seat, Opened { action, shares: Vec::new() });
        }
        self.finish_round();
        true
    }

    /// A handed-over seat's move: its game's bot, or else a legal move picked from the log.
    fn bot_move(&self, seat: Seat) -> Option<G::Action> {
        let game = self.game.as_ref()?;
        let known = self.seats[seat as usize].handed.as_ref()?.known.clone();
        let sk = SeatKnowledge { seat, known };
        if G::HAS_BOT {
            return game.bot(&sk);
        }
        let mut moves = game.legal_actions(&sk);
        if moves.is_empty() {
            return None;
        }
        let mut h = blake3::Hasher::new_derive_key("agora/handed-move/v1");
        h.update(&self.digest());
        h.update(&[seat]);
        h.update(&self.next_stage.to_le_bytes());
        let pick = u64::from_le_bytes(h.finalize().as_bytes()[..8].try_into().ok()?);
        Some(moves.swap_remove((pick % moves.len() as u64) as usize))
    }

    // ---- request rounds ---------------------------------------------------------------------

    fn stage_id(&mut self) -> u64 {
        self.next_stage += 1;
        self.next_stage
    }

    fn next(&mut self, requests: Vec<Request>) {
        if !requests.is_empty() {
            self.begin(requests, Then::Resolve);
        } else if self.game.as_ref().is_some_and(|g| g.outcome().is_some()) {
            self.end(None, Verdict::Clean);
        } else {
            self.stage = Stage::Idle;
            self.drain_queue();
        }
    }

    fn end(&mut self, reason: Option<String>, verdict: Verdict) {
        self.stage = Stage::Done { reason, verdict };
    }

    fn begin(&mut self, requests: Vec<Request>, then: Then<G::Action>) {
        self.stage =
            Stage::Batch(Batch { requests, idx: 0, results: Vec::new(), work: None, then });
        self.pump();
    }

    /// Starts and completes work items until one has to wait for messages, or the batch ends.
    fn pump(&mut self) {
        loop {
            let Stage::Batch(batch) = &mut self.stage else { return };
            if batch.work.is_none() {
                if batch.idx == batch.requests.len() {
                    let Stage::Batch(batch) = std::mem::replace(&mut self.stage, Stage::Idle)
                    else {
                        return;
                    };
                    self.finish(batch);
                    if !matches!(self.stage, Stage::Batch(_)) {
                        return;
                    }
                    continue;
                }
                let work = self.make_work();
                if let Stage::Batch(batch) = &mut self.stage {
                    batch.work = work;
                }
                if !matches!(self.stage, Stage::Batch(_)) {
                    return;
                }
            }
            self.handed_work();
            if !self.work_complete() {
                return;
            }
            self.complete_work();
        }
    }

    fn make_work(&mut self) -> Option<Work> {
        let stage = self.stage_id();
        let Stage::Batch(batch) = &self.stage else { return None };
        match &batch.requests[batch.idx] {
            Request::Shuffle { cards } => {
                let deck = cards.iter().map(|c| self.slots[c.index()].ct).collect();
                Some(Work::Shuffle { stage, cards: cards.clone(), next: 0, deck })
            }
            Request::Reveal { .. } => {
                // Consecutive reveals go in one round, unless a card in it would also go to
                // another audience: each audience's shares together could open it for all, so
                // the later showing waits for its own round (and a rekey).
                let mut reveals: Vec<(Vec<CardRef>, Audience)> = Vec::new();
                for req in &batch.requests[batch.idx..] {
                    let Request::Reveal { cards, to } = req else { break };
                    let clash = reveals.iter().any(|(earlier, aud)| {
                        aud != to && cards.iter().any(|c| earlier.contains(c))
                    });
                    if clash {
                        break;
                    }
                    reveals.push((cards.clone(), *to));
                }
                // A card going to a seat whose share is already public (it was shown to someone
                // else first) must be re-randomized by its holder, or every share would be out.
                let mut rekey: BTreeMap<Seat, BTreeSet<CardRef>> = BTreeMap::new();
                for (cards, to) in &reveals {
                    let Audience::Seat(p) = *to else { continue };
                    for &card in cards {
                        let shares = &self.slots[card.index()].shares;
                        if !shares.contains_key(&p) {
                            continue;
                        }
                        let holder =
                            (0..self.cfg.seats).find(|s| *s != p && !shares.contains_key(s));
                        if let Some(h) = holder.filter(|&h| self.seats[h as usize].handed.is_none())
                        {
                            rekey.entry(h).or_default().insert(card);
                        }
                    }
                }
                if !rekey.is_empty() {
                    return Some(Work::Rekey { stage, owed: rekey });
                }
                let mut owed: BTreeMap<Seat, BTreeSet<CardRef>> = BTreeMap::new();
                for (cards, to) in &reveals {
                    for &card in cards {
                        for s in 0..self.cfg.seats {
                            let needed = match to {
                                Audience::Public => true,
                                Audience::Seat(p) => s != *p,
                            };
                            if needed && !self.slots[card.index()].shares.contains_key(&s) {
                                owed.entry(s).or_default().insert(card);
                            }
                        }
                    }
                }
                Some(Work::Reveal { stage, reveals, owed })
            }
            Request::Match { cards, face } => {
                let mut owed: BTreeMap<Seat, BTreeSet<CardRef>> = BTreeMap::new();
                let mut hits = BTreeMap::new();
                for &card in cards {
                    if let Some(id) = self.public.get(card) {
                        hits.insert(card, id == *face);
                        continue;
                    }
                    let shares = &self.slots[card.index()].shares;
                    let missing: Vec<Seat> =
                        (0..self.cfg.seats).filter(|s| !shares.contains_key(s)).collect();
                    match missing[..] {
                        [holder] => {
                            owed.entry(holder).or_default().insert(card);
                        }
                        _ => {
                            self.stage = Stage::Halted(format!(
                                "engine asked to match {card:?}, which no single seat holds"
                            ));
                            return None;
                        }
                    }
                }
                Some(Work::Match { stage, cards: cards.clone(), face: *face, owed, hits })
            }
            Request::Random { bound, count } => {
                if *bound == 0 {
                    self.stage = Stage::Halted("engine asked for a random number below 0".into());
                    return None;
                }
                if self.draws >= G::random_draws(&self.cfg.game, self.cfg.seats) {
                    self.stage =
                        Stage::Halted("the game drew more random numbers than it declared".into());
                    return None;
                }
                self.draws += 1;
                Some(Work::Random { stage, bound: *bound, count: *count, reveals: BTreeMap::new() })
            }
        }
    }

    /// Does the current round's work for every handed-over seat, as its own client would have.
    fn handed_work(&mut self) {
        let handed: Vec<(Seat, Scalar)> = self.handed().map(|(s, h)| (s, h.x)).collect();
        if handed.is_empty() {
            return;
        }
        let Stage::Batch(Batch { work: Some(work), .. }) = &self.stage else { return };
        // Shares to post as (seat, card, share), and match verdicts as (card, hit).
        let mut shares = Vec::new();
        let mut hits = Vec::new();
        match work {
            Work::Reveal { owed, .. } => {
                for &(seat, x) in &handed {
                    for &card in owed.get(&seat).into_iter().flatten() {
                        shares.push((seat, card, self.slots[card.index()].ct.share(&x)));
                    }
                }
            }
            Work::Match { owed, face, .. } => {
                for &(seat, x) in &handed {
                    for &card in owed.get(&seat).into_iter().flatten() {
                        let Some(q) = self.match_target(card, seat, *face) else { continue };
                        let hit = q == self.slots[card.index()].ct.share(&x);
                        if hit {
                            shares.push((seat, card, q));
                        }
                        hits.push((card, hit));
                    }
                }
            }
            Work::Shuffle { .. } | Work::Random { .. } | Work::Rekey { .. } => {}
        }
        for &(seat, card, d) in &shares {
            self.slots[card.index()].shares.insert(seat, d);
        }
        let n = self.cfg.seats;
        let Stage::Batch(Batch { work: Some(work), .. }) = &mut self.stage else { return };
        match work {
            // Re-randomizing is all a shuffle does for privacy; the other seats' shuffles do it.
            Work::Shuffle { next, .. } => {
                while *next < n && self.seats[*next as usize].handed.is_some() {
                    *next += 1;
                }
            }
            // A handed seat's secret is public, so re-keying its cards would hide nothing.
            Work::Reveal { owed, .. } | Work::Rekey { owed, .. } => {
                for &(seat, _) in &handed {
                    owed.remove(&seat);
                }
            }
            Work::Match { owed, hits: found, .. } => {
                for &(seat, _) in &handed {
                    owed.remove(&seat);
                }
                found.extend(hits);
            }
            Work::Random { reveals, .. } => {
                for &(seat, _) in &handed {
                    if reveals.contains_key(&seat) {
                        continue;
                    }
                    let st = &mut self.seats[seat as usize];
                    // The table halts before a draw past the declared count, so the link exists.
                    if let Some(link) = st.handed.as_mut().and_then(|h| h.chain.reveal_next()) {
                        st.beacon_prev = link;
                        reveals.insert(seat, link);
                    }
                }
            }
        }
    }

    fn work_complete(&self) -> bool {
        let Stage::Batch(Batch { work: Some(work), .. }) = &self.stage else { return false };
        match work {
            Work::Shuffle { next, .. } => *next >= self.cfg.seats,
            Work::Reveal { owed, .. } => owed.values().all(BTreeSet::is_empty),
            Work::Random { reveals, .. } => reveals.len() == self.cfg.seats as usize,
            Work::Rekey { owed, .. } | Work::Match { owed, .. } => {
                owed.values().all(BTreeSet::is_empty)
            }
        }
    }

    fn complete_work(&mut self) {
        let Stage::Batch(batch) = &mut self.stage else { return };
        let Some(work) = batch.work.take() else { return };
        match work {
            Work::Shuffle { cards, deck, .. } => {
                for (&card, ct) in cards.iter().zip(deck) {
                    let slot = &mut self.slots[card.index()];
                    slot.ct = ct;
                    slot.shares.clear();
                    self.public.0.forget(card);
                    self.private.known.forget(card);
                    for st in &mut self.seats {
                        if let Some(h) = &mut st.handed {
                            h.known.forget(card);
                        }
                    }
                }
                batch.results.push(Resolved::Shuffled { cards });
                batch.idx += 1;
            }
            Work::Reveal { reveals, .. } => {
                batch.idx += reveals.len();
                let mut results = Vec::new();
                let mut bad = None;
                for (cards, to) in reveals {
                    for &card in &cards {
                        match to {
                            Audience::Public => match self.decrypt(card) {
                                Some(id) => self.learn_public(card, id),
                                None => bad = Some(card),
                            },
                            Audience::Seat(p) if self.seats[p as usize].handed.is_some() => {
                                let h = self.seats[p as usize].handed.as_ref();
                                let id = h.and_then(|h| self.decrypt_as(card, p, &h.x));
                                match (id, &mut self.seats[p as usize].handed) {
                                    (Some(id), Some(h)) => h.known.learn(card, id),
                                    _ => bad = Some(card),
                                }
                            }
                            Audience::Seat(p) if p == self.me => {
                                match self.decrypt_as(card, p, &self.x) {
                                    Some(id) => self.private.known.learn(card, id),
                                    // Only this seat can tell: raise the alarm (an abort).
                                    None => {
                                        self.alarm.get_or_insert_with(|| {
                                            format!("card {card:?} dealt to me isn't a card")
                                        });
                                    }
                                }
                            }
                            Audience::Seat(_) => {}
                        }
                    }
                    results.push(Resolved::Revealed { cards, to });
                }
                if let Stage::Batch(batch) = &mut self.stage {
                    batch.results.extend(results);
                }
                // Verified shuffles and shares make this unreachable short of a bug; stop
                // rather than play on with a card nobody can name.
                if let Some(card) = bad {
                    self.stage = Stage::Halted(format!("card {card:?} didn't decrypt to a card"));
                }
            }
            // The new ciphertexts are in; the reveal that needed them is built next.
            Work::Rekey { .. } => {}
            Work::Match { cards, face, hits, .. } => {
                let hits: Vec<bool> =
                    cards.iter().map(|c| hits.get(c).copied().unwrap_or(false)).collect();
                batch.results.push(Resolved::Matched { cards: cards.clone(), hits: hits.clone() });
                batch.idx += 1;
                for (&card, &hit) in cards.iter().zip(&hits) {
                    if hit {
                        self.learn_public(card, face);
                    }
                }
            }
            Work::Random { stage, bound, count, reveals } => {
                let mut event = self.cfg.room.to_vec();
                event.extend_from_slice(&stage.to_le_bytes());
                let links: Vec<[u8; 32]> = reveals.into_values().collect();
                let values = beacon::draw(&event, &links, bound, count);
                batch.results.push(Resolved::Random { values });
                batch.idx += 1;
            }
        }
    }

    /// Decrypts a slot from the public shares alone.
    fn decrypt(&self, card: CardRef) -> Option<CardId> {
        let slot = &self.slots[card.index()];
        if slot.shares.len() < self.cfg.seats as usize {
            return None;
        }
        self.codec.id(&slot.ct.combine(slot.shares.values())).map(CardId)
    }

    /// Decrypts a slot as `seat` (secret `x`) would: every other seat's public share plus its own.
    fn decrypt_as(&self, card: CardRef, seat: Seat, x: &Scalar) -> Option<CardId> {
        let slot = &self.slots[card.index()];
        let mut shares: Vec<RistrettoPoint> =
            slot.shares.iter().filter(|(s, _)| **s != seat).map(|(_, d)| *d).collect();
        shares.push(slot.ct.share(x));
        if shares.len() < self.cfg.seats as usize {
            return None;
        }
        self.codec.id(&slot.ct.combine(&shares)).map(CardId)
    }

    /// Everyone now knows `card`.
    fn learn_public(&mut self, card: CardRef, id: CardId) {
        self.public.0.learn(card, id);
        self.private.known.learn(card, id);
        for st in &mut self.seats {
            if let Some(h) = &mut st.handed {
                h.known.learn(card, id);
            }
        }
    }

    fn finish(&mut self, batch: Batch<G::Action>) {
        let Some(game) = self.game.as_mut() else { return };
        let mut ctx = Ctx::new();
        match batch.then {
            Then::Resolve => {
                if let Err(e) = game.resolve(&batch.results, &self.public, &mut ctx) {
                    self.stage = Stage::Halted(format!("engine failed to resolve: {e}"));
                    return;
                }
            }
            Then::Apply { seat, action } => {
                let backup = game.clone();
                if let Err(e) = game.apply(seat, &action, &self.public, &mut ctx) {
                    *game = backup;
                    self.stage = Stage::Idle;
                    if self.committed_to.is_some() {
                        self.refuse_opening(seat, &action, e.to_string());
                    } else {
                        self.rejections.push((seat, e.to_string()));
                    }
                    self.drain_queue();
                    return;
                }
            }
        }
        self.next(ctx.take());
    }
}

/// `author`'s answer in a round covers exactly the cards it owes, each once.
fn owes_exactly(
    owed: &BTreeMap<Seat, BTreeSet<CardRef>>,
    author: Seat,
    cards: impl ExactSizeIterator<Item = CardRef>,
    what: &str,
) -> Result<(), String> {
    let n = cards.len();
    let given: BTreeSet<CardRef> = cards.collect();
    match owed.get(&author) {
        Some(expected) if !expected.is_empty() && given == *expected && given.len() == n => Ok(()),
        _ => Err(format!("{what} don't match what this seat owes")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_handover_seed_must_be_the_seats_own() {
        let seed = [5u8; 32];
        let s = Secrets::from_seed(seed);
        let signing = Keypair::from_seed(s.stream("signing").bytes32()).public();
        let elgamal = RistrettoPoint::mul_base(&s.stream("elgamal").scalar());
        assert!(seed_matches(&seed, Some(signing), Some(elgamal)));
        assert!(!seed_matches(&[6; 32], Some(signing), Some(elgamal)), "someone else's seed");
        assert!(!seed_matches(&seed, None, None), "a seat that never joined");
    }

    #[test]
    fn sealed_actions_round_trip_and_bind_their_author() {
        let key = [9u8; 32];
        let mut data = b"hello sealed".to_vec();
        seal_stream(&key, 4, &mut data);
        assert_ne!(data, b"hello sealed");
        let mut other = data.clone();
        seal_stream(&key, 5, &mut other);
        assert_ne!(other, b"hello sealed", "another seq is another keystream");
        seal_stream(&key, 4, &mut data);
        assert_eq!(data, b"hello sealed");
        let d = commit_digest(&[1; 16], 0, &[2; 32], b"a");
        assert_ne!(d, commit_digest(&[1; 16], 1, &[2; 32], b"a"), "bound to the seat");
        assert_ne!(d, commit_digest(&[1; 16], 0, &[3; 32], b"a"), "bound to the salt");
    }
}
