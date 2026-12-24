//! Whole games in the simulator, 3 to 7 seats: invariants after every pick, and the bots.

mod common;

use agora_core::{CardRef, Game};
use agora_sim::Sim;
use common::*;
use game_colossi::cards::deck;
use game_colossi::{Action, Colossi, Config, Event, Means, Phase, Sides, Zone};

fn check(sim: &Sim<Colossi>) {
    let g = sim.game();
    assert!(g.zones.is_partition(deck(g.seats).len() as u16), "every card in one place");
    if g.phase != Phase::Pick {
        return;
    }
    for s in 0..g.seats {
        let c = g.city(s);
        assert_eq!(g.zones.len(Zone::Hand(s)), usize::from(7 - g.pick));
        assert_eq!(g.zones.len(Zone::Buried(s)), usize::from(c.stages));
        let shown: Vec<_> =
            g.zones.cards(Zone::City(s)).iter().map(|&x| sim.public().get(x)).collect();
        assert_eq!(shown, c.built.iter().map(|&b| Some(b)).collect::<Vec<_>>());
        let mut twins = c.built.clone();
        twins.sort_unstable();
        twins.dedup();
        assert_eq!(twins.len(), c.built.len(), "C4.5");
        assert_eq!(c.conflicts.len(), 2 * usize::from(g.age - 1));
    }
}

/// Coins only move as the plays say (C3.6), so the table can tell the story from them.
fn check_coins(sim: &Sim<Colossi>, seats: u8) {
    let mut coins = vec![3i32; usize::from(seats)];
    for e in &sim.game().events {
        let Event::Picks { plays, .. } = e else { continue };
        for p in plays {
            let at = &mut coins[usize::from(p.seat)];
            *at += i32::from(p.gained) + i32::from(p.earned);
            *at -= i32::from(p.fee) + i32::from(p.pay.total());
        }
    }
    let have: Vec<i32> = sim.game().cities.iter().map(|c| c.coins.into()).collect();
    assert_eq!(coins, have);
}

fn play(seats: u8, seed: u64, mut bots: Bots) -> Sim<Colossi> {
    let sides = [Sides::Dealt, Sides::Day, Sides::Choose][seed as usize % 3];
    let mut sim = Sim::<Colossi>::new(&Config { sides }, seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(&mut bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check(&sim);
        steps += 1;
    }
    let sides = if sides == Sides::Choose { usize::from(seats) } else { 0 };
    assert_eq!(steps, 18 * usize::from(seats) + sides);
    check_coins(&sim, seats);
    sim
}

#[test]
fn random_players_keep_every_rule() {
    for seats in 3..=7 {
        for seed in 1..=60 {
            play(seats, seed, randoms(seats, seed));
        }
    }
}

#[test]
fn bots_keep_every_rule() {
    for seats in 3..=7 {
        for seed in 1..=40 {
            play(seats, seed, houses(seats));
        }
    }
}

#[test]
fn a_bot_beats_random_players() {
    for seats in 3..=7u8 {
        let (mut won, games) = (0, 60);
        for seed in 1..=games {
            let mut bots = randoms(seats, seed);
            let me = (seed % u64::from(seats)) as usize;
            bots[me] = Box::new(House);
            let sim = play(seats, seed, bots);
            won += u64::from(sim.outcome().expect("over").winners().any(|s| s == me as u8));
        }
        assert!(won * 100 >= games * 90, "{seats} seats: {won} of {games}");
    }
}

#[test]
fn a_seat_that_breaks_the_rules_is_refused_and_nothing_changes() {
    let mut sim = Sim::<Colossi>::new(&Config::default(), 4, 9).expect("setup");
    let mut bots = houses(4);
    let mut tried = 0;
    while sim.step(&mut bots).expect("step") {
        let g = sim.game().clone();
        let before = agora_core::state_hash(&g);
        for seat in 0..4u8 {
            let theirs = g.zones.cards(Zone::Hand((seat + 1) % 4)).first().copied();
            let mine = g.zones.cards(Zone::Hand(seat)).first().copied();
            let (theirs, mine) = (theirs.unwrap_or(CardRef(0)), mine.unwrap_or(CardRef(0)));
            let build = |card, building, pay, means| Action::Build { card, building, pay, means };
            let guild = if g.age < 3 { id("Masons' Guild") } else { id("Cedar Grove") };
            for a in [
                Action::Side { side: 0 },
                Action::Sell { card: theirs },
                Action::Sell { card: CardRef(999) },
                Action::Raise { card: theirs, pay: pay(0, 0) },
                Action::Raise { card: mine, pay: pay(50, 0) },
                build(mine, agora_core::CardId(999), pay(0, 0), Means::Paid),
                build(mine, guild, pay(0, 0), Means::Paid),
                build(mine, id("Royal Tombs"), pay(1, 0), Means::Gift),
            ] {
                assert!(sim.submit(seat, a.clone()).expect("sim").is_err(), "{a:?} was accepted");
                tried += 1;
            }
        }
        assert_eq!(before, agora_core::state_hash(sim.game()));
    }
    assert!(tried > 2000);
}

#[test]
fn every_legal_action_is_accepted() {
    for seed in 0..6 {
        let mut sim = Sim::<Colossi>::new(&Config::default(), 5, seed).expect("setup");
        let mut bots = randoms(5, seed);
        while sim.step(&mut bots).expect("step") {
            for seat in sim.game().active_seats().iter() {
                let p = sim.peer(seat);
                for a in p.game.legal_actions(&p.private) {
                    p.game.reveals(seat, &a, &p.public).unwrap_or_else(|e| panic!("{a:?}: {e}"));
                }
            }
        }
    }
}

#[test]
fn every_achievement_is_earned_sometimes() {
    let mut seen = std::collections::BTreeSet::new();
    for seats in 3..=7 {
        for seed in 1..=60 {
            let sim = play(seats, seed, houses(seats));
            seen.extend((0..seats).flat_map(|s| sim.game().achievements(s)));
        }
    }
    let all = ["colossi.conqueror", "colossi.crowned", "colossi.scholar", "colossi.win"];
    assert_eq!(seen.into_iter().collect::<Vec<_>>(), all);
}
