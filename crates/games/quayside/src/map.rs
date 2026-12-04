//! The town (R1.2): 85 lots in 6 quarters. Each quarter is a small grid drawn below; `#` is a
//! landmark and `-` open ground, neither of them a lot. Lots are numbered quarter by quarter,
//! row by row. Where each quarter sits is worked out from [`LAYOUT`] (rows of quarters, each row
//! centred, [`STREET`] apart) in map units, one lot = 1. Positions are only for drawing; the rules
//! use [`neighbours`].

use serde::Serialize;

pub const LOTS: usize = 85;

struct QuarterDef {
    name: &'static str,
    rows: &'static [&'static str],
    landmark: &'static str,
}

const QUARTERS: [QuarterDef; 6] = [
    QuarterDef {
        name: "Chapel Hill",
        rows: &["-xx-", "-xxx", "xxxx", "xxx-", "xxx-"],
        landmark: "well",
    },
    QuarterDef {
        name: "Old Market",
        rows: &["xxx", "xxx", "xx-", "xx-", "xx-"],
        landmark: "fountain",
    },
    QuarterDef {
        name: "Lantern Row",
        rows: &["xxx-", "xxx-", "xxx-", "-xxx", "-xxx"],
        landmark: "",
    },
    QuarterDef { name: "Net Lofts", rows: &["xxxx", "xxxx", "xxxx", "--xx", "--xx"], landmark: "" },
    QuarterDef {
        name: "Customs Yard",
        rows: &["xx-", "xx-", "xxx", "xxx", "-xx"],
        landmark: "customs",
    },
    QuarterDef { name: "Boatyard End", rows: &["xxxx", "xxxx", "xxxx", "xxx-"], landmark: "" },
];

/// Rows of quarters, top to bottom; each row is centred on the widest.
const LAYOUT: &[&[usize]] = &[&[0, 1, 2, 3], &[4, 5]];

/// The gap between two quarters (kerbs and street), in map units.
pub const STREET: f32 = 1.0;

fn size(q: &QuarterDef) -> (f32, f32) {
    let w = q.rows.iter().map(|r| r.len()).max().unwrap_or(0) as f32;
    (w, q.rows.len() as f32)
}

