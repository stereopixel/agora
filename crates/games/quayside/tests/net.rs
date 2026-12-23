//! Quayside over the real protocol: independent peers, mental-poker deals, sealed deed choices,
//! signed log. Plus a golden replay that pins a whole seeded game.

mod common;

use agora_core::{Game, state_hash};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim, Sim};
use common::Merchant;
use game_quayside::{Config, Quayside};
use std::time::Instant;

fn cfg(seats: u8) -> TableConfig<Quayside> {
    TableConfig { room: [7; 16], seats, game: Config::default() }
}

fn merchants(n: u8) -> Vec<Box<dyn Bot<Quayside>>> {
    (0..n).map(|_| Box::new(Merchant) as _).collect()
}

#[test]
fn full_games_over_the_wire_end_clean() {
    for (seats, seed) in [(3, 1), (4, 3), (5, 2)] {
        let start = Instant::now();
        let mut sim = NetSim::new(cfg(seats), seed);
        let verdict = sim.run(&mut merchants(seats), 20_000).unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        let game = sim.table(0).game().expect("game");
        let outcome = game.outcome().expect("outcome");
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(outcome), "every peer agrees");
        }
        assert_eq!(game.history().len(), 6, "R8.1");
        eprintln!(
            "{seats} seats: {} deals, {} log entries, {:?}",
            game.deals().len(),
            sim.log.len(),
            start.elapsed()
        );
    }
}

#[test]
fn dealt_deeds_stay_private_over_the_wire() {
    let mut sim = NetSim::new(cfg(4), 9);
    sim.settle().expect("dealt");
    let t = sim.table(0);
    let game = t.game().expect("game");
    assert!(game.sealed(), "R3.2");
    for owner in 1..4u8 {
        for &card in game.deeds(owner) {
            assert_eq!(t.private().get(card), None, "seat 0 can't read seat {owner}'s deeds");
        }
    }
    for seat in 0..4u8 {
        let peer = sim.table(seat);
        let deeds = peer.game().expect("game").deeds(seat);
        assert_eq!(deeds.len(), 6, "R3.1");
        assert!(
            deeds.iter().all(|&c| peer.private().get(c).is_some()),
            "seat {seat} reads its own"
        );
    }
}

/// Sealed choices and builds (R3.2, R6.1) with a seat reloading around every commit: nobody honest
/// is ever refused, let alone called a cheat.
#[test]
fn honest_sealed_rounds_are_never_blamed_even_across_reloads() {
    for (seats, seed) in [(3, 11), (4, 12), (5, 13)] {
        let mut sim = NetSim::new(cfg(seats), seed);
        let mut bots = merchants(seats);
        let mut turn = 0u8;
        while sim.step(&mut bots).unwrap_or_else(|e| panic!("{seats} seats: {e}")) {
            let sealed = sim.table(0).game().is_some_and(Game::sealed);
            if sealed {
                sim.reload(turn % seats);
            }
            turn = turn.wrapping_add(1);
        }
        assert_eq!(sim.verdict(), Some(Verdict::Clean));
        assert!(sim.table(0).rejections().is_empty(), "{:?}", sim.table(0).rejections());
        assert!(sim.incidents.is_empty());
    }
}

/// Pins one seeded 4-player game between merchants: the rules, the bot or the deal order
/// changing shows up here. `UPDATE_GOLDEN=1 cargo test -p game_quayside --test net` rewrites it.
#[test]
fn golden_replay() {
    let mut sim = Sim::<Quayside>::new(&Config::default(), 4, 2026).expect("setup");
    let outcome = sim.run(&mut merchants(4), 20_000).expect("finishes");
    let g = sim.game();
    let summary = format!(
        "actions {}\ndeals {}\nmoney {:?}\nwinner {}\nstate {}\n",
        sim.log.len(),
        g.deals().len(),
        g.money(),
        outcome.0[0].seat,
        state_hash(g).iter().map(|b| format!("{b:02x}")).collect::<String>(),
    );
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/golden.txt");
    if std::env::var_os("UPDATE_GOLDEN").is_some() {
        std::fs::write(path, &summary).expect("write golden");
    }
    let want = std::fs::read_to_string(path).unwrap_or_default();
    assert_eq!(summary, want, "the seeded game changed (UPDATE_GOLDEN=1 if that's intended)");
}

/// A player leaves and hands the seat over: every replica plays it on, identically, and the
/// game still ends clean.
#[test]
fn a_handed_over_seat_is_played_by_every_replica() {
    for (after, seed) in [(0, 4), (40, 5)] {
        let mut sim = NetSim::new(cfg(4), seed);
        let mut bots = merchants(4);
        for _ in 0..after {
            sim.step(&mut bots).unwrap_or_else(|e| panic!("{e}"));
        }
        sim.settle().expect("in sync");
        let msg = sim.tables[1].handover();
        sim.send(msg);
        let verdict = sim.run(&mut bots, 20_000).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        assert!(sim.tables.iter().all(|t| t.handed_over().contains(1)));
    }
}
