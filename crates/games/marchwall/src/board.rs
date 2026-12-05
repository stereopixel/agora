//! Board geometry: where a tile may go, and which roads, towns, priories and fields the board
//! forms. Pure functions of the board. Nothing here knows about players.

use crate::{Kind, LAYOUTS, Piece, TILE_COUNT, Tile};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

/// Neighbour offsets for sides 0..4: north, east, south, west (y grows downwards).
pub const DIRS: [(i32, i32); 4] = [(0, -1), (1, 0), (0, 1), (-1, 0)];

/// A tile on the board. `tile` indexes [`LAYOUTS`]; `rot` is clockwise quarter-turns.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Placed {
    pub x: i32,
    pub y: i32,
    pub tile: u8,
    pub rot: u8,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Board {
    pub tiles: Vec<Placed>,
}

pub fn tile(layout: u8) -> &'static Tile {
    &LAYOUTS[layout as usize]
}

/// The side of the layout that lands on board side `side` after `rot` quarter-turns.
fn def_side(side: usize, rot: u8) -> usize {
    (side + 4 - (rot % 4) as usize) % 4
}

/// A side mask turned `rot` quarter-turns clockwise: layout side `s` lands on side `(s + rot) % 4`.
pub fn rotate(mask: u8, rot: u8) -> u8 {
    let r = rot % 4;
    ((mask << r) | (mask >> ((4 - r) % 4))) & 0xF
}

/// What a tile shows on board side `side` once rotated.
pub fn kind_at(t: &Tile, rot: u8, side: usize) -> Kind {
    t.sides[def_side(side, rot)]
}

/// The side facing `side` on the neighbouring tile.
const fn facing(side: usize) -> usize {
    (side + 2) % 4
}

/// Board cells to tile index, for neighbour lookups.
pub struct Grid {
    cells: BTreeMap<(i32, i32), usize>,
}

impl Grid {
    pub fn new(board: &Board) -> Self {
        Self { cells: board.tiles.iter().enumerate().map(|(i, p)| ((p.x, p.y), i)).collect() }
    }

    pub fn get(&self, x: i32, y: i32) -> Option<usize> {
        self.cells.get(&(x, y)).copied()
    }

    /// The tile beside `p` across its side `side`.
    pub fn beside(&self, p: &Placed, side: usize) -> Option<usize> {
        let (dx, dy) = DIRS[side];
        self.get(p.x + dx, p.y + dy)
    }

    /// Occupied cells among the eight around `(x, y)`.
    pub fn around(&self, x: i32, y: i32) -> u32 {
        let mut n = 0;
        for dy in -1..=1 {
            for dx in -1..=1 {
                if (dx, dy) != (0, 0) && self.get(x + dx, y + dy).is_some() {
                    n += 1;
                }
            }
        }
        n
    }
}

/// R4.1: layout `id` may go at `(x, y)` turned `rot` if the cell is empty, touches the board, and
/// matches every board tile it touches.
pub fn fits(board: &Board, grid: &Grid, id: u8, x: i32, y: i32, rot: u8) -> bool {
    // No cell further out than the number of tiles can touch the board; this also keeps the
    // neighbour arithmetic in range for whatever a peer sends.
    let reach = TILE_COUNT as u32;
    if x.unsigned_abs() > reach || y.unsigned_abs() > reach || grid.get(x, y).is_some() {
        return false;
    }
    let t = tile(id);
    let mut touching = false;
    for (d, (dx, dy)) in DIRS.iter().enumerate() {
        let Some(j) = grid.get(x + dx, y + dy) else { continue };
        let p = &board.tiles[j];
        if kind_at(t, rot, d) != kind_at(tile(p.tile), p.rot, facing(d)) {
            return false;
        }
        touching = true;
    }
    touching
}

/// Every legal `(x, y, rot)` for layout `id`, in a fixed order.
pub fn placements(board: &Board, grid: &Grid, id: u8) -> Vec<(i32, i32, u8)> {
    let mut cells = BTreeSet::new();
    for p in &board.tiles {
        for (dx, dy) in DIRS {
            let c = (p.x + dx, p.y + dy);
            if grid.get(c.0, c.1).is_none() {
                cells.insert(c);
            }
        }
    }
    let mut out = Vec::new();
    for (x, y) in cells {
        for rot in 0..4 {
            if fits(board, grid, id, x, y, rot) {
                out.push((x, y, rot));
            }
        }
    }
    out
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FeatureKind {
    Town,
    Road,
    Priory,
    Field,
}

/// A road, town, priory or field of the board, with the segments (tile, piece) it is made of.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Feature {
    pub kind: FeatureKind,
    pub members: Vec<(usize, Piece)>,
    /// What still keeps it from closing: edges leading to empty cells, or empty cells around a
    /// priory. Always 0 for a field, which only scores at the end of the game (R13.5).
    pub gaps: u32,
}

impl Feature {
    /// Still unfinished (R6). A field is never "open": it doesn't close.
    pub fn open(&self) -> bool {
        self.gaps > 0
    }

    pub fn has_tile(&self, idx: usize) -> bool {
        self.members.iter().any(|(t, _)| *t == idx)
    }

