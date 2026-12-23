//! Hedgerow over the real protocol: independent peers, mental-poker decks, a signed log.

mod common;

use agora_core::Game;
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim, Sim};
use common::Driver;
use game_hedgerow::{Config, Hedgerow};

fn cfg(seats: u8) -> TableConfig<Hedgerow> {
    TableConfig { room: [21; 16], seats, game: Config::default() }
}

fn bots(seats: u8) -> Vec<Box<dyn Bot<Hedgerow>>> {
    (0..seats).map(|_| Box::new(Driver) as _).collect()
}

fn full(seats: u8, seed: u64) {
    let mut sim = NetSim::new(cfg(seats), seed);
    let verdict =
        sim.run(&mut bots(seats), 400_000).unwrap_or_else(|e| panic!("{seats} seats: {e}"));
    assert_eq!(verdict, Verdict::Clean);
    let bad: Vec<_> = sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
    assert!(bad.is_empty(), "{bad:?}");
    let outcome = sim.table(0).game().expect("game").outcome().expect("outcome").clone();
    for t in &sim.tables {
        assert_eq!(t.game().and_then(Game::outcome), Some(&outcome), "every peer agrees");
    }
}

#[test]
fn alone_over_the_wire_ends_clean() {
    full(1, 4);
}

#[test]
fn two_seats_over_the_wire_end_clean() {
    full(2, 1);
}

#[test]
fn five_seats_over_the_wire_end_clean() {
    full(5, 2);
}

#[test]
fn a_rigged_shuffle_is_caught() {
    let mut sim = NetSim::new(cfg(3), 5);
    sim.tables[1].cheats.shuffle = Some(Box::new(|deck, joint, codec| {
        let p = codec.point(0).expect("card 0");
        deck[0] = agora_crypto::elgamal::Ciphertext::open(p)
            .rerandomize(&curve25519_dalek::Scalar::from(5u64), joint);
    }));
    let verdict = sim.run(&mut bots(3), 20_000).expect("stops");
    assert_eq!(verdict, Verdict::Cheated(1));
}

/// Pins seeded games: the rules or the bot changing shows up here.
/// `UPDATE_GOLDEN=1 cargo test -p game_hedgerow --test net golden` rewrites it.
#[test]
fn golden_replay() {
    let mut out = String::new();
    for seats in 1..=5u8 {
        let mut sim = Sim::<Hedgerow>::new(&Config::default(), seats, 2026).expect("setup");
        sim.run(&mut bots(seats), 5_000).expect("finishes");
        let g = sim.game();
        let hash: String = agora_core::state_hash(g).iter().map(|b| format!("{b:02x}")).collect();
        let totals: Vec<i32> = g.finals.iter().map(|f| f.total).collect();
        out += &format!("seats {seats} actions {} totals {totals:?} state {hash}\n", sim.log.len());
    }
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/golden.txt");
    if std::env::var_os("UPDATE_GOLDEN").is_some() {
        std::fs::write(path, &out).expect("write golden");
    }
    let want = std::fs::read_to_string(path).unwrap_or_default();
    assert_eq!(out, want, "a seeded game changed (UPDATE_GOLDEN=1 if intended)");
}
