//! What the table shows everyone, and what one seat sees of its own.

use crate::rules::{self, Card, Colour};
use crate::{Event, Final, Mainline, Phase, Zone};
use agora_core::{CardRef, PublicKnowledge, Seat, SeatKnowledge, Standings};
use serde::Serialize;

/// How many of the latest events a view carries: more than one move can make.
const RECENT: usize = 40;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerView {
    pub trains: u8,
    pub stations: Vec<u8>,
    pub points: i32,
    pub longest: u8,
    pub line: Vec<u8>,
    pub hand: usize,
    pub tickets: usize,
    /// Tickets being chosen from now.
    pub offered: usize,
}

/// `card: null` in the row is an empty place; a locomotive is `{ colour: null }`.
#[derive(Clone, Debug, Serialize)]
pub struct Shown {
    pub colour: Card,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DigView {
    pub route: u8,
    pub colour: Option<Colour>,
    pub laid: Vec<Card>,
    pub turned: Vec<Card>,
    pub extra: u8,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub phase: Phase,
    pub start: Seat,
    /// Whose turn it is; `null` while everyone chooses tickets, and at the end.
    pub current: Option<Seat>,
    pub drawn: bool,
    pub chosen: Vec<Seat>,
    pub row: Vec<Option<Shown>>,
    pub deck: usize,
    pub discard: usize,
    pub tickets: usize,
    pub owners: Vec<Option<Seat>>,
    /// Routes closed to everyone (L5.4).
    pub closed: Vec<u8>,
    pub players: Vec<PlayerView>,
    pub dig: Option<DigView>,
    /// Turns left in the last round.
    pub last: Option<u8>,
    /// The latest events, and how many there have been in all.
    pub events: Vec<Event>,
    pub event_count: usize,
    pub history: Vec<Vec<i32>>,
    pub finals: Vec<Final>,
    pub outcome: Option<Standings>,
}

pub(crate) fn public(g: &Mainline, pk: &PublicKnowledge) -> PublicView {
    let known = |c: CardRef| pk.get(c).and_then(rules::card);
    let faces = |z: Zone| g.zones.cards(z).iter().filter_map(|&c| known(c)).collect::<Vec<_>>();
    PublicView {
        phase: g.phase,
        start: g.start,
        current: matches!(g.phase, Phase::Turn | Phase::Tunnel | Phase::Tickets)
            .then_some(g.current),
        drawn: g.drawn,
        chosen: g.chosen.iter().collect(),
        row: g.row.iter().map(|c| c.and_then(known).map(|colour| Shown { colour })).collect(),
        deck: g.zones.len(Zone::Deck),
        discard: g.zones.len(Zone::Discard),
        tickets: g.zones.len(Zone::Tickets),
        owners: g.owners.clone(),
        closed: (0..g.owners.len() as u8)
            .filter(|&r| g.owners[usize::from(r)].is_none() && g.closed(r, None))
            .collect(),
        players: (0..g.seats)
            .map(|s| {
                let p = g.player(s);
                PlayerView {
                    trains: p.trains,
                    stations: p.stations.clone(),
                    points: p.points,
                    longest: p.longest,
                    line: p.line.clone(),
                    hand: g.zones.len(Zone::Hand(s)),
                    tickets: g.zones.len(Zone::Held(s)),
                    offered: g.zones.len(Zone::Offered(s)),
                }
            })
            .collect(),
        dig: g.dig.as_ref().map(|d| DigView {
            route: d.route,
            colour: d.colour,
            laid: faces(Zone::Laid),
            turned: faces(Zone::Turned),
            extra: d.extra,
        }),
        last: g.last,
        events: g.events[g.events.len().saturating_sub(RECENT)..].to_vec(),
        event_count: g.events.len(),
        history: g.history.clone(),
        finals: g.finals.clone(),
        outcome: g.outcome.clone(),
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HandCard {
    pub card: CardRef,
    pub colour: Card,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TicketView {
    pub card: CardRef,
    pub ticket: u8,
    /// Your own routes join its cities.
    pub done: bool,
    /// Done only by borrowing a route through a station (L9.3), as things stand.
    pub borrowed: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    pub hand: Vec<HandCard>,
    pub tickets: Vec<TicketView>,
    pub offered: Vec<TicketView>,
}

pub(crate) fn private(g: &Mainline, sk: &SeatKnowledge) -> PrivateView {
    let seat = sk.seat;
    let hand = g.zones.cards(Zone::Hand(seat)).iter().filter_map(|&card| {
        sk.get(card).and_then(rules::card).map(|colour| HandCard { card, colour })
    });
    let ids = |z: Zone| -> Vec<(CardRef, u8)> {
        let id = |&c: &CardRef| sk.get(c).and_then(rules::ticket_id).map(|t| (c, t));
        g.zones.cards(z).iter().filter_map(id).collect()
    };
    let held = ids(Zone::Held(seat));
    let net = rules::Network::of(&g.owners, seat);
    let mine: Vec<u8> = held.iter().map(|&(_, t)| t).collect();
    let score = rules::score_tickets(&g.owners, seat, &g.player(seat).stations, &mine);
    let show = |cards: Vec<(CardRef, u8)>| {
        cards
            .into_iter()
            .map(|(card, ticket)| {
                let t = rules::ticket(ticket);
                let done = net.joined(t.a, t.b);
                let borrowed = !done && score.done.contains(&ticket);
                TicketView { card, ticket, done, borrowed }
            })
            .collect()
    };
    PrivateView {
        seat,
        hand: hand.collect(),
        tickets: show(held),
        offered: show(ids(Zone::Offered(seat))),
    }
}
