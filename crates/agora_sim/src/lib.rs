//! In-process multi-peer simulator.
//!
//! Every seat is a [`Peer`] with its own replica of the game and its own knowledge, exactly as
//! in the browser. A [`MockTable`] stands in for the M2 cryptography: it holds the true face of
//! every slot in plaintext and hands each peer only what it is allowed to learn. After every
//! step the simulator checks that all replicas agree (same requests, same state hash, same
//! public knowledge), so a nondeterministic engine fails here instead of desyncing real games.

mod net;
mod rng;

pub use net::{HonestHost, Host, NetSim};
pub use rng::SplitMix64;

use agora_core::{
    Audience, CardId, CardRef, Ctx, Game, Knowledge, PublicKnowledge, Request, Resolved, RuleError,
    Seat, SeatKnowledge, state_hash,
};
use std::collections::VecDeque;
use std::fmt;

/// Chooses an action for one seat from what that seat knows.
pub trait Bot<G: Game> {
    fn choose(&mut self, game: &G, sk: &SeatKnowledge, legal: &[G::Action]) -> G::Action;

    /// `None`: this seat makes no move now, though it may (a Captain waiting on answers, like
    /// `Game::bot` returning `None` for a handed-over seat). The simulators then let another
    /// ready seat move.
    fn pick(&mut self, game: &G, sk: &SeatKnowledge, legal: &[G::Action]) -> Option<G::Action> {
        Some(self.choose(game, sk, legal))
    }
}

/// Picks uniformly among legal actions.
pub struct RandomBot(pub SplitMix64);

impl RandomBot {
    pub fn new(seed: u64) -> Self {
        Self(SplitMix64::new(seed))
    }
}

impl<G: Game> Bot<G> for RandomBot {
    fn choose(&mut self, _game: &G, _sk: &SeatKnowledge, legal: &[G::Action]) -> G::Action {
        legal[self.0.below(legal.len() as u64) as usize].clone()
    }
}

#[derive(Debug)]
pub enum SimError {
    /// The engine rejected something the simulator expected to succeed.
    Rule(RuleError),
    /// Replicas disagreed: the engine is nondeterministic or reads hidden information.
    Desync(String),
    /// Nobody can act but the game isn't over.
    Stuck(String),
    StepLimit(usize),
    /// A stacked deck wasn't a rearrangement of the cards being shuffled.
    BadStack(String),
}

impl fmt::Display for SimError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            SimError::Rule(e) => write!(f, "rule error: {e}"),
            SimError::Desync(d) => write!(f, "desync: {d}"),
            SimError::Stuck(d) => write!(f, "stuck: {d}"),
            SimError::StepLimit(n) => write!(f, "no outcome after {n} steps"),
            SimError::BadStack(d) => write!(f, "bad stacked deck: {d}"),
        }
    }
}

impl std::error::Error for SimError {}

impl From<RuleError> for SimError {
    fn from(e: RuleError) -> Self {
        SimError::Rule(e)
    }
}

/// The plaintext stand-in for mental poker: the true face of every slot, plus the randomness
/// source. Nothing here is visible to peers except through reveals.
#[derive(Clone, Debug)]
pub struct MockTable {
    faces: Vec<CardId>,
    rng: SplitMix64,
    /// Stacked decks for tests: each shuffle takes the next one, if any, as the resulting faces
    /// of the shuffled slots in request order.
    stacks: VecDeque<Vec<CardId>>,
}

impl MockTable {
    pub fn face(&self, card: CardRef) -> CardId {
        self.faces[card.index()]
    }
}

/// One player's browser: a game replica and what this seat knows.
#[derive(Clone, Debug)]
pub struct Peer<G> {
    pub game: G,
    pub public: PublicKnowledge,
    pub private: SeatKnowledge,
}

#[derive(Clone, Debug, PartialEq)]
pub struct LogEntry<A> {
    pub seat: Seat,
    pub action: A,
    /// `Err` holds why every replica rejected it.
    pub result: Result<(), RuleError>,
}

pub struct Sim<G: Game> {
    table: MockTable,
    peers: Vec<Peer<G>>,
    scheduler: SplitMix64,
    pub log: Vec<LogEntry<G::Action>>,
}

impl<G: Game> Sim<G> {
    pub fn new(cfg: &G::Config, seats: u8, seed: u64) -> Result<Self, SimError> {
        Self::stacked(cfg, seats, seed, Vec::new())
    }

