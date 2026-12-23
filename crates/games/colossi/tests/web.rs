//! The files the web reads: the rules as data, and the design states.

mod common;

use agora_core::Game;
use agora_sim::Sim;
use common::*;
use game_colossi::boards::MONUMENTS;
use game_colossi::cards::{BUILDINGS, guilds_used};
use game_colossi::{Colossi, Config, DEFEAT, PICKS, Phase, SALE, START_COINS, Sides, VICTORY};
use serde_json::{Map, Value, json};

fn on_disk(file: &str, var: &str, json: &Value) {
    let path = format!("{}/../../../web/src/lib/{file}", env!("CARGO_MANIFEST_DIR"));
    let text = serde_json::to_string(json).expect("json") + "\n";
    if std::env::var_os(var).is_some() {
        std::fs::write(&path, &text).expect("write");
    }
    let was = std::fs::read_to_string(&path).unwrap_or_default();
    assert!(was == text, "{file} is stale: {var}=1 cargo test -p game_colossi --test web");
}

/// `UPDATE_RULES=1 cargo test -p game_colossi --test web` rewrites it.
#[test]
fn web_rules() {
    let json = json!({
        "buildings": BUILDINGS,
        "monuments": MONUMENTS,
        "guilds": (3..=7).map(guilds_used).collect::<Vec<_>>(),
        "startCoins": START_COINS,
        "picks": PICKS,
        "sale": SALE,
        "victory": VICTORY,
        "defeat": DEFEAT,
    });
    on_disk("games/colossi/rules.json", "UPDATE_RULES", &json);
}

fn grab(sim: &Sim<Colossi>) -> Value {
    let p = sim.peer(0);
    json!({
        "public": p.game.public_view(&p.public),
        "private": p.game.private_view(&p.private),
        "legal": p.game.legal_actions(&p.private),
        "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
    })
}

/// A seat-0 moment by name, with the seats it needs.
fn moment(sim: &Sim<Colossi>) -> Option<&'static str> {
    let g = sim.game();
    if g.phase == Phase::Sides {
        return Some("sides");
    }
    if g.phase != Phase::Pick {
        return None;
    }
    let me = sim.peer(0);
    let view = me.game.private_view(&me.private);
    let ways = view.hand.iter().filter_map(|h| h.offer.as_ref()).map(|o| o.pays.len()).max();
    let raise = view.raise.as_ref().is_some_and(|o| o.pays.len() > 1);
    match (g.seats, g.age, g.pick) {
        (4, 1, 0) => Some("first"),
        (4, 1, 5) => Some("lastPick"),
        (4, 2, 0) => Some("war"),
        (5, 2, 3) if ways >= Some(3) && raise => Some("ways"),
        (3, 3, 3) => Some("three"),
        (7, 1, 2) => Some("sevenEarly"),
        (7, 3, 4) => Some("seven"),
        _ => None,
    }
}

/// `DUMP_VIEWS=1 cargo test -p game_colossi --test web` rewrites the file.
#[test]
fn design_views() {
    let mut views = Map::new();
    for (seats, sides, wanted) in [
        (4, Sides::Choose, &["sides", "first", "lastPick", "war", "finished"][..]),
        (3, Sides::Dealt, &["three"]),
        (5, Sides::Dealt, &["ways"]),
        (7, Sides::Dealt, &["sevenEarly", "seven", "finishedSeven"]),
    ] {
        let mut seed = 0;
        while wanted.iter().any(|k| !views.contains_key(*k)) {
            seed += 1;
            assert!(seed < 300, "no game of {seats} reached all of {wanted:?}");
            let mut sim = Sim::<Colossi>::new(&Config { sides }, seats, seed).expect("setup");
            let mut bots = houses(seats);
            let mut last = sim.game().phase;
            loop {
                // the first moment of a pick: nobody has chosen yet
                if let Some(k) = moment(&sim).filter(|k| wanted.contains(k)) {
                    views.entry(k).or_insert_with(|| grab(&sim));
                }
                if !sim.step(&mut bots).expect("step") {
                    break;
                }
                last = sim.game().phase;
            }
            assert_eq!(last, Phase::Over);
            for k in ["finished", "finishedSeven"].iter().filter(|k| wanted.contains(k)) {
                views.entry(*k).or_insert_with(|| grab(&sim));
            }
        }
    }
    on_disk("design/colossi-views.json", "DUMP_VIEWS", &views.into());
}
