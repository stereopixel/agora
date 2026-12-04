use crate::{CardId, CardRef, Seat};
use serde::{Deserialize, Serialize};

/// Who a reveal is for.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Audience {
    Seat(Seat),
    Public,
}

/// Work the engine needs from the runtime. Requests made during one call form a batch; the
/// runtime fulfils them in order and then calls [`crate::Game::resolve`] once.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Request {
    /// Permute the contents of these slots. Everyone forgets what they knew about them.
    Shuffle { cards: Vec<CardRef> },
    /// Show these slots' faces to an audience.
    Reveal { cards: Vec<CardRef>, to: Audience },
    /// `count` uniform numbers in `0..bound`, unbiasable by any single peer.
    Random { bound: u32, count: u32 },
    /// Whether each slot shows `face`, and nothing else about it ("hand over every grain").
    /// Every slot must be public or dealt privately to exactly one seat, its holder, who proves
    /// each answer. Slots that match become public.
    Match { cards: Vec<CardRef>, face: CardId },
}

/// The outcome of one [`Request`], in the same order as the batch.
/// Revealed faces are not here: peers learn them through their knowledge.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Resolved {
    Shuffled { cards: Vec<CardRef> },
    Revealed { cards: Vec<CardRef>, to: Audience },
    Random { values: Vec<u32> },
    Matched { cards: Vec<CardRef>, hits: Vec<bool> },
}

/// Collects an engine call's requests.
#[derive(Debug, Default)]
pub struct Ctx {
    requests: Vec<Request>,
}

impl Ctx {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn shuffle(&mut self, cards: impl Into<Vec<CardRef>>) {
        self.requests.push(Request::Shuffle { cards: cards.into() });
    }

    pub fn reveal_to(&mut self, seat: Seat, cards: impl Into<Vec<CardRef>>) {
        self.requests.push(Request::Reveal { cards: cards.into(), to: Audience::Seat(seat) });
    }

    pub fn reveal_public(&mut self, cards: impl Into<Vec<CardRef>>) {
        self.requests.push(Request::Reveal { cards: cards.into(), to: Audience::Public });
    }

    pub fn random(&mut self, bound: u32, count: u32) {
        self.requests.push(Request::Random { bound, count });
    }

    pub fn matching(&mut self, cards: impl Into<Vec<CardRef>>, face: CardId) {
        self.requests.push(Request::Match { cards: cards.into(), face });
    }

    pub fn is_empty(&self) -> bool {
        self.requests.is_empty()
    }

    pub fn take(&mut self) -> Vec<Request> {
        std::mem::take(&mut self.requests)
    }
}
