//! Whole games through the multi-peer simulator, with invariants checked after every step.

mod common;

use agora_core::Game;
use agora_sim::{Bot, RandomBot, Sim};
use game_marchwall::{Config, FOLLOWERS, Marchwall, Phase, TILE_COUNT};

/// Public and private facts that must hold at every step of every game.
fn check_invariants(sim: &Sim<Marchwall>) {
    let g = sim.game();
    assert!(g.zones().is_partition(TILE_COUNT as u16), "every tile in exactly one zone");
    let on_board = g.board().tiles.len();
    assert_eq!(
        on_board
            + g.zones().len(game_marchwall::Zone::Pile)
            + g.zones().len(game_marchwall::Zone::Discard)
            + g.zones().len(game_marchwall::Zone::Drawn),
        TILE_COUNT,
        "tile conservation"
    );
    assert_eq!(on_board, g.zones().len(game_marchwall::Zone::Board), "board matches its zone");
    for s in 0..g.seats() {
        let out = g.followers().iter().filter(|f| f.seat == s).count() as u8;
        assert_eq!(g.supply()[s as usize] + out, FOLLOWERS, "follower conservation for seat {s}");
    }
    for f in g.followers() {
        assert!(f.tile < g.board().tiles.len(), "follower on a placed tile");
    }
    // R5.2: until a join merges them, no seat can put two followers on one feature, so a feature
    // never holds two followers placed on the same tile.
    for f in game_marchwall::rules::all_features(g.board(), g.farmers()) {
        let on = game_marchwall::rules::on(&f, g.followers());
        let mut tiles = std::collections::BTreeSet::new();
        assert!(on.iter().all(|fo| tiles.insert(fo.tile)), "two followers sent to one feature");
    }
    // R6.6: once a turn is over, a closed feature never keeps its followers.
    {
        for f in game_marchwall::board::features(g.board()) {
            if !f.open() {
                let on = g.followers().iter().any(|fo| f.members.contains(&(fo.tile, fo.piece)));
                assert!(!on, "closed feature keeps a follower: {:?}", f.members);
            }
        }
    }
}

fn play(seats: u8, seed: u64, bots: &mut [Box<dyn Bot<Marchwall>>]) -> Sim<Marchwall> {
    let mut sim = Sim::<Marchwall>::new(&Config::default(), seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check_invariants(&sim);
        steps += 1;
        assert!(steps < 10_000, "seed {seed}: runaway game");
    }
    sim
}

fn random_bots(seats: u8, seed: u64) -> Vec<Box<dyn Bot<Marchwall>>> {
    (0..seats).map(|s| Box::new(RandomBot::new(seed * 10 + s as u64)) as _).collect()
}

/// R9.1: the game ends when the pile is empty and the player to move can't draw.
#[test]
fn random_games_finish_with_the_pile_empty() {
    for seats in 2..=5u8 {
        for seed in 0..12 {
            let sim = play(seats, seed, &mut random_bots(seats, seed));
            let g = sim.game();
            assert_eq!(g.phase(), Phase::Finished, "{seats} seats, seed {seed}");
            assert_eq!(g.zones().len(game_marchwall::Zone::Pile), 0, "R9.1");
            let outcome = g.outcome().expect("an outcome");
            assert_eq!(outcome.0.len(), seats as usize);
            let best = *g.scores().iter().max().expect("scores");
            for w in outcome.winners() {
                assert_eq!(g.scores()[w as usize], best, "R10.3: winners have the top score");
            }
        }
    }
}

/// The bot plays legal, scoring games and finishes them too.
#[test]
fn bot_games_finish() {
    for seats in 2..=5u8 {
        for seed in 0..4 {
            let mut bots: Vec<Box<dyn Bot<Marchwall>>> =
                (0..seats).map(|_| Box::new(BotPlayer) as _).collect();
            let sim = play(seats, seed, &mut bots);
            assert!(sim.game().outcome().is_some(), "{seats} seats, seed {seed}");
        }
    }
}

/// The game's own bot beats random players in most games.
#[test]
fn the_bot_beats_random_players() {
    let games = 20;
    let mut wins = 0;
    for seed in 0..games {
        let mut bots: Vec<Box<dyn Bot<Marchwall>>> = vec![
            Box::new(BotPlayer),
            Box::new(RandomBot::new(seed * 7 + 1)),
            Box::new(RandomBot::new(seed * 7 + 2)),
            Box::new(RandomBot::new(seed * 7 + 3)),
        ];
        let sim = play(4, 100 + seed, &mut bots);
        if sim.game().outcome().expect("outcome").winners().any(|s| s == 0) {
            wins += 1;
        }
    }
    eprintln!("bot won {wins} of {games}");
    assert!(wins * 4 >= games * 3, "the bot won {wins} of {games}");
}

#[test]
fn same_seed_same_game() {
    let run = |seed| {
        let mut bots: Vec<Box<dyn Bot<Marchwall>>> =
            (0..3).map(|_| Box::new(BotPlayer) as _).collect();
        let sim = play(3, seed, &mut bots);
        (sim.log.clone(), sim.game().outcome().cloned())
    };
    assert_eq!(run(42), run(42));
}

