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
    /// UW12: the lake in the middle, with the Ferry.
    Lake,
    /// UW12: closed paths and the Pass.
    Mountain,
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
    /// The coastal glades in order round the lake (UW12.1; empty off the Lake board).
    pub lake: Vec<u8>,
    /// The paths that start closed (UW12.2); they stay in `paths`, and still divide forests.
    pub closed: Vec<[u8; 2]>,
    /// The Pass, where the Tower stands (UW12.2).
    pub pass: Option<u8>,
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
    lake: &'static [u8],
    closed: &'static [[u8; 2]],
    pass: Option<u8>,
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
    // The printed river runs from the top-middle glade to the south-west corner; it joins
    // glades and divides no forest (Riverfolk Expansion, 11.2.2).
    rivers: &[[1, 7], [7, 2], [2, 9], [9, 10]],
    river_divides: false,
    corners: [0, 3, 10, 11],
    lake: &[],
    closed: &[],
    pass: None,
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
    lake: &[],
    closed: &[],
    pass: None,
};

/// UW12.1: the Lake map (the Law's numbers less one). Suits are dealt (R5.3.1). The lake links
/// every pair of coastal glades like a river; round the lake they are 9, 10, 0, 11 in order.
const LAKE: Layout = Layout {
    id: BoardId::Lake,
    glades: [
        (785, 900, None, 2, false),
        (140, 290, None, 1, false),
        (145, 875, None, 1, false),
        (815, 300, None, 1, false),
        (820, 635, None, 3, true),
        (620, 360, None, 2, false),
        (415, 315, None, 1, false),
        (130, 585, None, 1, false),
        (545, 945, None, 1, false),
        (360, 545, None, 3, true),
        (620, 610, None, 3, true),
        (395, 790, None, 3, true),
    ],
    paths: &[
        [1, 6],
        [6, 5],
        [5, 3],
        [3, 4],
        [4, 0],
        [0, 8],
        [8, 2],
        [2, 7],
        [7, 1],
        [1, 9],
        [6, 9],
        [6, 10],
        [5, 10],
        [9, 7],
        [10, 4],
        [2, 11],
        [11, 8],
    ],
    rivers: &[[9, 10], [9, 11], [9, 0], [10, 11], [10, 0], [11, 0]],
    river_divides: true,
    corners: [1, 3, 2, 0],
    lake: &[9, 10, 0, 11],
    closed: &[],
    pass: None,
};

/// UW12.2: the Mountain map. Six paths start closed; the Pass is the middle clearing.
const MOUNTAIN: Layout = Layout {
    id: BoardId::Mountain,
    glades: [
        (125, 35, None, 2, true),
        (850, 40, None, 2, false),
        (840, 780, None, 2, false),
        (125, 720, None, 2, false),
        (560, 40, None, 1, false),
        (840, 400, None, 1, false),
        (470, 790, None, 1, false),
        (110, 370, None, 1, false),
        (270, 250, None, 3, true),
        (520, 290, None, 2, true),
        (620, 520, None, 3, true),
        (330, 540, None, 3, false),
    ],
    paths: &[
        [0, 7],
        [0, 8],
        [7, 3],
        [8, 9],
        [8, 11],
        [4, 9],
        [4, 10],
        [9, 11],
        [9, 10],
        [1, 5],
        [1, 10],
        [5, 2],
        [10, 2],
        [11, 3],
        [11, 6],
        // The closed ones:
        [4, 1],
        [4, 8],
        [7, 8],
        [11, 10],
        [10, 5],
        [6, 2],
    ],
    rivers: &[],
    river_divides: false,
    corners: [0, 1, 3, 2],
    lake: &[],
    closed: &[[4, 1], [4, 8], [7, 8], [11, 10], [10, 5], [6, 2]],
    pass: Some(9),
};