/// Each quarter's top-left corner, and the map's width and height.
fn place() -> (Vec<(f32, f32)>, f32, f32) {
    let row_w = |row: &[usize]| {
        row.iter().map(|&q| size(&QUARTERS[q]).0).sum::<f32>()
            + STREET * (row.len().saturating_sub(1)) as f32
    };
    let width = LAYOUT.iter().map(|r| row_w(r)).fold(0.0, f32::max);
    let mut at = vec![(0.0, 0.0); QUARTERS.len()];
    let mut y = 0.0;
    for row in LAYOUT {
        let mut x = (width - row_w(row)) / 2.0;
        let mut tallest: f32 = 0.0;
        for &q in *row {
            let (w, h) = size(&QUARTERS[q]);
            at[q] = (x, y);
            x += w + STREET;
            tallest = tallest.max(h);
        }
        y += tallest + STREET;
    }
    (at, width, y - STREET)
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Lot {
    /// 0-based index; players see `index + 1`.
    pub index: u8,
    pub quarter: u8,
    pub x: f32,
    pub y: f32,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Quarter {
    pub name: &'static str,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    /// Non-lot cells: `(x, y, kind)`, kind `landmark name` or `""` (open ground).
    pub features: Vec<(f32, f32, &'static str)>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Map {
    pub width: f32,
    pub height: f32,
    /// Quarter indices row by row, top to bottom ([`LAYOUT`]).
    pub rows: Vec<Vec<u8>>,
    pub quarters: Vec<Quarter>,
    pub lots: Vec<Lot>,
    /// `neighbours[i]`: lot indices sharing a side with lot `i`, ascending.
    pub neighbours: Vec<Vec<u8>>,
}

/// Builds the map. Cheap; [`map`] caches it.
fn build() -> Map {
    let (at, width, height) = place();
    let mut quarters = Vec::new();
    let mut lots = Vec::new();
    // (quarter, row, col) → lot index
    let mut grid: Vec<Vec<Vec<Option<u8>>>> = Vec::new();
    for (qi, q) in QUARTERS.iter().enumerate() {
        let (qx, qy) = at[qi];
        let mut features = Vec::new();
        let mut cells = Vec::new();
        for (r, row) in q.rows.iter().enumerate() {
            let mut line = Vec::new();
            for (c, ch) in row.chars().enumerate() {
                let (x, y) = (qx + c as f32, qy + r as f32);
                if ch == 'x' {
                    let index = lots.len() as u8;
                    lots.push(Lot { index, quarter: qi as u8, x, y });
                    line.push(Some(index));
                } else {
                    features.push((x, y, if ch == '#' { q.landmark } else { "" }));
                    line.push(None);
                }
            }
            cells.push(line);
        }
        let (w, h) = size(q);
        quarters.push(Quarter { name: q.name, x: qx, y: qy, w, h, features });
        grid.push(cells);
    }
    let mut neighbours = vec![Vec::new(); lots.len()];
    for cells in &grid {
        for (r, row) in cells.iter().enumerate() {
            for (c, cell) in row.iter().enumerate() {
                let Some(a) = *cell else { continue };
                let right = row.get(c + 1).copied().flatten();
                let below = cells.get(r + 1).and_then(|n| n.get(c)).copied().flatten();
                for b in [right, below].into_iter().flatten() {
                    neighbours[a as usize].push(b);
                    neighbours[b as usize].push(a);
                }
            }
        }
    }
    for n in &mut neighbours {
        n.sort_unstable();
    }
    let rows = LAYOUT.iter().map(|r| r.iter().map(|&q| q as u8).collect()).collect();
    Map { width, height, rows, quarters, lots, neighbours }
}

/// The town.
pub fn map() -> &'static Map {
    static MAP: std::sync::OnceLock<Map> = std::sync::OnceLock::new();
    MAP.get_or_init(build)
}

/// Lots sharing a side with `lot` (R1.2).
pub fn neighbours(lot: u8) -> &'static [u8] {
    map().neighbours.get(lot as usize).map_or(&[], Vec::as_slice)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn eighty_five_lots_in_six_quarters() {
        let m = map();
        assert_eq!(m.lots.len(), LOTS);
        assert_eq!(m.quarters.len(), 6);
        for (i, lot) in m.lots.iter().enumerate() {
            assert_eq!(lot.index as usize, i, "lots are numbered without gaps");
        }
    }

    #[test]
    fn neighbours_are_symmetric_and_stay_inside_a_quarter() {
        let m = map();
        for lot in &m.lots {
            for &n in neighbours(lot.index) {
                let other = &m.lots[n as usize];
                assert!(neighbours(n).contains(&lot.index), "symmetric");
                assert_eq!(other.quarter, lot.quarter, "R1.2: never across a street");
                let d = (other.x - lot.x).abs() + (other.y - lot.y).abs();
                assert!((d - 1.0).abs() < 1e-6, "R1.2: sides only, never diagonals");
            }
        }
    }

    #[test]
    fn every_quarter_is_connected() {
        let m = map();
        for q in 0..m.quarters.len() as u8 {
            let lots: Vec<u8> = m.lots.iter().filter(|l| l.quarter == q).map(|l| l.index).collect();
            let mut seen = vec![lots[0]];
            let mut i = 0;
            while i < seen.len() {
                for &n in neighbours(seen[i]) {
                    if !seen.contains(&n) {
                        seen.push(n);
                    }
                }
                i += 1;
            }
            assert_eq!(seen.len(), lots.len(), "quarter {q} is one piece");
        }
    }

    #[test]
    fn quarters_do_not_overlap_and_fit_the_map() {
        let m = map();
        let mut listed: Vec<u8> = m.rows.concat();
        listed.sort_unstable();
        assert_eq!(listed, (0..m.quarters.len() as u8).collect::<Vec<_>>(), "LAYOUT has each once");
        for (i, a) in m.quarters.iter().enumerate() {
            assert!(a.x + a.w <= m.width && a.y + a.h <= m.height, "{} fits", a.name);
            for b in &m.quarters[i + 1..] {
                let e = 1e-4;
                let apart = a.x + a.w + STREET <= b.x + e
                    || b.x + b.w + STREET <= a.x + e
                    || a.y + a.h + STREET <= b.y + e
                    || b.y + b.h + STREET <= a.y + e;
                assert!(apart, "{} and {} are less than a street apart", a.name, b.name);
            }
        }
    }

    /// The web draws the board from `web/src/lib/games/quayside/map.json`; it must be this map.
    /// `UPDATE_MAP=1 cargo test -p game_quayside` rewrites it.
    #[test]
    fn web_map_matches() {
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/quayside/map.json");
        let json = serde_json::to_string_pretty(map()).expect("json") + "\n";
        if std::env::var_os("UPDATE_MAP").is_some() {
            std::fs::write(path, &json).expect("write map.json");
        }
        let on_disk = std::fs::read_to_string(path).unwrap_or_default();
        assert!(on_disk == json, "map.json is stale: run UPDATE_MAP=1 cargo test -p game_quayside");
    }
}
