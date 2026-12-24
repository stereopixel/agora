//! Colossi: drafting cities and raising monuments. Rules: `RULES.md`; tests cite them as `C<n>`.
//!
//! Hidden: hands, and what was buried, sold or discarded. A pick is sealed until everyone has made
//! theirs; one that builds declares the building, so its cost is checked before the card is shown.

pub mod boards;
pub mod bot;
pub mod cards;
pub mod city;
pub mod effect;
mod flow;
pub mod offers;
pub mod pay;
pub mod score;
pub mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, rule_error as err,
};
use cards::{AGES, HAND};
use city::City;
pub use flow::{DEFEAT, VICTORY};
use pay::Pay;
use score::{Column, Final};
use serde::{Deserialize, Serialize};
use view::{PrivateView, PublicView};

/// C1.1
pub const SEATS: (u8, u8) = (3, 7);
/// C2.1
pub const START_COINS: u8 = 3;
/// C3.4
pub const PICKS: u8 = 6;
/// C7.1
pub const SALE: u8 = 3;

/// C2.2: which side of the monuments is in play.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Sides {
    #[default]
    Dealt,
    Day,
    Choose,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Config {
    pub sides: Sides,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Deck(u8),
    /// Guilds not in the third deck: before setup all of them, afterwards those left out (C1.4).
    Guilds,
    Hand(Seat),
    City(Seat),
    /// Under a monument (C6.1).
    Buried(Seat),
    Sold,
    /// Left over at the end of an age (C3.4).
    Discard,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    /// Waiting for the monuments and the guilds.
    Setup,
    /// Everyone picks a side (C2.2).
    Sides,
    /// Waiting for an age's shuffle, then for the hands.
    Shuffling,
    Dealing,
    Pick,
    Over,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    /// C2.2: 0 day, 1 night.
    Side { side: u8 },
    /// C4: `building` is what the card says; `means` says whether it is paid for (C4.4, C8.8).
    Build { card: CardRef, building: CardId, pay: Pay, means: Means },
    /// C6
    Raise { card: CardRef, pay: Pay },
    /// C7
    Sell { card: CardRef },
}

/// How a building came to stand.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Means {
    Paid,
    Chained,
    Gift,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Deed {
    Built { building: CardId, means: Means },
    Raised { stage: u8 },
    Sold,
}

