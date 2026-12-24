//! Whole games through the multi-peer simulator, 2 to 4 seats: invariants every step.

use agora_core::{CardId, Game, SeatKnowledge};
use agora_sim::{Bot, RandomBot, Sim};
use game_taproom::cards::{self, Kind};
use game_taproom::{Action, Config, Phase, Taproom, Zone};

/// Every card accounted for, every pool sane.
fn check(sim: &Sim<Taproom>) {
    let g = sim.game();
    assert!(g.zones.is_partition(cards::deck(g.seats).len() as u16), "every slot in one zone");
    for k in Kind::ALL {
        assert!(g.zones.len(Zone::Supply(k)) <= cards::TAVERN_COPIES);
    }
    let guests =
        [Zone::Pile3, Zone::GuestDraw, Zone::Display].map(|z| g.zones.len(z)).iter().sum::<usize>();
    assert!(guests <= cards::guest_count());
    for s in 0..g.seats {
        let p = g.player(s);
        let seated: usize = p.tables.iter().flatten().map(|t| t.cards.len()).sum();
        let tavern: usize = p.drawn.iter().map(|&n| n as usize).sum();
        let play = g.zones.len(Zone::Play(s));
        assert_eq!(
            play,
            seated + tavern,
            "seat {s}: everything in play is at a table or beside a tile"
        );
        assert!(g.phase != Phase::Draw || p.occupied() <= p.table_capacity(), "T2.2");
        assert!(p.dice.len() <= 3 + 4, "T2.3/T2.4: at most 3 coloured and 4 white dice");
        assert!(p.stored_thalers <= p.keep_thalers() && p.stored_beer <= p.keep_beer(), "T8.1");
        assert!(p.monastery <= cards::MONASTERY_LAST, "T4.6");
        assert!(p.coloured_dice() <= 3, "T2.3");
        let boosts: u8 = p.dice.iter().filter(|d| d.at.is_some()).count() as u8;
        assert!(boosts <= 7);
    }
    assert!(g.zones.len(Zone::Nobles) <= cards::NOBLE_COPIES);
    if g.phase == Phase::Over {
        assert!(g.outcome().is_some());
        for s in 0..g.seats {
            assert_eq!(g.worth(s).total(), g.scores[s as usize], "T11.2: seat {s}");
        }
    }
}

#[test]
fn a_finished_game_lists_every_card_by_seat() {
    // T11.2: nothing before the end; then each seat's cards, which add up to its points by kind.
    for (seats, seed) in [(2, 1), (3, 2), (4, 3)] {
        let mut bots: Vec<Box<dyn Bot<Taproom>>> =
            (0..seats).map(|_| Box::new(Engine) as _).collect();
        let mut sim = Sim::<Taproom>::new(&Config::default(), seats, seed).expect("setup");
        loop {
            let more = sim.step(&mut bots).expect("step");
            let p = sim.peer(0);
            let view = p.game.public_view(&p.public);
            assert_eq!(view.tally.is_some(), view.phase == "over", "only once it is over");
            if !more {
                break;
            }
        }
        for seat in 0..seats {
            let p = sim.peer(seat);
            let view = p.game.public_view(&p.public);
            let tally = view.tally.expect("the game is over");
            assert_eq!(tally.cards.len(), seats as usize);
            for (own, cards) in view.players.iter().zip(&tally.cards) {
                assert_eq!(cards.len(), own.deck + own.discard);
                assert!(cards.is_sorted());
                let sum = |of: fn(CardId) -> bool| -> u16 {
                    cards.iter().filter(|&&f| of(f)).map(|&f| u16::from(cards::vp(f))).sum()
                };
                assert_eq!(sum(|f| f == cards::NOBLE), own.worth.nobles);
                assert_eq!(sum(|f| cards::guest_def(f).is_some()), own.worth.guests);
                assert_eq!(sum(|f| Kind::of_face(f).is_some()), own.worth.staff);
            }
        }
    }
}

struct Engine;
impl Bot<Taproom> for Engine {
    fn choose(&mut self, g: &Taproom, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        self.pick(g, sk, legal).unwrap_or_else(|| legal[0].clone())
    }

