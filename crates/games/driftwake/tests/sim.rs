//! Whole games through the multi-peer simulator, 1 to 5 seats: invariants every step.

use agora_core::{Game, SeatKnowledge};
use agora_sim::{Bot, RandomBot, Sim};
use game_driftwake::cards::{self, KINDS};
use game_driftwake::{Action, Config, Driftwake, Phase, Zone};

struct Engine;
impl Bot<Driftwake> for Engine {
    fn choose(&mut self, g: &Driftwake, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        self.pick(g, sk, legal).unwrap_or_else(|| legal[0].clone())
    }

    /// As a handed-over seat plays: no move when the bot has none (an onlooker, a Mission Leader
    /// waiting on answers).
    fn pick(&mut self, g: &Driftwake, sk: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
        g.bot(sk).filter(|a| legal.contains(a))
    }
}

/// Every card accounted for.
fn check(sim: &Sim<Driftwake>) {
    let g = sim.game();
    assert!(g.zones.is_partition(cards::deck().len() as u16), "every slot in one zone");
    let mut actions = 0usize;
    let mut crew = 0usize;
    for s in 0..g.seats {
        let p = &g.players[s as usize];
        let own: usize =
            [Zone::Draw(s), Zone::Hand(s), Zone::Play(s), Zone::Discard(s), Zone::Peek(s)]
                .iter()
                .map(|&z| g.zones.len(z))
                .sum();
        let kinds: usize = p.kinds.iter().map(|&n| n as usize).sum();
        assert_eq!(own, kinds + p.crew.len(), "D3: seat {s}'s deck matches its public tally");
        actions += kinds;
        crew += p.crew.len();
        if !matches!(g.phase, Phase::Refit { .. }) {
            assert!(p.ship_parts.len() <= 4, "D9.3 four sockets");
        }
        assert_eq!(
            g.zones.len(Zone::Claimed(s)),
            p.claimed.len(),
            "D10.1 claimed objectives stay face up"
        );
    }
    let supply: usize = KINDS.iter().map(|&k| g.zones.len(Zone::Supply(k))).sum();
    let merc: usize = [Zone::MercDeck, Zone::MercRow, Zone::MercUsed, Zone::MercDiscard]
        .iter()
        .map(|&z| g.zones.len(z))
        .sum();
    let free_crew: usize = [Zone::CrewDeck, Zone::CrewRow, Zone::Bonus, Zone::Gone]
        .iter()
        .map(|&z| g.zones.len(z))
        .sum();
    assert_eq!(actions + crew + supply + merc + free_crew, 150, "D1: 130 action cards and 20 crew");
    assert_eq!(g.revoked, None, "D14.4: nobody here lies");
    if g.phase == Phase::Over {
        assert!(g.outcome().is_some());
    }
}

fn play(
    seats: u8,
    seed: u64,
    bots: &mut [Box<dyn Bot<Driftwake>>],
    limit: usize,
) -> Sim<Driftwake> {
    let mut sim = Sim::<Driftwake>::new(&Config::default(), seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check(&sim);
        steps += 1;
        if steps >= limit {
            break;
        }
    }
    sim
}

fn random(seats: u8, seed: u64) -> Vec<Box<dyn Bot<Driftwake>>> {
    (0..seats)
        .map(|s| Box::new(RandomBot::new(seed * 31 + u64::from(s))) as Box<dyn Bot<Driftwake>>)
        .collect()
}

fn engine(seats: u8) -> Vec<Box<dyn Bot<Driftwake>>> {
    (0..seats).map(|_| Box::new(Engine) as Box<dyn Bot<Driftwake>>).collect()
}

#[test]
fn random_players_keep_every_rule() {
    for seats in 1..=5u8 {
        for seed in 0..4 {
            play(seats, seed, &mut random(seats, seed), 3000);
        }
    }
}

#[test]
fn bots_finish_games() {
    for seats in 1..=5u8 {
        for seed in 0..3 {
            let sim = play(seats, seed, &mut engine(seats), 20_000);
            let o = sim.game().outcome().cloned().unwrap_or_else(|| {
                panic!("{seats} seats, seed {seed}: unfinished after {} turns", sim.game().turn)
            });
            assert!(!o.winners.is_empty() || seats == 1);
        }
    }
}

