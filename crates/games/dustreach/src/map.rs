//! The island: 88 hexes of the board photo (R1.2). Each row is one column of the photo, turned a
//! quarter turn so the flat-top hexes draw as the engine's pointy-top rows; the neighbours are the
//! same either way. The layout is fixed and generated here; the web draws
//! `web/src/lib/games/dustreach/map.json` (`UPDATE_MAP=1 cargo test -p game_dustreach`).

use serde::Serialize;
use std::collections::HashMap;
use std::sync::OnceLock;

/// Axial offsets of the six neighbours of a hex.
const DIRS: [(i8, i8); 6] = [(1, 0), (1, -1), (0, -1), (-1, 0), (-1, 1), (0, 1)];

/// Axial `(q, r)` of a hex in row `row`, column `col` of an odd-r layout (odd rows shifted right).
fn offset_axial(row: usize, col: usize) -> (i8, i8) {
    let r = row as i8;
    (col as i8 - (r - (r & 1)) / 2, r)
}

/// The island, one string per row from the top: `c` coastal, `h` hills, `.` outback, `1`–`3` a
/// face-down tile of that level (outback), `k` coal, `i` iron, `g` gold, `p` phosphate (outback or
/// hills). Odd rows sit half a hex to the right of the even ones (`offset_axial`).
const ROWS: [&str; 12] = [
    ".1g.hcc",
    "2pghhcc",
    ".2g.g.cc",
    "2.pggkcc",
    ".pppii2c",
    "pppggkhc",
    "3ppghkhh",
    "3g1ghhhc",
    "hgghhhccc",
    "hhhhcccc",
    "cccccc",
    "ccc",
];

