//! Whole games through the multi-peer simulator.

use agora_core::{Game, Seat};
use agora_sim::{Bot, RandomBot, Sim, SplitMix64};
use game_hearts::{Action, Config, Hearts, Phase};

fn bots(seed: u64) -> Vec<Box<dyn Bot<Hearts>>> {
    (0..4).map(|s| Box::new(RandomBot::new(seed * 10 + s)) as _).collect()
}

/// Invariants that must hold after every step of an honest game.
fn check_invariants(sim: &Sim<Hearts>) {
    let g = sim.game();
    assert!(g.zones().is_partition(52), "every card in exactly one zone");
    for seat in 0..4u8 {
        for &c in g.hand(seat) {
            assert_eq!(sim.public().get(c), None, "honest play never exposes a hand card");
        }
    }
    if let Phase::Playing { .. } = g.phase() {
        let sizes: Vec<usize> = (0..4).map(|s| g.hand(s).len()).collect();
        let (min, max) = (sizes.iter().min(), sizes.iter().max());
        assert!(max.zip(min).is_some_and(|(a, b)| a - b <= 1), "hands shrink together: {sizes:?}");
    }
}

#[test]
fn honest_games_finish_with_consistent_scores() {
    for seed in 0..60 {
        let mut sim = Sim::<Hearts>::new(&Config::default(), 4, seed).expect("setup");
        let mut bots = bots(seed);
        let mut steps = 0;
        while sim.step(&mut bots).unwrap_or_else(|e| panic!("seed {seed}: {e}")) {
            check_invariants(&sim);
            steps += 1;
            assert!(steps < 5000, "seed {seed}: runaway game");
        }
        let g = sim.game();
        let outcome = g.outcome().expect("outcome");
        assert!(g.scores().iter().any(|&s| s >= 100), "R6.1");
        let mut totals = [0u32; 4];
        for (i, hand) in g.history().iter().enumerate() {
            assert_eq!(hand.revoke, None, "seed {seed} hand {i}: honest bots never revoke");
            let sum: u32 = hand.points.iter().sum();
            assert!(sum == 26 || (hand.moon.is_some() && sum == 78), "R5: hand {i} sums to {sum}");
            for (total, p) in totals.iter_mut().zip(hand.points) {
                *total += p;
            }
        }
        assert_eq!(totals, g.scores(), "R5.3");
        assert_eq!(outcome.0[0].score, *g.scores().iter().min().expect("4 scores") as i64, "R6.2");
    }
}

#[test]
fn same_seed_same_game() {
    let play = |seed| {
        let mut sim = Sim::<Hearts>::new(&Config::default(), 4, seed).expect("setup");
        let outcome = sim.run(&mut bots(seed), 5000).expect("finishes");
        (sim.log.clone(), outcome)
    };
    assert_eq!(play(7), play(7));
    assert_ne!(play(7).0, play(8).0);
}

/// Seat 1 plays any card from its hand, ignoring the rules it can't be checked on.
#[test]
fn a_cheating_seat_is_caught_and_never_breaks_the_table() {
    const CHEAT: Seat = 1;
    let mut revokes = 0;
    for seed in 0..30 {
        let mut sim = Sim::<Hearts>::new(&Config::default(), 4, seed).expect("setup");
        let mut honest = bots(seed);
        let mut rng = SplitMix64::new(seed);
        let mut steps = 0;
        while sim.outcome().is_none() {
            steps += 1;
            assert!(steps < 10_000, "seed {seed}: runaway game");
            let ready: Vec<(Seat, Vec<Action>)> = sim
                .game()
                .active_seats()
                .iter()
                .filter_map(|s| {
                    let p = sim.peer(s);
                    let legal = p.game.legal_actions(&p.private);
                    (!legal.is_empty()).then_some((s, legal))
                })
                .collect();
            let (seat, legal) = ready[rng.below(ready.len() as u64) as usize].clone();
            let peer = sim.peer(seat);
            let honest_choice = honest[seat as usize].choose(&peer.game, &peer.private, &legal);
            let phase = sim.game().phase().clone();
            if seat == CHEAT
                && matches!(phase, Phase::FirstLead { .. })
                && rng.below(2) == 0
                && sim.submit(seat, Action::NoTwoOfClubs).expect("no desync").is_ok()
            {
                continue; // a lie if it holds the 2♣: R8.3 catches it
            }
            if seat == CHEAT && matches!(phase, Phase::Playing { .. }) {
                let hand = sim.game().hand(seat);
                let card = hand[rng.below(hand.len() as u64) as usize];
                if sim.submit(seat, Action::Play { card }).expect("no desync").is_ok() {
                    continue;
                }
            }
            sim.submit(seat, honest_choice).expect("no desync").expect("legal action accepted");
        }
        for hand in sim.game().history() {
            if let Some(offender) = hand.revoke {
                assert_eq!(offender, CHEAT, "only the cheater is ever charged");
                revokes += 1;
            }
        }
    }
    assert!(revokes > 0, "cheating was never caught");
}

/// Every replica reports the same achievements, none before the end, and each one matches
/// what the hands show.
#[test]
fn achievements_follow_the_hands() {
    let mut seen = std::collections::BTreeSet::new();
    for seed in 0..60 {
        let mut sim = Sim::<Hearts>::new(&Config::default(), 4, seed).expect("setup");
        let mut bots = bots(seed);
        while sim.step(&mut bots).expect("step") {
            if sim.game().outcome().is_none() {
                assert!((0..4).all(|s| sim.game().achievements(s).is_empty()), "seed {seed}");
            }
        }
        let g = sim.game();
        let out = g.outcome().expect("outcome");
        for s in 0..4u8 {
            let got = g.achievements(s);
            for p in 0..4 {
                assert_eq!(sim.peer(p).game.achievements(s), got, "seed {seed}: replicas agree");
            }
            let won = out.winners().any(|w| w == s);
            assert_eq!(got.contains(&"hearts.win"), won, "seed {seed}");
            let moon = g.history().iter().any(|h| h.moon == Some(s));
            assert_eq!(got.contains(&"hearts.moon"), moon, "seed {seed}");
            let queen = g.history().iter().any(|h| h.queen == Some(s));
            assert_eq!(got.contains(&"hearts.dodge"), won && !queen, "seed {seed}");
            if got.contains(&"hearts.clean") {
                assert!(g.history().iter().any(|h| h.points[s as usize] == 0));
            }
            if got.contains(&"hearts.comeback") {
                assert!(won);
            }
            seen.extend(got);
        }
    }
    for id in ["hearts.win", "hearts.clean", "hearts.dodge", "hearts.comeback"] {
        assert!(seen.contains(id), "{id} never earned in 60 games");
    }
}
