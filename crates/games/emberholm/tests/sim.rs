//! Whole games through the multi-peer simulator.

mod common;

use agora_core::{Game, Seat};
use agora_sim::{Bot, RandomBot, Sim};
use common::{Settler, check_invariants};
use game_emberholm::{Bonus, Config, Emberholm, Event};

fn play(seats: u8, seed: u64, bots: &mut [Box<dyn Bot<Emberholm>>], cap: usize) -> Sim<Emberholm> {
    let mut sim = Sim::<Emberholm>::new(&Config::default(), seats, seed).expect("setup");
    let mut steps = 0;
    while steps < cap
        && sim.step(bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}"))
    {
        check_invariants(&sim);
        steps += 1;
    }
    sim
}

#[test]
fn settler_games_finish() {
    let mut seen = std::collections::BTreeMap::<&str, usize>::new();
    for seats in 3..=6u8 {
        for seed in 0..12 {
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|_| Box::new(Settler) as _).collect();
            let sim = play(seats, seed, &mut bots, 20_000);
            let g = sim.game();
            let outcome = g
                .outcome()
                .unwrap_or_else(|| panic!("seed {seed}: no winner by turn {}", g.turn()));
            let winner = g.winner().expect("winner");
            assert_eq!(outcome.0[0].seat, winner);
            assert_eq!(g.current(), winner, "R9.1: only on your own turn");
            assert!(outcome.0[0].score >= 10, "R9.1");
            for e in g.events() {
                let k = match e {
                    Event::Took { got: true, .. } => "took",
                    Event::Cornered { .. } => "cornered",
                    Event::Traded { .. } => "traded",
                    Event::Banked { .. } => "banked",
                    Event::Harvest { .. } => "harvest",
                    Event::Discarded { .. } => "discarded",
                    Event::Bonus { bonus: Bonus::Road, .. } => "longest",
                    Event::Bonus { bonus: Bonus::Watch, .. } => "watch",
                    Event::Shortage { .. } => "shortage",
                    _ => continue,
                };
                *seen.entry(k).or_default() += 1;
            }
            eprintln!(
                "{seats} seats seed {seed}: seat {winner} wins on turn {} {:?}",
                g.turn(),
                outcome.0.iter().map(|p| p.score).collect::<Vec<_>>()
            );
        }
    }
    eprintln!("{seen:?}");
    for k in ["took", "cornered", "traded", "banked", "discarded", "longest", "watch"] {
        assert!(seen.get(k).copied().unwrap_or(0) > 0, "bots never triggered {k}");
    }
}

#[test]
fn random_players_keep_every_rule() {
    for seats in 3..=6u8 {
        for seed in 0..10 {
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|s| Box::new(RandomBot::new(seed * 10 + s as u64)) as _).collect();
            play(seats, seed, &mut bots, 3000);
        }
    }
}

#[test]
fn the_settler_beats_random_players() {
    let mut wins = 0;
    let games = 20;
    for seed in 0..games {
        let me = (seed % 4) as Seat;
        let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4u8)
            .map(|s| {
                if s == me {
                    Box::new(Settler) as _
                } else {
                    Box::new(RandomBot::new(seed * 7 + s as u64)) as _
                }
            })
            .collect();
        let sim = play(4, 100 + seed, &mut bots, 40_000);
        if sim.game().winner() == Some(me) {
            wins += 1;
        }
    }
    assert!(wins >= 18, "the settler won {wins} of {games}");
}