    /// The tiles, as board indices, the feature lies on.
    pub fn tiles(&self) -> BTreeSet<usize> {
        self.members.iter().map(|(t, _)| *t).collect()
    }
}

/// Segments joined across tile edges: a union-find whose groups become features.
struct Segments {
    nodes: Vec<(FeatureKind, usize, Piece)>,
    parent: Vec<usize>,
    gaps: Vec<u32>,
}

impl Segments {
    fn new() -> Self {
        Self { nodes: Vec::new(), parent: Vec::new(), gaps: Vec::new() }
    }

    fn add(&mut self, kind: FeatureKind, tile: usize, piece: Piece) -> usize {
        let n = self.nodes.len();
        self.nodes.push((kind, tile, piece));
        self.parent.push(n);
        self.gaps.push(0);
        n
    }

    fn root(&mut self, mut i: usize) -> usize {
        while self.parent[i] != i {
            self.parent[i] = self.parent[self.parent[i]];
            i = self.parent[i];
        }
        i
    }

    fn join(&mut self, a: usize, b: usize) {
        let (a, b) = (self.root(a), self.root(b));
        self.parent[a] = b;
    }

    /// The groups, in order of their first segment.
    fn features(mut self) -> Vec<Feature> {
        let mut out: Vec<Feature> = Vec::new();
        let mut of_root: BTreeMap<usize, usize> = BTreeMap::new();
        for n in 0..self.nodes.len() {
            let root = self.root(n);
            let (kind, tile, piece) = self.nodes[n];
            let slot = *of_root.entry(root).or_insert_with(|| {
                out.push(Feature { kind, members: Vec::new(), gaps: 0 });
                out.len() - 1
            });
            out[slot].members.push((tile, piece));
            out[slot].gaps += self.gaps[n];
        }
        out
    }
}

/// Every road, town and priory on the board, in a fixed order (by first segment).
pub fn features(board: &Board) -> Vec<Feature> {
    let grid = Grid::new(board);
    let mut segs = Segments::new();
    // The segment on each side of each tile, in board orientation.
    let mut at: Vec<[Option<usize>; 4]> = vec![[None; 4]; board.tiles.len()];
    for (i, p) in board.tiles.iter().enumerate() {
        let t = tile(p.tile);
        let towns =
            t.towns.iter().enumerate().map(|(j, m)| (FeatureKind::Town, Piece::Town(j as u8), *m));
        let roads =
            t.roads.iter().enumerate().map(|(j, m)| (FeatureKind::Road, Piece::Road(j as u8), *m));
        for (kind, piece, mask) in towns.chain(roads) {
            let n = segs.add(kind, i, piece);
            let mask = rotate(mask, p.rot);
            for d in (0..4).filter(|d| mask >> d & 1 == 1) {
                at[i][d] = Some(n);
            }
        }
        if t.priory {
            let n = segs.add(FeatureKind::Priory, i, Piece::Priory);
            segs.gaps[n] = 8 - grid.around(p.x, p.y);
        }
    }
    for (i, p) in board.tiles.iter().enumerate() {
        for d in 0..4 {
            let Some(n) = at[i][d] else { continue };
            match grid.beside(p, d) {
                None => segs.gaps[n] += 1,
                // R4.1 makes the facing side the same kind.
                Some(j) => {
                    if let Some(m) = at[j][facing(d)] {
                        segs.join(n, m);
                    }
                }
            }
        }
    }
    segs.features()
}

/// Slots a town segment covers: all three thirds of each of its sides.
pub fn town_contacts(mask: u8) -> u16 {
    (0..4).filter(|d| mask >> d & 1 == 1).fold(0, |acc, d| acc | (0b111 << (d * 3)))
}

/// A tile's perimeter thirds (`side * 3 + third`) turned `rot` quarter-turns clockwise.
pub fn turn_slots(mask: u16, rot: u8) -> u16 {
    let shift = u32::from(rot % 4) * 3;
    ((mask << shift) | (mask >> ((12 - shift) % 12))) & 0xFFF
}

/// R13.2: every field on the board. Each field area of each tile is a segment; areas that meet
/// across an edge are one field, third by third, mirrored across the edge (third `k` meets third
/// `2 - k`).
pub fn fields(board: &Board) -> Vec<Feature> {
    let grid = Grid::new(board);
    let mut segs = Segments::new();
    let mut at: Vec<[Option<usize>; 12]> = vec![[None; 12]; board.tiles.len()];
    for (i, p) in board.tiles.iter().enumerate() {
        for (r, f) in tile(p.tile).fields.iter().enumerate() {
            let n = segs.add(FeatureKind::Field, i, Piece::Meadow(r as u8));
            let slots = turn_slots(f.slots, p.rot);
            for s in (0..12).filter(|s| slots >> s & 1 == 1) {
                at[i][s] = Some(n);
            }
        }
    }
    for (i, p) in board.tiles.iter().enumerate() {
        for s in 0..12 {
            let (d, k) = (s / 3, s % 3);
            let (Some(n), Some(j)) = (at[i][s], grid.beside(p, d)) else { continue };
            if let Some(m) = at[j][facing(d) * 3 + 2 - k] {
                segs.join(n, m);
            }
        }
    }
    segs.features()
}
