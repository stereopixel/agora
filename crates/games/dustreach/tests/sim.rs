//! Whole games through the multi-peer simulator: invariants every step.

use agora_core::{Game, SeatKnowledge};
use agora_sim::{Bot, RandomBot, Sim};
use game_dustreach::data::*;
use game_dustreach::{Config, Dustreach, Ending, Phase};

struct Engine;
impl Bot<Dustreach> for Engine {
    fn choose(
        &mut self,
        g: &Dustreach,
        sk: &SeatKnowledge,
        legal: &[game_dustreach::Action],
    ) -> game_dustreach::Action {
        g.bot(sk).filter(|a| legal.contains(a)).unwrap_or_else(|| legal[0].clone())
    }
}

fn ending(sim: &Sim<Dustreach>) -> &Ending {
    sim.game().ending.as_ref().expect("the game ended")
}

fn check(sim: &Sim<Dustreach>) {
    let g = sim.game();
    for (u, info) in UNIT_INFO.iter().enumerate() {
        let held: u32 = g.players.iter().map(|p| p.units[u] as u32).sum::<u32>()
            + g.combat.as_ref().map_or(0, |c| c.units[u] as u32);
        assert!(held + g.supply[u] as u32 <= info.supply as u32, "R6.2 units are conserved");
    }
    for p in &g.players {
        assert!(p.hq() <= CUBES, "R1.4");
    }
    for (h, st) in g.hexes.iter().enumerate() {
        for t in &st.tiles {
            assert!(
                t.damage < t.info().map_or(255, |i| i.3.max(1))
                    || t.info().is_some_and(|i| i.3 == 0),
                "R10.6 hex {h}"
            );
        }
    }
    // R5.2: one track per side.
    let mut sides: Vec<(u8, u8)> = g.tracks.iter().map(|t| (t.a.min(t.b), t.a.max(t.b))).collect();
    sides.sort_unstable();
    let n = sides.len();
    sides.dedup();
    assert_eq!(n, sides.len(), "R5.2");
    if g.phase == Phase::Over {
        assert!(g.outcome().is_some());
    }
}

fn play(
    seats: u8,
    seed: u64,
    cfg: &Config,
    bots: &mut [Box<dyn Bot<Dustreach>>],
) -> Sim<Dustreach> {
    let mut sim = Sim::<Dustreach>::new(cfg, seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check(&sim);
        steps += 1;
        assert!(steps < 4_000, "seed {seed}: runaway game");
    }
    sim
}

#[test]
fn random_games_finish() {
    for seats in 1..=4u8 {
        for seed in 0..6 {
            let mut bots: Vec<Box<dyn Bot<Dustreach>>> =
                (0..seats).map(|s| Box::new(RandomBot::new(seed * 10 + s as u64)) as _).collect();
            let sim = play(seats, seed, &Config::default(), &mut bots);
            let o = sim.game().outcome().expect("outcome");
            assert_eq!(o.0.len(), seats as usize);
        }
    }
}

#[test]
fn engine_bots_finish_and_beat_random() {
    let (mut engine_wins, mut random_wins, mut rounds) = (0, 0, 0);
    let mut scores = (0i64, 0i64);
    for seed in 0..12 {
        let mut bots: Vec<Box<dyn Bot<Dustreach>>> = vec![
            Box::new(Engine),
            Box::new(RandomBot::new(seed)),
            Box::new(Engine),
            Box::new(RandomBot::new(seed + 99)),
        ];
        let sim = play(4, seed, &Config::default(), &mut bots);
        let o = sim.game().outcome().expect("outcome");
        rounds += 1;
        let by = |s: u8| o.0.iter().find(|p| p.seat == s).map_or(0, |p| p.score);
        scores.0 += by(0) + by(2);
        scores.1 += by(1) + by(3);
        let w: Vec<u8> = o.winners().collect();
        if w.iter().any(|s| s % 2 == 0) {
            engine_wins += 1
        } else {
            random_wins += 1
        }
        eprintln!(
            "seed {seed}: scores {:?}, sleepers {}, port lost {:?}",
            (0..4).map(by).collect::<Vec<_>>(),
            ending(&sim).sleepers,
            ending(&sim).port_lost
        );
    }
    eprintln!("engine {engine_wins} random {random_wins} of {rounds}; score {scores:?}");
    assert!(scores.0 > scores.1, "the bot beats random play");
}