/// Two bots against two random players: the bots win nearly every game.
#[test]
fn bots_beat_random_players() {
    let mut wins = 0;
    let games = 10;
    for seed in 0..games {
        let mut bots: Vec<Box<dyn Bot<Driftwake>>> = vec![
            Box::new(Engine),
            Box::new(RandomBot::new(seed)),
            Box::new(Engine),
            Box::new(RandomBot::new(seed + 100)),
        ];
        let sim = play(4, seed, &mut bots, 40_000);
        let o = sim.game().outcome().cloned().unwrap_or_else(|| panic!("seed {seed} unfinished"));
        if o.winners.iter().all(|w| w % 2 == 0) {
            wins += 1;
        }
    }
    assert!(wins >= games * 8 / 10, "bots won {wins} of {games}");
}

/// How long bot games run: `cargo test -p game_driftwake --test sim game_lengths -- --ignored --nocapture`.
#[test]
#[ignore]
fn game_lengths() {
    for seats in 1..=5u8 {
        let mut out = vec![];
        for seed in 0..12 {
            let sim = play(seats, seed, &mut engine(seats), 40_000);
            let g = sim.game();
            out.push((g.turn, g.outcome().is_some()));
        }
        println!("{seats} seats: {out:?}");
    }
}

/// What bots do with their turns: `… --test sim bot_stats -- --ignored --nocapture`.
#[test]
#[ignore]
fn bot_stats() {
    use game_driftwake::Event;
    let seats = std::env::var("SEATS").ok().and_then(|v| v.parse().ok()).unwrap_or(4u8);
    let mut c = std::collections::BTreeMap::<String, i64>::new();
    for seed in 0..6 {
        let mut sim = Sim::<Driftwake>::new(&Config::default(), seats, seed).expect("setup");
        let mut bots = engine(seats);
        let mut last = 0;
        let mut steps = 0;
        let mut team = 0usize;
        while sim.step(&mut bots).unwrap_or_else(|e| {
            panic!("{e}\nphase {:?}\nlegal {:?}", sim.game().phase, {
                let g = sim.game();
                let s = g.active_seats().iter().next().unwrap_or(0);
                g.legal_actions(&sim.peer(s).private)
            })
        }) && steps < 40_000
        {
            steps += 1;
            let g = sim.game();
            let new = (g.logged - last) as usize;
            for e in g.events.iter().skip(g.events.len().saturating_sub(new)) {
                let mut add = |k: &str, n: i64| *c.entry(k.into()).or_default() += n;
                match e {
                    Event::Turn { .. } => add("turns", 1),
                    Event::StayedAtBase { .. } => add("stayAtBase", 1),
                    Event::Negotiating { .. } => add("negotiations", 1),
                    Event::GaveUp { .. } => add("gaveUp", 1),
                    Event::Launched { shares, .. } => {
                        team = shares.len();
                        add(&format!("launched{}", shares.len()), 1)
                    }
                    Event::Done { success, .. } => {
                        add(&format!("{}{team}", if *success { "success" } else { "failure" }), 1);
                        team = 1;
                    }
                    Event::Paid { prestige, .. } => add("prestigePaid", i64::from(*prestige)),
                    Event::Hazard { lost, .. } => add("prestigeLost", i64::from(*lost)),
                    Event::Claimed { .. } => add("objectives", 1),
                    Event::SwappedContract { paid: true, .. } => add("paidSwaps", 1),
                    Event::Bought { ship_part: Some(_), .. } => add("shipParts", 1),
                    Event::Bought { crew: Some(_), .. } => add("crew", 1),
                    Event::Declined { .. } => add("declined", 1),
                    _ => {}
                }
            }
            last = g.logged;
            if g.turn == 400 && matches!(g.phase, Phase::Planning { .. }) {
                let names: Vec<_> = g
                    .board
                    .iter()
                    .flatten()
                    .map(|&j| {
                        let d = cards::contract_def(j);
                        (d.name, d.need, d.dice, d.prestige, d.credits)
                    })
                    .collect();
                println!(
                    "seed {seed} stuck: board {names:?}\nrenown {:?} kinds {:?} ship parts {:?} contracts left {} discard {}",
                    g.players.iter().map(|p| p.prestige).collect::<Vec<_>>(),
                    g.players.iter().map(|p| p.kinds).collect::<Vec<_>>(),
                    g.players.iter().map(|p| p.ship_parts.clone()).collect::<Vec<_>>(),
                    g.contracts.len(),
                    g.contract_discard.len()
                );
                break;
            }
        }
    }
    println!("{seats} seats: {c:?}");
}

