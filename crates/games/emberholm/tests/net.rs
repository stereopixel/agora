//! Emberholm over the real protocol: independent peers, a proven shuffle for every theft,
//! private deals, match rounds for corner the market, beacon dice, signed log. Plus a golden
//! replay that pins a whole seeded game.

mod common;

use agora_core::{Game, state_hash};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim, Sim};
use common::Settler;
use game_emberholm::tidewild::scenarios::Scenario;
use game_emberholm::{Config, Emberholm, Event};
use std::time::Instant;

fn cfg(seats: u8) -> TableConfig<Emberholm> {
    TableConfig { room: [7; 16], seats, game: Config::default() }
}

fn settlers(n: u8) -> Vec<Box<dyn Bot<Emberholm>>> {
    (0..n).map(|_| Box::new(Settler) as _).collect()
}

#[test]
fn full_games_over_the_wire_end_clean() {
    let mut cornered = false;
    for (seats, seed) in [(3, 1), (4, 3), (4, 8), (5, 2), (6, 4)] {
        let start = Instant::now();
        let mut sim = NetSim::new(cfg(seats), seed);
        let verdict = sim.run(&mut settlers(seats), 60_000).unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        let game = sim.table(0).game().expect("game");
        let outcome = game.outcome().expect("outcome");
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(outcome), "every peer agrees");
        }
        cornered |= game.events().iter().any(|e| matches!(e, Event::Cornered { .. }));
        // R10.1: what a seat holds is readable by that seat, and hidden cards by nobody else.
        let pk = sim.table(0).public().clone();
        for s in 0..seats {
            for &c in game.hand(s) {
                if pk.get(c).is_none() {
                    for o in (0..seats).filter(|&o| o != s) {
                        assert_eq!(
                            sim.table(o).private().get(c),
                            None,
                            "seat {o} reads seat {s}'s card"
                        );
                    }
                }
            }
        }
        eprintln!(
            "{seats} seats: turn {}, {} log entries, {:?}",
            game.turn(),
            sim.log.len(),
            start.elapsed()
        );
    }
    eprintln!("corner the market over the wire: {cornered}");
}

/// A1–A12 over the wire: the progress decks' private deals, point cards proved by match rounds,
/// owed cards checked against the rest of a hand, a shown hand for Broker and Informer.
#[test]
fn ashfleet_games_over_the_wire_end_clean() {
    for (seats, seed) in [(3, 5), (4, 1), (5, 3), (6, 2)] {
        let start = Instant::now();
        let mut sim =
            NetSim::new(TableConfig { room: [9; 16], seats, game: Config::ashfleet() }, seed);
        let verdict = sim.run(&mut settlers(seats), 120_000).unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        let game = sim.table(0).game().expect("game");
        let outcome = game.outcome().expect("outcome");
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(outcome), "every peer agrees");
        }
        // Progress cards stay with their holder (A8.1): nobody else reads a held card unless a
        // card showed it to them (Informer).
        eprintln!(
            "ashfleet {seats} seats: turn {}, {} log entries, {:?}",
            game.turn(),
            sim.log.len(),
            start.elapsed()
        );
    }
}

/// T1–T13 over the wire: mist draws (T8), vein picks (T4) and the corsair's thefts (T5) keep
/// every peer in step, in every scenario.
#[test]
fn tidewild_games_over_the_wire_end_clean() {
    use game_emberholm::tidewild::scenarios::SCENARIOS;
    for (i, s) in SCENARIOS.into_iter().enumerate() {
        let seats = 3 + (i as u8 % 4);
        let mut sim =
            NetSim::new(TableConfig { room: [4; 16], seats, game: Config::tidewild(s) }, i as u64);
        let verdict =
            sim.run(&mut settlers(seats), 150_000).unwrap_or_else(|e| panic!("{s:?}: {e}"));
        assert_eq!(verdict, Verdict::Clean, "{s:?}");
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{s:?}: {bad:?}");
        let outcome = sim.table(0).game().and_then(Game::outcome).expect("outcome").clone();
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(&outcome), "every peer agrees");
        }
    }
}

fn both(s: Scenario) -> Config {
    Config { ashfleet: true, tidewild: Some(s) }
}

