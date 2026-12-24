//! Colossi over the real protocol: hands passed on in secret, sealed picks, and seats that cheat.

mod common;

use agora_core::{CardRef, Game, Seat, state_hash};
use agora_protocol::wire::Body;
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim, Sim};
use common::{House, houses};
use game_colossi::{Action, Colossi, Config, Means, Phase, Sides, Zone};
use std::time::{Duration, Instant};

type Net = NetSim<Colossi>;

fn cfg(seats: u8) -> TableConfig<Colossi> {
    TableConfig { room: [23; 16], seats, game: Config::default() }
}

/// Everyone who can still act does, by the bot.
fn pick_all(sim: &mut Net, except: Option<Seat>) {
    for seat in 0..sim.tables.len() as Seat {
        if Some(seat) != except && sim.table(seat).can_act() {
            let t = sim.table(seat);
            let action = House.choose(t.game().expect("game"), t.private(), &[]);
            let msg = sim.tables[seat as usize].act(&action).expect("legal");
            sim.send(msg);
        }
    }
}

fn round(sim: &mut Net) {
    pick_all(sim, None);
    sim.settle().expect("settles");
}

fn hand(sim: &Net, seat: Seat) -> Vec<CardRef> {
    sim.table(0).game().expect("game").zones.cards(Zone::Hand(seat)).to_vec()
}

fn fresh(seats: u8, seed: u64) -> Net {
    let mut sim = NetSim::new(cfg(seats), seed);
    sim.settle().expect("dealt");
    sim
}

fn waited_on(sim: &Net) -> Vec<Seat> {
    sim.table(0).waiting_on().iter().collect()
}

/// C3.3: a hand is readable by its holder, and by those who held it before; nobody else.
fn check_hands(sim: &Net) {
    let g = sim.table(0).game().expect("game");
    let n = g.seats;
    for holder in 0..n {
        for &c in g.zones.cards(Zone::Hand(holder)) {
            assert_eq!(sim.table(0).public().get(c), None);
            let shares = sim.table(0).shares(c);
            assert!(shares.iter().all(|(from, _)| *from != holder), "its holder's share is out");
            for seat in 0..n {
                // Hands go left in the first and third ages, right in the second.
                let from = if g.age == 2 { n - holder + seat } else { n - seat + holder } % n;
                let held = from <= g.pick % n || g.pick >= n;
                let knows = sim.table(seat).private().get(c).is_some();
                assert_eq!(knows, held, "age {} pick {}: {seat} on {holder}", g.age, g.pick);
            }
        }
    }
}

/// A whole game, with what it costs on the wire (printed with `--nocapture`).
fn full(seats: u8, seed: u64) {
    let mut sim = NetSim::new(cfg(seats), seed);
    let begun = Instant::now();
    sim.settle().expect("dealt");
    let (deal, dealing) = (sim.log.len(), begun.elapsed());
    let (mut worst, mut slowest, mut picks) = ((0, 0), Duration::ZERO, 0);
    while sim.verdict().is_none() {
        check_hands(&sim);
        let (before, start) = (sim.log.len(), Instant::now());
        round(&mut sim);
        let sent = &sim.log[before..];
        let g = sim.table(0).game().expect("game");
        if g.pick > 0 && g.pick < 6 {
            let bytes = sent.iter().map(|m| m.to_bytes().len()).sum::<usize>();
            worst = worst.max((sent.len(), bytes));
            slowest = slowest.max(start.elapsed());
        }
        picks += 1;
    }
    println!(
        "{seats} seats: the deal {deal} messages, {dealing:?}; a pick at most {} messages, {} kB, \
         {slowest:?} for all browsers in turn; the game {} messages, {} kB, {:?}",
        worst.0,
        worst.1 / 1000,
        sim.log.len(),
        sim.log.iter().map(|m| m.to_bytes().len()).sum::<usize>() / 1000,
        begun.elapsed()
    );
    assert_eq!(picks, 18);
    assert_eq!(sim.verdict(), Some(Verdict::Clean));
    let bad: Vec<_> = sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
    assert!(bad.is_empty() && sim.table(0).rejections().is_empty(), "{bad:?}");
    let g = sim.table(0).game().expect("game");
    for t in &sim.tables {
        assert_eq!(state_hash(t.game().expect("game")), state_hash(g), "every peer agrees");
    }
    // C3.5, C1.4: what was buried, sold or left over is never shown; unused guilds, to nobody.
    let zones = (0..seats).map(Zone::Buried).chain([Zone::Sold, Zone::Discard, Zone::Guilds]);
    for c in zones.flat_map(|z| g.zones.cards(z).to_vec()) {
        assert_eq!(sim.table(0).public().get(c), None);
    }
    for &c in g.zones.cards(Zone::Guilds) {
        assert!(sim.tables.iter().all(|t| t.private().get(c).is_none()));
    }
}

