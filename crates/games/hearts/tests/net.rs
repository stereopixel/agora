//! Hearts over the real protocol: four independent peers, mental-poker deals, public shares,
//! signed log and proven shuffles.

use agora_core::Game;
use agora_protocol::wire::{Body, Signed};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim, RandomBot};
use game_hearts::{Config, Hearts};
use std::time::Instant;

fn cfg(target_score: u32) -> TableConfig<Hearts> {
    TableConfig { room: [3; 16], seats: 4, game: Config { target_score } }
}

fn bots(seed: u64) -> Vec<Box<dyn Bot<Hearts>>> {
    (0..4).map(|s| Box::new(RandomBot::new(seed * 10 + s)) as _).collect()
}

#[test]
fn full_games_over_the_wire_end_clean() {
    for seed in 0..3 {
        let start = Instant::now();
        let mut sim = NetSim::new(cfg(100), seed);
        let verdict =
            sim.run(&mut bots(seed), 10_000).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        let honest: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(honest.is_empty(), "seed {seed}: {honest:?}");
        let game = sim.table(0).game().expect("game");
        let outcome = game.outcome().expect("outcome");
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(outcome), "every peer agrees");
        }
        for (i, hand) in game.history().iter().enumerate() {
            assert_eq!(hand.revoke, None);
            let sum: u32 = hand.points.iter().sum();
            assert!(sum == 26 || sum == 78, "seed {seed} hand {i}: {sum} points");
        }
        eprintln!(
            "seed {seed}: {} hands, {} log entries, {:?}",
            game.history().len(),
            sim.log.len(),
            start.elapsed()
        );
    }
}

#[test]
fn nobody_can_read_another_hand_from_the_log() {
    let mut sim = NetSim::new(cfg(100), 11);
    sim.settle().expect("dealt");
    let t = sim.table(0);
    let game = t.game().expect("game");
    for owner in 1..4u8 {
        for &card in game.hand(owner) {
            assert_eq!(t.private().get(card), None, "seat 0 doesn't know seat {owner}'s card");
            let ct = t.ciphertext(card).expect("slot");
            let shares: Vec<_> = t.shares(card).into_iter().map(|(_, d)| d).collect();
            assert_eq!(
                t.codec().id(&ct.combine(&shares)),
                None,
                "public shares alone don't open it"
            );
        }
    }
    for seat in 0..4u8 {
        let peer = sim.table(seat);
        let hand = peer.game().expect("game").hand(seat);
        assert!(
            hand.iter().all(|&c| peer.private().get(c).is_some()),
            "seat {seat} reads its hand"
        );
    }
}

#[test]
fn a_rigged_shuffle_is_caught_before_the_deal() {
    let mut sim = NetSim::new(cfg(1), 12);
    sim.tables[3].cheats.shuffle = Some(Box::new(|deck, joint, codec| {
        // Swap in a second queen of spades (card 36) for whatever was first.
        let queen = codec.point(36).expect("Q♠");
        deck[0] = agora_crypto::elgamal::Ciphertext::open(queen)
            .rerandomize(&curve25519_dalek::Scalar::from(9u64), joint);
    }));
    let verdict = sim.run(&mut bots(12), 10_000).expect("stops");
    assert_eq!(verdict, Verdict::Cheated(3));
    let shares =
        sim.log.iter().filter_map(Signed::open).filter(|e| matches!(e.body, Body::Shares { .. }));
    assert_eq!(shares.count(), 0, "stopped before any card was dealt");
}

/// Runs a fresh table until the first hand's passing has resolved.
fn after_passing(seed: u64) -> NetSim<Hearts> {
    let mut sim = NetSim::new(cfg(100), seed);
    let mut b = bots(seed);
    while !matches!(
        sim.table(0).game().map(Hearts::phase),
        Some(game_hearts::Phase::FirstLead { .. } | game_hearts::Phase::Playing { .. })
    ) {
        sim.step(&mut b).expect("step");
    }
    sim
}

#[test]
fn passed_cards_stay_private() {
    // A passed card is shown to its receiver after the passer already held it. Without a rekey
    // every share for it would be public and anyone could open it.
    for seed in [21, 22] {
        let sim = after_passing(seed);
        for viewer in 0..4u8 {
            let t = sim.table(viewer);
            let game = t.game().expect("game");
            for owner in (0..4u8).filter(|&o| o != viewer) {
                for &card in game.hand(owner) {
                    let ct = t.ciphertext(card).expect("slot");
                    let shares: Vec<_> = t.shares(card).into_iter().map(|(_, d)| d).collect();
                    assert_eq!(
                        t.codec().id(&ct.combine(&shares)),
                        None,
                        "seed {seed}: seat {viewer} opens seat {owner}'s {card:?} from public shares"
                    );
                }
            }
            let hand = game.hand(viewer);
            assert!(hand.iter().all(|&c| t.private().get(c).is_some()), "receivers read theirs");
        }
        let rekeys = sim
            .log
            .iter()
            .filter_map(Signed::open)
            .filter(|e| matches!(e.body, Body::Rekey { .. }));
        assert_eq!(rekeys.count(), 4, "each passer re-randomized its three cards once");
    }
}

#[test]
fn a_rekey_that_changes_nothing_is_refused() {
    let mut sim = NetSim::new(cfg(100), 23);
    sim.tables[0].cheats.lazy_rekey = true;
    let mut b = bots(23);
    let stuck = (0..200).find_map(|_| sim.step(&mut b).err());
    assert!(stuck.is_some(), "the table waits on seat 0 instead of passing");
    let refused = sim.incidents.iter().any(
        |(_, _, r)| matches!(r, Received::Rejected(why) if why.contains("wasn't re-randomized")),
    );
    assert!(refused, "{:?}", sim.incidents);
    assert!(sim.table(1).waiting_on().contains(0));
}

/// A player leaves and hands the seat over: every replica plays it on, identically, and the
/// game still ends clean.
#[test]
fn a_handed_over_seat_is_played_by_every_replica() {
    for (after, seed) in [(0, 1), (7, 2)] {
        let mut sim = NetSim::new(cfg(26), seed);
        let mut bots = bots(seed);
        for _ in 0..after {
            sim.step(&mut bots).unwrap_or_else(|e| panic!("{e}"));
        }
        sim.settle().expect("in sync");
        let msg = sim.tables[1].handover();
        sim.send(msg);
        let verdict = sim.run(&mut bots, 10_000).unwrap_or_else(|e| panic!("seed {seed}: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        assert!(sim.tables.iter().all(|t| t.handed_over().contains(1)));
    }
}
