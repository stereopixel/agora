//! What the table shows everyone (everything but deck order is public) and one seat's own view.

use crate::rules::{Die, Space};
use crate::tally::{Tally, Worth};
use crate::{DrawState, Phase, Player, Taproom, Zone};
use agora_core::{CardRef, PublicKnowledge, Seat, Standings};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GuestView {
    pub card: CardRef,
    pub face: Option<u16>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TableView {
    pub face: u16,
    /// Nobles stacked here (1 for anything else).
    pub count: usize,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerView {
    pub upgraded: [bool; 9],
    pub stored_thalers: u16,
    pub stored_beer: u16,
    pub monastery: u8,
    pub counter_guests: u8,
    pub tables: Vec<Option<TableView>>,
    pub table_capacity: usize,
    pub drawn: [u8; 5],
    pub draw: DrawState,
    pub dice: Vec<Die>,
    pub dish_cap: u8,
    pub used: Vec<Space>,
    pub thalers: u16,
    pub beer: u16,
    pub bought: [bool; 5],
    pub recruited: bool,
    pub denied: u8,
    pub deck: usize,
    pub discard: usize,
    pub score: Option<u16>,
    /// Points so far, by kind of card (T11.2).
    pub worth: Worth,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub phase: &'static str,
    pub turn: u8,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub turns: Option<u8>,
    pub start: Seat,
    pub serving: Option<Seat>,
    pub round: u8,
    pub players: Vec<PlayerView>,
    pub display: Vec<GuestView>,
    pub pile3: usize,
    /// The 3-Beer Guest on top of its pile: the one a recruit takes.
    pub pile3_top: Option<GuestView>,
    pub guest_draw: usize,
    pub supply: [usize; 5],
    pub nobles: usize,
    pub coasters: Vec<Vec<u8>>,
    pub picked: Vec<bool>,
    pub ready: Vec<bool>,
    pub chosen: Vec<bool>,
    pub outcome: Option<Standings>,
    /// How the game went, once it is over (T11.2).
    pub tally: Option<Tally>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
}

pub fn phase_name(p: Phase) -> &'static str {
    match p {
        Phase::Setup => "setup",
        Phase::Opening => "opening",
        Phase::Bonus => "bonus",
        Phase::Draw => "draw",
        Phase::Roll => "roll",
        Phase::Draft => "draft",
        Phase::Plan => "plan",
        Phase::Serve => "serve",
        Phase::Scoring => "scoring",
        Phase::Over => "over",
    }
}

fn player(g: &Taproom, s: Seat, p: &Player) -> PlayerView {
    PlayerView {
        upgraded: p.upgraded,
        stored_thalers: p.stored_thalers,
        stored_beer: p.stored_beer,
        monastery: p.monastery,
        counter_guests: p.counter_guests,
        tables: p
            .tables
            .iter()
            .map(|t| t.as_ref().map(|t| TableView { face: t.face.0, count: t.cards.len() }))
            .collect(),
        table_capacity: p.table_capacity(),
        drawn: p.drawn,
        draw: p.draw,
        dice: p.dice.clone(),
        dish_cap: p.dish_cap,
        used: p.used.clone(),
        thalers: p.thalers,
        beer: p.beer,
        bought: p.bought,
        recruited: p.recruited,
        denied: p.denied,
        deck: g.zones.len(Zone::Deck(s)),
        discard: g.zones.len(Zone::Discard(s)),
        score: g.outcome.as_ref().map(|_| g.scores[s as usize]),
        worth: g.worth(s),
    }
}

pub fn public(g: &Taproom, pk: &PublicKnowledge) -> PublicView {
    let all = g.seats as usize;
    let flags =
        |set: agora_core::SeatSet| (0..g.seats).map(|s| set.contains(s)).collect::<Vec<_>>();
    PublicView {
        phase: phase_name(g.phase),
        turn: g.turn,
        turns: g.turns_override,
        start: g.start,
        serving: (g.phase == Phase::Serve).then_some(g.serving),
        round: g.round,
        players: g.players.iter().enumerate().map(|(s, p)| player(g, s as Seat, p)).collect(),
        display: g
            .zones
            .cards(Zone::Display)
            .iter()
            .map(|&card| GuestView { card, face: pk.get(card).map(|f| f.0) })
            .collect(),
        pile3: g.zones.len(Zone::Pile3),
        pile3_top: g
            .top(Zone::Pile3)
            .map(|card| GuestView { card, face: pk.get(card).map(|f| f.0) }),
        guest_draw: g.zones.len(Zone::GuestDraw),
        supply: std::array::from_fn(|i| {
            crate::cards::Kind::from_idx(i).map_or(0, |k| g.zones.len(Zone::Supply(k)))
        }),
        nobles: g.zones.len(Zone::Nobles),
        coasters: g.coasters.clone(),
        picked: flags(g.picked),
        ready: flags(g.ready),
        chosen: if all > 0 { flags(g.chosen) } else { vec![] },
        outcome: g.outcome.clone(),
        tally: g.outcome.as_ref().map(|_| g.tally.clone()),
    }
}