#[test]
fn solo_games_finish() {
    for d in [Difficulty::Easy, Difficulty::Hard, Difficulty::Insane] {
        for seed in 0..6 {
            let mut bots: Vec<Box<dyn Bot<Dustreach>>> = vec![Box::new(Engine)];
            let sim = play(1, seed, &Config { difficulty: d }, &mut bots);
            let o = sim.game().outcome().expect("outcome");
            eprintln!(
                "{d:?} seed {seed}: {:?} vs sleepers {}",
                o.0[0].score,
                ending(&sim).sleepers
            );
        }
    }
}

#[test]
#[ignore]
fn solo_win_rate() {
    for d in [Difficulty::Easy, Difficulty::Hard, Difficulty::Insane] {
        let (mut wins, mut lost, mut ps, mut ss) = (0, 0, 0, 0);
        for seed in 0..40 {
            let mut bots: Vec<Box<dyn Bot<Dustreach>>> = vec![Box::new(Engine)];
            let sim = play(1, seed, &Config { difficulty: d }, &mut bots);
            let o = sim.game().outcome().expect("outcome");
            let p = o.0[0].score;
            wins += (p > ending(&sim).sleepers) as i32;
            lost += ending(&sim).port_lost.is_some() as i32;
            ps += p;
            ss += ending(&sim).sleepers;
        }
        eprintln!("RATE {d:?}: wins {wins}/40, ports lost {lost}, avg {} vs {}", ps / 40, ss / 40);
    }
}

/// Seat 0's view at the moments the design prototype shows (`/design`), from one seeded game.
/// `DUMP_VIEWS=1 cargo test -p game_dustreach --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/dustreach-views.json");
    let grab = |sim: &Sim<Dustreach>| {
        let p = sim.peer(0);
        serde_json::json!({
            "public": p.game.public_view(&p.public),
            "private": p.game.private_view(&p.private),
            "legal": p.game.legal_actions(&p.private),
            "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
        })
    };
    let need = ["ports", "main", "fight", "finished"];
    let mut found = None;
    for seed in 0..60 {
        let mut bots: Vec<Box<dyn Bot<Dustreach>>> =
            (0..2).map(|_| Box::new(Engine) as _).collect();
        let mut sim = Sim::<Dustreach>::new(&Config::default(), 2, seed).expect("setup");
        let mut views = serde_json::Map::new();
        loop {
            let g = sim.game();
            let mine = g.active_seats_has(0);
            let want = if g.phase == Phase::Ports && mine {
                Some("ports")
            } else if g.phase == Phase::Playing && mine && g.tracks.len() >= 4 && g.combat.is_none()
            {
                Some("main")
            } else if mine
                && g.combat.as_ref().is_some_and(|c| c.seat == 0 && c.steps >= 1 && c.owed == 0)
            {
                Some("fight")
            } else if mine && g.look.is_some() {
                Some("look")
            } else if mine && !g.guards.is_empty() {
                Some("guard")
            } else {
                None
            };
            if let Some(k) = want
                && !views.contains_key(k)
            {
                views.insert(k.into(), grab(&sim));
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
        }
        views.insert("finished".into(), grab(&sim));
        if need.iter().all(|k| views.contains_key(*k)) {
            found = Some(views);
            break;
        }
    }
    let views = found.expect("no seed reached every state");
    let json = serde_json::to_string(&views).expect("json") + "\n";
    if std::env::var_os("DUMP_VIEWS").is_some() {
        std::fs::write(path, &json).expect("write");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "dustreach-views.json is stale: DUMP_VIEWS=1 cargo test -p game_dustreach --test sim design_views"
    );
}