#[test]
fn three_seats_over_the_wire_end_clean() {
    full(3, 1);
}

#[test]
fn seven_seats_over_the_wire_end_clean() {
    full(7, 2);
}

#[test]
fn choosing_sides_is_sealed_too() {
    let mut c = cfg(3);
    c.game.sides = Sides::Choose;
    let mut sim = NetSim::new(c, 3);
    sim.settle().expect("ready");
    assert_eq!(sim.table(0).game().expect("game").phase, Phase::Sides);
    assert_eq!(sim.run(&mut houses(3), 100_000).expect("ends"), Verdict::Clean);
}

#[test]
fn c3_2_a_pick_is_secret_until_all_have_picked() {
    let mut sim = fresh(3, 4);
    pick_all(&mut sim, Some(2));
    sim.settle().expect("settles");
    let commits = sim.log.iter().filter_map(|m| m.open());
    let commits = commits.filter(|e| matches!(e.body, Body::Commit { .. })).count();
    assert_eq!(commits, 2);
    let g = sim.table(2).game().expect("game");
    assert_eq!(g.active_seats().len(), 3, "the engine hasn't heard of any pick");
    assert_eq!(waited_on(&sim), vec![2]);
    assert!((0..3).all(|s| hand(&sim, s).len() == 7));
    round(&mut sim);
    assert!((0..3).all(|s| hand(&sim, s).len() == 6));
}

#[test]
fn a_seat_that_never_picks_forfeits_by_vote() {
    let mut sim = fresh(3, 5);
    pick_all(&mut sim, Some(1));
    sim.settle().expect("settles");
    for voter in [0, 2] {
        let msg = sim.tables[voter].stall([1].into_iter().collect()).expect("it holds us up");
        sim.send(msg);
    }
    sim.settle().expect("settles");
    assert_eq!(sim.verdict(), Some(Verdict::Abandoned([1].into_iter().collect())));
}

/// Seat 1's client is made to commit to `lie` while the others pick honestly.
fn lying(seed: u64, lie: impl Fn(&Net) -> Action) -> Net {
    let mut sim = fresh(3, seed);
    pick_all(&mut sim, Some(1));
    let action = lie(&sim);
    assert!(sim.tables[1].act(&action).is_err(), "an honest client won't send {action:?}");
    sim.tables[1].cheats.commit_anything = true;
    let msg = sim.tables[1].act(&action).expect("the cheat does");
    sim.send(msg);
    sim.settle().expect("settles");
    sim
}

#[test]
fn c3_7_a_lie_about_a_pick_is_cheating() {
    let grove = common::id("Cedar Grove");
    let build = |card, building, pay| Action::Build { card, building, pay, means: Means::Paid };
    // Says its card is a free building; the card shown is another.
    let sim = lying(6, |sim| {
        let known = |c: &CardRef| sim.table(1).private().get(*c);
        let card = hand(sim, 1).into_iter().find(|c| known(c) != Some(grove));
        build(card.expect("another card"), grove, common::pay(0, 0))
    });
    assert_eq!(sim.verdict(), Some(Verdict::Cheated(1)));
    // A card from someone else's hand, a payment out of nowhere, a finished monument's price.
    let others: [fn(&Net) -> Action; 3] = [
        |sim| Action::Sell { card: hand(sim, 0)[0] },
        |sim| Action::Raise { card: hand(sim, 1)[0], pay: common::pay(9, 9) },
        |sim| Action::Side { side: hand(sim, 1).len() as u8 },
    ];
    for (seed, lie) in (20..).zip(others) {
        let sim = lying(seed, lie);
        assert_eq!(sim.verdict(), Some(Verdict::Cheated(1)));
        assert!((0..3).all(|s| hand(&sim, s).len() == 7), "nobody's pick was shown");
    }
}

