//! Whole games in the simulator, 2 to 5 seats: invariants after every step, and a second count of
//! the final scores.

mod common;

use agora_core::{CardRef, Game};
use agora_sim::{Bot, RandomBot, Sim};
use common::Driver;
use game_mainline::map::{CITIES, ROUTES};
use game_mainline::rules::{self, Network};
use game_mainline::{Action, Config, Event, Mainline, Phase, Zone};

type Bots = Vec<Box<dyn Bot<Mainline>>>;

fn check(sim: &Sim<Mainline>) {
    let g = sim.game();
    let all = rules::deck().len();
    assert!(g.zones.is_partition(all as u16), "every card in one place");
    let mut row: Vec<CardRef> = g.row.iter().flatten().copied().collect();
    let mut zone = g.zones.cards(Zone::Row).to_vec();
    row.sort();
    zone.sort();
    assert_eq!(row, zone);
    if !g.active_seats().is_empty() {
        // L4.4, L4.5
        let faces: Vec<_> = row.iter().map(|&c| sim.public().get(c).expect("face up")).collect();
        let deck = g.zones.len(Zone::Deck);
        let more = deck + g.zones.len(Zone::Discard);
        assert!(row.len() == 5 || deck == 0, "a gap with cards to fill it");
        let locos = faces.iter().filter(|f| f.0 == 8).count();
        assert!(locos < 3 || more == 0 || more < 12, "{locos} locomotives in the row");
        assert!(deck > 0 || g.zones.is_empty(Zone::Discard), "discards left with an empty deck");
    }
    for s in 0..g.seats {
        let p = g.player(s);
        let mine = |r: usize| g.owners[r] == Some(s);
        let spaces: u8 = (0..ROUTES.len()).filter(|&r| mine(r)).map(|r| ROUTES[r].len).sum();
        assert_eq!(p.trains + spaces, 45);
        let points: i32 =
            (0..ROUTES.len()).filter(|&r| mine(r)).map(|r| rules::points(ROUTES[r].len)).sum();
        assert_eq!(p.points, points);
        assert!(p.stations.len() <= 3);
        assert!(g.phase == Phase::FirstTickets || g.zones.len(Zone::Held(s)) >= 2 || g.wait);
    }
    for (i, r) in ROUTES.iter().enumerate() {
        if let (Some(a), Some(b)) = (g.owners[i], r.twin.and_then(|t| g.owners[usize::from(t)])) {
            assert!(g.seats > 3 && a != b, "L5.4");
        }
    }
    let mut built: Vec<u8> = g.players.iter().flat_map(|p| p.stations.clone()).collect();
    let n = built.len();
    built.sort_unstable();
    built.dedup();
    assert_eq!(built.len(), n, "one station a city");
}

/// L11, counted again from the board and the shown tickets.
fn recount(sim: &Sim<Mainline>) {
    let g = sim.game();
    let best = g.players.iter().map(|p| p.longest).max().expect("players");
    for s in 0..g.seats {
        let (p, f) = (g.player(s), &g.finals[usize::from(s)]);
        // The borrowed routes really are others' routes into those cities, one a station.
        let mut net = Network::of(&g.owners, s);
        for &(city, r) in &f.tickets.borrowed {
            let route = &ROUTES[usize::from(r)];
            assert!(p.stations.contains(&city) && (route.a == city || route.b == city));
            assert!(g.owners[usize::from(r)].is_some_and(|o| o != s));
            net.join(route.a, route.b);
        }
        let mut cities: Vec<u8> = f.tickets.borrowed.iter().map(|b| b.0).collect();
        cities.dedup();
        assert_eq!(cities.len(), f.tickets.borrowed.len());
        let mut total = p.points + 4 * (3 - p.stations.len() as i32);
        let held = g.zones.cards(Zone::Held(s));
        assert_eq!(held.len(), f.tickets.done.len() + f.tickets.missed.len());
        for &c in held {
            let id =
                rules::ticket_id(sim.public().get(c).expect("shown at the end")).expect("ticket");
            let t = rules::ticket(id);
            let done = net.joined(t.a, t.b);
            assert_eq!(done, f.tickets.done.contains(&id));
            total += if done { i32::from(t.points) } else { -i32::from(t.points) };
        }
        assert_eq!(f.express, if p.longest == best && best > 0 { 10 } else { 0 });
        assert_eq!(f.total, total + f.express);
    }
}

