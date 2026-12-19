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
    pub warriors: [u8; crate::NFACTIONS],
    pub buildings: Vec<crate::Building>,
    pub tokens: Vec<crate::Token>,
    pub ruler: Option<Faction>,
    /// UW11.2.2: the plot here once it is face up (face down, only the Corvids know).
    pub plot: Option<crate::Plot>,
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
pub struct CultView {
    #[serde(flatten)]
    pub cult: crate::Cult,
    /// Cards in the Lost Souls, face up.
    pub lost_souls: Vec<CardView>,
    /// Cards revealed this Day.
    pub revealed: Vec<CardView>,
    /// Gardens of each suit on the map (mouse, rabbit, fox as [`cards::GLADE_SUITS`]).
    pub gardens: [u8; 3],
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
    /// RV9.7, with the Riverfolk Expansion.
    pub vagabond2: Option<VagabondView>,
    /// MM: the automaton.
    pub mech: Option<crate::Mech>,
    /// RV10, with the Riverfolk Expansion.
    pub cult: Option<CultView>,
    /// RV11, with the Riverfolk Expansion.
    pub company: Option<crate::Company>,
    /// UW10: the Underground Duchy's board; its revealed cards are in `shown`.
    pub duchy: Option<crate::Duchy>,
    /// UW11: the Corvid Conspiracy's board; plot types are in the Corvid seat's private view.
    pub corvid: Option<crate::Corvid>,
    /// UW11.2.2: plot tokens in the Corvids' supply.
    pub plot_supply: usize,
    /// UW10.5: cards the Duchy has revealed this turn.
    pub shown: Vec<CardView>,
    /// UW12.2: the Mountain's closed paths still in place.
    pub closed: Vec<[u8; 2]>,
    /// UW12.1: the Ferry's clearing on the Lake map.
    pub ferry: Option<u8>,
    /// RV11.2.3: the Company's hand, face up.
    pub company_hand: Vec<CardView>,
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
    /// Optional victory-point target override for short tutorial matches (omitted in normal games).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub win_points: Option<i32>,
}

fn shown(g: &Briarwood, cs: &[CardRef]) -> Vec<CardView> {
    cs.iter().map(|&c| CardView { card: c, face: g.face(c).map(|f| f.0) }).collect()
}

fn vagabond_view(g: &Briarwood, f: Faction, w: &Vagabond) -> VagabondView {
    VagabondView {
        vagabond: w.clone(),
        quests: shown(g, g.zones.cards(Zone::QuestsOpen)),
        done: shown(g, g.zones.cards(Zone::QuestsDone)),
        quest_deck: g.zones.len(Zone::Quests),
        partners: g.seat_of(f).map(|s| g.coalition_partners(s)).unwrap_or_default(),
    }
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
                    plot: g.plot_at(x).filter(|p| p.1).map(|p| p.0),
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
        vagabond: g.vag(Faction::Vagabond).map(|w| vagabond_view(g, Faction::Vagabond, w)),
        vagabond2: g.vag(Faction::Vagabond2).map(|w| vagabond_view(g, Faction::Vagabond2, w)),
        mech: g.mech.clone(),
        cult: g.cult.as_ref().map(|c| CultView {
            cult: c.clone(),
            lost_souls: shown(g, g.zones.cards(Zone::LostSouls)),
            revealed: shown(g, g.zones.cards(Zone::Revealed)),
            gardens: cards::GLADE_SUITS.map(|s| g.gardens_on_map(s)),
        }),
        company: g.company.clone(),
        duchy: g.duchy.clone(),
        corvid: g.corvid.clone(),
        plot_supply: g.zones.len(Zone::PlotSupply),
        shown: shown(g, g.zones.cards(Zone::Shown)),
        closed: g.closed.clone(),
        ferry: g.ferry,
        company_hand: shown(g, &g.company_hand()),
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
        win_points: g.win_points_override,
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
    /// UW11: the Corvids' own plot tokens: where each lies (None: supply) and what it is.
    pub plots: Vec<PlotView>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlotView {
    /// The slot, which a Scheme names.
    pub card: CardRef,
    pub glade: Option<u8>,
    pub plot: Option<crate::Plot>,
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
        plots: if g.faction_of(sk.seat) == Some(Faction::Corvid) {
            let kind = |c: &CardRef| sk.get(*c).and_then(|f| crate::Plot::of(f.0));
            let mut v: Vec<PlotView> = g
                .zones
                .cards(Zone::PlotSupply)
                .iter()
                .map(|c| PlotView { card: *c, glade: None, plot: kind(c) })
                .collect();
            for x in 0..g.glades.len() as u8 {
                v.extend(g.zones.cards(Zone::Plot(x)).iter().map(|c| PlotView {
                    card: *c,
                    glade: Some(x),
                    plot: kind(c),
                }));
            }
            v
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