    fn pick(&mut self, g: &Taproom, sk: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
        g.bot(sk).filter(|a| legal.contains(a))
    }
}

fn random_bots(seats: u8, seed: u64) -> Vec<Box<dyn Bot<Taproom>>> {
    (0..seats).map(|s| Box::new(RandomBot::new(seed * 31 + u64::from(s))) as _).collect()
}

fn play(seats: u8, seed: u64, mut bots: Vec<Box<dyn Bot<Taproom>>>) -> Sim<Taproom> {
    let mut sim = Sim::<Taproom>::new(&Config::default(), seats, seed).expect("setup");
    let mut steps = 0;
    while sim
        .step(&mut bots)
        .unwrap_or_else(|e| panic!("{seats} seats seed {seed} step {steps}: {e}"))
    {
        check(&sim);
        steps += 1;
        assert!(steps < 100_000, "{seats} seats seed {seed} never ends");
    }
    sim
}

#[test]
fn random_players_keep_every_rule() {
    for seats in 2..=4u8 {
        for seed in 1..=10u64 {
            let sim = play(seats, seed, random_bots(seats, seed));
            assert_eq!(sim.outcome().expect("outcome").0.len(), seats as usize);
        }
    }
}

#[test]
fn bots_finish_games() {
    for seats in 2..=4u8 {
        for seed in 1..=6u64 {
            let bots = (0..seats).map(|_| Box::new(Engine) as _).collect();
            let sim = play(seats, seed, bots);
            assert!(
                sim.game().scores.iter().any(|&s| s > 20),
                "{seats} seats seed {seed}: {:?}",
                sim.game().scores
            );
        }
    }
}

#[test]
fn bots_beat_random_players() {
    // Seat 0 plays the bot against two random seats, over 24 seeds.
    let mut wins = 0;
    for seed in 1..=24u64 {
        let mut bots = random_bots(3, seed);
        bots[0] = Box::new(Engine);
        let sim = play(3, seed, bots);
        if sim.outcome().is_some_and(|o| o.winners().any(|s| s == 0)) {
            wins += 1;
        }
    }
    assert!(wins >= 18, "the bot won only {wins} of 24");
}

#[test]
fn a_seat_that_breaks_the_rules_is_refused_and_nothing_changes() {
    let mut sim = Sim::<Taproom>::new(&Config::default(), 3, 9).expect("setup");
    let mut bots: Vec<Box<dyn Bot<Taproom>>> = (0..3).map(|_| Box::new(Engine) as _).collect();
    let mut tried = 0;
    while sim.step(&mut bots).expect("step") {
        let before = agora_core::state_hash(sim.game());
        let active = sim.game().active_seats();
        for seat in 0..3u8 {
            let bad = if active.contains(seat) {
                vec![
                    Action::Remove { die: 99 },
                    Action::Upgrade { tile: cards::Tile::Brewer, returns: 9 },
                    Action::Nobles { count: 7 },
                    Action::Pick { index: 200 },
                    Action::Choose { option: 9 },
                ]
            } else {
                vec![Action::Done, Action::Ready, Action::Keep]
            };
            for a in bad {
                let r = sim.submit(seat, a).expect("sim");
                assert!(r.is_err(), "an illegal action was accepted");
                tried += 1;
            }
        }
        assert_eq!(before, agora_core::state_hash(sim.game()), "refused actions change nothing");
    }
    assert!(tried > 100);
}

#[test]
fn achievements_follow_the_game() {
    let sim = play(3, 4, (0..3).map(|_| Box::new(Engine) as _).collect());
    let g = sim.game();
    let winners: Vec<_> = g.outcome().expect("outcome").winners().collect();
    for s in 0..3u8 {
        assert_eq!(g.achievements(s).contains(&"taproom.win"), winners.contains(&s));
    }
}