/// The port sites as `(row, column)`, both 0-based: coastal hexes at least three steps apart (R3.1),
/// each with open water on at least two sides so its bay can be drawn.
const PORT_SITES: [(usize, usize); 7] = [(0, 5), (2, 7), (5, 7), (8, 8), (10, 0), (10, 5), (11, 2)];

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Terrain {
    Coastal,
    Hills,
    Outback,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cell {
    pub index: u8,
    /// Row from the top, 0-based.
    pub row: u8,
    /// Position in its row, 1-based.
    pub col: u8,
    pub q: i8,
    pub r: i8,
    pub x: f32,
    pub y: f32,
    pub terrain: Terrain,
    pub neighbours: Vec<u8>,
    /// Where a Port may go.
    pub port_site: bool,
    /// Level (1–3) of the face-down tile that starts here; 0 for none.
    pub level: u8,
    /// Starting stock of `[coal, iron, gold, phosphate]`.
    pub resources: [u8; 4],
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Board {
    pub cells: Vec<Cell>,
}

/// Distance between two hexes in steps.
pub fn distance(a: &Cell, b: &Cell) -> u8 {
    let (dq, dr) = ((a.q - b.q) as i16, (a.r - b.r) as i16);
    dq.abs().max(dr.abs()).max((dq + dr).abs()) as u8
}

/// `(row, first hex number, last hex number)` for every row, all 1-based numbers.
pub fn row_table() -> Vec<(u8, u8, u8, u8)> {
    let mut first = 1u8;
    ROWS.iter()
        .enumerate()
        .map(|(r, row)| {
            let n = row.len() as u8;
            let line = (r as u8 + 1, n, first, first + n - 1);
            first += n;
            line
        })
        .collect()
}

/// The rows as a Markdown table (RULES.md carries this block; `UPDATE_MAP=1` rewrites it).
pub fn table_markdown() -> String {
    let mut out = String::from("| Row | Hexes | Hex numbers |\n|---|---|---|\n");
    for (row, n, a, b) in row_table() {
        out += &format!("| {row} | {n} | {a}–{b} |\n");
    }
    out
}

/// Every hex that is a port site, a mine or a face-down tile, by number, row and column, as a
/// Markdown table (RULES.md carries this block too).
pub fn places_markdown() -> String {
    let mut out = String::from("| Hex | Row | Column | Terrain | Holds |\n|---|---|---|---|---|\n");
    for c in &board().cells {
        let mut holds: Vec<String> = vec![];
        for (g, name) in ["coal", "iron", "gold", "phosphate"].iter().enumerate() {
            if c.resources[g] > 0 {
                holds.push(format!("{} {name}", c.resources[g]));
            }
        }
        if c.level > 0 {
            holds.push(format!("level {} tile", c.level));
        }
        if c.port_site {
            holds.push("port site".into());
        }
        if holds.is_empty() {
            continue;
        }
        out += &format!(
            "| {} | {} | {} | {:?} | {} |\n",
            c.index + 1,
            c.row + 1,
            c.col,
            c.terrain,
            holds.join(", ")
        );
    }
    out
}

fn build() -> Board {
    let spots: Vec<(usize, usize)> =
        ROWS.iter().enumerate().flat_map(|(r, row)| (0..row.len()).map(move |k| (r, k))).collect();
    let axial: Vec<(i8, i8)> = spots.iter().map(|&(r, k)| offset_axial(r, k)).collect();
    // Pointy-top positions in hex units, centred on the island's bounding box.
    let sq3 = 3f32.sqrt();
    let raw = |q: i8, r: i8| (sq3 * (q as f32 + r as f32 / 2.0), 1.5 * r as f32);
    let (mut lo, mut hi, mut top, mut bottom) = (f32::MAX, f32::MIN, f32::MAX, f32::MIN);
    for &(q, r) in &axial {
        let (x, y) = raw(q, r);
        (lo, hi) = (lo.min(x), hi.max(x));
        (top, bottom) = (top.min(y), bottom.max(y));
    }
    let (ox, oy) = ((lo + hi) / 2.0, (top + bottom) / 2.0);
    let index_of: HashMap<(i8, i8), u8> =
        axial.iter().enumerate().map(|(i, &p)| (p, i as u8)).collect();
    let cells = spots
        .iter()
        .zip(&axial)
        .enumerate()
        .map(|(i, (&(r, k), &(q, rr)))| {
            let ch = ROWS[r].as_bytes()[k];
            let terrain = match ch {
                b'c' => Terrain::Coastal,
                b'h' => Terrain::Hills,
                _ => Terrain::Outback,
            };
            let mut resources = [0u8; 4];
            match ch {
                b'k' => resources[0] = 3,
                b'i' => resources[1] = 3,
                b'g' => resources[2] = 3,
                b'p' => resources[3] = 1,
                _ => {}
            }
            let mut neighbours: Vec<u8> = DIRS
                .iter()
                .filter_map(|&(dq, dr)| index_of.get(&(q + dq, rr + dr)).copied())
                .collect();
            neighbours.sort_unstable();
            let (x, y) = raw(q, rr);
            Cell {
                index: i as u8,
                row: r as u8,
                col: k as u8 + 1,
                q,
                r: rr,
                x: x - ox,
                y: y - oy,
                terrain,
                neighbours,
                port_site: PORT_SITES.contains(&(r, k)),
                level: if ch.is_ascii_digit() { ch - b'0' } else { 0 },
                resources,
            }
        })
        .collect();
    Board { cells }
}

pub fn board() -> &'static Board {
    static BOARD: OnceLock<Board> = OnceLock::new();
    BOARD.get_or_init(build)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn island_shape_and_contents() {
        let b = board();
        assert_eq!(b.cells.len(), 88); // R1.2
        let n = |f: &dyn Fn(&Cell) -> bool| b.cells.iter().filter(|c| f(c)).count();
        assert_eq!(n(&|c| c.terrain == Terrain::Coastal), 27);
        assert_eq!(n(&|c| c.port_site), 7);
        assert!(n(&|c| c.port_site && c.terrain != Terrain::Coastal) == 0);
        // R1.3: tiles on the outback only, resources off the coast.
        for c in &b.cells {
            if c.level > 0 {
                assert_eq!(c.terrain, Terrain::Outback);
                assert_eq!(c.resources, [0; 4]);
            }
            if c.terrain == Terrain::Coastal {
                assert_eq!(c.resources, [0; 4]);
            }
        }
        let tiles = n(&|c| c.level > 0);
        let mines = n(&|c| c.resources.iter().any(|&r| r > 0));
        assert_eq!(tiles, 8);
        assert_eq!(mines, 28);
        for g in 0..4 {
            assert!(n(&|c| c.resources[g] > 0) >= 2, "good {g} scarce");
        }
    }

    #[test]
    fn rows_follow_the_board() {
        let b = board();
        for (r, row) in ROWS.iter().enumerate() {
            let n = b.cells.iter().filter(|c| c.row as usize == r).count();
            assert_eq!(n, row.len(), "row {}", r + 1);
        }
        // a hex touches at most six others, and only in its own row or the rows next to it
        for c in &b.cells {
            assert!(c.neighbours.len() <= 6);
            for &n in &c.neighbours {
                let o = &b.cells[n as usize];
                assert!((o.row as i8 - c.row as i8).abs() <= 1, "{} {}", c.index, o.index);
            }
        }
    }

    /// RULES.md carries the grid tables; `UPDATE_MAP=1` rewrites them.
    #[test]
    fn rules_md_tables_match() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/RULES.md");
        let mut text = std::fs::read_to_string(path).expect("RULES.md");
        let mut stale = vec![];
        for (tag, body) in [("rows", table_markdown()), ("places", places_markdown())] {
            let (a, z) = (format!("<!-- map:{tag}:begin -->\n"), format!("<!-- map:{tag}:end -->"));
            let i = text.find(&a).expect("begin marker") + a.len();
            let j = text.find(&z).expect("end marker");
            if text[i..j] != body {
                stale.push(tag);
                if std::env::var_os("UPDATE_MAP").is_some() {
                    text.replace_range(i..j, &body);
                }
            }
        }
        if std::env::var_os("UPDATE_MAP").is_some() {
            std::fs::write(path, &text).expect("write");
        } else {
            assert!(
                stale.is_empty(),
                "RULES.md {stale:?} stale: run UPDATE_MAP=1 cargo test -p game_dustreach"
            );
        }
    }

    /// The web draws the island from this file; `UPDATE_MAP=1` rewrites it.
    #[test]
    fn web_map_matches() {
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/dustreach/map.json");
        let json = serde_json::to_string_pretty(board()).expect("json") + "\n";
        if std::env::var_os("UPDATE_MAP").is_some() {
            std::fs::create_dir_all(std::path::Path::new(path).parent().expect("dir"))
                .expect("mkdir");
            std::fs::write(path, &json).expect("write");
        }
        let on_disk = std::fs::read_to_string(path).unwrap_or_default();
        assert!(on_disk == json, "{path} is stale: run UPDATE_MAP=1 cargo test -p game_dustreach");
    }
}
