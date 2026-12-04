//! The two boards (R2.2–R2.4, R11): twelve glades joined by paths, rivers, and the forests the
//! paths enclose. Both layouts are our own. Forests are not listed by hand: they are the faces of
//! the planar graph the paths draw (plus the river, on the frost board, where it divides forests),
//! traced once from the glades' positions. The web draws `web/src/lib/games/briarwood/maps/*.json`
//! (`UPDATE_MAP=1 cargo test -p game_briarwood`).

use crate::cards::Suit;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

pub const GLADES: usize = 12;

/// Which board a table plays on (R5.4).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BoardId {
    #[default]
    Standard,
    Frost,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Glade {
    pub index: u8,
    /// Position on a 0–1000 square, y down (drawing, and tracing forests).
    pub x: i32,
    pub y: i32,
    /// The printed suit; `None` on the frost board, whose suits are dealt (R5.3.1).
    pub suit: Option<Suit>,
    /// Building slots, the ruin's included (R2.2.3).
    pub slots: u8,
    /// One slot starts with a ruin (R2.2.4).
    pub ruin: bool,
    pub neighbours: Vec<u8>,
    /// Forests this glade touches.
    pub forests: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Forest {
    pub index: u8,
    /// The glades around it, in order (its outline).
    pub glades: Vec<u8>,
    /// Forests across exactly one path (R2.4.1).
    pub neighbours: Vec<u8>,
    /// Where to draw its name and a pawn in it.
    pub x: i32,
    pub y: i32,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Board {
    pub id: BoardId,
    pub glades: Vec<Glade>,
    pub paths: Vec<[u8; 2]>,
    pub rivers: Vec<[u8; 2]>,
    /// The river divides forests as paths do (R11.2).
    pub river_divides: bool,
    pub forests: Vec<Forest>,
    /// The corner glades: north-west, north-east, south-west, south-east. Opposite corners are
    /// NW–SE and NE–SW.
    pub corners: [u8; 4],
}

impl Board {
    pub fn adjacent(&self, a: u8, b: u8) -> bool {
        self.glades[a as usize].neighbours.contains(&b)
    }
    pub fn is_corner(&self, g: u8) -> bool {
        self.corners.contains(&g)
    }
    /// The corner diagonally opposite `g`, if `g` is a corner.
    pub fn opposite(&self, g: u8) -> Option<u8> {
        let i = self.corners.iter().position(|&c| c == g)?;
        Some(self.corners[3 - i])
    }
}

struct Layout {
    id: BoardId,
    /// `(x, y, suit, slots, ruin)`.
    glades: [(i32, i32, Option<Suit>, u8, bool); GLADES],
    paths: &'static [[u8; 2]],
    rivers: &'static [[u8; 2]],
    river_divides: bool,
    corners: [u8; 4],
}

use Suit::{Fox as F, Mouse as M, Rabbit as R};

/// R11.1: twelve glades, positions and paths as the board picture; corners 0, 3, 10, 11 (NW, NE,
/// SW, SE).
const STANDARD: Layout = Layout {
    id: BoardId::Standard,
    glades: [
        (104, 154, Some(F), 1, false),
        (571, 143, Some(R), 2, false),
        (643, 517, Some(M), 3, true),
        (840, 292, Some(M), 2, false),
        (109, 405, Some(M), 2, false),
        (342, 605, Some(F), 2, true),
        (866, 543, Some(R), 2, true),
        (410, 297, Some(R), 2, true),
        (379, 891, Some(F), 2, false),
        (607, 799, Some(M), 2, false),
        (109, 809, Some(R), 1, false),
        (851, 886, Some(F), 1, false),
    ],
    paths: &[
        [0, 1],
        [0, 7],
        [0, 4],
        [1, 3],
        [7, 3],
        [7, 5],
        [3, 6],
        [4, 10],
        [5, 2],
        [5, 10],
        [5, 9],
        [2, 6],
        [2, 11],
        [6, 11],
        [10, 8],
        [8, 9],
        [9, 11],
    ],
    rivers: &[],
    river_divides: false,
    corners: [0, 3, 10, 11],
};

/// R11.2: the frost board; no printed suits, its river splits three forests.
const FROST: Layout = Layout {
    id: BoardId::Frost,
    glades: [
        (143, 99, None, 1, false),
        (396, 142, None, 2, false),
        (601, 202, None, 2, false),
        (884, 195, None, 1, false),
        (116, 372, None, 1, false),
        (642, 436, None, 3, true),
        (367, 477, None, 3, true),
        (982, 574, None, 1, false),
        (613, 727, None, 2, true),
        (360, 894, None, 2, true),
        (91, 833, None, 2, false),
        (924, 904, None, 2, false),
    ],
    paths: &[
        [0, 1],
        [0, 6],
        [0, 4],
        [1, 2],
        [2, 3],
        [5, 3],
        [3, 7],
        [5, 8],
        [5, 11],
        [7, 11],
        [8, 11],
        [8, 9],
        [9, 10],
        [6, 9],
        [6, 10],
        [4, 10],
    ],
    rivers: &[[4, 6], [6, 5], [5, 7]],
    river_divides: true,
    corners: [0, 3, 10, 11],
};

pub fn board(id: BoardId) -> &'static Board {
    static STD: OnceLock<Board> = OnceLock::new();
    static FRO: OnceLock<Board> = OnceLock::new();
    match id {
        BoardId::Standard => STD.get_or_init(|| build(&STANDARD)),
        BoardId::Frost => FRO.get_or_init(|| build(&FROST)),
    }
}

fn build(l: &Layout) -> Board {
    let mut glades: Vec<Glade> = l
        .glades
        .iter()
        .enumerate()
        .map(|(i, &(x, y, suit, slots, ruin))| Glade {
            index: i as u8,
            x,
            y,
            suit,
            slots,
            ruin,
            neighbours: vec![],
            forests: vec![],
        })
        .collect();
    for &[a, b] in l.paths {
        glades[a as usize].neighbours.push(b);
        glades[b as usize].neighbours.push(a);
    }
    for g in &mut glades {
        g.neighbours.sort_unstable();
    }
    // The edges that bound forests: paths, and the river where it divides them.
    let mut edges: Vec<([u8; 2], bool)> = l.paths.iter().map(|&p| (p, true)).collect();
    if l.river_divides {
        edges.extend(l.rivers.iter().map(|&r| (r, false)));
    }
    let faces = faces(&glades, &edges);
    let mut forests: Vec<Forest> = faces
        .iter()
        .enumerate()
        .map(|(i, f)| {
            let n = f.len() as i32;
            let (sx, sy) = f.iter().fold((0, 0), |(sx, sy), &g| {
                (sx + glades[g as usize].x, sy + glades[g as usize].y)
            });
            Forest { index: i as u8, glades: f.clone(), neighbours: vec![], x: sx / n, y: sy / n }
        })
        .collect();
    // Forests sharing a boundary edge are across exactly one path (or divide-river) from each other.
    for i in 0..forests.len() {
        for j in 0..forests.len() {
            if i != j && shares_edge(&forests[i].glades, &forests[j].glades) {
                forests[i].neighbours.push(j as u8);
            }
        }
    }
    for f in &forests {
        for &g in &f.glades {
            let gl = &mut glades[g as usize];
            if !gl.forests.contains(&f.index) {
                gl.forests.push(f.index);
            }
        }
    }
    for g in &mut glades {
        g.forests.sort_unstable();
    }
    Board {
        id: l.id,
        glades,
        paths: l.paths.to_vec(),
        rivers: l.rivers.to_vec(),
        river_divides: l.river_divides,
        forests,
        corners: l.corners,
    }
}

fn shares_edge(a: &[u8], b: &[u8]) -> bool {
    let sides = |f: &[u8]| -> Vec<[u8; 2]> {
        (0..f.len())
            .map(|i| {
                let (x, y) = (f[i], f[(i + 1) % f.len()]);
                [x.min(y), x.max(y)]
            })
            .collect()
    };
    let sa = sides(a);
    sides(b).iter().any(|s| sa.contains(s))
}

/// The bounded faces of the plane graph: for each directed edge u→v, the face on its left is
/// traced by turning to the neighbouring edge in angular order at each glade. The one unbounded
/// face (the largest area) is dropped. Faces are returned in a
/// fixed order: by their smallest glade, then their second.
fn faces(glades: &[Glade], edges: &[([u8; 2], bool)]) -> Vec<Vec<u8>> {
    let n = glades.len();
    let mut around: Vec<Vec<u8>> = vec![vec![]; n];
    for &([a, b], _) in edges {
        around[a as usize].push(b);
        around[b as usize].push(a);
    }
    let angle = |from: u8, to: u8| {
        let (f, t) = (&glades[from as usize], &glades[to as usize]);
        f64::from(t.y - f.y).atan2(f64::from(t.x - f.x))
    };
    for (v, list) in around.iter_mut().enumerate() {
        list.sort_by(|&a, &b| angle(v as u8, a).total_cmp(&angle(v as u8, b)));
    }
    let mut used = std::collections::BTreeSet::new();
    let mut out = vec![];
    for &([a, b], _) in edges {
        for (u, v) in [(a, b), (b, a)] {
            if used.contains(&(u, v)) {
                continue;
            }
            let mut face = vec![];
            let (mut x, mut y) = (u, v);
            while used.insert((x, y)) {
                face.push(x);
                // At y, the edge after y→x in angular order.
                let list = &around[y as usize];
                let i = list.iter().position(|&w| w == x).unwrap_or(0);
                let next = list[(i + list.len() - 1) % list.len()];
                (x, y) = (y, next);
            }
            out.push(face);
        }
    }
    let area = |f: &Vec<u8>| -> i64 {
        (0..f.len())
            .map(|i| {
                let (p, q) = (&glades[f[i] as usize], &glades[f[(i + 1) % f.len()] as usize]);
                i64::from(p.x) * i64::from(q.y) - i64::from(q.x) * i64::from(p.y)
            })
            .sum()
    };
    // The outer face encloses everything, so its area is the largest whatever the orientation.
    let outer = out.iter().enumerate().max_by_key(|(_, f)| area(f).abs()).map(|(i, _)| i);
    if let Some(i) = outer {
        out.remove(i);
    }
    for f in &mut out {
        // Start each outline at its smallest glade, keeping its direction.
        let k = f.iter().enumerate().min_by_key(|(_, g)| **g).map_or(0, |(i, _)| i);
        f.rotate_left(k);
    }
    out.sort_by(|a, b| a.iter().take(2).cmp(b.iter().take(2)));
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cross(a: (i64, i64), b: (i64, i64), c: (i64, i64)) -> i64 {
        (b.0 - a.0) * (c.1 - a.1) - (b.1 - a.1) * (c.0 - a.0)
    }

    /// Segments that cross at a point inside both (touching at a shared glade is fine).
    fn crosses(b: &Board, s: [u8; 2], t: [u8; 2]) -> bool {
        if s.iter().any(|g| t.contains(g)) {
            return false;
        }
        let p = |g: u8| (i64::from(b.glades[g as usize].x), i64::from(b.glades[g as usize].y));
        let (a1, a2, b1, b2) = (p(s[0]), p(s[1]), p(t[0]), p(t[1]));
        let d1 = cross(b1, b2, a1).signum();
        let d2 = cross(b1, b2, a2).signum();
        let d3 = cross(a1, a2, b1).signum();
        let d4 = cross(a1, a2, b2).signum();
        d1 * d2 < 0 && d3 * d4 < 0
    }

    #[test]
    fn boards_are_planar_and_connected() {
        for id in [BoardId::Standard, BoardId::Frost] {
            let b = board(id);
            assert_eq!(b.glades.len(), GLADES);
            let links: Vec<[u8; 2]> = b.paths.iter().chain(&b.rivers).copied().collect();
            for (i, &s) in links.iter().enumerate() {
                for &t in &links[i + 1..] {
                    assert!(!crosses(b, s, t), "{id:?}: {s:?} crosses {t:?}");
                }
            }
            // Every glade reachable along paths.
            let mut seen = [false; GLADES];
            let mut stack = vec![0u8];
            while let Some(g) = stack.pop() {
                if !std::mem::replace(&mut seen[g as usize], true) {
                    stack.extend(&b.glades[g as usize].neighbours);
                }
            }
            assert!(seen.iter().all(|&s| s), "{id:?} is connected");
            // Euler: bounded faces = E − V + 1 for a connected plane graph.
            let e = b.paths.len() + if b.river_divides { b.rivers.len() } else { 0 };
            assert_eq!(b.forests.len(), e - GLADES + 1, "{id:?} forests");
        }
    }

    #[test]
    fn standard_board_shape() {
        // R11.1, R2.2.2: four glades of each suit; four ruins (R5.1.4); corners on the edge.
        let b = board(BoardId::Standard);
        for s in [Suit::Fox, Suit::Rabbit, Suit::Mouse] {
            assert_eq!(b.glades.iter().filter(|g| g.suit == Some(s)).count(), 4, "{s:?}");
        }
        assert_eq!(b.glades.iter().filter(|g| g.ruin).count(), 4);
        assert!(b.glades.iter().all(|g| g.slots >= 1 && (!g.ruin || g.slots >= 2)));
        assert_eq!(b.opposite(0), Some(11));
        assert_eq!(b.opposite(3), Some(10));
        assert!(!b.river_divides);
        assert!(b.glades.iter().all(|g| !g.forests.is_empty()));
    }

    #[test]
    fn frost_river_divides_forests() {
        // R11.2: the same paths without the river would make fewer forests.
        let b = board(BoardId::Frost);
        assert!(b.glades.iter().all(|g| g.suit.is_none()));
        assert_eq!(b.glades.iter().filter(|g| g.ruin).count(), 4);
        assert_eq!(b.forests.len(), b.paths.len() + b.rivers.len() - GLADES + 1);
        // A river's two ends touch the forests on both its sides.
        for &[a, c] in &b.rivers {
            let both: Vec<&Forest> = b
                .forests
                .iter()
                .filter(|f| f.glades.contains(&a) && f.glades.contains(&c))
                .collect();
            assert_eq!(both.len(), 2, "river {a}–{c}");
            assert!(both[0].neighbours.contains(&both[1].index));
        }
    }

    #[test]
    fn forest_adjacency_is_symmetric() {
        for id in [BoardId::Standard, BoardId::Frost] {
            let b = board(id);
            for f in &b.forests {
                for &n in &f.neighbours {
                    assert!(b.forests[n as usize].neighbours.contains(&f.index));
                }
            }
        }
    }

    /// The web draws the boards from these files; `UPDATE_MAP=1` rewrites them.
    #[test]
    fn web_maps_match() {
        for (id, name) in [(BoardId::Standard, "standard"), (BoardId::Frost, "frost")] {
            let path = format!(
                "{}/../../../web/src/lib/games/briarwood/maps/{name}.json",
                env!("CARGO_MANIFEST_DIR")
            );
            let json = serde_json::to_string_pretty(board(id)).expect("json") + "\n";
            if std::env::var_os("UPDATE_MAP").is_some() {
                std::fs::create_dir_all(std::path::Path::new(&path).parent().expect("dir"))
                    .expect("mkdir");
                std::fs::write(&path, &json).expect("write");
            } else {
                let on_disk = std::fs::read_to_string(&path).unwrap_or_default();
                assert!(
                    on_disk == json,
                    "{name}.json stale: run UPDATE_MAP=1 cargo test -p game_briarwood"
                );
            }
        }
    }
}
