//! The islands' shapes (R1.2) come from `agora_hex`: pointy-top hexes in rows (3, 4, 5, 4, 3 for
//! the standard island, 3 to 6 and back for the large one), their corners and sides, and the
//! coastal sides that hold landings (R1.5). Each [`Edition`](crate::rules::Edition) builds its
//! own; this module only re-exports the types and keeps the web's copies current.

pub use agora_hex::{Corner, Hex, Landing, Map, Side};

#[cfg(test)]
mod tests {
    use crate::rules::{EDITIONS, STANDARD};

    #[test]
    fn the_standard_island_keeps_its_shape() {
        let m = STANDARD.map();
        assert_eq!((m.hexes.len(), m.corners.len(), m.sides.len()), (19, 54, 72));
        let centre = m.hexes.iter().find(|h| h.q == 0 && h.r == 0).expect("centre");
        assert_eq!(centre.neighbours.len(), 6);
    }

    /// The web draws each board from `web/src/lib/games/emberholm/maps/<name>.json` (the editions'
    /// islands and Tidewild's scenario maps); they
    /// must be these. `UPDATE_MAP=1 cargo test -p game_emberholm` rewrites them.
    #[test]
    fn web_maps_match() {
        let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/emberholm/maps");
        let scenarios = crate::tidewild::scenarios::SCENARIOS
            .iter()
            .filter(|s| s.rules().shares.is_none())
            .flat_map(|s| EDITIONS.iter().map(move |ed| (s.map_name(ed), &s.board(ed).map)));
        let maps = EDITIONS.iter().map(|ed| (ed.name.to_string(), ed.map())).chain(scenarios);
        for (name, map) in maps {
            let path = format!("{dir}/{name}.json");
            let json = serde_json::to_string_pretty(map).expect("json") + "\n";
            if std::env::var_os("UPDATE_MAP").is_some() {
                std::fs::create_dir_all(dir).expect("dir");
                std::fs::write(&path, &json).expect("write map");
            }
            let on_disk = std::fs::read_to_string(&path).unwrap_or_default();
            assert!(
                on_disk == json,
                "{path} is stale: run UPDATE_MAP=1 cargo test -p game_emberholm"
            );
        }
    }
}
