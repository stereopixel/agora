//! What the table shows everyone, and what one seat sees of its own.

use crate::cards::{STUDIES, survey};
use crate::rules::{Face, Purse};
use crate::twitcher::base;
use crate::{
    Config, Event, Final, Hedgerow, Job, Perch, Phase, Scored, Twitcher, Zone, bird_id, study_id,
};
use agora_core::{CardRef, PublicKnowledge, Seat, SeatKnowledge, Standings};
use serde::Serialize;

/// How many of the latest events a view carries: more than one move can make.
const RECENT: usize = 80;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerView {
    pub kept: bool,
    pub food: Purse,
    pub rows: [Vec<Perch>; 3],
    pub left: u8,
    pub hand: usize,
    pub studies: usize,
    /// Points on the table: all but the studies.
    pub points: i32,
    pub drop: u8,
}

/// A survey and how it stands: scored, or what everyone counts now.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SurveyView {
    pub survey: u8,
    /// By seat, then the Twitcher.
    pub counts: Vec<u8>,
    pub points: Option<Vec<i32>>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TwitcherView {
    pub study: u8,
    pub eggs: u8,
    pub spotted: Vec<u8>,
    pub unseen: u8,
    pub marks: i32,
    pub points: i32,
    /// Plans still to come this round.
    pub plans: usize,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TableBird {
    pub card: CardRef,
    pub bird: u8,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub cfg: Config,
    pub phase: Phase,
    pub start: Seat,
    /// Whose turn it is; `null` outside turns.
    pub current: Option<Seat>,
    /// 1-based.
    pub round: u8,
    pub tray: Vec<Face>,
    pub path: Vec<Option<u8>>,
    /// The deal round (H8.11).
    pub table: Vec<TableBird>,
    pub deck: usize,
    /// The discard pile, face up (H7.7), the newest last.
    pub discards: Vec<u8>,
    pub surveys: Vec<SurveyView>,
    pub players: Vec<PlayerView>,
    /// The choice being made, and by whom.
    pub ask: Option<Job>,
    pub twitcher: Option<TwitcherView>,
    /// The latest events, and how many there have been in all.
    pub events: Vec<Event>,
    pub event_count: usize,
    pub history: Vec<Vec<i32>>,
    pub finals: Vec<Final>,
    pub outcome: Option<Standings>,
}

pub(crate) fn public(g: &Hedgerow, pk: &PublicKnowledge) -> PublicView {
    let surveys = g.surveys.iter().enumerate().map(|(i, &id)| {
        if let Some(Scored { counts, points }) = g.scored.get(i) {
            return SurveyView { survey: id, counts: counts.clone(), points: Some(points.clone()) };
        }
        let ask = survey(id);
        let mut counts: Vec<u8> = g.players.iter().map(|p| ask.count(&p.rows)).collect();
        if let Some(t) = &g.twitcher {
            let marks = if i == usize::from(g.round) { t.marks } else { 0 };
            counts.push((base(ask, i) + marks).max(0) as u8);
        }
        SurveyView { survey: id, counts, points: None }
    });
    let table =
        g.zones.cards(Zone::Table).iter().filter_map(|&card| {
            pk.get(card).and_then(bird_id).map(|bird| TableBird { card, bird })
        });
    let twitcher = g.twitcher.as_ref().map(|t: &Twitcher| TwitcherView {
        study: t.study,
        eggs: t.eggs,
        spotted: t.spotted.clone(),
        unseen: t.unseen,
        marks: t.marks,
        points: g.twitcher_points().unwrap_or(0),
        plans: t.deck.len(),
    });
    PublicView {
        cfg: g.cfg.clone(),
        phase: g.phase,
        start: g.start,
        current: (g.phase == Phase::Playing).then_some(g.current),
        round: g.round + 1,
        tray: g.tray.clone(),
        path: (0..g.path.len()).map(|i| g.path_bird(i, pk)).collect(),
        table: table.collect(),
        deck: g.zones.len(Zone::Deck),
        discards: g
            .zones
            .cards(Zone::Discard)
            .iter()
            .filter_map(|&c| pk.get(c).and_then(bird_id))
            .collect(),
        surveys: surveys.collect(),
        players: (0..g.seats)
            .map(|s| {
                let p = g.player(s);
                PlayerView {
                    kept: p.kept,
                    food: p.food,
                    rows: p.rows.clone(),
                    left: p.left,
                    hand: g.zones.len(Zone::Hand(s)),
                    studies: g.zones.len(Zone::Held(s)),
                    points: g.tally(s),
                    drop: p.drop,
                }
            })
            .collect(),
        ask: g.ask.clone(),
        twitcher,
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
    pub bird: u8,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudyView {
    pub card: CardRef,
    pub study: u8,
    /// How it stands now.
    pub count: u8,
    pub points: i32,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    pub hand: Vec<HandCard>,
    pub studies: Vec<StudyView>,
    /// Studies to choose from.
    pub offered: Vec<StudyView>,
}

pub(crate) fn private(g: &Hedgerow, sk: &SeatKnowledge) -> PrivateView {
    let rows = &g.player(sk.seat).rows;
    let studies = |z: Zone| {
        let cards = g.zones.cards(z).iter();
        cards
            .filter_map(|&card| {
                let study = sk.get(card).and_then(study_id)?;
                let def = &STUDIES[usize::from(study)];
                let count = def.ask.count(rows);
                Some(StudyView { card, study, count, points: def.points(count) })
            })
            .collect()
    };
    PrivateView {
        seat: sk.seat,
        hand: g.hand(sk).into_iter().map(|(card, bird)| HandCard { card, bird }).collect(),
        studies: studies(Zone::Held(sk.seat)),
        offered: studies(Zone::Offered(sk.seat)),
    }
}