#[test]
fn an_unrandomized_pass_is_refused() {
    let mut sim = fresh(3, 8);
    sim.tables[1].cheats.lazy_rekey = true;
    round(&mut sim);
    let blamed = |r: &(Seat, String)| r.0 == 1 && r.1.contains("re-randomized");
    assert!(sim.table(0).rejections().iter().any(blamed));
    assert_eq!(waited_on(&sim), vec![1], "the hands haven't moved on; the cheat can be voted out");
}

#[test]
fn a_rigged_shuffle_is_caught() {
    let mut sim = NetSim::new(cfg(3), 9);
    sim.tables[1].cheats.shuffle = Some(Box::new(|deck, joint, codec| {
        let p = codec.point(0).expect("card 0");
        deck[0] = agora_crypto::elgamal::Ciphertext::open(p)
            .rerandomize(&curve25519_dalek::Scalar::from(5u64), joint);
    }));
    assert_eq!(sim.run(&mut houses(3), 20_000).expect("stops"), Verdict::Cheated(1));
}

#[test]
fn reloads_around_every_commit_change_nothing() {
    let mut sim = fresh(3, 10);
    for turn in 0..18 {
        pick_all(&mut sim, Some(0));
        sim.settle().expect("settles");
        // Seat 1 has committed, seat 0 hasn't.
        for seat in [1, 0] {
            let before = sim.table(seat).private().clone();
            sim.reload(seat);
            assert_eq!(*sim.table(seat).private(), before, "pick {turn}");
        }
        round(&mut sim);
    }
    assert_eq!(sim.verdict(), Some(Verdict::Clean));
    assert!(sim.table(0).rejections().is_empty());
}

#[test]
fn a_seat_handed_to_a_bot_plays_on() {
    for seed in 11..14 {
        let mut sim = fresh(4, seed);
        for _ in 0..4 {
            round(&mut sim);
        }
        // It leaves with its pick already committed.
        pick_all(&mut sim, Some(0));
        sim.settle().expect("settles");
        let msg = sim.tables[2].handover();
        sim.send(msg);
        sim.settle().expect("settles");
        for _ in 4..18 {
            round(&mut sim);
        }
        assert_eq!(sim.verdict(), Some(Verdict::Clean), "seed {seed}");
        assert!(sim.table(0).rejections().is_empty());
    }
}

/// Pins seeded games: the rules, the cards or the bot changing shows up here.
/// `UPDATE_GOLDEN=1 cargo test -p game_colossi --test net golden` rewrites it.
#[test]
fn golden_replay() {
    let mut out = String::new();
    for seats in 3..=7u8 {
        let mut sim = Sim::<Colossi>::new(&Config::default(), seats, 2026).expect("setup");
        sim.run(&mut houses(seats), 5_000).expect("finishes");
        let hash: String = state_hash(sim.game()).iter().map(|b| format!("{b:02x}")).collect();
        let totals: Vec<i32> = sim.game().finals.iter().map(|f| f.total).collect();
        out += &format!("seats {seats} totals {totals:?} state {hash}\n");
    }
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/golden.txt");
    if std::env::var_os("UPDATE_GOLDEN").is_some() {
        std::fs::write(path, &out).expect("write golden");
    }
    let want = std::fs::read_to_string(path).unwrap_or_default();
    assert_eq!(out, want, "a seeded game changed (UPDATE_GOLDEN=1 if intended)");
}
