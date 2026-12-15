//! Scoring (R6, R10, R13): what a feature is worth and who scores it. Pure functions of the board
//! and the followers on it.

use crate::board::{Board, Feature, FeatureKind, Grid, features, fields, tile};
use crate::{Follower, Piece, Seat};
use std::collections::BTreeSet;

/// Points a road, town or priory is worth now: complete (R6) or, while unfinished, what it would
/// pay at the end of the game (R10.1).
///
/// A road scores 1 per tile, and a town 2 per tile and 2 per banner, or half that while
/// unfinished. A priory scores 1 plus one per tile around it, so 9 when complete. A tile with two
/// segments of one feature counts once. Fields score by their towns: see [`field_points`].
pub fn points(f: &Feature, board: &Board) -> u32 {
    let tiles = f.tiles();
    let count = tiles.len() as u32;
    match f.kind {
        FeatureKind::Town => {
            let banners = tiles.iter().filter(|&&t| tile(board.tiles[t].tile).banner).count();
            let base = count + banners as u32;
            if f.open() { base } else { 2 * base }
        }
        FeatureKind::Road => count,
        FeatureKind::Priory => {
            let p = &board.tiles[f.members[0].0];
            1 + Grid::new(board).around(p.x, p.y)
        }
        FeatureKind::Field => 0,
    }
}

/// The completed towns beside a field (R13.4, R13.5), as indices into `towns`, each once.
pub fn field_towns(f: &Feature, board: &Board, towns: &[Feature]) -> BTreeSet<usize> {
    let mut seen = BTreeSet::new();
    for &(t, piece) in &f.members {
        let Piece::Meadow(r) = piece else { continue };
        let beside = tile(board.tiles[t].tile).fields[r as usize].towns;
        for j in (0..8).filter(|j| beside >> j & 1 == 1) {
            let found = towns.iter().position(|tf| {
                tf.kind == FeatureKind::Town && tf.members.contains(&(t, Piece::Town(j)))
            });
            if let Some(k) = found.filter(|&k| !towns[k].open()) {
                seen.insert(k);
            }
        }
    }
    seen
}

/// R13.5: a field scores 3 for each completed town beside it. `towns` may be any list holding the
/// board's town features.
pub fn field_points(f: &Feature, board: &Board, towns: &[Feature]) -> u32 {
    3 * field_towns(f, board, towns).len() as u32
}

/// What a feature is worth now, whatever its kind. `all` holds the board's towns, for a field.
pub fn worth(f: &Feature, board: &Board, all: &[Feature]) -> u32 {
    match f.kind {
        FeatureKind::Field => field_points(f, board, all),
        _ => points(f, board),
    }
}

/// The followers standing on a feature.
pub fn on(f: &Feature, followers: &[Follower]) -> Vec<Follower> {
    followers.iter().filter(|fo| f.members.contains(&(fo.tile, fo.piece))).cloned().collect()
}

/// The seats with the most followers on a feature (R6.5). Ties all win; no followers, no winner.
pub fn winners(f: &Feature, followers: &[Follower], seats: u8) -> Vec<Seat> {
    let mut count = vec![0u32; seats as usize];
    for fo in on(f, followers) {
        count[fo.seat as usize] += 1;
    }
    let max = count.iter().copied().max().unwrap_or(0);
    if max == 0 {
        return Vec::new();
    }
    (0..seats).filter(|&s| count[s as usize] == max).collect()
}

/// R6.1: the features the tile at `idx` completed: closed roads and towns on it, and closed
/// priories on it or beside it. A feature closed earlier can't touch a later tile.
pub fn completed_by(board: &Board, idx: usize) -> Vec<Feature> {
    completed_in(features(board), board, idx)
}

/// The features of `all` (fields are skipped) that the tile at `idx` of `board` completes.
pub fn completed_in(
    all: impl IntoIterator<Item = Feature>,
    board: &Board,
    idx: usize,
) -> Vec<Feature> {
    let at = &board.tiles[idx];
    all.into_iter()
        .filter(|f| {
            f.kind != FeatureKind::Field
                && !f.open()
                && (f.has_tile(idx)
                    || (f.kind == FeatureKind::Priory && {
                        let p = &board.tiles[f.members[0].0];
                        (p.x - at.x).abs() <= 1 && (p.y - at.y).abs() <= 1
                    }))
        })
        .collect()
}

/// Every feature in play: roads, towns and priories, and with Farmers on the fields.
pub fn all_features(board: &Board, farmers: bool) -> Vec<Feature> {
    let mut all = features(board);
    if farmers {
        all.extend(fields(board));
    }
    all
}

/// R10.1, R13.5: what is still scored at the end, in scoring order: every unfinished road, town and
/// priory with a follower, then every field with a herder that touches a completed town.
pub fn final_scoring(
    board: &Board,
    followers: &[Follower],
    seats: u8,
    farmers: bool,
) -> Vec<(Feature, u32, Vec<Seat>)> {
    let all = all_features(board, farmers);
    all.iter()
        .filter(|f| f.open() || f.kind == FeatureKind::Field)
        .filter_map(|f| {
            let who = winners(f, followers, seats);
            let pts = worth(f, board, &all);
            (!who.is_empty() && pts > 0).then(|| (f.clone(), pts, who))
        })
        .collect()
}