    /// Like [`Sim::new`], but the first shuffles produce `stacks` (tests: deal known hands).
    pub fn stacked(
        cfg: &G::Config,
        seats: u8,
        seed: u64,
        stacks: Vec<Vec<CardId>>,
    ) -> Result<Self, SimError> {
        let deck = G::deck(cfg, seats);
        let mut peers = Vec::with_capacity(seats as usize);
        let mut first_requests = None;
        for seat in 0..seats {
            let mut ctx = Ctx::new();
            let game = G::setup(cfg, seats, &mut ctx)?;
            let reqs = ctx.take();
            if *first_requests.get_or_insert_with(|| reqs.clone()) != reqs {
                return Err(SimError::Desync(format!("seat {seat}: setup requests differ")));
            }
            peers.push(Peer {
                game,
                public: PublicKnowledge(Knowledge::from_faces(&deck)),
                private: SeatKnowledge { seat, known: Knowledge::from_faces(&deck) },
            });
        }
        let mut sim = Self {
            table: MockTable { faces: deck, rng: SplitMix64::new(seed), stacks: stacks.into() },
            peers,
            scheduler: SplitMix64::new(seed ^ 0x5eed_5eed),
            log: Vec::new(),
        };
        sim.settle(first_requests.unwrap_or_default())?;
        Ok(sim)
    }

    /// Changes every replica's state alike, for tests that start from a position no short play reaches.
    pub fn arrange(&mut self, change: impl Fn(&mut G)) {
        for p in &mut self.peers {
            change(&mut p.game);
        }
    }

    /// Shows a slot to everyone, as playing it would (with [`Sim::arrange`]).
    pub fn show(&mut self, card: CardRef) {
        let face = self.table.face(card);
        for p in &mut self.peers {
            p.public.0.learn(card, face);
            p.private.known.learn(card, face);
        }
    }

    pub fn peer(&self, seat: Seat) -> &Peer<G> {
        &self.peers[seat as usize]
    }

    pub fn peers(&self) -> &[Peer<G>] {
        &self.peers
    }

    /// The reference replica (all replicas are checked equal after every step).
    pub fn game(&self) -> &G {
        &self.peers[0].game
    }

    pub fn public(&self) -> &PublicKnowledge {
        &self.peers[0].public
    }

    pub fn table(&self) -> &MockTable {
        &self.table
    }

    pub fn outcome(&self) -> Option<&G::Outcome> {
        self.game().outcome()
    }

    /// Submits an action from `seat` to every replica. `Ok(Err(_))` means the table rejected it
    /// (state unchanged, apart from any cards the action had already put face up).
    pub fn submit(
        &mut self,
        seat: Seat,
        action: G::Action,
    ) -> Result<Result<(), RuleError>, SimError> {
        let result = self.try_submit(seat, &action)?;
        self.log.push(LogEntry { seat, action, result: result.clone() });
        Ok(result)
    }

    fn try_submit(
        &mut self,
        seat: Seat,
        action: &G::Action,
    ) -> Result<Result<(), RuleError>, SimError> {
        if !self.game().active_seats().contains(seat) {
            return Ok(Err(RuleError::new("not_active", format!("seat {seat} may not act now"))));
        }

        let reveals = self.agree("reveals", |p| p.game.reveals(seat, action, &p.public))?;
        let cards = match reveals {
            Ok(cards) => cards,
            Err(e) => return Ok(Err(e)),
        };
        // As in the real protocol: an action may only show cards dealt to its author.
        if let Some(card) =
            cards.iter().find(|&&c| self.peers[seat as usize].private.get(c).is_none())
        {
            return Ok(Err(RuleError::new(
                "not_dealt_to_you",
                format!("{card:?} wasn't dealt to seat {seat}"),
            )));
        }
        if !cards.is_empty() {
            self.fulfil(&[Request::Reveal { cards, to: Audience::Public }])?;
        }

        let backups: Vec<G> = self.peers.iter().map(|p| p.game.clone()).collect();
        let applied = self.agree("apply", |p| {
            let mut ctx = Ctx::new();
            p.game.apply(seat, action, &p.public, &mut ctx).map(|()| ctx.take())
        })?;
        match applied {
            Ok(requests) => {
                self.check_replicas("apply")?;
                self.settle(requests)?;
                Ok(Ok(()))
            }
            Err(e) => {
                for (p, backup) in self.peers.iter_mut().zip(backups) {
                    p.game = backup;
                }
                Ok(Err(e))
            }
        }
    }

    /// Lets one seat that can act take a bot-chosen action. Returns false once the game is over.
    /// Simultaneous phases are interleaved in a seeded random order, like a real network.
    pub fn step(&mut self, bots: &mut [Box<dyn Bot<G>>]) -> Result<bool, SimError> {
        if self.outcome().is_some() {
            return Ok(false);
        }
        let mut ready: Vec<(Seat, Vec<G::Action>)> = Vec::new();
        for seat in self.game().active_seats().iter() {
            let peer = &self.peers[seat as usize];
            let legal = peer.game.legal_actions(&peer.private);
            if !legal.is_empty() {
                ready.push((seat, legal));
            }
        }
        if ready.is_empty() {
            return Err(SimError::Stuck(format!(
                "active seats {:?} have no legal actions",
                self.game().active_seats()
            )));
        }
        // A random ready seat first; if it holds back, the others in turn.
        let first = self.scheduler.below(ready.len() as u64) as usize;
        let n = ready.len();
        for i in 0..n {
            let (seat, legal) = &ready[(first + i) % n];
            let peer = &self.peers[*seat as usize];
            if let Some(action) = bots[*seat as usize].pick(&peer.game, &peer.private, legal) {
                self.submit(*seat, action)?.map_err(SimError::Rule)?;
                return Ok(true);
            }
        }
        Err(SimError::Stuck(format!(
            "every ready seat holds back: {:?}",
            self.game().active_seats()
        )))
    }