fn play(seats: u8, seed: u64, mut bots: Bots) -> Sim<Mainline> {
    let mut sim = Sim::<Mainline>::new(&Config {}, seats, seed).expect("setup");
    let mut steps = 0;
    while sim.step(&mut bots).unwrap_or_else(|e| panic!("{seats} seats, seed {seed}: {e}")) {
        check(&sim);
        steps += 1;
        assert!(steps < 5_000, "{seats} seats, seed {seed} never ends");
    }
    recount(&sim);
    sim
}

fn drivers(seats: u8) -> Bots {
    (0..seats).map(|_| Box::new(Driver) as _).collect()
}

fn randoms(seats: u8, seed: u64) -> Bots {
    (0..seats).map(|s| Box::new(RandomBot::new(seed * 31 + u64::from(s))) as _).collect()
}

#[test]
fn random_players_keep_every_rule() {
    for seats in 2..=5u8 {
        for seed in 1..=60u64 {
            play(seats, seed, randoms(seats, seed));
        }
    }
}

#[test]
fn bots_play_well() {
    let (mut total, mut done, mut held, mut games) = (0, 0, 0, 0);
    for seats in 2..=5u8 {
        for seed in 1..=60u64 {
            let sim = play(seats, seed, drivers(seats));
            for f in &sim.game().finals {
                total += f.total;
                done += f.tickets.done.len();
                held += f.tickets.done.len() + f.tickets.missed.len();
                games += 1;
            }
        }
    }
    println!("average {} points, {done} of {held} tickets", total / games);
    assert!(total / games >= 70, "average {}", total / games);
    assert!(done * 10 >= held * 8, "{done} of {held} tickets done");
}

#[test]
fn bots_beat_random_players() {
    for seed in 1..=40u64 {
        let mut bots = randoms(3, seed);
        bots[0] = Box::new(Driver);
        let sim = play(3, seed, bots);
        let first: Vec<u8> = sim.outcome().expect("outcome").winners().collect();
        assert_eq!(first, vec![0], "seed {seed}");
    }
}

#[test]
fn l10_everyone_has_one_more_turn() {
    for seed in 1..=20u64 {
        let sim = play(4, seed, drivers(4));
        let g = sim.game();
        let at = g.events.iter().position(|e| matches!(e, Event::LastRound { .. })).expect("last");
        let Event::LastRound { seat } = g.events[at] else { unreachable!() };
        assert!(g.player(seat).trains <= 2);
        // Whole turns after it, by the seat that took them.
        let mut turns: Vec<u8> = g.events[at + 1..]
            .iter()
            .filter_map(|e| match e {
                Event::TookRow { seat, .. }
                | Event::TookDeck { seat }
                | Event::Claimed { seat, .. }
                | Event::Dug { seat, .. }
                | Event::Built { seat, .. }
                | Event::DrewTickets { seat, .. }
                | Event::Passed { seat } => Some(*seat),
                _ => None,
            })
            .collect();
        turns.dedup();
        assert_eq!(turns, (1..=4).map(|i| (seat + i) % 4).collect::<Vec<_>>(), "seed {seed}");
        assert_eq!(g.history.last().expect("rounds").len(), 4);
    }
}

/// Takes cards while it can, then tickets, then passes.
struct Hoarder;
impl Bot<Mainline> for Hoarder {
    fn choose(&mut self, _: &Mainline, _: &agora_core::SeatKnowledge, legal: &[Action]) -> Action {
        let take = |a: &&Action| matches!(a, Action::TakeDeck | Action::TakeRow { .. });
        let tickets = |a: &&Action| matches!(a, Action::DrawTickets | Action::KeepTickets { .. });
        let pass = |a: &&Action| matches!(a, Action::Pass);
        let pick = legal.iter().find(take).or_else(|| legal.iter().find(tickets));
        pick.or_else(|| legal.iter().find(pass)).expect("a move").clone()
    }
}

#[test]
fn l3_1_l4_5_l4_6_hoarding_every_card_ends_the_game() {
    for seats in 2..=5u8 {
        let sim = play(seats, 5, (0..seats).map(|_| Box::new(Hoarder) as _).collect());
        let g = sim.game();
        assert_eq!(g.zones.len(Zone::Deck) + g.zones.len(Zone::Discard), 0);
        assert_eq!(g.zones.len(Zone::Tickets), 0);
        let passed =
            g.events.iter().rev().take_while(|e| matches!(e, Event::Passed { .. })).count();
        assert_eq!(passed, usize::from(seats));
        assert!(g.finals.iter().all(|f| f.express == 0 && f.stations == 12));
    }
}