pub fn board(id: BoardId) -> &'static Board {
    static STD: OnceLock<Board> = OnceLock::new();
    static FRO: OnceLock<Board> = OnceLock::new();
    static LAK: OnceLock<Board> = OnceLock::new();
    static MOU: OnceLock<Board> = OnceLock::new();
    match id {
        BoardId::Standard => STD.get_or_init(|| build(&STANDARD)),
        BoardId::Frost => FRO.get_or_init(|| build(&FROST)),
        BoardId::Lake => LAK.get_or_init(|| build(&LAKE)),
        BoardId::Mountain => MOU.get_or_init(|| build(&MOUNTAIN)),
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
    if !l.lake.is_empty() {
        // The lake's shore, in order, closes a face that is water, not forest.
        let n = l.lake.len();
        edges.extend((0..n).map(|i| ([l.lake[i], l.lake[(i + 1) % n]], false)));
    } else if l.river_divides {
        edges.extend(l.rivers.iter().map(|&r| (r, false)));
    }
    let mut faces = faces(&glades, &edges);
    if !l.lake.is_empty() {
        let mut shore = l.lake.to_vec();
        shore.sort_unstable();
        faces.retain(|f| {
            let mut s = f.clone();
            s.sort_unstable();
            s != shore
        });
    }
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
    // M.3.4: coastal forests (touching the lake) are adjacent to their neighbours round the shore.
    for i in 0..forests.len() {
        for j in 0..forests.len() {
            let coastal = |f: &Forest| f.glades.iter().any(|g| l.lake.contains(g));
            let share = forests[i]
                .glades
                .iter()
                .any(|g| l.lake.contains(g) && forests[j].glades.contains(g));
            if i != j && coastal(&forests[i]) && coastal(&forests[j]) && share {
                let f = &mut forests[i].neighbours;
                if !f.contains(&(j as u8)) {
                    f.push(j as u8);
                }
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
        lake: l.lake.to_vec(),
        closed: l.closed.to_vec(),
        pass: l.pass,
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

    const ALL: [BoardId; 4] = [BoardId::Standard, BoardId::Frost, BoardId::Lake, BoardId::Mountain];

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
        for id in ALL {
            let b = board(id);
            assert_eq!(b.glades.len(), GLADES);
            // The lake's chords cross each other over the water; only its shore is drawn.
            let rivers: &[[u8; 2]] = if b.lake.is_empty() { &b.rivers } else { &[] };
            let links: Vec<[u8; 2]> = b.paths.iter().chain(rivers).copied().collect();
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
            let e = b.paths.len()
                + if !b.lake.is_empty() {
                    b.lake.len()
                } else if b.river_divides {
                    b.rivers.len()
                } else {
                    0
                };
            // The lake itself is a face that is not a forest.
            let water = usize::from(!b.lake.is_empty());
            assert_eq!(b.forests.len(), e - GLADES + 1 - water, "{id:?} forests");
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
    fn lake_and_mountain_shape() {
        // UW12: the Law's diagrams: 17 paths and four coastal glades; 21 paths, six of them closed.
        let l = board(BoardId::Lake);
        assert_eq!(l.paths.len(), 17);
        assert_eq!(l.lake, vec![9, 10, 0, 11]);
        assert_eq!(l.rivers.len(), 6);
        assert!(l.is_corner(0) && l.lake.contains(&0));
        assert_eq!(l.glades.iter().filter(|g| g.ruin).count(), 4);
        assert_eq!(l.glades.iter().map(|g| u32::from(g.slots)).sum::<u32>(), 22);
        assert!(l.glades.iter().all(|g| g.suit.is_none()));
        // Four coastal forests, each next to the other coastal forests round the shore.
        let coastal: Vec<&Forest> =
            l.forests.iter().filter(|f| f.glades.iter().any(|g| l.lake.contains(g))).collect();
        assert!(coastal.len() >= 4);
        let m = board(BoardId::Mountain);
        assert_eq!(m.paths.len(), 21);
        assert_eq!(m.closed.len(), 6);
        assert!(m.closed.iter().all(|c| m.paths.contains(c)));
        assert_eq!(m.pass, Some(9));
        assert_eq!(m.glades.iter().filter(|g| g.ruin).count(), 4);
    }

    #[test]
    fn forest_adjacency_is_symmetric() {
        for id in ALL {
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
        for (id, name) in [
            (BoardId::Standard, "standard"),
            (BoardId::Frost, "frost"),
            (BoardId::Lake, "lake"),
            (BoardId::Mountain, "mountain"),
        ] {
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
