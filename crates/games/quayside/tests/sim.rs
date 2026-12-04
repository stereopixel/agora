//! Whole games through the multi-peer simulator.

mod common;

use agora_core::Game;
use agora_sim::{Bot, RandomBot, Sim};
use common::Merchant;
use game_quayside::rules::{CARDS, START_MONEY};
use game_quayside::{Config, Phase, Quayside, Zone};

fn check_invariants(sim: &Sim<Quayside>) {
    let g = sim.game();
    assert!(g.zones().is_partition(CARDS as u16), "every card in exactly one zone");
    let paid: u32 = g.history().iter().flatten().sum();
    let total: u32 = g.money().iter().sum();
    assert_eq!(
        total,
        START_MONEY * g.seats() as u32 + paid,
        "R1.5, R7: money only comes from income"
    );
    let built = g.lots().iter().filter(|l| l.shop.is_some()).count();
    assert_eq!(built, g.zones().len(Zone::Built), "R6.2: one tile per built lot");
    assert!(g.lots().iter().all(|l| l.shop.is_none() || l.owner.is_some()));
    for s in 0..g.seats() {
        for &c in g.deeds(s) {
            assert_eq!(sim.public().get(c), None, "dealt deeds stay private until kept");
        }
    }
    if matches!(g.phase(), Phase::Trading | Phase::Building) {
        for s in 0..g.seats() {
            assert!(g.deeds(s).is_empty(), "R3.4");
        }
    }
}

fn play(seats: u8, seed: u64, bots: &mut [Box<dyn Bot<Quayside>>]) -> Sim<Quayside> {
    let mut sim = Sim::<Quayside>::new(&Config::default(), seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check_invariants(&sim);
        steps += 1;
        assert!(steps < 20_000, "seed {seed}: runaway game");
    }
    sim
}

#[test]
fn random_games_finish() {
    for seats in 3..=5u8 {
        for seed in 0..20 {
            let mut bots: Vec<Box<dyn Bot<Quayside>>> =
                (0..seats).map(|s| Box::new(RandomBot::new(seed * 10 + s as u64)) as _).collect();
            let sim = play(seats, seed, &mut bots);
            let g = sim.game();
            assert_eq!(g.history().len(), 6, "R8.1");
            let outcome = g.outcome().expect("outcome");
            assert_eq!(outcome.0.len(), seats as usize);
            assert_eq!(outcome.0[0].score, *g.money().iter().max().expect("money") as i64, "R8.2");
        }
    }
}

#[test]
fn merchant_games_finish_and_trade() {
    let mut deals = 0;
    for seats in 3..=5u8 {
        for seed in 0..8 {
            let mut bots: Vec<Box<dyn Bot<Quayside>>> =
                (0..seats).map(|_| Box::new(Merchant) as _).collect();
            let sim = play(seats, seed, &mut bots);
            let g = sim.game();
            assert!(g.outcome().is_some());
            deals += g.deals().len();
            eprintln!(
                "{seats} seats seed {seed}: {} deals, money {:?}",
                g.deals().len(),
                g.money()
            );
            let shops: u32 = (0..seats).map(|s| g.shops(s)).sum();
            assert!(shops > 40, "merchants build: {shops} shops");
        }
    }
    assert!(deals > 10, "merchants make deals with each other: {deals}");
}

#[test]
fn the_merchant_beats_random_players() {
    let mut wins = 0;
    let games = 20;
    for seed in 0..games {
        let mut bots: Vec<Box<dyn Bot<Quayside>>> = vec![
            Box::new(Merchant),
            Box::new(RandomBot::new(seed * 7 + 1)),
            Box::new(RandomBot::new(seed * 7 + 2)),
            Box::new(RandomBot::new(seed * 7 + 3)),
        ];
        let sim = play(4, 100 + seed, &mut bots);
        if sim.game().outcome().expect("outcome").winners().any(|s| s == 0) {
            wins += 1;
        }
    }
    eprintln!("merchant won {wins} of {games}");
    assert!(wins * 4 >= games * 3, "the merchant won {wins} of {games}");
}

