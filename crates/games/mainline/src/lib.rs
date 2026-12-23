//! Mainline: claiming railway routes across Europe. Rules: `RULES.md`; tests cite them as `L<n>`.
//!
//! Hidden: hands and tickets. A payment shows its cards, so the engine only branches on faces in
//! [`PublicKnowledge`]; tickets are shown at the end. A deck's top is the *front* of its zone.

pub mod bot;
mod flow;
pub mod map;
pub mod rules;
pub mod view;

use agora_core::{
    CardId, CardRef, Ctx, Game, PublicKnowledge, Resolved, RuleError, RuleResult, Seat,
    SeatKnowledge, SeatSet, Standings, Zones, distinct, rule_error as err,
};
use map::{CITIES, LONG, REGULAR, ROUTES};
use rules::{Card, Colour, SEATS, STATIONS, TRAIN_CARDS, TRAINS, TicketScore};
use serde::{Deserialize, Serialize};
use view::{PrivateView, PublicView};

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Config {}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum Zone {
    Deck,
    Discard,
    /// The face-up cards; which place each is in is `Mainline::row`.
    Row,
    Hand(Seat),
    /// Laid down for a tunnel that isn't settled yet (L7.1).
    Laid,
    /// Turned over for it.
    Turned,
    LongTickets,
    Tickets,
    /// Tickets a seat is choosing from.
    Offered(Seat),
    Held(Seat),
    /// Out of the game, unseen (L2.2, L2.3).
    Box,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    /// Waiting for the first shuffles.
    Shuffling,
    /// Waiting for each seat's four tickets to be mixed, and the start seat (L2.3, L2.4).
    Mixing,
    /// Waiting for the hands and the row.
    Dealing,
    /// Everyone chooses their first tickets (L2.3).
    FirstTickets,
    Turn,
    /// The current seat adds cards for a tunnel, or gives up (L7).
    Tunnel,
    /// The current seat chooses from drawn tickets (L8.1).
    Tickets,
    /// Waiting for the tickets to be shown.
    Scoring,
    Over,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Dig {
    pub route: u8,
    /// The colour played; `None` for locomotives only (L7.3).
    pub colour: Option<Colour>,
    /// Cards still to turn over.
    pub turning: u8,
    pub extra: u8,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Player {
    pub trains: u8,
    pub stations: Vec<u8>,
    /// Route points (L5.3).
    pub points: i32,
    /// The longest line now, in spaces, and its routes in order (L11.4).
    pub longest: u8,
    pub line: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Action {
    /// L2.3, L8.1
    KeepTickets {
        cards: Vec<CardRef>,
    },
    /// L4: the card in this place of the row.
    TakeRow {
        slot: u8,
    },
    /// L4: blind.
    TakeDeck,
    /// L5
    Claim {
        route: u8,
        cards: Vec<CardRef>,
    },
    /// L7.2
    PayTunnel {
        cards: Vec<CardRef>,
    },
    /// L7.4
    LeaveTunnel,
    DrawTickets,
    /// L9
    Build {
        city: u8,
        cards: Vec<CardRef>,
    },
    /// L3.1
    Pass,
}

/// What happened, for the table to tell. Public facts only.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Event {
    TookRow {
        seat: Seat,
        slot: u8,
        card: Card,
    },
    TookDeck {
        seat: Seat,
    },
    /// L4.4
    RowCleared {
        cards: Vec<Card>,
    },
    Claimed {
        seat: Seat,
        route: u8,
        cards: Vec<Card>,
        points: i32,
    },
    /// The cards laid for a tunnel, then what was turned over and what it costs.
    Dug {
        seat: Seat,
        route: u8,
        cards: Vec<Card>,
        turned: Vec<Card>,
        extra: u8,
    },
    LeftTunnel {
        seat: Seat,
        route: u8,
    },
    Built {
        seat: Seat,
        city: u8,
        cards: Vec<Card>,
    },
    DrewTickets {
        seat: Seat,
        count: u8,
    },
    KeptTickets {
        seat: Seat,
        count: u8,
    },
    Passed {
        seat: Seat,
    },
    /// L10.1
    LastRound {
        seat: Seat,
    },
}

/// One seat's final count (L11).
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Final {
    pub routes: i32,
    pub tickets: TicketScore,
    pub stations: i32,
    pub express: i32,
    pub total: i32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Mainline {
    pub seats: u8,
    pub zones: Zones<Zone>,
    pub phase: Phase,
    /// Requests are outstanding: nobody may act.
    pub wait: bool,
    pub start: Seat,
    pub current: Seat,
    /// The current seat has taken its first card (L4.1).
    pub drawn: bool,
    pub row: Vec<Option<CardRef>>,
    /// Rows cleared one after another (L4.4).
    pub(crate) cleared: u8,
    /// Seats done with their first tickets.
    pub chosen: SeatSet,
    pub owners: Vec<Option<Seat>>,
    pub players: Vec<Player>,
    pub dig: Option<Dig>,
    /// Turns left once the last round has begun (L10.1).
    pub last: Option<u8>,
    pub(crate) passes: u8,
    pub events: Vec<Event>,
    /// Everyone's route points after each full round.
    pub history: Vec<Vec<i32>>,
    pub finals: Vec<Final>,
    pub outcome: Option<Standings>,
}

impl Mainline {
    pub fn player(&self, seat: Seat) -> &Player {
        &self.players[usize::from(seat)]
    }

    pub(crate) fn pl(&mut self, seat: Seat) -> &mut Player {
        &mut self.players[usize::from(seat)]
    }

    /// L5.4: closed to everyone, or already this seat's other half.
    pub fn closed(&self, route: u8, seat: Option<Seat>) -> bool {
        let r = &ROUTES[usize::from(route)];
        let Some(owner) = r.twin.and_then(|t| self.owners[usize::from(t)]) else { return false };
        self.seats <= 3 || Some(owner) == seat
    }

    /// L5.2, L5.4: whether `seat` could claim this route with the right cards.
    pub fn may_claim(&self, seat: Seat, route: u8) -> RuleResult<()> {
        let Some(r) = ROUTES.get(usize::from(route)) else {
            return Err(err("no_route", "there is no such route"));
        };
        if self.owners[usize::from(route)].is_some() {
            return Err(err("route_taken", "that route is taken"));
        }
        if self.closed(route, Some(seat)) {
            return Err(err(
                "double_route",
                "the other line of this double route is already taken",
            ));
        }
        if self.player(seat).trains < r.len {
            return Err(err("no_trains", "you don't have enough trains left"));
        }
        Ok(())
    }

    pub(crate) fn legal_seat(&self, seat: Seat) -> bool {
        self.active_seats().contains(seat)
    }

    pub fn station_at(&self, city: u8) -> Option<Seat> {
        self.players.iter().position(|p| p.stations.contains(&city)).map(|s| s as Seat)
    }

    /// L9.1, L9.2: whether `seat` could build here, and what it costs.
    pub fn may_build(&self, seat: Seat, city: u8) -> RuleResult<usize> {
        if usize::from(city) >= CITIES.len() {
            return Err(err("no_city", "there is no such city"));
        }
        if self.station_at(city).is_some() {
            return Err(err("station_taken", "that city already has a station"));
        }
        let built = self.player(seat).stations.len();
        if built >= usize::from(STATIONS) {
            return Err(err("no_stations", "you have built all your stations"));
        }
        Ok(built + 1)
    }

    /// L4.2: whether this seat may take the card in `slot` now.
    fn may_take(&self, slot: u8, pk: &PublicKnowledge) -> RuleResult<CardRef> {
        let card = self.row.get(usize::from(slot)).copied().flatten();
        let card = card.ok_or_else(|| err("empty_slot", "there is no card there"))?;
        if self.drawn && self.face(card, pk)?.is_none() {
            return Err(err("second_locomotive", "a face-up locomotive can't be the second card"));
        }
        Ok(card)
    }

    pub(crate) fn can_take_any(&self, pk: &PublicKnowledge) -> bool {
        !self.zones.is_empty(Zone::Deck)
            || (0..self.row.len() as u8).any(|s| self.may_take(s, pk).is_ok())
    }

    pub(crate) fn face(&self, card: CardRef, pk: &PublicKnowledge) -> RuleResult<Card> {
        pk.get(card)
            .and_then(rules::card)
            .ok_or_else(|| err("hidden_card", "that card isn't face up"))
    }

    pub(crate) fn faces(&self, cards: &[CardRef], pk: &PublicKnowledge) -> RuleResult<Vec<Card>> {
        cards.iter().map(|&c| self.face(c, pk)).collect()
    }

    fn check_hand(&self, seat: Seat, cards: &[CardRef]) -> RuleResult<()> {
        if !distinct(cards) || cards.iter().any(|&c| !self.zones.contains(Zone::Hand(seat), c)) {
            return Err(err("not_in_hand", "play cards from your hand, each once"));
        }
        Ok(())
    }

    fn check_keep(&self, seat: Seat, cards: &[CardRef]) -> RuleResult<()> {
        let least = if self.phase == Phase::FirstTickets { rules::KEEP_FIRST } else { 1 };
        if !distinct(cards) || cards.iter().any(|&c| !self.zones.contains(Zone::Offered(seat), c)) {
            return Err(err("not_offered", "keep tickets you were dealt, each once"));
        }
        if cards.len() < least {
            return Err(err("too_few_tickets", format!("keep at least {least}")));
        }
        Ok(())
    }
}

impl Game for Mainline {
    const ID: &'static str = "mainline";
    const SEATS: (u8, u8) = SEATS;
    const HAS_BOT: bool = true;

    type Config = Config;
    type Action = Action;
    type PublicView = PublicView;
    type PrivateView = PrivateView;
    type Outcome = Standings;

    fn deck(_: &Config, _: u8) -> Vec<CardId> {
        rules::deck()
    }

    /// Only the start seat (L2.4).
    fn random_draws(_: &Config, _: u8) -> usize {
        8
    }

    fn setup(_: &Config, seats: u8, ctx: &mut Ctx) -> RuleResult<Self> {
        if !(SEATS.0..=SEATS.1).contains(&seats) {
            return Err(err("seats", "Mainline is for 2 to 5 players")); // L1.1
        }
        let mut zones = Zones::new(Zone::Deck, rules::deck().len() as u16);
        let tickets = zones.cards(Zone::Deck)[TRAIN_CARDS..].to_vec();
        for (i, c) in tickets.into_iter().enumerate() {
            let to = if i < LONG.len() { Zone::LongTickets } else { Zone::Tickets };
            zones.move_card(c, Zone::Deck, to)?;
        }
        debug_assert_eq!(zones.len(Zone::Tickets), REGULAR.len());
        for z in [Zone::Deck, Zone::LongTickets, Zone::Tickets] {
            ctx.shuffle(zones.cards(z).to_vec());
        }
        let player =
            Player { trains: TRAINS, stations: vec![], points: 0, longest: 0, line: vec![] };
        Ok(Self {
            seats,
            zones,
            phase: Phase::Shuffling,
            wait: true,
            start: 0,
            current: 0,
            drawn: false,
            row: vec![None; rules::ROW],
            cleared: 0,
            chosen: SeatSet::EMPTY,
            owners: vec![None; ROUTES.len()],
            players: vec![player; usize::from(seats)],
            dig: None,
            last: None,
            passes: 0,
            events: vec![],
            history: vec![],
            finals: vec![],
            outcome: None,
        })
    }

    fn active_seats(&self) -> SeatSet {
        if self.wait {
            return SeatSet::EMPTY;
        }
        match self.phase {
            Phase::FirstTickets => (0..self.seats).filter(|&s| !self.chosen.contains(s)).collect(),
            Phase::Turn | Phase::Tunnel | Phase::Tickets => SeatSet::one(self.current),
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
        // L4.1: after the first card, only a second one.
        let fresh =
            || if self.drawn { Err(err("take_second", "take your second card")) } else { Ok(()) };
        match (action, self.phase) {
            (Action::KeepTickets { cards }, Phase::FirstTickets | Phase::Tickets) => {
                self.check_keep(seat, cards)?;
            }
            (Action::TakeRow { slot }, Phase::Turn) => {
                self.may_take(*slot, pk)?;
            }
            (Action::TakeDeck, Phase::Turn) => {
                if self.zones.is_empty(Zone::Deck) {
                    return Err(err("empty_deck", "the deck is empty"));
                }
            }
            (Action::Claim { route, cards }, Phase::Turn) => {
                fresh()?;
                self.may_claim(seat, *route)?;
                self.check_hand(seat, cards)?;
                if cards.len() != usize::from(ROUTES[usize::from(*route)].len) {
                    return Err(err("wrong_count", "play one card for each space"));
                }
                return Ok(cards.clone());
            }
            (Action::Build { city, cards }, Phase::Turn) => {
                fresh()?;
                let cost = self.may_build(seat, *city)?;
                self.check_hand(seat, cards)?;
                if cards.len() != cost {
                    return Err(err("wrong_count", format!("this station costs {cost} cards")));
                }
                return Ok(cards.clone());
            }
            (Action::PayTunnel { cards }, Phase::Tunnel) => {
                self.check_hand(seat, cards)?;
                let need = self.dig.as_ref().map_or(0, |d| usize::from(d.extra));
                if cards.len() != need {
                    return Err(err("wrong_count", format!("the tunnel takes {need} more")));
                }
                return Ok(cards.clone());
            }
            (Action::LeaveTunnel, Phase::Tunnel) => {}
            (Action::DrawTickets, Phase::Turn) => {
                fresh()?;
                if self.zones.is_empty(Zone::Tickets) {
                    return Err(err("no_tickets", "there are no tickets left"));
                }
            }
            (Action::Pass, Phase::Turn) => {
                fresh()?;
                if self.can_take_any(pk) || !self.zones.is_empty(Zone::Tickets) {
                    return Err(err("cannot_pass", "there is still something to draw"));
                }
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(vec![])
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
        match self.phase {
            Phase::Shuffling => self.deal(ctx)?,
            Phase::Mixing => self.show_hands(results, ctx)?,
            Phase::Scoring => self.count(pk)?,
            _ => {}
        }
        if ctx.is_empty() {
            self.run(pk, ctx)?;
        }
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
        let mut got = vec![];
        if out.winners().any(|s| s == seat) {
            got.push("mainline.win");
        }
        if f.express > 0 {
            got.push("mainline.express");
        }
        if f.tickets.missed.is_empty() && f.tickets.done.len() >= 5 {
            got.push("mainline.punctual");
        }
        got
    }
}