    /// Plays until the game has an outcome.
    pub fn run(
        &mut self,
        bots: &mut [Box<dyn Bot<G>>],
        max_steps: usize,
    ) -> Result<G::Outcome, SimError> {
        for _ in 0..max_steps {
            if !self.step(bots)? {
                break;
            }
        }
        self.outcome().cloned().ok_or(SimError::StepLimit(max_steps))
    }

    /// Fulfils requests and resolves them on every replica until the engine asks for nothing.
    fn settle(&mut self, mut requests: Vec<Request>) -> Result<(), SimError> {
        while !requests.is_empty() {
            let results = self.fulfil(&requests)?;
            let next = self.agree("resolve", |p| {
                let mut ctx = Ctx::new();
                p.game.resolve(&results, &p.public, &mut ctx).map(|()| ctx.take())
            })?;
            requests = next?;
            self.check_replicas("resolve")?;
        }
        Ok(())
    }

    fn fulfil(&mut self, requests: &[Request]) -> Result<Vec<Resolved>, SimError> {
        let mut results = Vec::with_capacity(requests.len());
        for req in requests {
            results.push(match req {
                Request::Shuffle { cards } => {
                    let mut faces: Vec<CardId> =
                        cards.iter().map(|&c| self.table.face(c)).collect();
                    match self.table.stacks.pop_front() {
                        Some(stack) => {
                            let (mut a, mut b) = (faces.clone(), stack.clone());
                            a.sort();
                            b.sort();
                            if a != b {
                                return Err(SimError::BadStack(format!(
                                    "{} cards stacked for a shuffle of {}",
                                    stack.len(),
                                    faces.len()
                                )));
                            }
                            faces = stack;
                        }
                        None => self.table.rng.shuffle(&mut faces),
                    }
                    for (&card, face) in cards.iter().zip(faces) {
                        self.table.faces[card.index()] = face;
                    }
                    for p in &mut self.peers {
                        for &card in cards {
                            p.public.0.forget(card);
                            p.private.known.forget(card);
                        }
                    }
                    Resolved::Shuffled { cards: cards.clone() }
                }
                Request::Reveal { cards, to } => {
                    for &card in cards {
                        let face = self.table.face(card);
                        for p in &mut self.peers {
                            match to {
                                Audience::Public => {
                                    p.public.0.learn(card, face);
                                    p.private.known.learn(card, face);
                                }
                                Audience::Seat(s) if *s == p.private.seat => {
                                    p.private.known.learn(card, face);
                                }
                                Audience::Seat(_) => {}
                            }
                        }
                    }
                    Resolved::Revealed { cards: cards.clone(), to: *to }
                }
                Request::Match { cards, face } => {
                    let hits: Vec<bool> =
                        cards.iter().map(|&c| self.table.face(c) == *face).collect();
                    for (&card, &hit) in cards.iter().zip(&hits) {
                        if hit {
                            for p in &mut self.peers {
                                p.public.0.learn(card, *face);
                                p.private.known.learn(card, *face);
                            }
                        }
                    }
                    Resolved::Matched { cards: cards.clone(), hits }
                }
                Request::Random { bound, count } => {
                    if *bound == 0 {
                        return Err(SimError::Rule(RuleError::new(
                            "bad_request",
                            "random bound 0",
                        )));
                    }
                    let values =
                        (0..*count).map(|_| self.table.rng.below(*bound as u64) as u32).collect();
                    Resolved::Random { values }
                }
            });
        }
        Ok(results)
    }

    /// Runs `f` on every replica and demands they all return the same thing.
    fn agree<T: PartialEq + fmt::Debug>(
        &mut self,
        what: &str,
        mut f: impl FnMut(&mut Peer<G>) -> T,
    ) -> Result<T, SimError> {
        let mut first: Option<T> = None;
        for (seat, p) in self.peers.iter_mut().enumerate() {
            let out = f(p);
            match &first {
                None => first = Some(out),
                Some(prev) if *prev != out => {
                    return Err(SimError::Desync(format!(
                        "{what}: seat {seat} got {out:?}, seat 0 got {prev:?}"
                    )));
                }
                Some(_) => {}
            }
        }
        first.ok_or_else(|| SimError::Desync("no peers".into()))
    }

    fn check_replicas(&self, after: &str) -> Result<(), SimError> {
        let reference = state_hash(&self.peers[0].game);
        for (seat, p) in self.peers.iter().enumerate().skip(1) {
            if state_hash(&p.game) != reference {
                return Err(SimError::Desync(format!("after {after}: seat {seat} state differs")));
            }
            if p.public != self.peers[0].public {
                return Err(SimError::Desync(format!(
                    "after {after}: seat {seat} public knowledge differs"
                )));
            }
        }
        Ok(())
    }
}