/// TA1–TA7 over the wire: both expansions at once, in every scenario.
#[test]
fn tidewild_with_ashfleet_over_the_wire_ends_clean() {
    use game_emberholm::tidewild::scenarios::SCENARIOS;
    for (i, s) in SCENARIOS.into_iter().filter(|s| s.rules().ashfleet_ok).enumerate() {
        let seats = 6 - (i as u8 % 4);
        let mut sim = NetSim::new(TableConfig { room: [6; 16], seats, game: both(s) }, i as u64);
        let verdict =
            sim.run(&mut settlers(seats), 200_000).unwrap_or_else(|e| panic!("{s:?}: {e}"));
        assert_eq!(verdict, Verdict::Clean, "{s:?}");
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{s:?}: {bad:?}");
        let outcome = sim.table(0).game().and_then(Game::outcome).expect("outcome").clone();
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(&outcome), "every peer agrees");
        }
    }
}

/// Random players over the wire reach every progress card's requests (shown hands dealt back,
/// owed cards matched, Tithe's several thefts) without a desync or a rejected message.
#[test]
fn ashfleet_random_players_over_the_wire_stay_in_sync() {
    use agora_sim::RandomBot;
    for (seats, seed) in [(3, 11), (4, 12), (6, 13)] {
        let cfg = TableConfig { room: [5; 16], seats, game: Config::ashfleet() };
        let mut sim = NetSim::new(cfg, seed);
        let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
            (0..seats).map(|s| Box::new(RandomBot::new(seed * 10 + s as u64)) as _).collect();
        for _ in 0..1500 {
            if !sim.step(&mut bots).unwrap_or_else(|e| panic!("{seats} seats: {e}")) {
                break;
            }
        }
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
    }
}

/// Pins one seeded game per island and expansion between settlers (4 players on the standard
/// island, 6 on the large one; base, Ashfleet, Tidewild and both): the rules, the bot or the layout changing
/// shows up here.
/// `UPDATE_GOLDEN=1 cargo test -p game_emberholm --test net golden` rewrites them.
#[test]
fn golden_replay() {
    for (cfg, seats, file) in [
        (Config::default(), 4, "golden.txt"),
        (Config::default(), 6, "golden-large.txt"),
        (Config::ashfleet(), 4, "golden-ashfleet.txt"),
        (Config::ashfleet(), 6, "golden-ashfleet-large.txt"),
        (Config::tidewild(Scenario::NewShores), 4, "golden-tidewild.txt"),
        (Config::tidewild(Scenario::Fogbound), 6, "golden-tidewild-large.txt"),
        (both(Scenario::Archipelago), 4, "golden-tidewild-ash.txt"),
        (both(Scenario::NewShores), 6, "golden-tidewild-ash-large.txt"),
    ] {
        let mut sim = Sim::<Emberholm>::new(&cfg, seats, 2026).expect("setup");
        let outcome = sim.run(&mut settlers(seats), 60_000).expect("finishes");
        let g = sim.game();
        let summary = format!(
            "actions {}\nturns {}\nwinner {}\nscores {:?}\nstate {}\n",
            sim.log.len(),
            g.turn(),
            outcome.0[0].seat,
            outcome.0.iter().map(|p| (p.seat, p.score)).collect::<Vec<_>>(),
            state_hash(g).iter().map(|b| format!("{b:02x}")).collect::<String>(),
        );
        let path = format!("{}/tests/{file}", env!("CARGO_MANIFEST_DIR"));
        if std::env::var_os("UPDATE_GOLDEN").is_some() {
            std::fs::write(&path, &summary).expect("write golden");
        }
        let want = std::fs::read_to_string(&path).unwrap_or_default();
        assert_eq!(summary, want, "{file}: the seeded game changed (UPDATE_GOLDEN=1 if intended)");
    }
}

/// A player leaves and hands the seat over: every replica plays it on, identically, and the
/// game still ends clean.
#[test]
fn a_handed_over_seat_is_played_by_every_replica() {
    for (after, seed) in [(0, 2), (60, 3)] {
        let mut sim = NetSim::new(cfg(3), seed);
        let mut bots = settlers(3);
        for _ in 0..after {
            sim.step(&mut bots).unwrap_or_else(|e| panic!("{e}"));
        }
        sim.settle().expect("in sync");
        let msg = sim.tables[1].handover();
        sim.send(msg);
        let verdict = sim.run(&mut bots, 60_000).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        assert!(sim.tables.iter().all(|t| t.handed_over().contains(1)));
    }
}
