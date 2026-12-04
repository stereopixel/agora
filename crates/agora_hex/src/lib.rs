//! Hex-island geometry for board games: pointy-top hexes laid out in rows, their corners and
//! sides, the coast, and evenly spaced landings on it. No game rules live here; a game picks its
//! rows (`[3, 4, 5, 4, 3]`, `[3, 4, 5, 6, 5, 4, 3]`, …) and gets the adjacency lists back.
//!
//! Positions are in map units (a hex's corner is 1 from its centre, the island's centre is the
//! origin) and only matter for drawing and for a stable numbering. Corners are numbered top to
//! bottom, then left to right; sides by their corner pair; hexes row by row.

use serde::Serialize;

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hex {
    pub index: u8,
    /// Axial coordinates.
    pub q: i8,
    pub r: i8,
    pub x: f32,
    pub y: f32,
    /// Corners clockwise from the top-right one.
    pub corners: [u8; 6],
    /// `sides[k]` joins `corners[k]` and `corners[(k + 1) % 6]`.
    pub sides: [u8; 6],
    /// Hexes sharing a side, ascending.
    pub neighbours: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Corner {
    pub index: u8,
    pub x: f32,
    pub y: f32,
    /// Hexes meeting here (1 to 3), ascending.
    pub hexes: Vec<u8>,
    /// Sides ending here (2 or 3), ascending.
    pub sides: Vec<u8>,
    /// Corners one side away, ascending.
    pub neighbours: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Side {
    pub index: u8,
    /// Its two corners, `a < b`.
    pub a: u8,
    pub b: u8,
    /// Hexes on either side (1 on the coast, else 2), ascending.
    pub hexes: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Landing {
    pub side: u8,
    /// Where to draw the landing: just off the coast, outside the side's midpoint.
    pub x: f32,
    pub y: f32,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Map {
    pub hexes: Vec<Hex>,
    pub corners: Vec<Corner>,
    pub sides: Vec<Side>,
    pub landings: Vec<Landing>,
    /// Coastal sides, clockwise from the top.
    pub coast: Vec<u8>,
}

fn round(v: f64) -> f32 {
    ((v * 10_000.0).round() / 10_000.0) as f32
}

fn key(x: f64, y: f64) -> (i64, i64) {
    ((y * 1000.0).round() as i64, (x * 1000.0).round() as i64)
}

/// Where `n` landings sit on a coast of `coast` sides: evenly spaced from the top, clockwise
/// (`round(i · coast / n)`).
pub fn landing_spots(coast: usize, n: usize) -> Vec<usize> {
    (0..n).map(|i| (2 * i * coast + n) / (2 * n.max(1))).collect()
}

/// Axial coordinates of an island in `rows` (lengths top to bottom; neighbouring rows differ by
/// one, so each row sits between the next one's hexes), row by row from the top, each row
/// centred.
pub fn axial_rows(rows: &[u8]) -> Vec<(i8, i8)> {
    let top = -((rows.len() as i8 - 1) / 2);
    let mut axial = Vec::new();
    for (i, &len) in rows.iter().enumerate() {
        let r = top + i as i8;
        let start = (-(len as i8 - 1) - r).div_euclid(2);
        for q in start..start + len as i8 {
            axial.push((q, r));
        }
    }
    axial
}

/// Axial coordinates of the cell at `col` in `row` of a map drawn in rows of any length, each
/// odd row shifted half a hex to the right of the even ones (row 0 at the top).
pub fn offset_axial(row: usize, col: usize) -> (i8, i8) {
    let r = row as i8;
    (col as i8 - (r - (r & 1)) / 2, r)
}

impl Map {
    /// An island of pointy-top hexes in `rows` (lengths top to bottom; neighbouring rows differ by
    /// one, so each row sits between the next one's hexes), with `landings` evenly spaced on its
    /// coast. Panics on an island too big for `u8` indices.
    pub fn from_rows(rows: &[u8], landings: usize) -> Map {
        Map::from_axial(&axial_rows(rows), landings)
    }

    /// A map of exactly these hexes (axial `(q, r)`, listed row by row from the top and left to
    /// right in each row, which is their numbering), with `landings` evenly spaced on its coast.
    /// The coast (and so the landings) is ordered by angle around the centre, which needs the
    /// land to be star-shaped around it; a frame of sea around it is fine. Panics on a map too
    /// big for `u8` indices.
    pub fn from_axial(axial: &[(i8, i8)], landings: usize) -> Map {
        let s3 = 3f64.sqrt();
        let raw = |q: i8, r: i8| (s3 * (q as f64 + r as f64 / 2.0), 1.5 * r as f64);
        // Centre the island on the middle of its hexes' bounding box (zero for odd rows).
        let (mut lo, mut hi) = (f64::MAX, f64::MIN);
        let (mut top_y, mut bottom_y) = (f64::MAX, f64::MIN);
        for &(q, r) in axial {
            let (x, y) = raw(q, r);
            (lo, hi) = (lo.min(x), hi.max(x));
            (top_y, bottom_y) = (top_y.min(y), bottom_y.max(y));
        }
        let (ox, oy) = ((lo + hi) / 2.0, (top_y + bottom_y) / 2.0);
        let centre = |q: i8, r: i8| {
            let (x, y) = raw(q, r);
            (x - ox, y - oy)
        };
        // Corner k of a hex is at angle 60k − 30 degrees (screen coordinates, y down): clockwise
        // from the upper right.
        let offset = |k: usize| {
            let a = (60.0 * k as f64 - 30.0).to_radians();
            (a.cos(), a.sin())
        };
        let mut points: Vec<(i64, i64, f64, f64)> = Vec::new();
        for &(q, r) in axial {
            let (cx, cy) = centre(q, r);
            for k in 0..6 {
                let (dx, dy) = offset(k);
                let (x, y) = (cx + dx, cy + dy);
                let (ky, kx) = key(x, y);
                if !points.iter().any(|p| p.0 == ky && p.1 == kx) {
                    points.push((ky, kx, x, y));
                }
            }
        }
        assert!(points.len() <= 256, "too many corners for u8 indices");
        points.sort_by_key(|p| (p.0, p.1));
        let corner_at = |x: f64, y: f64| {
            let (ky, kx) = key(x, y);
            points.iter().position(|p| p.0 == ky && p.1 == kx).expect("corner") as u8
        };
        let mut hex_corners = Vec::new();
        let mut pairs: Vec<(u8, u8)> = Vec::new();
        for &(q, r) in axial {
            let (cx, cy) = centre(q, r);
            let cs: [u8; 6] = std::array::from_fn(|k| {
                let (dx, dy) = offset(k);
                corner_at(cx + dx, cy + dy)
            });
            for k in 0..6 {
                let (a, b) = (cs[k].min(cs[(k + 1) % 6]), cs[k].max(cs[(k + 1) % 6]));
                if !pairs.contains(&(a, b)) {
                    pairs.push((a, b));
                }
            }
            hex_corners.push(cs);
        }
        assert!(pairs.len() <= 256, "too many sides for u8 indices");
        pairs.sort_unstable();
        let side_of = |a: u8, b: u8| {
            pairs.iter().position(|&p| p == (a.min(b), a.max(b))).expect("side") as u8
        };

        let mut sides: Vec<Side> = pairs
            .iter()
            .enumerate()
            .map(|(i, &(a, b))| Side { index: i as u8, a, b, hexes: Vec::new() })
            .collect();
        let mut corners: Vec<Corner> = points
            .iter()
            .enumerate()
            .map(|(i, p)| Corner {
                index: i as u8,
                x: round(p.2),
                y: round(p.3),
                hexes: Vec::new(),
                sides: Vec::new(),
                neighbours: Vec::new(),
            })
            .collect();
        let mut hexes = Vec::new();
        for (h, (&(q, r), cs)) in axial.iter().zip(&hex_corners).enumerate() {
            let (cx, cy) = centre(q, r);
            let ss: [u8; 6] = std::array::from_fn(|k| side_of(cs[k], cs[(k + 1) % 6]));
            for &c in cs {
                corners[c as usize].hexes.push(h as u8);
            }
            for &s in &ss {
                sides[s as usize].hexes.push(h as u8);
            }
            hexes.push(Hex {
                index: h as u8,
                q,
                r,
                x: round(cx),
                y: round(cy),
                corners: *cs,
                sides: ss,
                neighbours: Vec::new(),
            });
        }
        for s in &sides {
            corners[s.a as usize].sides.push(s.index);
            corners[s.b as usize].sides.push(s.index);
            corners[s.a as usize].neighbours.push(s.b);
            corners[s.b as usize].neighbours.push(s.a);
            if let [x, y] = s.hexes[..] {
                hexes[x as usize].neighbours.push(y);
                hexes[y as usize].neighbours.push(x);
            }
        }
        for c in &mut corners {
            c.hexes.sort_unstable();
            c.sides.sort_unstable();
            c.neighbours.sort_unstable();
        }
        for h in &mut hexes {
            h.neighbours.sort_unstable();
        }
        for s in &mut sides {
            s.hexes.sort_unstable();
        }

        // The coast, clockwise from the top. The island is star-shaped around its centre, so the
        // angle of each coastal side's midpoint orders them.
        let mid = |s: &Side| {
            let (a, b) = (&points[s.a as usize], &points[s.b as usize]);
            ((a.2 + b.2) / 2.0, (a.3 + b.3) / 2.0)
        };
        let mut coast: Vec<(f64, u8)> = sides
            .iter()
            .filter(|s| s.hexes.len() == 1)
            .map(|s| {
                let (x, y) = mid(s);
                let angle = (y.atan2(x) + std::f64::consts::FRAC_PI_2)
                    .rem_euclid(2.0 * std::f64::consts::PI);
                (angle, s.index)
            })
            .collect();
        coast.sort_by(|a, b| a.0.total_cmp(&b.0));
        let landings = landing_spots(coast.len(), landings)
            .into_iter()
            .map(|i| {
                let side = coast[i].1;
                let (x, y) = mid(&sides[side as usize]);
                let len = (x * x + y * y).sqrt();
                let push = 0.55 / len;
                Landing { side, x: round(x + x * push), y: round(y + y * push) }
            })
            .collect();
        let coast = coast.iter().map(|c| c.1).collect();
        Map { hexes, corners, sides, landings, coast }
    }

    /// Replaces the landings with ones on the given sides: `(hex, k)` is side `k` of `hex`
    /// (`sides[k]`: 0 east, then clockwise), drawn just outside it, away from the hex.
    pub fn place_landings(&mut self, at: &[(u8, u8)]) {
        self.landings = at
            .iter()
            .map(|&(h, k)| {
                let hex = &self.hexes[h as usize];
                let side = hex.sides[k as usize % 6];
                let s = &self.sides[side as usize];
                let (a, b) = (&self.corners[s.a as usize], &self.corners[s.b as usize]);
                let (mx, my) = ((a.x + b.x) / 2.0, (a.y + b.y) / 2.0);
                let (dx, dy) = (mx - hex.x, my - hex.y);
                let len = (dx * dx + dy * dy).sqrt().max(1e-6);
                let push = 0.55 / len;
                Landing {
                    side,
                    x: round((mx + dx * push) as f64),
                    y: round((my + dy * push) as f64),
                }
            })
            .collect();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ISLANDS: [(&[u8], usize); 2] = [(&[3, 4, 5, 4, 3], 9), (&[3, 4, 5, 6, 5, 4, 3], 11)];

    #[test]
    fn counts_match_eulers_formula() {
        // (hexes, corners, sides, coast)
        let expected = [(19, 54, 72, 30), (30, 80, 109, 38)];
        for ((rows, n), want) in ISLANDS.iter().zip(expected) {
            let m = Map::from_rows(rows, *n);
            assert_eq!((m.hexes.len(), m.corners.len(), m.sides.len(), m.coast.len()), want);
            assert_eq!(m.landings.len(), *n);
            let per_row: Vec<u8> = {
                let mut v: Vec<u8> = Vec::new();
                let mut last = None;
                for h in &m.hexes {
                    if last != Some(h.r) {
                        v.push(0);
                        last = Some(h.r);
                    }
                    *v.last_mut().expect("row") += 1;
                }
                v
            };
            assert_eq!(&per_row[..], *rows);
        }
    }

    #[test]
    fn the_standard_landings_are_where_they_always_were() {
        assert_eq!(landing_spots(30, 9), vec![0, 3, 7, 10, 13, 17, 20, 23, 27]);
    }

    #[test]
    fn adjacency_is_symmetric_and_consistent() {
        for (rows, n) in ISLANDS {
            let m = Map::from_rows(rows, n);
            for (i, c) in m.corners.iter().enumerate() {
                assert_eq!(c.index as usize, i);
                assert!((1..=3).contains(&c.hexes.len()));
                assert!((2..=3).contains(&c.sides.len()));
                assert_eq!(c.sides.len(), c.neighbours.len());
                for &nb in &c.neighbours {
                    let o = &m.corners[nb as usize];
                    assert!(o.neighbours.contains(&c.index));
                    let d = (o.x - c.x).hypot(o.y - c.y);
                    assert!((d - 1.0).abs() < 1e-3, "corners one side apart are 1 apart");
                }
            }
            for h in &m.hexes {
                for &nb in &h.neighbours {
                    assert!(m.hexes[nb as usize].neighbours.contains(&h.index));
                }
                for k in 0..6 {
                    let s = &m.sides[h.sides[k] as usize];
                    let ends = [h.corners[k], h.corners[(k + 1) % 6]];
                    assert!(ends.contains(&s.a) && ends.contains(&s.b));
                    assert!(s.hexes.contains(&h.index));
                }
            }
            // Centred: the hexes' bounding box is symmetric about the origin.
            let xs = m.hexes.iter().map(|h| h.x);
            let (lo, hi) = xs.fold((f32::MAX, f32::MIN), |(a, b), x| (a.min(x), b.max(x)));
            assert!((lo + hi).abs() < 1e-3);
            let inner = m.hexes.iter().filter(|h| h.neighbours.len() == 6).count();
            assert_eq!(inner, m.hexes.len() - (m.coast.len() - 6) / 2);
        }
    }

    #[test]
    fn landings_are_on_the_coast_and_never_share_a_corner() {
        for (rows, n) in ISLANDS {
            let m = Map::from_rows(rows, n);
            let mut used = Vec::new();
            for l in &m.landings {
                let s = &m.sides[l.side as usize];
                assert_eq!(s.hexes.len(), 1, "coastal");
                for c in [s.a, s.b] {
                    assert!(!used.contains(&c), "two landings share corner {c}");
                    used.push(c);
                }
            }
        }
    }

    #[test]
    fn offset_rows_and_placed_landings() {
        // Two rows of three: the odd row sits half a hex right, so (1, 0) touches (0, 0) and (0, 1).
        let axial: Vec<(i8, i8)> =
            (0..2).flat_map(|r| (0..3).map(move |c| offset_axial(r, c))).collect();
        let mut m = Map::from_axial(&axial, 0);
        assert_eq!(m.hexes[3].neighbours, vec![0, 1, 4]);
        m.place_landings(&[(0, 3)]);
        let l = &m.landings[0];
        assert_eq!(m.hexes[0].sides[3], l.side);
        assert!(l.x < m.hexes[0].x - 0.8, "west of the hex");
    }
}
