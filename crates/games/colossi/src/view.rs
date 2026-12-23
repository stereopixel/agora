//! What the table shows: everything public, and this seat's own hand with its offers.

use crate::city::City;
use crate::effect::DISCIPLINES;
use crate::offers::Offer;
use crate::score::Final;
use crate::{Colossi, Event, Phase, Zone};
use agora_core::{CardId, CardRef, Seat, SeatKnowledge, Standings};
use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CityView {
    #[serde(flatten)]
    pub city: City,
    pub arms: u8,
    /// How many of each discipline, and of "whichever is best".
    pub learning: [u8; DISCIPLINES],
    pub learning_any: u8,
    /// Sets of goods it makes for itself, and those of them its neighbours may buy.
    pub makes: Vec<u8>,
    pub sells: Vec<u8>,
    /// Points as things stand (C10).
    pub points: i32,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub seats: u8,
    pub phase: Phase,
    pub age: u8,
    /// Picks made this age.
    pub pick: u8,
    pub cities: Vec<CityView>,
    pub events: Vec<Event>,
    pub history: Vec<Vec<i32>>,
    pub finals: Vec<Final>,
    pub outcome: Option<Standings>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Held {
    pub card: CardRef,
    pub building: Option<CardId>,
    pub offer: Option<Offer>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    pub hand: Vec<Held>,
    /// The next stage; `None` once the monument is finished.
    pub raise: Option<Offer>,
}

fn city(g: &Colossi, seat: Seat) -> CityView {
    let c = g.city(seat);
    let (learning, learning_any) = c.learning();
    CityView {
        arms: c.arms(),
        learning,
        learning_any,
        makes: c.makes(),
        sells: c.for_sale(),
        points: g.tally(seat).total,
        city: c.clone(),
    }
}

pub fn public(g: &Colossi) -> PublicView {
    PublicView {
        seats: g.seats,
        phase: g.phase,
        age: g.age,
        pick: g.pick,
        cities: (0..g.seats).map(|s| city(g, s)).collect(),
        events: g.events.clone(),
        history: g.history.clone(),
        finals: g.finals.clone(),
        outcome: g.outcome.clone(),
    }
}

pub fn private(g: &Colossi, sk: &SeatKnowledge) -> PrivateView {
    let market = g.market(sk.seat);
    let hand = g
        .zones
        .cards(Zone::Hand(sk.seat))
        .iter()
        .map(|&card| {
            let building = sk.get(card);
            let offer = building.map(|id| g.build_offer(sk.seat, &market, id));
            Held { card, building, offer }
        })
        .collect();
    PrivateView { seat: sk.seat, hand, raise: g.raise_offer(sk.seat, &market) }
}
