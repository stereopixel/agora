//! The web's copy of the tile layouts: `web/src/lib/games/marchwall/tiles.json`, read by the table to
//! draw every tile. It must be these tiles. `UPDATE_TILES=1 cargo test -p game_marchwall --test data`
//! rewrites it.

use game_marchwall::{Kind, LAYOUTS};

fn web_tiles() -> serde_json::Value {
    LAYOUTS
        .iter()
        .map(|t| {
            serde_json::json!({
                "id": t.id,
                "copies": t.copies,
                "sides": t.sides.iter().map(|k| match k {
                    Kind::Town => "town",
                    Kind::Road => "road",
                    Kind::Meadow => "meadow",
                }).collect::<Vec<_>>(),
                "towns": t.towns,
                "roads": t.roads,
                "priory": t.priory,
                "banner": t.banner,
                "fields": t.fields.iter().map(|f| serde_json::json!({ "slots": f.slots, "towns": f.towns })).collect::<Vec<_>>(),
            })
        })
        .collect()
}

#[test]
fn web_tiles_match() {
    let json = serde_json::to_string_pretty(&web_tiles()).expect("json") + "\n";
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/marchwall/tiles.json");
    if std::env::var_os("UPDATE_TILES").is_some() {
        std::fs::write(path, &json).expect("write tiles.json");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "tiles.json is stale: run UPDATE_TILES=1 cargo test -p game_marchwall --test data"
    );
}