/// Seat 0's view at five moments of one seeded game, and two of a six-seat one, for the design
/// prototype (`/design`).
/// `DUMP_VIEWS=1 cargo test -p game_emberholm --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    use game_emberholm::Phase;
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/emberholm-views.json");
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4).map(|_| Box::new(Settler) as _).collect();
    let mut views = serde_json::Map::new();
    let mut found = None;
    for seed in 0..60 {
        views.clear();
        let mut sim = Sim::<Emberholm>::new(&Config::default(), 4, seed).expect("setup");
        let grab = |sim: &Sim<Emberholm>| {
            let p = sim.peer(0);
            serde_json::json!({
                "public": p.game.public_view(&p.public),
                "private": p.game.private_view(&p.private),
                "legal": p.game.legal_actions(&p.private),
                "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
            })
        };
        loop {
            let g = sim.game();
            let want = match g.phase() {
                Phase::Opening { step } if *step >= 4 && g.opening_seat(*step) == 0 => {
                    Some("opening")
                }
                Phase::Main
                    if g.current() == 0
                        && g.turn() >= 24
                        && !sim.peer(0).game.devs(0).is_empty()
                        && g.hand(0).len() >= 4 =>
                {
                    Some("main")
                }
                Phase::Main if g.current() != 0 && g.offers().iter().any(|o| o.to == Some(0)) => {
                    Some("offer")
                }
                Phase::Discard { owed } if owed[0] > 0 => Some("discard"),
                Phase::Robber { .. } if g.current() == 0 && g.turn() >= 8 => Some("robber"),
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
        if ["opening", "main", "offer", "discard", "robber"].iter().all(|k| views.contains_key(*k))
        {
            found = Some(seed);
            break;
        }
    }
    assert!(found.is_some(), "no seed reached every state");
    // The large island (R1.2, six players): seat 0 leading a turn, and seat 0 on a second turn.
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..6).map(|_| Box::new(Settler) as _).collect();
    let mut large = serde_json::Map::new();
    for seed in 0..60 {
        large.clear();
        let mut sim = Sim::<Emberholm>::new(&Config::default(), 6, seed).expect("setup");
        while sim.step(&mut bots).expect("step") {
            let g = sim.game();
            let mine = g.current() == 0 && matches!(g.phase(), Phase::Main) && g.turn() >= 20;
            let want = match g.lead() {
                None if mine && g.hand(0).len() >= 4 => "large",
                Some(_) if mine && g.hand(0).len() >= 3 => "second",
                _ => continue,
            };
            if !large.contains_key(want) {
                let p = sim.peer(0);
                large.insert(
                    want.into(),
                    serde_json::json!({
                        "public": p.game.public_view(&p.public),
                        "private": p.game.private_view(&p.private),
                        "legal": p.game.legal_actions(&p.private),
                        "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
                    }),
                );
            }
            if large.len() == 2 {
                break;
            }
        }
        if large.len() == 2 {
            break;
        }
    }
    assert_eq!(large.len(), 2, "no six-seat seed reached both large-island states");
    views.extend(large);
    // Ashfleet (`ASHFLEET.md`): seat 0's turn with guards, cards and the fleet near; seat 0
    // owing an answer; and a six-seat second turn.
    for (seats, keys) in [(4u8, &["ashMain", "ashNear", "ashAnswer"][..]), (6, &["ashSecond"][..])]
    {
        let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
            (0..seats).map(|_| Box::new(Settler) as _).collect();
        let mut ash = serde_json::Map::new();
        for seed in 0..80 {
            ash.clear();
            let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), seats, seed).expect("setup");
            while sim.step(&mut bots).expect("step") {
                let g = sim.game();
                let a = g.ashfleet().expect("ashfleet");
                let mine = g.current() == 0 && matches!(g.phase(), Phase::Main) && g.pending_free();
                let guards = a.guards.iter().flatten().filter(|x| x.owner == 0).count();
                let levels: u8 = a.levels[0].iter().sum();
                let want = match g.phase() {
                    Phase::Ash(_) if g.pending_free() && g.waiting().contains(0) => "ashAnswer",
                    _ if mine && g.lead().is_some() => "ashSecond",
                    _ if mine && a.fleet + 2 >= 7 && guards > 0 && g.lead().is_none() => "ashNear",
                    _ if mine
                        && g.lead().is_none()
                        && guards > 0
                        && levels >= 2
                        && !g.held(0).is_empty()
                        && g.hand(0).len() >= 4 =>
                    {
                        "ashMain"
                    }
                    _ => continue,
                };
                if keys.contains(&want) && !ash.contains_key(want) {
                    let p = sim.peer(0);
                    ash.insert(
                        want.into(),
                        serde_json::json!({
                            "public": p.game.public_view(&p.public),
                            "private": p.game.private_view(&p.private),
                            "legal": p.game.legal_actions(&p.private),
                            "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
                        }),
                    );
                }
                if ash.len() == keys.len() {
                    break;
                }
            }
            if ash.len() == keys.len() {
                break;
            }
        }
        assert_eq!(ash.len(), keys.len(), "no Ashfleet seed reached {keys:?}");
        views.extend(ash);
    }
    // Tidewild (`TIDEWILD.md`): seat 0's turn with ships out on New Shores, seat 0 owing vein
    // picks, Fogbound with mist left, six seats on the Archipelago, the Archipelago with
    // Ashfleet (TA) with seat 0's guards and ships out, and each goal under way on seat 0's turn
    // (T14 cloth woven, T15 kin home and more adrift, T16 beside the works, T17 a keep to raid).
    {
        use game_emberholm::tidewild::{TidePhase, scenarios::Scenario};
        let both = Config { ashfleet: true, tidewild: Some(Scenario::Archipelago) };
        for (cfg, seats, keys) in [
            (Config::tidewild(Scenario::NewShores), 4u8, &["tideMain", "tidePick"][..]),
            (Config::tidewild(Scenario::Fogbound), 4, &["tideFog"][..]),
            (Config::tidewild(Scenario::Archipelago), 6, &["tideSix"][..]),
            (both, 4, &["tideAsh"][..]),
            (Config::tidewild(Scenario::Weavers), 4, &["tideWeavers"][..]),
            (Config::tidewild(Scenario::LostKin), 4, &["tideKin"][..]),
            (Config::tidewild(Scenario::GreatWorks), 4, &["tideWorks"][..]),
            (Config::tidewild(Scenario::WolfKeeps), 4, &["tideKeeps"][..]),
        ] {
            let scenario = cfg.tidewild.expect("a scenario");
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|_| Box::new(Settler) as _).collect();
            let mut tide = serde_json::Map::new();
            for seed in 0..80 {
                tide.clear();
                let mut sim = Sim::<Emberholm>::new(&cfg, seats, seed).expect("setup");
                while sim.step(&mut bots).expect("step") {
                    let g = sim.game();
                    let t = g.tidewild().expect("tidewild");
                    let mine = g.current() == 0
                        && matches!(g.phase(), Phase::Main)
                        && g.pending_free()
                        && g.lead().is_none();
                    let ships = t.ships_of(0);
                    let goal = t.goal.as_ref();
                    let gained = goal.is_some_and(|k| k.tally[0] > 0);
                    let want = match g.phase() {
                        Phase::Tide(TidePhase::Pick { .. })
                            if g.pending_free() && g.waiting().contains(0) =>
                        {
                            "tidePick"
                        }
                        _ if mine && g.hand(0).len() >= 3 && goal.is_some() => match scenario {
                            Scenario::Weavers if gained => "tideWeavers",
                            Scenario::LostKin
                                if gained && goal.is_some_and(|k| k.left.contains(&1)) =>
                            {
                                "tideKin"
                            }
                            Scenario::GreatWorks if g.can_work(0) => "tideWorks",
                            Scenario::WolfKeeps if !g.raids(0).is_empty() => "tideKeeps",
                            _ => continue,
                        },
                        _ if mine && ships >= 3 && g.hand(0).len() >= 3 => match scenario {
                            Scenario::Fogbound if !t.mist.is_empty() => "tideFog",
                            Scenario::Archipelago
                                if g.ashfleet().is_some_and(|a| {
                                    a.guards.iter().flatten().any(|x| x.owner == 0)
                                }) =>
                            {
                                "tideAsh"
                            }
                            Scenario::Archipelago if g.ashfleet().is_none() => "tideSix",
                            Scenario::NewShores if !t.landfall[0].is_empty() => "tideMain",
                            _ => continue,
                        },
                        _ => continue,
                    };
                    if keys.contains(&want) && !tide.contains_key(want) {
                        let p = sim.peer(0);
                        tide.insert(
                            want.into(),
                            serde_json::json!({
                                "public": p.game.public_view(&p.public),
                                "private": p.game.private_view(&p.private),
                                "legal": p.game.legal_actions(&p.private),
                                "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
                            }),
                        );
                    }
                    if tide.len() == keys.len() {
                        break;
                    }
                }
                if tide.len() == keys.len() {
                    break;
                }
            }
            assert_eq!(tide.len(), keys.len(), "no Tidewild seed reached {keys:?}");
            views.extend(tide);
        }
    }
    let json = serde_json::to_string(&views).expect("json") + "\n";
    if std::env::var_os("DUMP_VIEWS").is_some() {
        std::fs::write(path, &json).expect("write");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "emberholm-views.json is stale: DUMP_VIEWS=1 cargo test -p game_emberholm --test sim design_views"
    );
}

