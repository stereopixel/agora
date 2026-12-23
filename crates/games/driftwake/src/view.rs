//! What each seat sees: everything public (D3.7, D14.1), and its own hand and objectives.

use crate::cards::{self, Kind};
use crate::{Driftwake, Event, Mode, Phase, Prompt, Proposal, Run, Share, Shown, Zone, run};
use agora_core::{CardRef, Seat, SeatKnowledge, Standings};
use crate::tally::Tally;
use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SeatView {
    pub prestige: u8,
    pub credits: u16,
    pub ship_parts: Vec<u8>,
    pub kinds: [u8; 7],
    pub crew: Vec<u8>,
    pub claimed: Vec<u8>,
    pub hand: usize,
    pub draw: usize,
    /// D14.1: the discard pile, top last.
    pub discard: Vec<u16>,
    pub play: Vec<Shown>,
    pub objectives: usize,
    pub hand_limit: u8,
    pub net_worth: i64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkView {
    pub seat: Seat,
    pub actions: u8,
    pub assigned: u8,
    pub dice: Vec<crate::Die>,
    pub ready: bool,
    pub passed: bool,
    pub blocks: u8,
    pub hazard: u8,
    pub damage: u16,
    pub reactors: u8,
    pub thrusters: u8,
    pub shields: u8,
    pub crew: u8,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunView {
    pub contract: u8,
    pub slot: u8,
    pub shares: Vec<Share>,
    pub stage: crate::Stage,
    pub floor: Seat,
    pub work: Vec<WorkView>,
    pub count: [u8; 5],
    pub damage: u16,
    pub reduce: [u8; 5],
    pub passive: [u8; 5],
    pub left: [u16; 5],
    pub vos: u8,
    pub hired: u8,
    pub owe_prestige: u8,
    pub owe_credits: u8,
    pub prompts: Vec<Prompt>,
    /// Tamsin Rook's three, face up.
    pub peek: Vec<Shown>,
}

/// A proposal's terms and the seats that have accepted it so far (its author has).
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProposalView {
    pub id: u16,
    pub from: Seat,
    pub shares: Vec<Share>,
    pub accepted: Vec<Seat>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub seats: u8,
    pub mode: Mode,
    pub mission_leader: Seat,
    pub turn: u16,
    pub phase: &'static str,
    pub negotiated: u8,
    pub swapped: bool,
    pub negotiating: Option<u8>,
    pub proposals: Vec<ProposalView>,
    pub board: Vec<Option<u8>>,
    pub contracts_left: usize,
    pub armory: Vec<Option<u8>>,
    pub ship_parts_left: usize,
    pub crew_row: Vec<Shown>,
    pub crew_left: usize,
    pub merc_row: Vec<Shown>,
    pub merc_left: usize,
    pub merc_round: u8,
    pub supply: [usize; 7],
    pub players: Vec<SeatView>,
    pub run: Option<RunView>,
    pub success: Option<bool>,
    /// Seat taking a bonus card, and the card waiting on keep or discard.
    pub bonus: Option<(Seat, Option<u8>, Option<Shown>)>,
    pub refit: Option<Seat>,
    pub claiming: Vec<Seat>,
    pub deciding: Vec<Seat>,
    pub waiting: Vec<Seat>,
    pub events: Vec<Event>,
    pub logged: u32,
    /// Events so far (`games/beats.ts` `since`: the newest `seq - seen` of `events` are new).
    pub seq: u32,
    /// The standings once the game is over (every game's view says it the same way).
    pub outcome: Option<Standings>,
    /// Solo: the final score (D13.5).
    pub score: Option<i64>,
    pub revoked: Option<Seat>,
    /// How the game went, once it is over (D14.12).
    pub tally: Option<Tally>,
}

fn shown(g: &Driftwake, cards: &[CardRef]) -> Vec<Shown> {
    cards.iter().filter_map(|&c| g.face(c).map(|face| Shown { card: c, face })).collect()
}

fn run_view(g: &Driftwake, r: &Run) -> RunView {
    RunView {
        contract: r.contract,
        slot: r.slot,
        shares: r.shares.clone(),
        stage: r.stage,
        floor: r.floor,
        work: r
            .work
            .iter()
            .map(|w| WorkView {
                seat: w.seat,
                actions: w.actions,
                assigned: w.assigned,
                dice: w.dice.clone(),
                ready: w.ready,
                passed: w.passed,
                blocks: w.blocks,
                hazard: w.hazard(),
                damage: r.damage_by(w.seat),
                reactors: w.reactors,
                thrusters: w.thrusters,
                shields: w.shields,
                crew: w.crew,
            })
            .collect(),
        count: r.count,
        damage: r.damage(),
        reduce: r.reduce,
        passive: run::passive(g, r),
        left: run::left(g, r),
        vos: r.vos,
        hired: r.hired,
        owe_prestige: r.owe_prestige,
        owe_credits: r.owe_credits,
        prompts: r.prompts.clone(),
        peek: r.work.iter().flat_map(|w| shown(g, g.zones.cards(Zone::Peek(w.seat)))).collect(),
    }
}

pub fn phase_name(p: &Phase) -> &'static str {
    match p {
        Phase::Setup => "setup",
        Phase::Keep { .. } => "keep",
        Phase::Planning { .. } => "planning",
        Phase::Negotiate { .. } => "negotiate",
        Phase::StayAtBase { .. } => "stayAtBase",
        Phase::Execute { .. } => "execute",
        Phase::Rewards { .. } => "rewards",
        Phase::Refit { .. } => "refit",
        Phase::Buying { .. } => "buying",
        Phase::Objectives { .. } => "objectives",
        Phase::Over => "over",
    }
}

pub fn public(g: &Driftwake) -> PublicView {
    let (mut negotiated, mut swapped, mut negotiating, mut proposals) = (0, false, None, vec![]);
    let (mut success, mut bonus, mut refit, mut claiming) = (None, None, None, vec![]);
    let phase = match &g.phase {
        Phase::Refit { seat, back } => {
            refit = Some(*seat);
            back.as_ref()
        }
        p => p,
    };
    match phase {
        Phase::Planning { negotiated: n, swapped: s } => {
            negotiated = *n;
            swapped = *s;
        }
        Phase::Negotiate { slot, negotiated: n, swapped: s, proposals: p, .. } => {
            negotiated = *n;
            swapped = *s;
            negotiating = Some(*slot);
            proposals = p
                .iter()
                .map(|p: &Proposal| ProposalView {
                    id: p.id,
                    from: p.from,
                    shares: p.shares.clone(),
                    accepted: p.accepted.iter().collect(),
                })
                .collect();
        }
        Phase::Buying { swapped: s } => swapped = *s,
        Phase::Rewards { success: s, bonus: b, .. } => {
            success = Some(*s);
            bonus = b.first().map(|b| {
                (b.seat, b.ship_part, b.crew.and_then(|c| shown(g, &[c]).first().copied()))
            });
        }
        Phase::Objectives { left } => claiming = left.iter().collect(),
        _ => {}
    }
    let run = match phase {
        Phase::Execute { run } | Phase::Rewards { run, .. } => Some(run_view(g, run)),
        _ => None,
    };
    PublicView {
        seats: g.seats,
        mode: g.mode(),
        mission_leader: g.mission_leader,
        turn: g.turn,
        phase: phase_name(&g.phase),
        negotiated,
        swapped,
        negotiating,
        proposals,
        board: g.board.clone(),
        contracts_left: g.contracts.len(),
        armory: g.armory.clone(),
        ship_parts_left: g.ship_parts.len(),
        crew_row: shown(g, g.zones.cards(Zone::CrewRow)),
        crew_left: g.zones.len(Zone::CrewDeck),
        merc_row: shown(g, g.zones.cards(Zone::MercRow)),
        merc_left: g.zones.len(Zone::MercDeck),
        merc_round: g.merc_round,
        supply: cards::KINDS.map(|k| g.zones.len(Zone::Supply(k))),
        players: (0..g.seats)
            .map(|s| {
                let p = &g.players[s as usize];
                SeatView {
                    prestige: p.prestige,
                    credits: p.credits,
                    ship_parts: p.ship_parts.clone(),
                    kinds: p.kinds,
                    crew: p.crew.clone(),
                    claimed: p.claimed.clone(),
                    hand: g.zones.len(Zone::Hand(s)),
                    draw: g.zones.len(Zone::Draw(s)),
                    discard: g
                        .zones
                        .cards(Zone::Discard(s))
                        .iter()
                        .filter_map(|&c| g.face(c))
                        .collect(),
                    play: shown(g, g.zones.cards(Zone::Play(s))),
                    objectives: g.zones.len(Zone::Objectives(s)),
                    hand_limit: g.hand_limit(s),
                    net_worth: g.net_worth(s),
                }
            })
            .collect(),
        run,
        success,
        bonus,
        refit,
        claiming,
        deciding: g.deciding().iter().collect(),
        waiting: g.holding().iter().collect(),
        events: g.events.clone(),
        logged: g.logged,
        seq: g.logged,
        outcome: g.outcome.as_ref().map(|o| o.standings.clone()),
        score: g.outcome.as_ref().and_then(|o| o.score),
        revoked: g.revoked,
        tally: g.outcome.as_ref().map(|_| g.tally.clone()),
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectiveView {
    pub card: CardRef,
    pub id: u8,
    pub met: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PrivateView {
    pub seat: Seat,
    pub hand: Vec<Shown>,
    pub objectives: Vec<ObjectiveView>,
    /// Lio Brand: the draw pile this seat is searching.
    pub search: Vec<Shown>,
    /// What the hand holds by kind (crew counted apart).
    pub hand_kinds: [u8; 7],
}

fn mine(sk: &SeatKnowledge, cards: &[CardRef]) -> Vec<Shown> {
    cards.iter().filter_map(|&c| sk.get(c).map(|f| Shown { card: c, face: f.0 })).collect()
}

pub fn private(g: &Driftwake, sk: &SeatKnowledge) -> PrivateView {
    let s = sk.seat;
    let hand = mine(sk, g.hand(s));
    let mut hand_kinds = [0u8; 7];
    for h in &hand {
        if let Some(k) = Kind::from_face(h.face) {
            hand_kinds[k.idx()] += 1;
        }
    }
    let searching = g.run().is_some_and(|r| r.prompts.first() == Some(&Prompt::Search { seat: s }));
    PrivateView {
        seat: s,
        hand,
        objectives: mine(sk, g.zones.cards(Zone::Objectives(s)))
            .into_iter()
            .filter_map(|a| {
                cards::objective_of_face(a.face).map(|d| ObjectiveView {
                    card: a.card,
                    id: d.id,
                    met: (s as usize) < g.feats.len() && g.met(s, d.goal),
                })
            })
            .collect(),
        search: if searching { mine(sk, g.zones.cards(Zone::Draw(s))) } else { vec![] },
        hand_kinds,
    }
}