/// One seat's part of a pick, for the table to tell. Public facts only.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Play {
    pub seat: Seat,
    pub deed: Deed,
    pub pay: Pay,
    /// To the bank for the building itself.
    pub fee: u8,
    /// From the bank: the sale, what the building or stage gives, and *Heritage*.
    pub gained: u8,
    /// From the neighbours' purchases, *Toll* included.
    pub earned: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Event {
    Age {
        age: u8,
    },
    Picks {
        age: u8,
        pick: u8,
        plays: Vec<Play>,
    },
    /// C9: `arms` by seat; each city's `conflicts` holds the results.
    War {
        age: u8,
        arms: Vec<u8>,
    },
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Colossi {
    pub seats: u8,
    pub(crate) sides: Sides,
    pub zones: Zones<Zone>,
    pub phase: Phase,
    /// Requests are outstanding: nobody may act.
    pub wait: bool,
    pub age: u8,
    /// Picks made in this age.
    pub pick: u8,
    pub cities: Vec<City>,
    /// This pick's choices, until everyone's are in.
    pub(crate) picks: Vec<Option<Action>>,
    pub events: Vec<Event>,
    /// Everyone's points as they stood after each pick, conflicts included after the sixth.
    pub history: Vec<Vec<i32>>,
    pub finals: Vec<Final>,
    pub outcome: Option<Standings>,
}

impl Colossi {
    pub fn city(&self, seat: Seat) -> &City {
        &self.cities[usize::from(seat)]
    }

    pub(crate) fn city_mut(&mut self, seat: Seat) -> &mut City {
        &mut self.cities[usize::from(seat)]
    }

    /// C1.1
    pub fn left(&self, seat: Seat) -> Seat {
        (seat + 1) % self.seats
    }

    pub fn right(&self, seat: Seat) -> Seat {
        (seat + self.seats - 1) % self.seats
    }

    /// C3.3: who gets this seat's hand.
    pub fn passes_to(&self, seat: Seat) -> Seat {
        if self.age == 2 { self.right(seat) } else { self.left(seat) }
    }
}

impl Game for Colossi {
    const ID: &'static str = "colossi";
    const SEATS: (u8, u8) = SEATS;
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, seats: u8) -> Vec<CardId> {
        cards::deck(seats)
    }

    /// The monuments and their sides, in one draw (C2.1).
    fn random_draws(_: &Config, _: u8) -> usize {
        1
    }

    fn setup(cfg: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(SEATS.0..=SEATS.1).contains(&seats) {
            return Err(err("seats", "Colossi is for 3 to 7 players")); // C1.1
        }
        let mut zones = Zones::new(Zone::Guilds, cards::deck(seats).len() as u16);
        for age in 1..=AGES {
            zones.deal(Zone::Guilds, Zone::Deck(age), cards::age_cards(age, seats).count())?;
        }
        debug_assert_eq!(zones.len(Zone::Deck(1)), HAND * usize::from(seats));
        ctx.random(flow::MONUMENT_DEALS, 1);
        ctx.shuffle(zones.cards(Zone::Guilds).to_vec());
        let city = City { coins: START_COINS, ..City::default() };
        Ok(Self {
            seats,
            sides: cfg.sides,
            zones,
            phase: Phase::Setup,
            wait: true,
            age: 0,
            pick: 0,
            cities: vec![city; usize::from(seats)],
            picks: vec![None; usize::from(seats)],
            events: vec![],
            history: vec![],
            finals: vec![],
            outcome: None,
        })
    }

    fn active_seats(&self) -> SeatSet {
        if self.wait || !self.sealed() {
            return SeatSet::EMPTY;
        }
        (0..self.seats).filter(|&s| self.picks[usize::from(s)].is_none()).collect()
    }

    /// C2.2, C3.2
    fn sealed(&self) -> bool {
        matches!(self.phase, Phase::Sides | Phase::Pick)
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
            return Err(err("not_your_turn", "you have already picked"));
        }
        match (action, self.phase) {
            (Action::Side { side }, Phase::Sides) if *side < 2 => Ok(vec![]),
            (Action::Build { card, building, pay, means }, Phase::Pick) => {
                self.check_hand(seat, *card)?;
                self.check_build(seat, *building, *pay, *means, pk)?;
                Ok(vec![*card])
            }
            (Action::Raise { card, pay }, Phase::Pick) => {
                self.check_hand(seat, *card)?;
                self.check_raise(seat, *pay)?;
                Ok(vec![])
            }
            (Action::Sell { card }, Phase::Pick) => {
                self.check_hand(seat, *card)?;
                Ok(vec![])
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    fn apply(
        &mut self,
        seat: Seat,
        action: &Action,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.reveals(seat, action, pk)?;
        if let Action::Build { card, building, .. } = action
            && pk.get(*card) != Some(*building)
        {
            return Err(err("not_that_card", "that card isn't the building you named")); // C3.7
        }
        self.picks[usize::from(seat)] = Some(action.clone());
        if self.picks.iter().all(Option::is_some) {
            self.settle(ctx)?;
        }
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn resolve(
        &mut self,
        results: &[Resolved],
        _: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match self.phase {
            Phase::Setup => self.hand_out_monuments(results, ctx)?,
            Phase::Shuffling => self.deal(ctx)?,
            Phase::Dealing => self.phase = Phase::Pick,
            _ => {}
        }
        self.wait = !ctx.is_empty();
        Ok(())
    }

    fn public_view(&self, _: &PublicKnowledge) -> PublicView {
        view::public(self)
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

    /// C11
    fn achievements(&self, seat: Seat) -> Vec<&'static str> {
        let (Some(out), Some(f)) = (&self.outcome, self.finals.get(usize::from(seat))) else {
            return vec![];
        };
        let city = self.city(seat);
        let won = out.winners().any(|s| s == seat);
        let mut got = vec![];
        if won {
            got.push("colossi.win");
        }
        if won && city.next_stage().is_none() {
            got.push("colossi.crowned");
        }
        if f.column(Column::Learning) >= 30 {
            got.push("colossi.scholar");
        }
        if city.conflicts.iter().all(|c| c.points > 0) {
            got.push("colossi.conqueror");
        }
        got
    }
}
