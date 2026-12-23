//! What a game of Hedgerow is made of: the options, the table, the actions and the steps.

use crate::cards::{Where, bird};
use crate::event::Event;
use crate::rules::{Face, Food, Habitat, Purse};
use agora_core::{CardRef, Seat, Standings, Zones};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;

/// How surveys score (H9.1).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Counting {
    #[default]
    Most,
    Each,
}

/// What each of the Twitcher's unseen cards is worth (H11.8).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Keenness {
    Casual,
    #[default]
    Keen,
    Obsessed,
}

impl Keenness {
    pub fn points(self) -> i32 {
        3 + self as i32
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct Config {
    pub surveys: Counting,
    /// Alone only.
    pub twitcher: Keenness,
    /// Alone only: their eleventh plan (H11.8).
    pub competitive: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Deck,
    Discard,
    /// The face-up birds; which place each is in is `Hedgerow::path`.
    Path,
    Hand(Seat),
    Reserve(Seat),
    Tucked(Seat),
    /// A hunted card being looked at.
    Shown,
    /// The deal round (H8.11).
    Table,
    Studies,
    StudyDiscard,
    /// Studies a seat is choosing from.
    Offered(Seat),
    Held(Seat),
    /// The Twitcher's birds, and their study.
    Twitcher,
    TwitcherStudy,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    Dealing,
    /// Everyone chooses what to keep (H2.4).
    Keeping,
    /// Turns, and the choices within them (`ask`).
    Playing,
    Scoring,
    Over,
}

/// A space in a reserve.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub struct Spot {
    pub habitat: Habitat,
    pub col: u8,
}

/// A bird in a reserve and what is on it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Perch {
    pub card: CardRef,
    pub bird: u8,
    pub eggs: u8,
    pub stored: Purse,
    pub tucked: u8,
    /// A watching bird that has acted since its owner's last turn (H8.1).
    pub watched: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Player {
    pub kept: bool,
    pub food: Purse,
    pub rows: [Vec<Perch>; 3],
    /// Turns left this round.
    pub left: u8,
    /// Birds to drop at the end of this turn (H8.10).
    pub drop: u8,
}

/// What is given up for one more, or in a swap.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", content = "of", rename_all = "camelCase")]
pub enum Paid {
    Card(CardRef),
    Food(Food),
    Egg(Spot),
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    /// H2.4: the birds and the study kept, and the foods.
    Keep {
        birds: Vec<CardRef>,
        study: CardRef,
        food: Purse,
    },
    /// H4: `bird` says what the hidden card is.
    Play {
        card: CardRef,
        bird: u8,
        habitat: Habitat,
        food: Purse,
        eggs: Vec<Spot>,
    },
    /// H5, H6, H7
    Use {
        habitat: Habitat,
    },
    /// A die, and the food for it.
    Take {
        face: Face,
        food: Food,
    },
    /// H5.5
    Reroll,
    /// Food from the supply.
    Pick {
        food: Food,
    },
    /// One entry an egg; `pay` buys one more (H6.2).
    Lay {
        spots: Vec<Spot>,
        pay: Option<Food>,
    },
    DrawPath {
        slot: u8,
    },
    DrawDeck,
    /// One more (H5.2, H7.3), or a power's price.
    Give {
        paid: Paid,
    },
    /// Use a power that also gives to others.
    Yes,
    /// Who takes a die first (H8.8).
    First {
        seat: Seat,
    },
    Copy {
        spot: Spot,
    },
    /// A study, or a bird of the deal round.
    Choose {
        card: CardRef,
    },
    Drop {
        cards: Vec<CardRef>,
    },
    Move {
        habitat: Habitat,
    },
    /// No, or no more.
    Skip,
}

/// One thing still to happen. The ones that need a choice stop in `Hedgerow::ask`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Step {
    /// Take dice of your choice; `base` for the Copse's own (H8.16).
    Dice {
        left: u8,
        base: bool,
    },
    /// Dice showing one food: one or all, stored on a bird or not.
    From {
        food: Food,
        all: bool,
        store: Option<Spot>,
    },
    Any {
        left: u8,
    },
    /// `single`: no bird gets two. `base`: the Meadow's own, with one more to buy.
    Lay {
        left: u8,
        on: Where,
        by: Option<Spot>,
        single: bool,
        base: bool,
    },
    /// `drop`: as many are dropped at the end of the turn (H8.10).
    Draw {
        left: u8,
        drop: bool,
    },
    /// One more, for a price (H5.2, H7.3).
    Extra {
        habitat: Habitat,
    },
    /// The price of `bird`'s power, used by the bird at `spot`.
    Swap {
        spot: Spot,
        bird: u8,
    },
    Confirm {
        spot: Spot,
        bird: u8,
    },
    First,
    Copy {
        spot: Spot,
        hunts: bool,
    },
    More {
        habitat: Habitat,
    },
    Study,
    Deal,
    Drop {
        count: u8,
    },
    Move {
        spot: Spot,
    },
    // The rest needs nobody.
    /// The power of `bird` for the bird at `spot`.
    Power {
        spot: Spot,
        bird: u8,
        sure: bool,
    },
    /// What a swap gives.
    Got {
        spot: Spot,
        bird: u8,
    },
    Call {
        spot: Spot,
    },
    Watch {
        spot: Spot,
    },
    Stir {
        cause: Cause,
    },
    DeckCard,
    Hunt {
        spot: Spot,
        limit: u16,
    },
    Tuck {
        spot: Spot,
        count: u8,
    },
    End,
    Refill,
    Plan,
    Act {
        plan: u8,
        act: u8,
    },
    Next,
}