/// Each solo contract the bots take, with the Mission Leader's hand and what happened.
#[test]
#[ignore]
fn trace_solos() {
    use game_driftwake::Event;
    let mut sim = Sim::<Driftwake>::new(&Config::default(), 4, 0).expect("setup");
    let mut bots = engine(4);
    let mut last = 0;
    let mut shown = 0;
    for _ in 0..20_000 {
        let before = sim.game().clone();
        if !sim.step(&mut bots).expect("step") {
            break;
        }
        let g = sim.game();
        let new = (g.logged - last) as usize;
        last = g.logged;
        for e in g.events.iter().skip(g.events.len().saturating_sub(new)) {
            match e {
                Event::Rolled { .. }
                | Event::Played { .. }
                | Event::Used { .. }
                | Event::Done { .. }
                | Event::Drew { .. }
                | Event::Hazard { .. } => println!("  {e:?}"),
                _ => {}
            }
        }
        if let (Phase::Planning { .. }, Phase::Execute { run }) = (&before.phase, &g.phase) {
            let p = sim.peer(g.mission_leader);
            let h: Vec<u16> = g
                .hand(g.mission_leader)
                .iter()
                .filter_map(|&c| p.private.get(c).map(|f| f.0))
                .collect();
            let j = cards::contract_def(run.contract);
            println!(
                "SOLO {} need {:?} dice {} hand {h:?} ship parts {:?}",
                j.name, j.need, j.dice, g.players[g.mission_leader as usize].ship_parts
            );
            shown += 1;
            if shown > 25 {
                break;
            }
        }
    }
}

#[test]
#[ignore]
fn trace_bot_game() {
    let env = |k: &str, d: u64| std::env::var(k).ok().and_then(|v| v.parse().ok()).unwrap_or(d);
    let seats = env("SEATS", 4) as u8;
    let mut sim = Sim::<Driftwake>::new(&Config::default(), seats, env("SEED", 0)).expect("setup");
    let mut bots = engine(seats);
    let mut last = 0;
    for _ in 0..env("STEPS", 4000) {
        match sim.step(&mut bots) {
            Ok(true) => {}
            Ok(false) => break,
            Err(e) => {
                let g = sim.game();
                println!("{e}\nphase {:?}\npending {:?}", g.phase, g.pending);
                break;
            }
        }
        let g = sim.game();
        for e in g.events.iter().skip(g.events.len().saturating_sub((g.logged - last) as usize)) {
            println!("{e:?}");
        }
        last = g.logged;
    }
    let g = sim.game();
    println!(
        "board {:?} contracts {} discard {:?} hands {:?} kinds {:?}",
        g.board,
        g.contracts.len(),
        g.contract_discard,
        (0..seats).map(|s| g.hand(s).len()).collect::<Vec<_>>(),
        g.players.iter().map(|p| p.kinds).collect::<Vec<_>>()
    );
    println!(
        "turn {} prestige {:?}",
        g.turn,
        g.players.iter().map(|p| p.prestige).collect::<Vec<_>>()
    );
}

