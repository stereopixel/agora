//! Hedgerow: drawing wild birds to your reserve. Rules: `RULES.md`; tests cite them as `H<n>`.
//!
//! Hidden: hands, studies, the deck, and what is tucked. The engine only branches on faces in
//! [`PublicKnowledge`]: a bird is named by the action that plays it and shown before it lands. A deck's top
//! is the *front* of its zone.

pub mod birds;
pub mod bot;
pub mod cards;
mod flow;
mod legal;
mod powers;
pub mod rules;
pub mod twitcher;
pub mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, Place, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, distinct, rule_error as err,
};
use birds::BIRDS;
use cards::{STUDIES, Where, bird};
use rules::{Face, Food, Habitat, Purse, SEATS, TURNS};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use view::{PrivateView, PublicView};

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

/// What happened, for the table to tell. Public facts only.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Event {
    Kept {
        seat: Seat,
        birds: u8,
    },
    Rolled {
        tray: Vec<Face>,
    },
    Used {
        seat: Seat,
        habitat: Habitat,
    },
    Played {
        seat: Seat,
        bird: u8,
        spot: Spot,
        food: Purse,
        eggs: Vec<Spot>,
    },
    /// A die taken; `spot` if it was stored.
    Took {
        seat: Seat,
        face: Face,
        food: Food,
        spot: Option<Spot>,
    },
    /// Food from the supply; `spot` if it was stored.
    Gained {
        seat: Seat,
        food: Food,
        count: u8,
        spot: Option<Spot>,
    },
    Laid {
        seat: Seat,
        spots: Vec<Spot>,
    },
    DrewPath {
        seat: Seat,
        slot: u8,
        bird: u8,
    },
    DrewDeck {
        seat: Seat,
        count: u8,
    },
    /// A power starts; `bird` is whose power it is when it is copied.
    Power {
        seat: Seat,
        spot: Spot,
        bird: u8,
    },
    /// Given up for one more or for a swap: a card (tucked or not), a food or an egg.
    Gave {
        seat: Seat,
        paid: Paid,
    },
    /// Cards laid under a bird, unseen.
    Tucked {
        seat: Seat,
        spot: Spot,
        count: u8,
    },
    Hunted {
        seat: Seat,
        spot: Spot,
        bird: u8,
        caught: bool,
    },
    Searched {
        seat: Seat,
        spot: Spot,
        dice: Vec<Face>,
        food: Food,
        found: bool,
    },
    Studied {
        seat: Seat,
    },
    Dealt {
        birds: Vec<u8>,
    },
    Chose {
        seat: Seat,
        bird: u8,
    },
    Dropped {
        seat: Seat,
        count: u8,
    },
    Moved {
        seat: Seat,
        from: Spot,
        to: Spot,
    },
    Refilled {
        slots: Vec<u8>,
    },
    Planned {
        plan: u8,
    },
    TwitcherFed {
        face: Face,
        count: u8,
    },
    TwitcherLaid {
        count: u8,
    },
    TwitcherDrew,
    TwitcherSpotted {
        bird: u8,
        slot: u8,
    },
    TwitcherMarked {
        by: i32,
    },
    Surveyed {
        round: u8,
        counts: Vec<u8>,
        points: Vec<i32>,
    },
    Round {
        round: u8,
        start: Seat,
    },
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

/// Studies follow the birds in the deck of slots.
pub const STUDY_IDS: u16 = 200;

pub fn deck() -> Vec<CardId> {
    let studies = (0..STUDIES.len() as u16).map(|i| CardId(STUDY_IDS + i));
    (0..BIRDS.len() as u16).map(CardId).chain(studies).collect()
}

/// The bird on a card.
pub fn bird_id(id: CardId) -> Option<u8> {
    (usize::from(id.0) < BIRDS.len()).then_some(id.0 as u8)
}

