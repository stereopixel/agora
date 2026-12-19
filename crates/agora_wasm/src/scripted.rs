//! A deterministic, local, crypto-free runner for scripted tutorials.
//!
//! Drives any [`agora_core::Game`] directly in memory using predetermined shuffles and random
//! values, exposing the exact same `snapshot` JSON format as [`crate::Runner`]. Because it never
//! touches the network or mental-poker proofs, tutorials start instantaneously and stay 100%
//! faithful to the real game rules.

use crate::{Fail, error};
use agora_core::{
    Audience, CardId, CardRef, Ctx, Game, Knowledge, PublicKnowledge, Request, Resolved, Seat,
    SeatKnowledge,
};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::{BTreeMap, VecDeque};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LocalSetup<C> {
    seats: u8,
    #[serde(default)]
    config: C,
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Script {
    /// Predetermined `CardId` orderings consumed on each [`Request::Shuffle`].
    /// Each entry may be shorter than the shuffled slice; any remaining cards follow in order.
    #[serde(default)]
    shuffles: Vec<Vec<u16>>,
    /// Predetermined values consumed on each [`Request::Random`] (reduced modulo `bound`).
    #[serde(default)]
    randoms: Vec<u32>,
}

/// Game-independent scripted runner exported as `ScriptedTable` by `export_table!`.
pub struct LocalRunner<G: Game> {
    game: G,
    seats: u8,
    faces: Vec<CardId>,
    public: PublicKnowledge,
    private: Vec<Knowledge>,
    shuffles: VecDeque<Vec<u16>>,
    randoms: VecDeque<u32>,
    /// Buffered actions while `game.sealed()` is true, flushed once every active seat submits.
    sealed: BTreeMap<Seat, G::Action>,
    step_count: usize,
}

impl<G: Game> LocalRunner<G> {
    pub fn new(setup_json: &str, script_json: &str) -> Result<Self, Fail> {
        let setup: LocalSetup<G::Config> =
            serde_json::from_str(setup_json).map_err(|e| error("setup", e.to_string()))?;
        let script: Script = if script_json.trim().is_empty() {
            Script::default()
        } else {
            serde_json::from_str(script_json).map_err(|e| error("script", e.to_string()))?
        };
        let (min, max) = G::SEATS;
        if setup.seats < min || setup.seats > max {
            return Err(error("setup", format!("{} seats (expected {min}..={max})", setup.seats)));
        }
        let faces = G::deck(&setup.config, setup.seats);
        let initial = Knowledge::from_faces(&faces);
        let public = PublicKnowledge(initial.clone());
        let private = vec![initial; setup.seats as usize];
        let mut ctx = Ctx::new();
        let game = G::setup(&setup.config, setup.seats, &mut ctx)
            .map_err(|e| error(&e.code, e.message))?;
        let mut runner = Self {
            game,
            seats: setup.seats,
            faces,
            public,
            private,
            shuffles: VecDeque::from(script.shuffles),
            randoms: VecDeque::from(script.randoms),
            sealed: BTreeMap::new(),
            step_count: 1,
        };
        runner.drain(&mut ctx)?;
        Ok(runner)
    }

    /// Applies one seat's action (JSON), fulfilling any reveals and follow-up requests.
    pub fn act(&mut self, seat: Seat, action_json: &str) -> Result<(), Fail> {
        if seat >= self.seats {
            return Err(error("seat", format!("bad seat {seat}")));
        }
        let action: G::Action =
            serde_json::from_str(action_json).map_err(|e| error("action", e.to_string()))?;
        if self.game.sealed() {
            if !self.game.active_seats().contains(seat) {
                return Err(error("not_your_turn", "it isn't your turn"));
            }
            self.game
                .reveals(seat, &action, &self.public)
                .map_err(|e| error(&e.code, e.message))?;
            self.sealed.insert(seat, action);
            let active = self.game.active_seats();
            if active.iter().all(|s| self.sealed.contains_key(&s)) {
                let batch = std::mem::take(&mut self.sealed);
                for (s, a) in batch {
                    self.apply_one(s, &a)?;
                }
            }
            self.step_count += 1;
            return Ok(());
        }
        self.apply_one(seat, &action)?;
        self.step_count += 1;
        Ok(())
    }

    fn apply_one(&mut self, seat: Seat, action: &G::Action) -> Result<(), Fail> {
        let reveals =
            self.game.reveals(seat, action, &self.public).map_err(|e| error(&e.code, e.message))?;
        for card in reveals {
            self.reveal_card(card, Audience::Public)?;
        }
        let mut ctx = Ctx::new();
        let mut next = self.game.clone();
        next.apply(seat, action, &self.public, &mut ctx).map_err(|e| error(&e.code, e.message))?;
        self.game = next;
        self.drain(&mut ctx)
    }

    fn drain(&mut self, ctx: &mut Ctx) -> Result<(), Fail> {
        while !ctx.is_empty() {
            let reqs = ctx.take();
            let mut results = Vec::with_capacity(reqs.len());
            for req in reqs {
                results.push(self.fulfil(req)?);
            }
            self.game
                .resolve(&results, &self.public, ctx)
                .map_err(|e| error(&e.code, e.message))?;
        }
        Ok(())
    }

    fn fulfil(&mut self, req: Request) -> Result<Resolved, Fail> {
        match req {
            Request::Shuffle { cards } => {
                for &c in &cards {
                    self.public.0.forget(c);
                    for k in &mut self.private {
                        k.forget(c);
                    }
                }
                if let Some(desired) = self.shuffles.pop_front() {
                    let mut pool: Vec<CardId> = cards
                        .iter()
                        .map(|c| {
                            self.faces
                                .get(c.index())
                                .copied()
                                .ok_or_else(|| error("script", format!("bad slot {}", c.0)))
                        })
                        .collect::<Result<_, _>>()?;
                    let mut ordered = Vec::with_capacity(cards.len());
                    for raw_id in desired {
                        let target = CardId(raw_id);
                        let pos = pool.iter().position(|&id| id == target).ok_or_else(|| {
                            error(
                                "script",
                                format!("scripted shuffle card {raw_id} not in shuffled slots"),
                            )
                        })?;
                        ordered.push(pool.remove(pos));
                    }
                    ordered.extend(pool);
                    for (slot, face) in cards.iter().zip(ordered) {
                        self.faces[slot.index()] = face;
                    }
                }
                Ok(Resolved::Shuffled { cards })
            }
            Request::Reveal { cards, to } => {
                for &c in &cards {
                    self.reveal_card(c, to)?;
                }
                Ok(Resolved::Revealed { cards, to })
            }
            Request::Random { bound, count } => {
                let mut values = Vec::with_capacity(count as usize);
                for _ in 0..count {
                    let raw = self.randoms.pop_front().unwrap_or(0);
                    values.push(if bound == 0 { 0 } else { raw % bound });
                }
                Ok(Resolved::Random { values })
            }
            Request::Match { cards, face } => {
                let mut hits = Vec::with_capacity(cards.len());
                for &c in &cards {
                    let actual = self
                        .faces
                        .get(c.index())
                        .copied()
                        .ok_or_else(|| error("script", format!("bad slot {}", c.0)))?;
                    let hit = actual == face;
                    if hit {
                        self.reveal_card(c, Audience::Public)?;
                    }
                    hits.push(hit);
                }
                Ok(Resolved::Matched { cards, hits })
            }
        }
    }

    fn reveal_card(&mut self, card: CardRef, to: Audience) -> Result<(), Fail> {
        let face = self
            .faces
            .get(card.index())
            .copied()
            .ok_or_else(|| error("script", format!("bad slot {}", card.0)))?;
        match to {
            Audience::Public => {
                self.public.0.learn(card, face);
                for k in &mut self.private {
                    k.learn(card, face);
                }
            }
            Audience::Seat(s) => {
                if let Some(k) = self.private.get_mut(s as usize) {
                    k.learn(card, face);
                }
            }
        }
        Ok(())
    }

    /// Snapshot JSON for `seat`, matching [`crate::Runner::snapshot`] field-for-field.
    pub fn snapshot(&self, seat: Seat) -> Result<String, Fail> {
        if seat >= self.seats {
            return Err(error("seat", format!("bad seat {seat}")));
        }
        let done = self.game.outcome().is_some();
        let stage = if done {
            json!({
                "kind": "done",
                "reason": Value::Null,
                "cheaters": [],
                "abandoned": [],
                "noContest": false,
            })
        } else {
            json!({ "kind": "playing" })
        };
        let activity = if done { "done" } else { "playing" };
        let waiting: Vec<Seat> = self.game.waiting().iter().collect();
        let sk = SeatKnowledge { seat, known: self.private[seat as usize].clone() };
        let legal = if self.game.active_seats().contains(seat) && !self.sealed.contains_key(&seat) {
            self.game.legal_actions(&sk)
        } else {
            Vec::new()
        };
        let fingerprints: Vec<Option<String>> = vec![None; self.seats as usize];
        Ok(json!({
            "me": seat,
            "stage": stage,
            "activity": activity,
            "waitingOn": waiting,
            "logLen": self.step_count,
            "digest": "",
            "fingerprints": fingerprints,
            "public": self.game.public_view(&self.public),
            "private": self.game.private_view(&sk),
            "legal": legal,
            "achievements": Vec::<Vec<&str>>::new(),
            "rejections": Vec::<Value>::new(),
            "rejectionCount": 0,
            "handedOver": Vec::<Seat>::new(),
            "kicked": Vec::<Seat>::new(),
            "kick": Value::Null,
            "stall": Value::Null,
        })
        .to_string())
    }
}
