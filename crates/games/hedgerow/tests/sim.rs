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

/// H11.8: a harder Twitcher is beaten less often, and none is a walkover or hopeless. Over 1500 games
/// each, our bot beats them about 44, 23 and 8 times in a hundred (170 or 180 birds alike).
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
    assert!((35..=90).contains(&won[0]) && (3..=30).contains(&won[4]), "{won:?}");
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
                        p.game
                            .reveals(seat, &a, &p.public)
                            .unwrap_or_else(|e| panic!("{a:?}: {e}"));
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

/// The cards and numbers the table needs, from the one place they are kept.
/// `UPDATE_RULES=1 cargo test -p game_hedgerow --test sim web_rules` rewrites it.
#[test]
fn web_rules() {
    let homes = |ids: &[u8]| ids.iter().map(|&i| Habitat::ALL[usize::from(i)]).collect::<Vec<_>>();
    let birds: Vec<_> = game_hedgerow::birds::BIRDS
        .iter()
        .map(|b| {
            serde_json::json!({
                "name": b.name, "latin": b.latin, "family": b.family, "homes": homes(b.homes),
                "cost": b.cost.food, "either": b.cost.either, "points": b.points, "nest": b.nest,
                "room": b.room, "span": b.span, "power": b.power,
            })
        })
        .collect();
    let row = |h| (0..=5).map(|n| rules::yields(h, n)).collect::<Vec<_>>();
    let json = serde_json::json!({
        "birds": birds,
        "studies": STUDIES.to_vec(),
        "surveys": (0..16).map(survey).collect::<Vec<_>>(),
        "plans": game_hedgerow::twitcher::PLANS.to_vec(),
        "yields": Habitat::ALL.map(row),
        "eggCost": (0..5).map(rules::egg_cost).collect::<Vec<_>>(),
        "turns": rules::TURNS,
        "places": rules::PLACES,
        "dice": rules::DICE,
    });
    on_disk("games/hedgerow/rules.json", "UPDATE_RULES", &json);
}

fn on_disk(file: &str, var: &str, json: &serde_json::Value) {
    let path = format!("{}/../../../web/src/lib/{file}", env!("CARGO_MANIFEST_DIR"));
    let text = serde_json::to_string(json).expect("json") + "\n";
    if std::env::var_os(var).is_some() {
        std::fs::write(&path, &text).expect("write");
    }
    let was = std::fs::read_to_string(&path).unwrap_or_default();
    assert!(was == text, "{file} is stale: {var}=1 cargo test -p game_hedgerow --test sim");
}

fn grab(sim: &Sim<Hedgerow>) -> serde_json::Value {
    let p = sim.peer(0);
    serde_json::json!({
        "public": p.game.public_view(&p.public),
        "private": p.game.private_view(&p.private),
        "legal": p.game.legal_actions(&p.private),
        "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
    })
}

/// Whether seat 0 can pay for a bird it holds.
fn can_play(sim: &Sim<Hedgerow>) -> bool {
    let p = sim.peer(0);
    p.game.legal_actions(&p.private).iter().any(|a| matches!(a, Action::Play { .. }))
}

/// The name of the moment seat 0 is at, if `/design` shows it.
fn moment(g: &Hedgerow) -> Option<&'static str> {
    let mine = g.active_seats().contains(0);
    let living = g.player(0).perches().count();
    let hand = g.zones.len(Zone::Hand(0));
    if g.phase == Phase::Keeping {
        return mine.then_some("keep");
    }
    if !mine {
        return (g.phase == Phase::Playing && living > 5).then_some("waiting");
    }
    let Some(job) = &g.ask else {
        return match (g.round, living) {
            (0, 0) => Some("opening"),
            (1 | 2, 6..) if (3..=6).contains(&hand) => Some("turn"),
            (3, 9..) => Some("late"),
            _ if hand >= 8 => Some("bigHand"),
            _ => None,
        };
    };
    use game_hedgerow::Step;
    Some(match job.step {
        Step::Dice { .. } if living > 2 => "dice",
        Step::From { .. } => "alike",
        Step::Lay { base: true, .. } if living > 4 => "lay",
        Step::Draw { .. } if living > 2 => "draw",
        Step::Extra { .. } => "extra",
        Step::Swap { .. } => "swap",
        Step::Confirm { .. } => "confirm",
        Step::Any { .. } => "any",
        Step::Copy { .. } => "copy",
        Step::First => "chooseFirst",
        Step::More { .. } => "more",
        Step::Study => "study",
        Step::Deal => "deal",
        Step::Drop { .. } => "drop",
        Step::Move { .. } => "move",
        _ => return None,
    })
}