/// What watching birds may have seen (H8.16).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", content = "of", rename_all = "camelCase")]
pub enum Cause {
    Play(Habitat),
    Lay,
    Hunt,
    Feed,
    /// The Twitcher stirs them all (H11.2).
    All,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Job {
    pub seat: Seat,
    pub step: Step,
}

/// What the requests now out are for, when their results matter.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Due {
    Setup,
    TwitcherStudy,
    Shuffled,
    Rolled,
    Searched { seat: Seat, spot: Spot, food: Food },
    Hunted { seat: Seat, spot: Spot, limit: u16 },
    Planned,
    Studies,
}

/// A scored survey.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Scored {
    /// By seat, then the Twitcher.
    pub counts: Vec<u8>,
    pub points: Vec<i32>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Twitcher {
    pub study: u8,
    pub eggs: u8,
    /// Birds they spotted.
    pub spotted: Vec<u8>,
    /// Cards they took unseen.
    pub unseen: u8,
    /// This round's markers.
    pub marks: i32,
    /// Plans in the game, and those not yet turned up this round.
    pub plans: Vec<u8>,
    pub deck: Vec<u8>,
}

/// One seat's final count (H10.1).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Final {
    pub birds: i32,
    pub studies: Vec<StudyScore>,
    pub surveys: i32,
    pub eggs: i32,
    pub stored: i32,
    pub tucked: i32,
    pub total: i32,
    pub food: i32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct StudyScore {
    pub study: u8,
    pub count: u8,
    pub points: i32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Hedgerow {
    pub cfg: Config,
    pub seats: u8,
    pub zones: Zones<Zone>,
    pub phase: Phase,
    /// Requests are outstanding: nobody may act.
    pub wait: bool,
    pub due: Option<Due>,
    pub start: Seat,
    pub current: Seat,
    /// 0-based.
    pub round: u8,
    pub players: Vec<Player>,
    /// Dice in the feeder.
    pub tray: Vec<Face>,
    /// Foods the Copse's own dice gave this turn.
    pub(crate) taken: Purse,
    pub path: Vec<Option<CardRef>>,
    pub surveys: Vec<u8>,
    pub scored: Vec<Scored>,
    pub(crate) queue: VecDeque<Job>,
    pub ask: Option<Job>,
    pub twitcher: Option<Twitcher>,
    pub events: Vec<Event>,
    /// Everyone's points on the table after each round, the Twitcher last.
    pub history: Vec<Vec<i32>>,
    pub finals: Vec<Final>,
    pub outcome: Option<Standings>,
}

impl Player {
    pub fn perch(&self, at: Spot) -> Option<&Perch> {
        self.rows[at.habitat.idx()].get(usize::from(at.col))
    }

    pub fn row(&self, h: Habitat) -> &[Perch] {
        &self.rows[h.idx()]
    }

    /// Every bird and where it is, the Copse first.
    pub fn perches(&self) -> impl Iterator<Item = (Spot, &Perch)> {
        Habitat::ALL.into_iter().flat_map(move |habitat| {
            let row = self.rows[habitat.idx()].iter().enumerate();
            row.map(move |(col, p)| (Spot { habitat, col: col as u8 }, p))
        })
    }

    pub fn eggs(&self) -> usize {
        self.perches().map(|(_, p)| usize::from(p.eggs)).sum()
    }

    /// Birds where an egg may go (H1.7), and how many each has room for.
    pub fn room(&self, on: Where, by: Option<Spot>) -> Vec<(Spot, u8)> {
        let fits = |at: Spot, p: &Perch| match on {
            Where::Any => true,
            Where::Here => by == Some(at),
            Where::Nest(n) => bird(p.bird).nest.is(n),
            Where::Other(n) => bird(p.bird).nest.is(n) && by != Some(at),
        };
        self.perches()
            .filter(|(at, p)| fits(*at, p) && p.eggs < bird(p.bird).room)
            .map(|(at, p)| (at, bird(p.bird).room - p.eggs))
            .collect()
    }
}