#[test]
fn same_seed_same_game() {
    let run = |seed| {
        let mut bots: Vec<Box<dyn Bot<Quayside>>> =
            (0..4).map(|_| Box::new(Merchant) as _).collect();
        let sim = play(4, seed, &mut bots);
        (sim.log.clone(), sim.game().outcome().cloned())
    };
    assert_eq!(run(42), run(42));
}

/// Seat 0's view at four moments of one seeded game, for the design prototype (`/design`).
/// `DUMP_VIEWS=1 cargo test -p game_quayside --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/quayside-views.json");
    let mut bots: Vec<Box<dyn Bot<Quayside>>> = (0..4).map(|_| Box::new(Merchant) as _).collect();
    let mut sim = Sim::<Quayside>::new(&Config::default(), 4, 3).expect("setup");
    let mut views = serde_json::Map::new();
    let grab = |sim: &Sim<Quayside>| {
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
            Phase::Keeping { kept } if g.year() == 2 && !kept.contains(0) => Some("keeping"),
            Phase::Trading
                if g.year() >= 2
                    && !g.is_done(0)
                    && g.offers().iter().any(|o| o.to == Some(0))
                    && g.deals().len() >= 2 =>
            {
                Some("trading")
            }
            Phase::Building if g.year() >= 3 && !g.is_done(0) && g.tiles(0).len() >= 2 => {
                Some("building")
            }
            Phase::Finished => Some("finished"),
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
    let finished = grab(&sim);
    views.insert("finished".into(), finished);
    for k in ["keeping", "trading", "building", "finished"] {
        assert!(views.contains_key(k), "seed 1 never reached {k}: pick another seed");
    }
    let json = serde_json::to_string(&views).expect("json") + "\n";
    if std::env::var_os("DUMP_VIEWS").is_some() {
        std::fs::write(path, &json).expect("write");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "quayside-views.json is stale: DUMP_VIEWS=1 cargo test -p game_quayside --test sim design_views"
    );
}

/// Every replica reports the same achievements, and each one matches the final board.
#[test]
fn achievements_follow_the_board() {
    use game_quayside::rules::{businesses, full_size};
    let mut seen = std::collections::BTreeSet::new();
    for seats in 3..=5u8 {
        for seed in 0..8 {
            let mut bots: Vec<Box<dyn Bot<Quayside>>> =
                (0..seats).map(|_| Box::new(Merchant) as _).collect();
            let sim = play(seats, seed, &mut bots);
            let g = sim.game();
            let out = g.outcome().expect("outcome");
            for s in 0..seats {
                let got = g.achievements(s);
                for p in 0..seats {
                    assert_eq!(sim.peer(p).game.achievements(s), got, "replicas agree");
                }
                assert_eq!(got.contains(&"quayside.win"), out.winners().any(|w| w == s));
                let full = businesses(g.lots())
                    .iter()
                    .any(|b| b.owner == s && b.lots.len() >= full_size(b.trade) as usize);
                assert_eq!(got.contains(&"quayside.full"), full);
                let partners: std::collections::BTreeSet<u8> = g
                    .deals()
                    .iter()
                    .filter_map(|d| {
                        match (d.offer.from, d.offer.to.expect("a deal has a partner")) {
                            (a, b) if a == s => Some(b),
                            (a, b) if b == s => Some(a),
                            _ => None,
                        }
                    })
                    .collect();
                assert_eq!(got.contains(&"quayside.dealer"), partners.len() == seats as usize - 1);
                let most = (0..seats).filter(|&o| o != s).all(|o| g.shops(o) < g.shops(s));
                assert_eq!(got.contains(&"quayside.shops"), most);
                seen.extend(got);
            }
        }
    }
    for id in ["quayside.win", "quayside.full", "quayside.dealer", "quayside.shops"] {
        assert!(seen.contains(id), "{id} never earned");
    }
}
