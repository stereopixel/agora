//! Whole tables over the real protocol: every seat is an [`agora_protocol::Table`] with its own
//! secrets, and they talk only through a host that orders their signed messages into a log.
//! The host is pluggable, so tests can make it drop, reorder, tamper or inject.

use crate::{Bot, SimError, SplitMix64};
use agora_core::{Game, Seat, state_hash};
use agora_crypto::SeededEntropy;
use agora_protocol::wire::Signed;
use agora_protocol::{Received, Secrets, Stage, Table, TableConfig, Verdict};

/// Orders what seats send into the log.
pub trait Host {
    /// Turns messages received since the last call into the next log entries.
    fn sequence(&mut self, incoming: Vec<Signed>, rng: &mut SplitMix64) -> Vec<Signed>;
}

/// Relays everything, in an arbitrary (seeded) order, like a real network.
pub struct HonestHost;

impl Host for HonestHost {
    fn sequence(&mut self, mut incoming: Vec<Signed>, rng: &mut SplitMix64) -> Vec<Signed> {
        rng.shuffle(&mut incoming);
        incoming
    }
}

pub struct NetSim<G: Game> {
    pub tables: Vec<Table<G>>,
    cfg: TableConfig<G>,
    pub secrets: Vec<Secrets>,
    reloads: u64,
    /// The log as the host published it (every peer is delivered exactly this).
    pub log: Vec<Signed>,
    /// Every non-accepted result: (log index, receiving seat, result).
    pub incidents: Vec<(usize, Seat, Received)>,
    pub host: Box<dyn Host>,
    inbox: Vec<Signed>,
    delivered: usize,
    rng: SplitMix64,
}

impl<G: Game> NetSim<G> {
    pub fn new(cfg: TableConfig<G>, seed: u64) -> Self {
        Self::with_host(cfg, seed, Box::new(HonestHost))
    }

    pub fn with_host(cfg: TableConfig<G>, seed: u64, host: Box<dyn Host>) -> Self {
        let secrets: Vec<Secrets> = (0..cfg.seats)
            .map(|s| Secrets::generate(&mut SeededEntropy::new(seed * 1000 + s as u64)))
            .collect();
        let tables = (0..cfg.seats)
            .map(|s| {
                let entropy = SeededEntropy::new(seed * 1000 + 500 + s as u64);
                Table::resume(cfg.clone(), s, &secrets[s as usize], Box::new(entropy))
            })
            .collect();
        Self {
            tables,
            cfg,
            secrets,
            reloads: 0,
            log: Vec::new(),
            incidents: Vec::new(),
            host,
            inbox: Vec::new(),
            delivered: 0,
            rng: SplitMix64::new(seed),
        }
    }

    pub fn table(&self, seat: Seat) -> &Table<G> {
        &self.tables[seat as usize]
    }

    /// Hands a message to the host (as if a seat sent it).
    pub fn send(&mut self, msg: Signed) {
        self.inbox.push(msg);
    }

    /// Collects what every seat owes into the host's inbox without sequencing it.
    pub fn collect(&mut self) {
        for t in &mut self.tables {
            self.inbox.extend(t.poll());
        }
    }

    /// Simulates a seat's browser reloading: a new [`Table`] from the stored secrets replays the
    /// log, then learns which of its messages are still waiting at the host. Returns how many
    /// of those it recognised.
    pub fn reload(&mut self, seat: Seat) -> usize {
        let secrets = self.secrets[seat as usize].clone();
        self.reload_with(seat, &secrets)
    }

    /// Like [`NetSim::reload`], with the seat's secrets from elsewhere (a bot taking over a
    /// handed-over seat with the published seed).
    pub fn reload_with(&mut self, seat: Seat, secrets: &Secrets) -> usize {
        self.reloads += 1;
        let entropy = SeededEntropy::new(u64::MAX - self.reloads);
        let mut table = Table::resume(self.cfg.clone(), seat, secrets, Box::new(entropy));
        for (i, entry) in self.log[..self.delivered].iter().enumerate() {
            let r = table.receive(entry);
            if r != Received::Accepted {
                self.incidents.push((i, seat, r));
            }
        }
        let pending: Vec<Signed> = self
            .inbox
            .iter()
            .filter(|m| m.open().is_some_and(|e| e.seat == seat))
            .cloned()
            .collect();
        let taken = table.restore_outbox(&pending);
        self.tables[seat as usize] = table;
        taken
    }

