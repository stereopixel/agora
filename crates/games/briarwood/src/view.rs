//! What each seat sees. Public: the board, counts, every face-up card. Private: your hand, and
//! any hand you have been shown (Eavesdroppers).

use crate::battle::Battle;
use crate::cards::{self, Item};
use crate::map::BoardId;
use crate::{
    Briarwood, COLUMNS, Column, Event, Eyrie, Faction, Marquise, Phase, Player, Prompt, Turn,
    Vagabond, Zone,
};
use agora_core::{CardRef, Seat, SeatKnowledge, Standings};
use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CardView {
    pub card: CardRef,
    pub face: Option<u16>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GladeView {
    pub suit: cards::Suit,
    pub warriors: [u8; 3],
    pub buildings: Vec<crate::Building>,
    pub tokens: Vec<crate::Token>,
    pub ruler: Option<Faction>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SeatView {
    #[serde(flatten)]
    pub player: Player,
    pub hand: usize,
    pub area: Vec<CardView>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EdictView {
    pub column: Column,
    /// Stewards in this column.
    pub stewards: u8,
    pub cards: Vec<CardView>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AllianceView {
    pub warriors: u8,
    pub unrest: u8,
    pub captains: u8,
    /// Face-down supporters.
    pub supporters: usize,
    /// Suits of the dens still in the box.
    pub dens: Vec<cards::Suit>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VagabondView {
    #[serde(flatten)]
    pub vagabond: Vagabond,
    /// Quests face up.
    pub quests: Vec<CardView>,
    /// Quests completed.
    pub done: Vec<CardView>,
    /// Quest cards still face down.
    pub quest_deck: usize,
    /// Who it could join in a coalition now (R9.2.8).
    pub partners: Vec<Seat>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub seq: u32,
    /// Events ever logged; `events` are the latest of them (for beats: `games/beats.ts`).
    pub logged: u32,
    pub seats: u8,
    pub board: BoardId,
    pub phase: Phase,
    pub order: Vec<Seat>,
    pub waiting: Option<Seat>,
    pub turn: Option<Turn>,
    pub glades: Vec<GladeView>,
    pub players: Vec<SeatView>,
    pub marquise: Option<Marquise>,
    pub eyrie: Option<Eyrie>,
    pub alliance: Option<AllianceView>,
    pub vagabond: Option<VagabondView>,
    pub edict: Vec<EdictView>,
    pub deck: usize,
    /// Face-up discard pile, oldest first.
    pub discard: Vec<CardView>,
    pub available: Vec<CardView>,
    /// The item supply, by [`cards::ITEMS`].
    pub items: Vec<(Item, u8)>,
    pub battle: Option<Battle>,
    pub prompts: Vec<Prompt>,
    pub events: Vec<Event>,
    pub winner: Option<Seat>,
    pub outcome: Option<Standings>,
}

fn shown(g: &Briarwood, cs: &[CardRef]) -> Vec<CardView> {
    cs.iter().map(|&c| CardView { card: c, face: g.face(c).map(|f| f.0) }).collect()
}

pub fn public(g: &Briarwood) -> PublicView {
    PublicView {
        seq: g.seq,
        logged: g.logged,
        seats: g.seats,
        board: g.cfg.board,
        phase: g.phase.clone(),
        order: g.order.clone(),
        waiting: g.deciding(),
        turn: g.turn.clone(),
        glades: (0..g.glades.len() as u8)
            .map(|x| {
                let gs = &g.glades[x as usize];
                GladeView {
                    suit: gs.suit,
                    warriors: gs.warriors,
                    buildings: gs.buildings.clone(),
                    tokens: gs.tokens.clone(),
                    ruler: g.ruler(x),
                }
            })
            .collect(),
        players: (0..g.seats)
            .map(|s| SeatView {
                player: g.players[s as usize].clone(),
                hand: g.hand(s).len(),
                area: shown(g, g.area(s)),
            })
            .collect(),
        marquise: g.marquise.clone(),
        eyrie: g.eyrie.clone(),
        alliance: g.alliance.as_ref().map(|r| AllianceView {
            warriors: r.warriors,
            unrest: r.unrest,
            captains: r.captains,
            supporters: g.supporters().len(),
            dens: g.dens_in_box(),
        }),
        vagabond: g.vagabond.as_ref().map(|w| VagabondView {
            vagabond: w.clone(),
            quests: shown(g, g.zones.cards(Zone::QuestsOpen)),
            done: shown(g, g.zones.cards(Zone::QuestsDone)),
            quest_deck: g.zones.len(Zone::Quests),
            partners: g.vagabond_seat().map(|s| g.coalition_partners(s)).unwrap_or_default(),
        }),
        edict: if g.eyrie.is_some() {
            COLUMNS
                .iter()
                .map(|&col| EdictView {
                    column: col,
                    stewards: g
                        .eyrie
                        .as_ref()
                        .map_or(0, |c| c.stewards.iter().filter(|&&s| s == col).count() as u8),
                    cards: shown(g, g.zones.cards(Zone::Edict(col))),
                })
                .collect()
        } else {
            vec![]
        },
        deck: g.zones.len(Zone::Deck),
        discard: shown(g, g.zones.cards(Zone::Discard)),
        available: shown(g, g.zones.cards(Zone::Available)),
        items: cards::ITEMS
            .iter()
            .enumerate()
            .map(|(i, &it)| (it, g.items[i]))
            .filter(|(it, _)| *it != Item::Torch)
            .collect(),
        battle: g.battle.clone(),
        prompts: g.prompts.clone(),
        events: g.events.clone(),
        winner: g.winner,
        outcome: g.outcome.clone(),
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SeenHand {
    pub seat: Seat,
    pub cards: Vec<CardView>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    pub hand: Vec<CardView>,
    /// The supporters, for the Alliance (empty for everyone else).
    pub supporters: Vec<CardView>,
    /// Other hands whose cards you know (an Eavesdroppers look, until they change).
    pub seen: Vec<SeenHand>,
}

pub fn private(g: &Briarwood, sk: &SeatKnowledge) -> PrivateView {
    let cv = |c: &CardRef| CardView { card: *c, face: sk.get(*c).map(|f| f.0) };
    PrivateView {
        seat: sk.seat,
        hand: g.hand(sk.seat).iter().map(cv).collect(),
        supporters: if g.faction_of(sk.seat) == Some(Faction::Alliance) {
            g.supporters().iter().map(cv).collect()
        } else {
            vec![]
        },
        seen: (0..g.seats)
            .filter(|&s| s != sk.seat)
            .filter_map(|s| {
                let cards: Vec<CardView> = g.hand(s).iter().map(cv).collect();
                (!cards.is_empty() && cards.iter().all(|c| c.face.is_some()))
                    .then_some(SeenHand { seat: s, cards })
            })
            .collect(),
    }
}