/// Every replica reports the same achievements, none before the end, and the win goes to the
/// winner alone.
#[test]
fn achievements_follow_the_island() {
    let mut seen = std::collections::BTreeSet::new();
    for seats in 3..=6u8 {
        for seed in 0..12 {
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|_| Box::new(Settler) as _).collect();
            // The most each seat took with one corner, watched as it happens (the event log is
            // trimmed, so the end of the game no longer shows early ones).
            let mut best = vec![0u8; seats as usize];
            let mut sim = Sim::<Emberholm>::new(&Config::default(), seats, seed).expect("setup");
            while sim.step(&mut bots).expect("step") {
                if sim.game().outcome().is_none() {
                    assert!((0..seats).all(|s| sim.game().achievements(s).is_empty()));
                }
                for e in sim.game().events() {
                    if let Event::Cornered { seat, took, .. } = e {
                        best[*seat as usize] = best[*seat as usize].max(*took);
                    }
                }
            }
            let g = sim.game();
            let out = g.outcome().expect("outcome");
            let winner = g.winner().expect("winner");
            for s in 0..seats {
                let got = g.achievements(s);
                for p in 0..seats {
                    assert_eq!(sim.peer(p).game.achievements(s), got, "replicas agree");
                }
                assert_eq!(got.contains(&"emberholm.win"), s == winner);
                assert_eq!(
                    got.contains(&"emberholm.crowns"),
                    s == winner && g.longest() == Some(s) && g.largest() == Some(s)
                );
                let landslide = out.0.iter().all(|p| p.seat == s || p.score <= 6);
                assert_eq!(got.contains(&"emberholm.landslide"), s == winner && landslide);
                assert_eq!(got.contains(&"emberholm.corner"), best[s as usize] >= 5);
                seen.extend(got);
            }
        }
    }
    for id in ["emberholm.win", "emberholm.crowns", "emberholm.corner", "emberholm.landslide"] {
        assert!(seen.contains(id), "{id} never earned");
    }
}
