//! What the table is shown: the public view, with every feature in play and what each way of
//! placing the drawn tile would close. All of it follows from public facts.

use crate::board::{Board, Feature, FeatureKind, Grid, Placed, placements};
use crate::{Event, Follower, Marchwall, Phase, Piece, Seat, layout_of, rules};
use agora_core::{PublicKnowledge, Standings};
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
    pub previews: Vec<Preview>,
    pub events: Vec<Event>,
    pub seq: u32,
    pub outcome: Option<Standings>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct PrivateView {
    pub seat: Seat,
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
        features: feature_views(g, &g.board),
        previews: drawn
            .filter(|_| g.phase == Phase::Placing)
            .map_or_else(Vec::new, |t| previews(g, t)),
        events: g.events.clone(),
        seq: g.seq,
        outcome: g.outcome.clone(),
    }
}

fn feature_views(g: &Marchwall, board: &Board) -> Vec<FeatureView> {
    let all = rules::all_features(board, g.farmers);
    all.iter()
        .map(|f| FeatureView {
            kind: f.kind,
            members: members(f),
            tiles: f.tiles().len() as u32,
            gaps: f.gaps,
            points: rules::worth(f, board, &all),
            holders: rules::on(f, &g.followers).iter().map(|fo| fo.seat).collect(),
        })
        .collect()
}

fn previews(g: &Marchwall, drawn: u8) -> Vec<Preview> {
    let grid = Grid::new(&g.board);
    placements(&g.board, &grid, drawn)
        .into_iter()
        .map(|(x, y, rot)| {
            let mut board = g.board.clone();
            board.tiles.push(Placed { x, y, tile: drawn, rot });
            let idx = board.tiles.len() - 1;
            let closes: Vec<Closing> = rules::completed_by(&board, idx)
                .iter()
                .map(|f| Closing {
                    kind: f.kind,
                    tiles: f.tiles().len() as u32,
                    points: rules::points(f, &board),
                    seats: rules::winners(f, &g.followers, g.seats),
                })
                .collect();
            let open = g.deploy_pieces(drawn, x, y, rot);
            let spots = feature_views(g, &board)
                .into_iter()
                .flat_map(|feature| {
                    let here: Vec<Piece> =
                        feature.members.iter().filter(|m| m.tile == idx).map(|m| m.piece).collect();
                    here.into_iter().map(move |piece| (piece, feature.clone()))
                })
                .map(|(piece, feature)| Spot { open: open.contains(&piece), piece, feature })
                .collect();
            Preview { x, y, rot, closes, spots }
        })
        .collect()
}
