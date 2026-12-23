//! What the table is shown: the public view, with every feature in play, and the private view,
//! which holds what each way of placing the drawn tile would do for the seat about to place it.
//! All of it follows from public facts; only the seat to move needs the previews, so only its
//! replica works them out.

use crate::board::{Board, Feature, FeatureKind, Grid, Placed, placements};
use crate::{Event, Follower, Marchwall, Phase, Piece, Seat, layout_of, rules};
use agora_core::{PublicKnowledge, SeatKnowledge, Standings};
use serde::{Deserialize, Serialize};

/// One segment of a feature: a board tile and the piece on it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Member {
    pub tile: usize,
    pub piece: Piece,
}

pub(crate) fn members(f: &Feature) -> Vec<Member> {
    f.members.iter().map(|&(tile, piece)| Member { tile, piece }).collect()
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FeatureView {
    pub kind: FeatureKind,
    pub members: Vec<Member>,
    /// How many tiles it lies on.
    pub tiles: u32,
    /// Open edges (or empty cells round a priory) before it closes; 0 for a field.
    pub gaps: u32,
    /// What it is worth now: complete, unfinished, or (a field) for its completed towns.
    pub points: u32,
    /// One entry per follower standing on it.
    pub holders: Vec<Seat>,
}

/// A feature a placement would complete (R6), as the board stands.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Closing {
    pub kind: FeatureKind,
    pub tiles: u32,
    pub points: u32,
    /// Who would score it with the followers now on it; empty if it is free.
    pub seats: Vec<Seat>,
}

/// A spot for a follower on the tile as it would lie: the piece, the feature it would join as
/// the board would then stand (member tile indexes count the new tile last), and whether the seat
/// to move may send a follower there (R5.2: the feature is free and the supply is not empty).
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Spot {
    pub piece: Piece,
    pub open: bool,
    pub feature: FeatureView,
}

/// What one legal placement of the drawn tile would do: what it completes, and where a follower
/// could go on it. The turn is one action, so the player drafts both before anything is sent.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Preview {
    pub x: i32,
    pub y: i32,
    pub rot: u8,
    pub closes: Vec<Closing>,
    pub spots: Vec<Spot>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicView {
    pub phase: Phase,
    pub seats: u8,
    pub turn: Seat,
    pub farmers: bool,
    /// Tiles left in the draw pile.
    pub pile: usize,
    /// Layout of the tile being placed, once shown.
    pub drawn: Option<u8>,
    pub board: Vec<Placed>,
    /// Index into `board` of the tile placed this turn.
    pub placed: Option<usize>,
    pub followers: Vec<Follower>,
    pub supply: Vec<u8>,
    pub scores: Vec<u32>,
    pub features: Vec<FeatureView>,
    pub events: Vec<Event>,
    pub seq: u32,
    pub outcome: Option<Standings>,
    /// R10.4: how the game went, once it is over.
    pub tally: Option<Tally>,
}

/// R10.4: how the game went, for the results.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
pub struct Tally {
    /// Everyone's points after each tile placed, then after the final count.
    pub turns: Vec<Vec<u32>>,
    /// What each kind of feature paid each seat.
    pub from: Vec<Earned>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize)]
pub struct Earned {
    pub road: u32,
    pub town: u32,
    pub priory: u32,
    pub field: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct PrivateView {
    pub seat: Seat,
    /// Every legal placement of the drawn tile, while this seat is to place it; else empty.
    pub previews: Vec<Preview>,
}

pub(crate) fn private(g: &Marchwall, sk: &SeatKnowledge) -> PrivateView {
    let drawn = g.face_of(sk).filter(|_| g.phase == Phase::Placing && g.turn == sk.seat);
    PrivateView { seat: sk.seat, previews: drawn.map_or_else(Vec::new, |t| previews(g, t)) }
}

pub(crate) fn public(g: &Marchwall, pk: &PublicKnowledge) -> PublicView {
    let drawn = g.drawn.and_then(|c| pk.get(c)).map(layout_of);
    PublicView {
        phase: g.phase,
        seats: g.seats,
        turn: g.turn,
        farmers: g.farmers,
        pile: g.zones.len(crate::Zone::Pile),
        drawn,
        board: g.board.tiles.clone(),
        placed: g.placed,
        followers: g.followers.clone(),
        supply: g.supply.clone(),
        scores: g.scores.clone(),
        features: feature_views(g, &g.board, &rules::all_features(&g.board, g.farmers)),
        events: g.events.clone(),
        seq: g.seq,
        outcome: g.outcome.clone(),
        tally: g.outcome.as_ref().map(|_| g.tally.clone()),
    }
}

fn feature_views(g: &Marchwall, board: &Board, all: &[Feature]) -> Vec<FeatureView> {
    all.iter().map(|f| feature_view(g, board, all, f)).collect()
}

fn feature_view(g: &Marchwall, board: &Board, all: &[Feature], f: &Feature) -> FeatureView {
    FeatureView {
        kind: f.kind,
        members: members(f),
        tiles: f.tiles().len() as u32,
        gaps: f.gaps,
        points: rules::worth(f, board, all),
        holders: rules::on(f, &g.followers).iter().map(|fo| fo.seat).collect(),
    }
}

/// Each legal placement of `drawn`, worked out from one pass over the features it would leave.
fn previews(g: &Marchwall, drawn: u8) -> Vec<Preview> {
    let grid = Grid::new(&g.board);
    let mut board = g.board.clone();
    let idx = board.tiles.len();
    placements(&g.board, &grid, drawn)
        .into_iter()
        .map(|(x, y, rot)| {
            board.tiles.push(Placed { x, y, tile: drawn, rot });
            let all = rules::all_features(&board, g.farmers);
            let closes: Vec<Closing> = rules::completed_in(all.iter().cloned(), &board, idx)
                .iter()
                .map(|f| Closing {
                    kind: f.kind,
                    tiles: f.tiles().len() as u32,
                    points: rules::points(f, &board),
                    seats: rules::winners(f, &g.followers, g.seats),
                })
                .collect();
            let open = g.deploy_options_in(&all, idx);
            let spots = all
                .iter()
                .filter(|f| f.has_tile(idx))
                .flat_map(|f| {
                    let feature = feature_view(g, &board, &all, f);
                    f.members
                        .iter()
                        .filter(|(t, _)| *t == idx)
                        .map(|&(_, piece)| Spot {
                            open: open.contains(&piece),
                            piece,
                            feature: feature.clone(),
                        })
                        .collect::<Vec<_>>()
                })
                .collect();
            board.tiles.pop();
            Preview { x, y, rot, closes, spots }
        })
        .collect()
}