    /// Exchanges messages until nobody owes anything.
    pub fn settle(&mut self) -> Result<(), SimError> {
        for _ in 0..10_000 {
            self.deliver();
            for t in &mut self.tables {
                self.inbox.extend(t.poll());
            }
            if self.inbox.is_empty() {
                return self.check_agreement();
            }
            let batch = self.host.sequence(std::mem::take(&mut self.inbox), &mut self.rng);
            self.log.extend(batch);
            self.deliver();
        }
        Err(SimError::Stuck("messages never stopped flowing".into()))
    }

    fn deliver(&mut self) {
        while self.delivered < self.log.len() {
            let entry = &self.log[self.delivered];
            for t in &mut self.tables {
                let r = t.receive(entry);
                if r != Received::Accepted {
                    self.incidents.push((self.delivered, t.me(), r));
                }
            }
            self.delivered += 1;
        }
    }

    /// Every peer must hold the same game state and log digest.
    fn check_agreement(&self) -> Result<(), SimError> {
        let first = &self.tables[0];
        for t in &self.tables[1..] {
            if t.digest() != first.digest() {
                return Err(SimError::Desync(format!("seat {} has a different log", t.me())));
            }
            let (a, b) = (first.game().map(state_hash), t.game().map(state_hash));
            if a != b {
                return Err(SimError::Desync(format!(
                    "seat {} has a different game state",
                    t.me()
                )));
            }
            if t.public() != first.public() {
                return Err(SimError::Desync(format!("seat {} public knowledge differs", t.me())));
            }
        }
        Ok(())
    }

    pub fn stage(&self) -> &Stage<G::Action> {
        self.tables[0].stage()
    }

    /// How the table ended, if it has.
    pub fn verdict(&self) -> Option<Verdict> {
        match self.stage() {
            Stage::Done { verdict, .. } => Some(verdict.clone()),
            _ => None,
        }
    }

    /// Lets one seat that can act take a bot-chosen action. False once the table is done.
    pub fn step(&mut self, bots: &mut [Box<dyn Bot<G>>]) -> Result<bool, SimError> {
        self.settle()?;
        match self.stage() {
            Stage::Idle => {}
            Stage::Done { .. } => return Ok(false),
            Stage::Halted(r) => return Err(SimError::Stuck(format!("halted: {r}"))),
            other => {
                return Err(SimError::Stuck(format!(
                    "waiting on {:?} in {}",
                    self.tables[0].waiting_on(),
                    stage_name(other)
                )));
            }
        }
        let mut ready = Vec::new();
        for t in &self.tables {
            let (Some(game), true) = (t.game(), t.can_act()) else { continue };
            let legal = game.legal_actions(t.private());
            if !legal.is_empty() {
                ready.push((t.me(), legal));
            }
        }
        if ready.is_empty() {
            return Err(SimError::Stuck("no seat can act".into()));
        }
        // A random ready seat first; if it holds back (`Bot::pick`), the others in turn.
        let first = self.rng.below(ready.len() as u64) as usize;
        let n = ready.len();
        let chosen = (0..n).find_map(|i| {
            let (seat, legal) = &ready[(first + i) % n];
            let t = &self.tables[*seat as usize];
            let game = t.game()?;
            bots[*seat as usize].pick(game, t.private(), legal).map(|a| (*seat, a))
        });
        let Some((seat, action)) = chosen else {
            return Err(SimError::Stuck("every ready seat holds back".into()));
        };
        let table = &mut self.tables[seat as usize];
        let msg = table.act(&action)?;
        self.send(msg);
        self.settle()?;
        Ok(true)
    }

    /// Plays to the end.
    pub fn run(
        &mut self,
        bots: &mut [Box<dyn Bot<G>>],
        max_steps: usize,
    ) -> Result<Verdict, SimError> {
        for _ in 0..max_steps {
            if !self.step(bots)? {
                break;
            }
        }
        self.verdict().ok_or(SimError::StepLimit(max_steps))
    }
}

fn stage_name<A>(s: &Stage<A>) -> &'static str {
    match s {
        Stage::Joining => "joining",
        Stage::Batch(_) => "a crypto round",
        Stage::Idle => "idle",
        Stage::Done { .. } => "done",
        Stage::Halted(_) => "halted",
    }
}