/// Uses the game's own bot as an `agora_sim` player.
struct BotPlayer;

impl Bot<Marchwall> for BotPlayer {
    fn choose(
        &mut self,
        game: &Marchwall,
        sk: &agora_core::SeatKnowledge,
        legal: &[game_marchwall::Action],
    ) -> game_marchwall::Action {
        game.bot(sk).unwrap_or_else(|| legal[0].clone())
    }
}

/// Sanity of a whole game: points are awarded, followers are used, and three bots total what a
/// real three-player game with Farmers does, somewhere around 60 to 90 points a seat.
#[test]
fn games_score_in_the_usual_range() {
    let mut totals = Vec::new();
    for seed in 0..10 {
        let mut bots: Vec<Box<dyn Bot<Marchwall>>> =
            (0..3).map(|_| Box::new(BotPlayer) as _).collect();
        let sim = play(3, seed, &mut bots);
        let g = sim.game();
        let total: u32 = g.scores().iter().sum();
        let deployed = sim
            .log
            .iter()
            .filter(|e| matches!(e.action, game_marchwall::Action::Play { deploy: Some(_), .. }))
            .count();
        eprintln!(
            "seed {seed}: total {total}, tiles on board {}, deployed {deployed}",
            g.board().tiles.len()
        );
        assert!(deployed > 10, "seed {seed}: followers are deployed");
        totals.push(total);
    }
    let avg = totals.iter().sum::<u32>() / totals.len() as u32;
    assert!((150..=300).contains(&avg), "average total {avg}");
}

/// Seat 0's view at the moments the design prototype shows (`/design`), from seeded bot games.
/// `DUMP_VIEWS=1 cargo test -p game_marchwall --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/marchwall-views.json");
    let grab = |sim: &Sim<Marchwall>| {
        let p = sim.peer(0);
        serde_json::json!({
            "public": p.game.public_view(&p.public),
            "private": p.game.private_view(&p.private),
            "legal": p.game.legal_actions(&p.private),
            "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
        })
    };
    let need = ["place", "closing", "deploy", "waiting", "finished"];
    let mut found = None;
    for seed in 0..60 {
        let mut bots: Vec<Box<dyn Bot<Marchwall>>> =
            (0..3).map(|_| Box::new(BotPlayer) as _).collect();
        let mut sim = Sim::<Marchwall>::new(&Config::default(), 3, seed).expect("setup");
        let mut views = serde_json::Map::new();
        loop {
            let p = sim.peer(0);
            let view = p.game.public_view(&p.public);
            let legal = p.game.legal_actions(&p.private);
            let previews = p.game.private_view(&p.private).previews;
            let big = view.board.len() >= 28;
            let want = match view.phase {
                Phase::Placing if view.turn == 0 && !legal.is_empty() => {
                    let mine =
                        previews.iter().any(|v| v.closes.iter().any(|c| c.seats == [0]));
                    // a placement with two or more follower spots, one on a feature held already
                    let held = previews.iter().any(|v| {
                        v.spots.iter().filter(|s| s.open).count() >= 2
                            && v.spots.iter().any(|s| !s.feature.holders.is_empty())
                    });
                    if mine && view.board.len() >= 14 {
                        Some("closing")
                    } else if held && big && !views.contains_key("deploy") {
                        Some("deploy")
                    } else if big {
                        Some("place")
                    } else {
                        None
                    }
                }
                Phase::Placing if view.turn == 1 && view.board.len() >= 50 => Some("waiting"),
                _ => None,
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
        "marchwall-views.json is stale: DUMP_VIEWS=1 cargo test -p game_marchwall --test sim design_views"
    );
}

/// The final count (R10) must fit in the events a view keeps, or a table would miss features:
/// every final scoring is still listed.
#[test]
fn the_final_count_fits_the_kept_events() {
    for seed in 0..10 {
        let mut bots: Vec<Box<dyn Bot<Marchwall>>> =
            (0..3).map(|_| Box::new(BotPlayer) as _).collect();
        let sim = play(3, seed, &mut bots);
        let g = sim.game();
        let last = g
            .events()
            .iter()
            .filter(|e| matches!(e, game_marchwall::Event::Scored { last: true, .. }))
            .count();
        let held = game_marchwall::rules::all_features(g.board(), g.farmers())
            .iter()
            .filter(|f| !game_marchwall::rules::on(f, g.followers()).is_empty())
            .count();
        eprintln!("seed {seed}: {last} final scorings, {} kept", g.events().len());
        let owed =
            game_marchwall::rules::final_scoring(g.board(), g.followers(), g.seats(), g.farmers())
                .len();
        assert!(owed <= held, "a feature scores once");
        assert_eq!(last, owed, "seed {seed}: every final scoring is in the kept events");
        assert!(
            matches!(g.events().last(), Some(game_marchwall::Event::Finished)),
            "the end is the last event"
        );
    }
}
