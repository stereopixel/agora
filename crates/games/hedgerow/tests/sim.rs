//! Whole games in the simulator, 1 to 5 seats: invariants after every step, and the final scores
//! counted a second time.

mod common;

use agora_core::{Game, state_hash};
use agora_sim::{Bot, RandomBot, Sim};
use common::Driver;
use game_hedgerow::cards::{STUDIES, bird, survey};
use game_hedgerow::rules::{self, Food, Habitat};
use game_hedgerow::{Action, Config, Hedgerow, Keenness, Paid, Phase, Spot, Zone, bird_id, deck};

type Bots = Vec<Box<dyn Bot<Hedgerow>>>;

fn check(sim: &Sim<Hedgerow>) {
    let g = sim.game();
    assert!(g.zones.is_partition(deck().len() as u16), "every card in one place");
    assert!(g.zones.is_empty(Zone::Shown));
    let path: Vec<_> = g.path.iter().flatten().copied().collect();
    assert_eq!(path.len(), g.zones.len(Zone::Path));
    for c in &path {
        assert!(sim.public().get(*c).is_some() && g.zones.contains(Zone::Path, *c));
    }
    assert!(g.tray.len() <= rules::DICE && (g.wait || !g.tray.is_empty()), "H5.4");
    if g.ask.is_none() && g.phase == Phase::Playing && g.zones.len(Zone::Deck) > 0 {
        assert_eq!(path.len(), rules::PATH, "H7.2");
    }
    for s in 0..g.seats {
        let p = g.player(s);
        let mut birds = vec![];
        let mut tucked = 0;
        for row in &p.rows {
            assert!(row.len() <= rules::SPACES, "H1.1");
        }
        for (at, b) in p.perches() {
            let def = bird(b.bird);
            assert_eq!(sim.public().get(b.card).and_then(bird_id), Some(b.bird));
            assert!(def.lives_in(at.habitat), "{} in {at:?}", def.name);
            assert!(b.eggs <= def.room, "H1.7");
            birds.push(b.card);
            tucked += usize::from(b.tucked);
        }
        assert_eq!(birds.len(), g.zones.len(Zone::Reserve(s)));
        assert!(birds.iter().all(|&c| g.zones.contains(Zone::Reserve(s), c)));
        assert_eq!(tucked, g.zones.len(Zone::Tucked(s)));
        if p.kept {
            assert!(g.zones.len(Zone::Held(s)) >= 1);
        }
        // Nobody else knows what a seat drew blind, or its studies.
        for &c in g.zones.cards(Zone::Held(s)) {
            for o in (0..g.seats).filter(|&o| o != s && g.phase == Phase::Playing) {
                assert!(sim.peer(o).private.get(c).is_none(), "a study leaked");
            }
        }
    }
    if let Some(t) = &g.twitcher {
        assert_eq!(g.zones.len(Zone::Twitcher), usize::from(t.unseen) + t.spotted.len());
        assert!(t.marks >= 0);
    }
}

/// H10.1, counted again from what lies on the table.
fn recount(sim: &Sim<Hedgerow>) {
    let g = sim.game();
    let him = usize::from(g.twitcher.is_some());
    for (round, s) in g.scored.iter().enumerate() {
        assert_eq!(s.counts.len(), usize::from(g.seats) + him);
        assert_eq!(s.points, rules::most_points(&s.counts, round));
    }
    assert_eq!((g.scored.len(), g.history.len()), (4, 4));
    // The last survey still stands as it was counted.
    let ask = survey(g.surveys[3]);
    for s in 0..g.seats {
        let p = g.player(s);
        assert_eq!(g.scored[3].counts[usize::from(s)], ask.count(&p.rows));
        let mut total: i32 = g.scored.iter().map(|r| r.points[usize::from(s)]).sum();
        for (_, b) in p.perches() {
            total += bird(b.bird).points + i32::from(b.eggs) + i32::from(b.tucked);
            total += i32::from(rules::total(&b.stored));
        }
        assert_eq!(g.history[3][usize::from(s)], total);
        for &c in g.zones.cards(Zone::Held(s)) {
            let id = sim.public().get(c).expect("shown at the end").0 - game_hedgerow::STUDY_IDS;
            let study = &STUDIES[usize::from(id)];
            total += study.points(study.ask.count(&p.rows));
        }
        assert_eq!(g.finals[usize::from(s)].total, total);
        assert_eq!(p.left, 0);
    }
}