/// Takes only cards, but claims whenever the deck is nearly gone: tunnels meet an empty deck.
#[test]
fn l7_6_tunnels_with_a_thin_deck() {
    struct Miser(RandomBot);
    impl Bot<Mainline> for Miser {
        fn choose(
            &mut self,
            g: &Mainline,
            sk: &agora_core::SeatKnowledge,
            legal: &[Action],
        ) -> Action {
            let tunnel = |a: &&Action| matches!(a, Action::Claim { route, .. } if ROUTES[usize::from(*route)].tunnel);
            let deck = g.zones.len(Zone::Deck);
            if let Some(a) = legal.iter().find(tunnel).filter(|_| deck < 3) {
                return a.clone();
            }
            let take = |a: &&Action| matches!(a, Action::TakeDeck | Action::TakeRow { .. });
            legal.iter().find(take).cloned().unwrap_or_else(|| self.0.choose(g, sk, legal))
        }
    }
    let mut thin = 0;
    for seed in 1..=60u64 {
        let bots = (0..3).map(|s| Box::new(Miser(RandomBot::new(seed * 7 + s))) as _).collect();
        let sim = play(3, seed, bots);
        thin += sim
            .game()
            .events
            .iter()
            .filter(|e| matches!(e, Event::Dug { turned, .. } if turned.len() < 3))
            .count();
    }
    assert!(thin > 0, "no tunnel met a thin deck");
}

#[test]
fn a_seat_that_breaks_the_rules_is_refused_and_nothing_changes() {
    let mut sim = Sim::<Mainline>::new(&Config {}, 3, 9).expect("setup");
    let mut bots = drivers(3);
    let mut tried = 0;
    while sim.step(&mut bots).expect("step") {
        let g = sim.game().clone();
        let before = agora_core::state_hash(&g);
        for seat in 0..3u8 {
            let mine = g.zones.cards(Zone::Hand(seat)).to_vec();
            let theirs = g.zones.cards(Zone::Hand((seat + 1) % 3)).to_vec();
            let twice = vec![*mine.first().unwrap_or(&CardRef(0)); 2];
            let taken = g.owners.iter().position(Option::is_some).unwrap_or(200) as u8;
            let bad = vec![
                Action::Claim { route: 255, cards: mine.clone() },
                Action::Claim { route: taken, cards: mine.clone() },
                Action::Claim { route: 3, cards: twice.clone() },
                Action::Claim { route: 3, cards: theirs.iter().take(2).copied().collect() },
                Action::Build { city: CITIES.len() as u8, cards: mine.clone() },
                Action::Build { city: 0, cards: vec![] },
                Action::PayTunnel { cards: twice },
                Action::KeepTickets { cards: vec![CardRef(999)] },
                Action::KeepTickets { cards: vec![] },
                Action::TakeRow { slot: 9 },
                Action::Pass,
            ];
            for a in bad {
                assert!(sim.submit(seat, a.clone()).expect("sim").is_err(), "{a:?} was accepted");
                tried += 1;
            }
        }
        assert_eq!(before, agora_core::state_hash(sim.game()));
    }
    assert!(tried > 500);
}

#[test]
fn every_legal_action_is_accepted() {
    let mut sim = Sim::<Mainline>::new(&Config {}, 4, 21).expect("setup");
    let mut bots = randoms(4, 21);
    while sim.step(&mut bots).expect("step") {
        for seat in sim.game().active_seats().iter() {
            let p = sim.peer(seat);
            for a in p.game.legal_actions(&p.private) {
                p.game.reveals(seat, &a, &p.public).unwrap_or_else(|e| panic!("{a:?}: {e}"));
            }
        }
    }
}

#[test]
fn achievements_follow_the_game() {
    let sim = play(4, 4, drivers(4));
    let g = sim.game();
    let winners: Vec<u8> = g.outcome().expect("outcome").winners().collect();
    for s in 0..4u8 {
        let got = g.achievements(s);
        assert_eq!(got.contains(&"mainline.win"), winners.contains(&s));
        assert_eq!(got.contains(&"mainline.express"), g.finals[usize::from(s)].express == 10);
    }
}