pub fn study_id(id: CardId) -> Option<u8> {
    let i = id.0.checked_sub(STUDY_IDS)?;
    (usize::from(i) < STUDIES.len()).then_some(i as u8)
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

impl Hedgerow {
    pub fn player(&self, seat: Seat) -> &Player {
        &self.players[usize::from(seat)]
    }

    pub(crate) fn pl(&mut self, seat: Seat) -> &mut Player {
        &mut self.players[usize::from(seat)]
    }

    pub(crate) fn perch_mut(&mut self, seat: Seat, at: Spot) -> RuleResult<&mut Perch> {
        self.pl(seat).rows[at.habitat.idx()]
            .get_mut(usize::from(at.col))
            .ok_or_else(|| err("no_bird", "there is no bird there"))
    }

    /// Seats clockwise from this one.
    pub(crate) fn from(&self, seat: Seat) -> impl Iterator<Item = Seat> + use<> {
        let n = self.seats;
        (0..n).map(move |i| (seat + i) % n)
    }

    /// The face-up bird in a place of the path.
    pub fn path_bird(&self, slot: usize, pk: &PublicKnowledge) -> Option<u8> {
        self.path.get(slot).copied().flatten().and_then(|c| pk.get(c)).and_then(bird_id)
    }

    /// H4: whether `seat` may play this bird here for this price.
    pub fn may_play(
        &self,
        seat: Seat,
        id: u8,
        habitat: Habitat,
        food: &Purse,
        eggs: &[Spot],
    ) -> RuleResult<()> {
        let b = BIRDS.get(usize::from(id)).ok_or_else(|| err("no_bird", "no such bird"))?;
        let p = self.player(seat);
        let col = p.row(habitat).len();
        if !b.lives_in(habitat) {
            return Err(err("wrong_habitat", "that bird doesn't live there"));
        }
        if col >= rules::SPACES {
            return Err(err("habitat_full", "that habitat is full"));
        }
        if food.iter().zip(&p.food).any(|(pay, have)| pay > have) {
            return Err(err("no_food", "you don't have that food"));
        }
        if !b.cost.paid_by(food) {
            return Err(err("wrong_food", "that isn't what the bird costs"));
        }
        if eggs.len() != rules::egg_cost(col) {
            let n = rules::egg_cost(col);
            return Err(err("wrong_eggs", format!("this space costs {n} eggs")));
        }
        for at in eggs {
            let need = eggs.iter().filter(|e| *e == at).count();
            if p.perch(*at).is_none_or(|b| usize::from(b.eggs) < need) {
                return Err(err("no_egg", "there is no egg there to pay with"));
            }
        }
        Ok(())
    }

    fn check_hand(&self, seat: Seat, cards: &[CardRef]) -> RuleResult<()> {
        if !distinct(cards) || cards.iter().any(|&c| !self.zones.contains(Zone::Hand(seat), c)) {
            return Err(err("not_in_hand", "choose birds in your hand, each once"));
        }
        Ok(())
    }

    fn check_keep(
        &self,
        seat: Seat,
        birds: &[CardRef],
        study: CardRef,
        food: &Purse,
    ) -> RuleResult<()> {
        self.check_hand(seat, birds)?;
        if !self.zones.contains(Zone::Offered(seat), study) {
            return Err(err("not_offered", "keep one of your two studies"));
        }
        if food.iter().any(|&n| n > 1) || usize::from(rules::total(food)) + birds.len() != 5 {
            return Err(err("wrong_food", "give back one food for each bird you keep"));
        }
        Ok(())
    }

    /// A choice in the middle of a turn: whether this answers what is asked.
    fn check_answer(&self, seat: Seat, action: &Action, pk: &PublicKnowledge) -> RuleResult<()> {
        let Some(Job { step, .. }) = &self.ask else { return Err(RuleError::wrong_phase()) };
        let p = self.player(seat);
        match (action, step) {
            (Action::Skip, Step::Drop { .. } | Step::Study | Step::Deal) => {
                Err(err("must_choose", "choose first"))
            }
            (Action::Skip | Action::Yes, Step::Confirm { .. }) | (Action::Skip, _) => Ok(()),
            (Action::Take { face, food }, Step::Dice { .. }) => {
                if !self.tray.contains(face) || !face.gives(*food) {
                    return Err(err("no_die", "no die in the feeder shows that"));
                }
                Ok(())
            }
            (Action::Reroll, Step::Dice { .. } | Step::From { .. }) => {
                if !rules::alike(&self.tray) {
                    return Err(err("no_reroll", "the dice don't all show the same"));
                }
                Ok(())
            }
            (Action::Pick { .. }, Step::Any { .. }) => Ok(()),
            (Action::Lay { spots, pay }, Step::Lay { left, on, by, single, base }) => {
                self.check_lay(p, spots, *pay, (*left, *on, *by, *single, *base))
            }
            (Action::DrawPath { slot }, Step::Draw { .. }) => self
                .path_bird(usize::from(*slot), pk)
                .map(|_| ())
                .ok_or_else(|| err("empty_slot", "there is no bird there")),
            (Action::DrawDeck, Step::Draw { .. }) => {
                if !self.can_deal() {
                    return Err(err("empty_deck", "there is no bird left to draw"));
                }
                Ok(())
            }
            (Action::Give { paid }, Step::Extra { habitat }) => match (paid, habitat) {
                (Paid::Card(c), Habitat::Copse) => self.check_hand(seat, &[*c]),
                (Paid::Egg(at), Habitat::Mere) => self.check_egg(seat, *at, None),
                _ => Err(err("wrong_price", "that isn't the price")),
            },
            (Action::Give { paid }, Step::Swap { spot, bird: b }) => {
                self.check_price(seat, *paid, *spot, *b)
            }
            (Action::First { seat }, Step::First) if *seat < self.seats => Ok(()),
            (Action::Copy { spot: at }, Step::Copy { spot, hunts }) => {
                let ok = at.habitat == spot.habitat
                    && at != spot
                    && p.perch(*at).is_some_and(|o| bird(o.bird).copied(*hunts));
                if ok { Ok(()) } else { Err(err("no_copy", "that power can't be copied")) }
            }
            (Action::Play { card, bird, habitat, food, eggs }, Step::More { habitat: h }) => {
                if habitat != h {
                    return Err(err("wrong_habitat", "play it in the same habitat"));
                }
                self.check_hand(seat, &[*card])?;
                self.may_play(seat, *bird, *habitat, food, eggs)
            }
            (Action::Choose { card }, Step::Study) => {
                if !self.zones.contains(Zone::Offered(seat), *card) {
                    return Err(err("not_offered", "choose one of the two"));
                }
                Ok(())
            }
            (Action::Choose { card }, Step::Deal) => {
                if !self.zones.contains(Zone::Table, *card) {
                    return Err(err("not_offered", "choose one of the birds dealt"));
                }
                Ok(())
            }
            (Action::Drop { cards }, Step::Drop { count }) => {
                self.check_hand(seat, cards)?;
                if cards.len() != usize::from(*count) {
                    return Err(err("wrong_count", format!("drop {count}")));
                }
                Ok(())
            }
            (Action::Move { habitat }, Step::Move { spot }) => {
                if !self.moves(seat, *spot).contains(habitat) {
                    return Err(err("no_move", "it can't move there"));
                }
                Ok(())
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn check_lay(
        &self,
        p: &Player,
        spots: &[Spot],
        pay: Option<Food>,
        (left, on, by, single, base): (u8, Where, Option<Spot>, bool, bool),
    ) -> RuleResult<()> {
        if let Some(f) = pay {
            if !base || !rules::one_more(p.row(Habitat::Meadow).len()) {
                return Err(err("no_extra", "you can't buy one more here"));
            }
            if p.food[f.idx()] == 0 {
                return Err(err("no_food", "you don't have that food"));
            }
        }
        let n = usize::from(left) + usize::from(pay.is_some());
        let room = p.room(on, by);
        let full: usize = room.iter().map(|(_, n)| if single { 1 } else { usize::from(*n) }).sum();
        if spots.len() != n.min(full) || (pay.is_some() && n > full) {
            return Err(err("wrong_eggs", format!("lay {} eggs", n.min(full))));
        }
        for at in spots {
            let here = spots.iter().filter(|s| *s == at).count();
            let fits = room.iter().find(|(s, _)| s == at).map_or(0, |(_, n)| usize::from(*n));
            if here > fits || (single && here > 1) {
                return Err(err("no_room", "there is no room for that egg"));
            }
        }
        Ok(())
    }

    /// An egg to pay with, not from the bird at `but`.
    fn check_egg(&self, seat: Seat, at: Spot, but: Option<Spot>) -> RuleResult<()> {
        if Some(at) == but || self.player(seat).perch(at).is_none_or(|p| p.eggs == 0) {
            return Err(err("no_egg", "there is no egg there to give"));
        }
        Ok(())
    }

    fn check_price(&self, seat: Seat, paid: Paid, spot: Spot, id: u8) -> RuleResult<()> {
        use cards::{Eff, Give};
        let Eff::Swap(give, _) = bird(id).eff() else { return Err(RuleError::wrong_phase()) };
        let food = |f: Food| {
            if self.player(seat).food[f.idx()] == 0 {
                return Err(err("no_food", "you don't have that food"));
            }
            Ok(())
        };
        match (give, paid) {
            (Give::Tuck, Paid::Card(c)) => self.check_hand(seat, &[c]),
            (Give::Egg, Paid::Egg(at)) => self.check_egg(seat, at, Some(spot)),
            (Give::Any, Paid::Food(f)) => food(f),
            (Give::Food(want), Paid::Food(f)) if want == f => food(f),
            _ => Err(err("wrong_price", "that isn't the price")),
        }
    }
}

impl Game for Hedgerow {
    const ID: &'static str = "hedgerow";
    const SEATS: (u8, u8) = SEATS;
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        deck()
    }

    /// One a roll: with every seat rolling on every one of its birds each turn, and a refill each time,
    /// a game still ends well under this.
    fn random_draws(_: &Config, seats: u8) -> usize {
        usize::from(TURNS.iter().sum::<u8>()) * usize::from(seats) * 16 + 64
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        Self::open(cfg, seats, ctx)
    }

    fn active_seats(&self) -> SeatSet {
        if self.wait {
            return SeatSet::EMPTY;
        }
        match self.phase {
            Phase::Keeping => (0..self.seats).filter(|&s| !self.player(s).kept).collect(),
            Phase::Playing => SeatSet::one(self.ask.as_ref().map_or(self.current, |j| j.seat)),
            _ => SeatSet::EMPTY,
        }
    }

    fn bot(&self, sk: &SeatKnowledge) -> Option<Action> {
        bot::choose(self, sk)
    }

    fn reveals(
        &self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        if !self.active_seats().contains(seat) {
            return Err(err("not_your_turn", "it isn't your turn"));
        }
        match (action, self.phase) {
            (Action::Keep { birds, study, food }, Phase::Keeping) => {
                self.check_keep(seat, birds, *study, food)?;
            }
            (_, Phase::Playing) if self.ask.is_some() => self.check_answer(seat, action, pk)?,
            (Action::Use { .. }, Phase::Playing) => {}
            (Action::Play { card, bird, habitat, food, eggs }, Phase::Playing) => {
                self.check_hand(seat, &[*card])?;
                self.may_play(seat, *bird, *habitat, food, eggs)?;
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(match action {
            Action::Play { card, .. } => vec![*card],
            _ => vec![],
        })
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.reveals(seat, action, pk)?;
        self.act(seat, action, pk, ctx)?;
        self.run(pk, ctx)?;
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.fulfilled(results, pk, ctx)?;
        self.run(pk, ctx)?;
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn public_view(&self, pk: &PublicKnowledge) -> PublicView {
        view::public(self, pk)
    }

    fn private_view(&self, sk: &SeatKnowledge) -> PrivateView {
        view::private(self, sk)
    }

    fn legal_actions(&self, sk: &SeatKnowledge) -> Vec<Action> {
        if !self.active_seats().contains(sk.seat) {
            return vec![];
        }
        self.legal(sk)
    }

    fn outcome(&self) -> Option<&Standings> {
        self.outcome.as_ref()
    }

    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let (Some(out), Some(f)) = (&self.outcome, self.finals.get(usize::from(seat))) else {
            return vec![];
        };
        let won = out.winners().any(|s| s == seat);
        let p = self.player(seat);
        let mut got = vec![];
        if won {
            got.push("hedgerow.win");
        }
        if f.total >= 100 {
            got.push("hedgerow.hundred");
        }
        if p.rows.iter().any(|r| r.len() == rules::SPACES) {
            got.push("hedgerow.full");
        }
        if p.perches().any(|(_, b)| b.tucked >= 6) {
            got.push("hedgerow.flock");
        }
        if won && self.twitcher.is_some() && self.cfg.twitcher == Keenness::Obsessed {
            got.push("hedgerow.twitcher");
        }
        got
    }
}

/// Alone: first if you beat the Twitcher, second if not (H11.8).
pub(crate) fn alone(score: i32, won: bool) -> Standings {
    Standings(vec![Place { seat: 0, score: i64::from(score), rank: if won { 1 } else { 2 } }])
}