/// `/design` states from real seeded games, from the seat that has the move.
/// `DUMP_VIEWS=1 cargo test -p game_driftwake --test sim design_views` rewrites them.
#[test]
fn design_views() {
    use game_driftwake::{Prompt, Stage};
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/driftwake-views.json");
    let grab = |sim: &Sim<Driftwake>, seat: u8| {
        let p = sim.peer(seat);
        serde_json::json!({
            "me": seat,
            "public": p.game.public_view(&p.public),
            "private": p.game.private_view(&p.private),
            "legal": p.game.legal_actions(&p.private),
            "waitingOn": p.game.active_seats().iter().collect::<Vec<u8>>(),
        })
    };
    let four = [
        "planning",
        "stayAtBase",
        "negotiate",
        "invited",
        "execute",
        "ally",
        "peek",
        "rewards",
        "refit",
        "buying",
        "objectives",
        "over",
    ];
    let two = ["duel", "duelOver"];
    let one = ["solo", "soloOver"];
    let five = ["five"];
    let mut views = serde_json::Map::new();
    let runs = (0..40u64)
        .map(|s| (4u8, s))
        .chain((0..20).map(|s| (2, s)))
        .chain((0..10).map(|s| (1, s)))
        .chain((0..10).map(|s| (5, s)));
    for (seats, seed) in runs {
        let need: &[&str] = match seats {
            4 => &four,
            2 => &two,
            1 => &one,
            _ => &five,
        };
        if need.iter().all(|k| views.contains_key(*k)) {
            continue;
        }
        let mut bots = engine(seats);
        let mut sim = Sim::<Driftwake>::new(&Config::default(), seats, seed).expect("setup");
        let mut steps = 0;
        loop {
            let g = sim.game();
            let mission_leader = g.mission_leader;
            let mut want: Vec<(&str, u8)> = vec![];
            match &g.phase {
                Phase::Planning { .. } if g.hand(mission_leader).len() == 5 && g.turn > 4 => {
                    want.push(("planning", mission_leader));
                }
                Phase::StayAtBase { keep: true, .. } => want.push(("stayAtBase", mission_leader)),
                Phase::Negotiate { proposals, .. } => {
                    if let Some(p) = proposals.iter().find(|p| p.shares.len() >= 3) {
                        want.push(("negotiate", mission_leader));
                        if let Some(s) =
                            p.shares.iter().map(|s| s.seat).find(|&s| !p.accepted.contains(s))
                        {
                            want.push(("invited", s));
                        }
                    }
                }
                Phase::Execute { run } if run.stage == Stage::Play => {
                    let floor = run.floor;
                    let hand = g.hand(floor).len();
                    let played = run.count.iter().sum::<u8>();
                    if floor == mission_leader && run.work.len() >= 3 && played >= 2 && hand >= 3 {
                        want.push(("execute", floor));
                        want.push(("duel", floor));
                        want.push(("solo", floor));
                        want.push(("five", floor));
                    }
                    if floor == mission_leader && run.work.len() == 1 && played >= 2 && hand >= 3 {
                        want.push(("duel", floor));
                        want.push(("solo", floor));
                    }
                    if floor != mission_leader && played >= 2 && hand >= 2 {
                        want.push(("ally", floor));
                    }
                    if let Some(Prompt::Peek { seat }) = run.prompts.first() {
                        want.push(("peek", *seat));
                    }
                }
                Phase::Rewards { bonus, .. } if !bonus.is_empty() => {
                    want.push(("rewards", bonus[0].seat));
                }
                Phase::Refit { seat, .. } => want.push(("refit", *seat)),
                Phase::Buying { .. } if g.players[mission_leader as usize].credits >= 5 => {
                    want.push(("buying", mission_leader));
                }
                Phase::Objectives { left } => {
                    if let Some(s) = left.iter().next() {
                        want.push(("objectives", s));
                    }
                }
                _ => {}
            }
            for (k, seat) in want {
                if need.contains(&k) && !views.contains_key(k) {
                    views.insert(k.into(), grab(&sim, seat));
                }
            }
            steps += 1;
            if steps > 30_000 || !sim.step(&mut bots).expect("step") {
                break;
            }
        }
        let done = match seats {
            4 => "over",
            2 => "duelOver",
            1 => "soloOver",
            _ => "",
        };
        if !done.is_empty() && !views.contains_key(done) && sim.game().outcome().is_some() {
            views.insert(done.into(), grab(&sim, 0));
        }
    }
    let missing: Vec<_> = four
        .iter()
        .chain(&two)
        .chain(&one)
        .chain(&five)
        .filter(|k| !views.contains_key(**k))
        .collect();
    assert!(missing.is_empty(), "no seed reached {missing:?}");
    let json = serde_json::to_string(&views).expect("json") + "\n";
    if std::env::var_os("DUMP_VIEWS").is_some() {
        std::fs::write(path, &json).expect("write");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "driftwake-views.json is stale: DUMP_VIEWS=1 cargo test -p game_driftwake --test sim design_views"
    );
}

/// Every replica reports the same achievements, none before the end, and the bots earn each one
/// a table can (a legend's solo score is in rules.rs).
#[test]
fn achievements_follow_the_game() {
    let mut seen = std::collections::BTreeSet::<&str>::new();
    for seed in 0..24u64 {
        let seats = [1, 2, 3, 4, 5][(seed % 5) as usize];
        let mut sim = Sim::<Driftwake>::new(&Config::default(), seats, seed).expect("setup");
        let mut bots = engine(seats);
        let mut steps = 0;
        while sim.step(&mut bots).expect("step") && steps < 20_000 {
            steps += 1;
            if sim.game().outcome().is_none() && steps % 50 == 0 {
                assert!((0..seats).all(|s| sim.game().achievements(s).is_empty()), "seed {seed}");
            }
        }
        let g = sim.game();
        let o = g.outcome().expect("outcome");
        for s in 0..seats {
            let got = g.achievements(s);
            for p in 0..seats {
                assert_eq!(sim.peer(p).game.achievements(s), got, "seed {seed}: replicas agree");
            }
            assert_eq!(got.contains(&"driftwake.win"), seats > 1 && o.winners.contains(&s));
            seen.extend(got);
        }
    }
    for id in ["driftwake.win", "driftwake.ambitious", "driftwake.full-refit"] {
        assert!(seen.contains(id), "nobody earned {id}");
    }
}