/// The map as the web needs it: `games/mainline/rules.json`.
/// `UPDATE_RULES=1 cargo test -p game_mainline --test sim web_rules` rewrites it.
#[test]
fn web_rules() {
    let json = serde_json::json!({
        "cities": CITIES.to_vec(),
        "routes": ROUTES.to_vec(),
        "tickets": rules::tickets().collect::<Vec<_>>(),
        "longTickets": game_mainline::map::LONG.len(),
        "points": (0..=8).map(rules::points).collect::<Vec<_>>(),
        "trains": rules::TRAINS,
        "stations": rules::STATIONS,
        "perColour": rules::PER_COLOUR,
        "locomotives": rules::LOCOMOTIVES,
        "stationPoints": rules::STATION_POINTS,
        "expressPoints": rules::EXPRESS_POINTS,
    });
    on_disk("games/mainline/rules.json", "UPDATE_RULES", &json);
}

fn on_disk(file: &str, var: &str, json: &serde_json::Value) {
    let path = format!("{}/../../../web/src/lib/{file}", env!("CARGO_MANIFEST_DIR"));
    let text = serde_json::to_string(json).expect("json") + "\n";
    if std::env::var_os(var).is_some() {
        std::fs::write(&path, &text).expect("write");
    }
    let was = std::fs::read_to_string(&path).unwrap_or_default();
    assert!(was == text, "{file} is stale: {var}=1 cargo test -p game_mainline --test sim");
}

/// What each seat-0 moment of `/design` shows, from seeded bot games with 4 seats, and one with 5.
/// `DUMP_VIEWS=1 cargo test -p game_mainline --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    let grab = |sim: &Sim<Mainline>| {
        let p = sim.peer(0);
        serde_json::json!({
            "public": p.game.public_view(&p.public),
            "private": p.game.private_view(&p.private),
            "legal": p.game.legal_actions(&p.private),
            "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
        })
    };
    // A state's name, when seat 0 is at it.
    let name = |sim: &Sim<Mainline>| -> Option<&'static str> {
        let p = sim.peer(0);
        let g = &p.game;
        let mine = g.active_seats().contains(0);
        let routes = g.owners.iter().flatten().count();
        let built: usize = g.players.iter().map(|p| p.stations.len()).sum();
        let legal = g.legal_actions(&p.private);
        let claims = legal.iter().filter(|a| matches!(a, Action::Claim { .. })).count();
        match g.phase {
            Phase::FirstTickets if mine => Some("first"),
            Phase::Turn if mine && g.last.is_some() => Some("last"),
            Phase::Turn if mine && g.drawn && routes > 12 => Some("second"),
            Phase::Turn if mine && routes > 20 && claims > 6 => Some("turn"),
            Phase::Turn if mine && routes == 0 => Some("opening"),
            Phase::Tunnel if mine && legal.len() > 1 => Some("tunnel"),
            Phase::Tunnel if mine => Some("tunnelStuck"),
            Phase::Tickets if mine => Some("tickets"),
            Phase::Turn if !mine && routes > 24 && built > 0 => Some("waiting"),
            _ => None,
        }
    };
    let need = [
        "first",
        "opening",
        "turn",
        "second",
        "tunnel",
        "tunnelStuck",
        "tickets",
        "waiting",
        "last",
    ];
    let mut views = serde_json::Map::new();
    let mut seed = 0;
    while need.iter().any(|k| !views.contains_key(*k)) {
        seed += 1;
        assert!(seed < 400, "no game reached {:?}", need.iter().find(|k| !views.contains_key(**k)));
        let mut sim = Sim::<Mainline>::new(&Config {}, 4, seed).expect("setup");
        let mut bots = drivers(4);
        while sim.step(&mut bots).expect("step") {
            if let Some(k) = name(&sim)
                && !views.contains_key(k)
            {
                views.insert(k.into(), grab(&sim));
            }
        }
        if !views.contains_key("finished") {
            views.insert("finished".into(), grab(&sim));
        }
    }
    // Five seats late in a game: the fullest table.
    let mut sim = Sim::<Mainline>::new(&Config {}, 5, 3).expect("setup");
    let mut bots = drivers(5);
    while sim.step(&mut bots).expect("step") {
        let g = sim.game();
        if g.owners.iter().flatten().count() > 45 && g.active_seats().contains(0) && !g.drawn {
            views.insert("five".into(), grab(&sim));
            break;
        }
    }
    assert!(views.contains_key("five"));
    on_disk("design/mainline-views.json", "DUMP_VIEWS", &views.into());
}