fn play_with(cfg: &Config, seats: u8, seed: u64, mut bots: Bots) -> Sim<Hedgerow> {
    let mut sim = Sim::<Hedgerow>::new(cfg, seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(&mut bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check(&sim);
        steps += 1;
        assert!(steps < 5_000, "{seats} seats, seed {seed} never ends");
    }
    recount(&sim);
    sim
}

fn play(seats: u8, seed: u64, bots: Bots) -> Sim<Hedgerow> {
    play_with(&Config::default(), seats, seed, bots)
}

fn drivers(seats: u8) -> Bots {
    (0..seats).map(|_| Box::new(Driver) as _).collect()
}

fn randoms(seats: u8, seed: u64) -> Bots {
    (0..seats).map(|s| Box::new(RandomBot::new(seed * 31 + u64::from(s))) as _).collect()
}

#[test]
fn random_players_keep_every_rule() {
    for seats in 1..=5u8 {
        for seed in 1..=60u64 {
            play(seats, seed, randoms(seats, seed));
        }
    }
}

#[test]
fn bots_play_well() {
    let (mut total, mut games) = (0, 0);
    for seats in 2..=5u8 {
        for seed in 1..=60u64 {
            let sim = play(seats, seed, drivers(seats));
            total += sim.game().finals.iter().map(|f| f.total).sum::<i32>();
            games += i32::from(seats);
        }
    }
    println!("average {} points", total / games);
    assert!(total / games >= 65, "average {}", total / games);
}

#[test]
fn bots_beat_random_players() {
    for seed in 1..=60u64 {
        let mut bots = randoms(3, seed);
        bots[0] = Box::new(Driver);
        let sim = play(3, seed, bots);
        let first: Vec<u8> = sim.outcome().expect("outcome").winners().collect();
        assert_eq!(first, vec![0], "seed {seed}");
    }
}

/// H11.8: a harder Twitcher is beaten less often, and none is a walkover or hopeless.
#[test]
fn alone_against_each_twitcher() {
    let mut won = vec![];
    for twitcher in [Keenness::Casual, Keenness::Keen, Keenness::Obsessed] {
        for competitive in [false, true] {
            let cfg = Config { twitcher, competitive, ..Config::default() };
            let games = 120;
            let wins = (1..=games)
                .filter(|&seed| {
                    let sim = play_with(&cfg, 1, seed, drivers(1));
                    sim.outcome().expect("over").0[0].rank == 1
                })
                .count();
            println!("{twitcher:?} {competitive}: {wins} of {games}");
            won.push(wins as u64 * 100 / games);
        }
    }
    assert!(won[0] > won[2] && won[2] > won[4], "{won:?}");
    assert!((55..=97).contains(&won[0]) && (3..=60).contains(&won[4]), "{won:?}");
}

#[test]
fn a_seat_that_breaks_the_rules_is_refused_and_nothing_changes() {
    let mut sim = Sim::<Hedgerow>::new(&Config::default(), 3, 9).expect("setup");
    let mut bots = drivers(3);
    let mut tried = 0;
    while sim.step(&mut bots).expect("step") {
        let g = sim.game().clone();
        let before = state_hash(&g);
        for seat in 0..3u8 {
            let mine = g.zones.cards(Zone::Hand(seat)).to_vec();
            let theirs = g.zones.cards(Zone::Hand((seat + 1) % 3)).to_vec();
            let (Some(&card), Some(&other)) = (mine.first(), theirs.first()) else { continue };
            let far = Spot { habitat: Habitat::Mere, col: 9 };
            let none = [0; 5];
            let play = |card, bird, food, eggs| Action::Play {
                card,
                bird,
                habitat: Habitat::Copse,
                food,
                eggs,
            };
            let bad = vec![
                play(card, 250, none, vec![]),
                play(card, 0, none, vec![]),
                play(other, 0, [0, 3, 0, 0, 0], vec![]),
                play(card, 0, [200; 5], vec![far; 3]),
                Action::Lay { spots: vec![far], pay: None },
                Action::Lay { spots: vec![far; 60], pay: Some(Food::Fish) },
                Action::Give { paid: Paid::Card(other) },
                Action::Give { paid: Paid::Egg(far) },
                Action::Choose { card: other },
                Action::Drop { cards: vec![other] },
                Action::Drop { cards: vec![card; 2] },
                Action::Copy { spot: far },
                Action::First { seat: 7 },
                Action::DrawPath { slot: 200 },
                Action::Keep { birds: vec![card, card], study: other, food: [1; 5] },
            ];
            for a in bad {
                assert!(sim.submit(seat, a.clone()).expect("sim").is_err(), "{a:?} was accepted");
                tried += 1;
            }
        }
        assert_eq!(before, state_hash(sim.game()));
    }
    assert!(tried > 1000);
}

#[test]
fn every_legal_action_is_accepted() {
    for seats in [1, 4] {
        for seed in 21..26 {
            let mut sim = Sim::<Hedgerow>::new(&Config::default(), seats, seed).expect("setup");
            let mut bots = randoms(seats, seed);
            while sim.step(&mut bots).expect("step") {
                for seat in sim.game().active_seats().iter() {
                    let p = sim.peer(seat);
                    let legal = p.game.legal_actions(&p.private);
                    assert!(!legal.is_empty());
                    for a in legal {
                        p.game.reveals(seat, &a, &p.public).unwrap_or_else(|e| panic!("{a:?}: {e}"));
                    }
                }
            }
        }
    }
}

#[test]
fn achievements_follow_the_game() {
    let mut seen = std::collections::BTreeSet::new();
    for seed in 1..=60 {
        let sim = play(3, seed, drivers(3));
        let g = sim.game();
        let winners: Vec<u8> = g.outcome().expect("outcome").winners().collect();
        for s in 0..3u8 {
            let got = g.achievements(s);
            assert_eq!(got.contains(&"hedgerow.win"), winners.contains(&s));
            assert_eq!(got.contains(&"hedgerow.hundred"), g.finals[usize::from(s)].total >= 100);
            seen.extend(got);
        }
    }
    println!("{seen:?}");
}