/// Seat 0's view at the moments the design prototype shows (`/design`), from seeded bot games.
/// `DUMP_VIEWS=1 cargo test -p game_taproom --test sim design_views` rewrites the file.
#[test]
fn design_views() {
    let path =
        concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/design/taproom-views.json");
    let grab = |sim: &Sim<Taproom>| {
        let p = sim.peer(0);
        serde_json::json!({
            "public": p.game.public_view(&p.public),
            "private": p.game.private_view(&p.private),
            "legal": p.game.legal_actions(&p.private),
            "waitingOn": p.game.waiting().iter().collect::<Vec<u8>>(),
        })
    };
    let need = [
        "bonus", "draw", "draft", "plan", "serve", "spend", "denied", "waiting", "free", "finished",
    ];
    let mut found = None;
    for seed in 0..400 {
        let mut bots: Vec<Box<dyn Bot<Taproom>>> = (0..3).map(|_| Box::new(Engine) as _).collect();
        let mut sim = Sim::<Taproom>::new(&Config::default(), 3, seed).expect("setup");
        let mut views = serde_json::Map::new();
        let mut steps = 0;
        loop {
            let p = sim.peer(0);
            let view = p.game.public_view(&p.public);
            let legal = p.game.legal_actions(&p.private);
            let me = &view.players[0];
            let want = match view.phase {
                "draft" if view.turn >= 3 && !legal.is_empty() && view.coasters[0].len() >= 3 => {
                    Some("draft")
                }
                "plan"
                    if view.turn >= 4
                        && me.dice.len() >= 5
                        && me.dice.iter().filter(|d| d.at.is_none()).count() >= 2
                        && !legal.is_empty() =>
                {
                    Some("plan")
                }
                "serve"
                    if view.serving == Some(0)
                        && view.turn >= 4
                        && me.thalers >= 5
                        && me.beer >= 3
                        && me.dice.iter().any(|d| d.at.is_some()) =>
                {
                    Some("serve")
                }
                "serve" if view.serving == Some(0) && me.denied > 0 && legal.len() > 1 => {
                    Some("denied")
                }
                "serve"
                    if view.serving == Some(0)
                        && view.turn >= 5
                        && me.dice.is_empty()
                        && me.thalers >= 6
                        && me.beer >= 5
                        && !me.recruited =>
                {
                    Some("spend")
                }
                "serve" if view.serving == Some(1) && view.turn >= 5 => Some("waiting"),
                "bonus" if view.turn == 5 && !legal.is_empty() => Some("bonus"),
                "bonus" if view.turn == 8 && !legal.is_empty() => Some("free"),
                "draw" if view.turn >= 4 && !legal.is_empty() => Some("draw"),
                _ => None,
            };
            if let Some(k) = want
                && !views.contains_key(k)
            {
                views.insert(k.into(), grab(&sim));
            }
            steps += 1;
            if !sim.step(&mut bots).expect("step") || steps > 20_000 {
                break;
            }
        }
        views.insert("finished".into(), grab(&sim));
        if need.iter().all(|k| views.contains_key(*k)) {
            found = Some(views);
            break;
        }
    }
    let mut views = found.expect("no seed reached every state");
    // four seats, planning late in a game: the most a table shows
    let mut bots: Vec<Box<dyn Bot<Taproom>>> = (0..4).map(|_| Box::new(Engine) as _).collect();
    let mut sim = Sim::<Taproom>::new(&Config::default(), 4, 3).expect("setup");
    while sim.step(&mut bots).expect("step") {
        let p = sim.peer(0);
        let v = p.game.public_view(&p.public);
        if v.turn >= 7 && v.phase == "plan" && v.players[0].dice.iter().any(|d| d.at.is_none()) {
            views.insert("four".into(), grab(&sim));
            break;
        }
    }
    assert!(views.contains_key("four"));
    let json = serde_json::to_string(&views).expect("json") + "\n";
    if std::env::var_os("DUMP_VIEWS").is_some() {
        std::fs::write(path, &json).expect("write");
    }
    let on_disk = std::fs::read_to_string(path).unwrap_or_default();
    assert!(
        on_disk == json,
        "taproom-views.json is stale: DUMP_VIEWS=1 cargo test -p game_taproom --test sim design_views"
    );
}