/// What each seat-0 moment of `/design` shows, from seeded bot games of 4 seats, one of 5 and one
/// alone. `DUMP_VIEWS=1 cargo test -p game_hedgerow --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    let need = [
        "keep", "opening", "turn", "late", "bigHand", "dice", "alike", "lay", "draw", "extra",
        "swap", "confirm", "any", "copy", "more", "study", "deal", "drop", "waiting",
    ];
    let mut views = serde_json::Map::new();
    let mut run =
        |seats: u8, seed: u64, random: bool, name: &dyn Fn(&Hedgerow) -> Option<&'static str>| {
            let mut sim = Sim::<Hedgerow>::new(&Config::default(), seats, seed).expect("setup");
            let mut bots = drivers(seats);
            if random {
                bots[0] = Box::new(RandomBot::new(seed));
            }
            while sim.step(&mut bots).expect("step") {
                if let Some(k) = name(sim.game())
                    && !views.contains_key(k)
                    && (k != "turn" || can_play(&sim))
                {
                    views.insert(k.into(), grab(&sim));
                }
            }
            need.iter().all(|k| views.contains_key(*k))
        };
    run(4, 7, false, &|g| g.outcome.is_some().then_some("finished"));
    run(1, 7, false, &|g| g.outcome.is_some().then_some("aloneFinished"));
    let lost = |g: &Hedgerow| g.outcome.as_ref().is_some_and(|o| o.0[0].rank == 2);
    run(1, 9, true, &|g| lost(g).then_some("aloneLost"));
    let mine = |g: &Hedgerow| g.active_seats().contains(0) && g.ask.is_none();
    run(5, 3, false, &|g| (mine(g) && g.round == 3).then_some("five"));
    run(1, 3, false, &|g| (mine(g) && g.round == 2).then_some("alone"));
    // What the bot never gets into, a random player does.
    let all = (1..400).any(|seed| run(4, seed, seed > 60, &moment));
    let missing: Vec<_> = need.iter().filter(|k| !views.contains_key(**k)).collect();
    assert!(all, "no game reached {missing:?}");
    on_disk("design/hedgerow-views.json", "DUMP_VIEWS", &views.into());
}

/// Whole turns of a rival, each move's view after the other, for the story's tests and the scenes of
/// `/design`: one of each habitat with at least two birds calling, and a bird played.
/// `DUMP_VIEWS=1 cargo test -p game_hedgerow --test sim design_turns` rewrites the file.
#[test]
fn design_turns() {
    use game_hedgerow::Event;
    let mut turns = serde_json::Map::new();
    let need = ["copse", "meadow", "mere", "play"];
    for seed in 1..200 {
        let mut sim = Sim::<Hedgerow>::new(&Config::default(), 4, seed).expect("setup");
        let mut bots = drivers(4);
        let mut views = vec![grab(&sim)];
        let mut from = (sim.game().current, sim.game().events.len());
        while sim.step(&mut bots).expect("step") {
            views.push(grab(&sim));
            let g = sim.game();
            let round = g.events[from.1..].iter().any(|e| matches!(e, Event::Round { .. }));
            if g.current == from.0 && !round {
                continue;
            }
            let told = &g.events[from.1..];
            let calls = told.iter().filter(|e| matches!(e, Event::Power { .. })).count();
            let kind = told.iter().find_map(|e| match e {
                Event::Used { habitat: Habitat::Copse, .. } if calls > 1 => Some("copse"),
                Event::Used { habitat: Habitat::Meadow, .. } if calls > 1 => Some("meadow"),
                Event::Used { habitat: Habitat::Mere, .. } if calls > 1 => Some("mere"),
                Event::Played { eggs, .. } if !eggs.is_empty() && calls > 0 => Some("play"),
                _ => None,
            });
            if let Some(k) = kind
                && from.0 != 0
                && !round
                && !turns.contains_key(k)
            {
                turns.insert(k.into(), views.clone().into());
            }
            from = (g.current, g.events.len());
            views = vec![grab(&sim)];
        }
        if need.iter().all(|k| turns.contains_key(*k)) {
            break;
        }
    }
    let missing: Vec<_> = need.iter().filter(|k| !turns.contains_key(**k)).collect();
    assert!(missing.is_empty(), "no game had {missing:?}");
    on_disk("design/hedgerow-turns.json", "DUMP_VIEWS", &turns.into());
}
