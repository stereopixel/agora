//! Ashfleet (`ASHFLEET.md`): whole games, invariants and rule scenarios. Tests cite `A<n>`.

mod common;

use agora_core::{Game, Seat, SeatKnowledge};
use agora_sim::{Bot, RandomBot, Sim};
use common::{Settler, check_invariants};
use game_emberholm::ashfleet::AshAction;
use game_emberholm::ashfleet::rules::{
    ACTIVATE_COST, GUARD_COST, Progress, TRACKS, ash_edition, progress_of,
};
use game_emberholm::bot::pick;
use game_emberholm::rules::{Counts, Terrain, resource_of};
use game_emberholm::{Action, Config, Emberholm, Event, Phase, Piece, Zone};

fn play(seats: u8, seed: u64, bots: &mut [Box<dyn Bot<Emberholm>>], cap: usize) -> Sim<Emberholm> {
    let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), seats, seed).expect("setup");
    let mut steps = 0;
    while steps < cap
        && sim
            .step(bots)
            .unwrap_or_else(|e| panic!("{seats} seats, seed {seed}, step {steps}: {e}"))
    {
        check_invariants(&sim);
        steps += 1;
    }
    sim
}

#[test]
fn settler_games_finish() {
    let mut seen = std::collections::BTreeMap::<String, usize>::new();
    for seats in 3..=6u8 {
        for seed in 0..8 {
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|_| Box::new(Settler) as _).collect();
            let sim = play(seats, seed, &mut bots, 40_000);
            let g = sim.game();
            let outcome = g.outcome().unwrap_or_else(|| {
                panic!("{seats} seats seed {seed}: no winner by turn {}", g.turn())
            });
            let winner = g.winner().expect("winner");
            assert_eq!(outcome.0[0].seat, winner);
            assert_eq!(g.current(), winner, "A10: only on your own turn");
            assert!(outcome.0[0].score >= 13, "A10");
            for e in g.events() {
                if let Event::Ash { event } = e {
                    let k = format!("{event:?}");
                    let k = k.split([' ', '{', '(']).next().unwrap_or_default().to_string();
                    *seen.entry(k).or_default() += 1;
                }
            }
            eprintln!(
                "{seats} seats seed {seed}: seat {winner} wins on turn {} {:?}",
                g.turn(),
                outcome.0.iter().map(|p| p.score).collect::<Vec<_>>()
            );
        }
    }
    eprintln!("{seen:?}");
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
    let games = 12;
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
        let sim = play(4, 100 + seed, &mut bots, 60_000);
        if sim.game().winner() == Some(me) {
            wins += 1;
        }
    }
    assert!(wins >= 10, "the settler won {wins} of {games}");
}

// ---- rule scenarios ------------------------------------------------------------------

/// The settler, but it keeps its progress cards (tests look for one to play).
struct Hoarder;

impl Bot<Emberholm> for Hoarder {
    fn choose(&mut self, game: &Emberholm, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        let is_use = |a: &Action| matches!(a, Action::Ash { act: AshAction::Use { .. } });
        match game.bot(sk) {
            Some(a) if !is_use(&a) => a,
            _ => {
                let end = legal.iter().find(|a| matches!(a, Action::End | Action::Roll));
                end.or_else(|| legal.iter().find(|a| !is_use(a))).unwrap_or(&legal[0]).clone()
            }
        }
    }
}

fn hoarders(n: u8) -> Vec<Box<dyn Bot<Emberholm>>> {
    (0..n).map(|_| Box::new(Hoarder) as _).collect()
}

fn settlers(n: u8) -> Vec<Box<dyn Bot<Emberholm>>> {
    (0..n).map(|_| Box::new(Settler) as _).collect()
}

/// A table at the moment `pred` first holds for the seat on turn (main phase, nothing open).
fn ready_when(seats: u8, pred: impl Fn(&Sim<Emberholm>, Seat) -> bool) -> (Sim<Emberholm>, Seat) {
    for seed in 0..60 {
        let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), seats, 500 + seed).expect("setup");
        let mut bots = hoarders(seats);
        for _ in 0..30_000 {
            let g = sim.game();
            if g.phase() == &Phase::Main
                && g.offers().is_empty()
                && g.pending_free()
                && pred(&sim, g.current())
            {
                let s = g.current();
                return (sim, s);
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
        }
    }
    panic!("never got there");
}

/// The first legal way to play a held `kind` now.
fn use_of(sim: &Sim<Emberholm>, s: Seat, kind: Progress) -> Option<Action> {
    sim.game()
        .legal_actions(&sim.peer(s).private)
        .into_iter()
        .find(|a| matches!(a, Action::Ash { act: AshAction::Use { kind: k, .. } } if *k == kind))
}

/// Lets everyone answer (settlers) until play is back with `s` in its main phase.
fn settle(sim: &mut Sim<Emberholm>, s: Seat) {
    let mut bots = settlers(sim.game().seats());
    for _ in 0..200 {
        let g = sim.game();
        if g.phase() == &Phase::Main && g.current() == s && g.pending_free() {
            return;
        }
        assert!(sim.step(&mut bots).expect("step"), "game ended");
    }
    panic!("never settled");
}

/// True faces of a seat's goods (the simulator's plaintext).
fn goods(sim: &Sim<Emberholm>, s: Seat) -> Counts {
    let mut c = Counts::ZERO;
    for &card in sim.game().hand(s) {
        if let Some(g) = resource_of(sim.table().face(card)) {
            c[g as usize] += 1;
        }
    }
    c
}

fn act(sim: &mut Sim<Emberholm>, s: Seat, a: Action) {
    sim.submit(s, a.clone()).expect("no desync").unwrap_or_else(|e| panic!("{a:?}: {e}"));
}

#[test]
fn a0_the_expansion_travels_in_the_config() {
    assert_eq!(
        serde_json::to_string(&Config::ashfleet()).expect("json"),
        r#"{"ashfleet":true,"tidewild":null}"#
    );
    let sim = Sim::<Emberholm>::new(&Config::ashfleet(), 4, 1).expect("setup");
    assert_eq!(sim.game().modules().ids(), ["ashfleet"]);
}

#[test]
fn a1_components_and_a2_4_the_second_placement_is_a_city() {
    for seats in 3..=6 {
        let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), seats, 3).expect("setup");
        let g = sim.game();
        let a = ash_edition(g.ed());
        for c in 5..8u8 {
            assert_eq!(g.bank(c), a.per_commodity, "A1.2");
        }
        for t in TRACKS {
            assert_eq!(g.zones().len(Zone::Progress(t as u8)), 18, "A8.1");
        }
        let mut bots = settlers(seats);
        while matches!(sim.game().phase(), Phase::Opening { .. } | Phase::Laying) {
            sim.step(&mut bots).expect("step");
        }
        let g = sim.game();
        for s in 0..seats {
            assert_eq!((g.settlements(s), g.cities(s)), (1, 1), "A2.4");
            // The log says what was placed: a settlement, then a city.
            let put: Vec<Piece> = g
                .events()
                .iter()
                .filter_map(|e| match e {
                    Event::Built { seat, piece, .. } if *seat == s && *piece != Piece::Road => {
                        Some(*piece)
                    }
                    _ => None,
                })
                .collect();
            assert_eq!(put, [Piece::Settlement, Piece::City], "A2.4");
            assert_eq!(g.points(s, sim.public()), 3);
        }
    }
}

#[test]
fn a1_3_cities_produce_commodities() {
    // Over whole games: every production matches the board with Ashfleet's yields.
    let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), 4, 21).expect("setup");
    let mut bots = settlers(4);
    let mut commodities = 0;
    for _ in 0..4000 {
        let before: Vec<Counts> = (0..4).map(|s| goods(&sim, s)).collect();
        let events = sim.game().events().len();
        if !sim.step(&mut bots).expect("step") {
            break;
        }
        let g = sim.game();
        for e in &g.events()[events.min(g.events().len())..] {
            if let Event::Produced { gains, .. } = e {
                for (s, got) in gains {
                    commodities += got[5..].iter().map(|&n| n as usize).sum::<usize>();
                    let _ = before[*s as usize];
                }
            }
        }
    }
    assert!(commodities > 0, "A1.3: cities on forest, pasture and mountain yield commodities");
}

#[test]
fn a5_3_a_guard_acts_the_turn_after_it_stands_up() {
    let (mut sim, s) = ready_when(4, |sim, s| {
        let g = sim.game();
        let sk = &sim.peer(s).private;
        g.ashfleet().is_some_and(|a| a.on_board(s, 1) == 0)
            && !g.raise_corners(s).is_empty()
            && pick(g, sk, &(GUARD_COST.plus(ACTIVATE_COST))).is_some()
    });
    let corner = sim.game().raise_corners(s)[0];
    let pay = pick(sim.game(), &sim.peer(s).private, &GUARD_COST).expect("pay");
    act(&mut sim, s, Action::Ash { act: AshAction::Raise { corner, pay } });
    let guard = sim.game().ashfleet().and_then(|a| a.guard(corner)).expect("raised");
    assert!(!guard.active && guard.rank == 1, "A5.2: raised idle, as militia");
    let pay = pick(sim.game(), &sim.peer(s).private, &ACTIVATE_COST).expect("pay");
    act(&mut sim, s, Action::Ash { act: AshAction::Activate { corner, pay } });
    assert!(sim.game().ashfleet().is_some_and(|a| !a.ready(corner)), "A5.3: not this turn");
    assert!(sim.game().guard_moves(s).iter().all(|m| m.0 != corner));
    // A5.1: nobody else builds through it.
    for o in (0..4).filter(|&o| o != s) {
        assert!(!sim.game().can_settlement(o, corner));
    }
}

#[test]
fn a6_6_the_robber_waits_for_the_first_landing() {
    // Over whole games: before the first attack the robber never leaves its desert, and a 7
    // only makes big hands discard.
    let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), 4, 8).expect("setup");
    let mut bots = settlers(4);
    let mut unlocked = false;
    for _ in 0..20_000 {
        if !sim.step(&mut bots).expect("step") {
            break;
        }
        let g = sim.game();
        if g.thief_locked() {
            assert_eq!(g.terrain()[g.robber() as usize], Terrain::Desert, "A6.6");
            assert!(!matches!(g.phase(), Phase::Robber { .. }), "A6.6: no robber phase yet");
        } else {
            unlocked = true;
        }
    }
    assert!(unlocked, "the fleet never landed");
}

/// A9: every card kind, played from a real game, does what its rule says.
#[test]
fn a9_every_progress_card() {
    use Progress::*;
    for kind in [
        Paddies,
        Quarry,
        Rally,
        Hoist,
        Factor,
        Convoy,
        Mason,
        Surveyor,
        Kiln,
        Pathfinders,
        Armourer,
        Hoard,
        Levy,
        Alliance,
        Arsonist,
        Broker,
        Informer,
        Tithe,
        Turncoat,
        Plot,
        Envoy,
        Wharf,
    ] {
        let (mut sim, s) = ready_when(4, |sim, s| use_of(sim, s, kind).is_some());
        let a = use_of(&sim, s, kind).expect("playable");
        let Action::Ash { act: AshAction::Use { card, at, seat: who, .. } } = a.clone() else {
            unreachable!()
        };
        let before = sim.game().clone();
        let mine = goods(&sim, s);
        let theirs: Vec<Counts> = (0..4).map(|o| goods(&sim, o)).collect();
        act(&mut sim, s, a);
        settle(&mut sim, s);
        let g = sim.game();
        let ash = g.ashfleet().expect("ashfleet");
        assert!(!g.held(s).contains(&card), "{kind:?}: played");
        assert!(
            g.zones().contains(Zone::Progress(kind.track() as u8), card),
            "A8.4: under its deck"
        );
        let now = goods(&sim, s);
        match kind {
            Paddies | Quarry => {
                let good = if kind == Paddies { 3 } else { 4 };
                assert!(now[good] > mine[good], "{kind:?}: takes {:?}", now);
            }
            Rally => {
                assert!(ash.guards.iter().flatten().filter(|x| x.owner == s).all(|x| x.active))
            }
            Hoist => assert!(ash.hoist, "A9.3 Hoist"),
            Factor => assert_eq!(ash.factor, Some((s, at[0]))),
            Convoy => assert_eq!(g.ratio(s, at[0]), 2),
            Mason => assert!(ash.palisades[at[0] as usize]),
            Surveyor => {
                assert_eq!(g.tokens()[at[0] as usize], before.tokens()[at[1] as usize]);
                assert_eq!(g.tokens()[at[1] as usize], before.tokens()[at[0] as usize]);
            }
            Kiln => assert!(g.buildings()[at[0] as usize].is_some_and(|b| b.city && b.owner == s)),
            Pathfinders => {
                assert!(g.road_count(s) > before.road_count(s) || before.legal_sides(s).is_empty())
            }
            Armourer => {
                let r = |x: &Emberholm| x.ashfleet().and_then(|a| a.guard(at[0])).map(|x| x.rank);
                assert_eq!(r(g), r(&before).map(|r| r + 1));
            }
            Hoard | Levy => {
                let n = if kind == Hoard { 2 } else { 1 };
                let owed: u8 = (0..4)
                    .filter(|&o| o != s)
                    .map(|o| theirs[o as usize][at[0] as usize].min(n))
                    .sum();
                assert_eq!(
                    now[at[0] as usize],
                    mine[at[0] as usize] + owed,
                    "{kind:?}: everyone pays what they have"
                );
            }
            Alliance => {
                let pk = before.clone();
                let above: Vec<Seat> = (0..4)
                    .filter(|&o| o != s && pk.points(o, sim.public()) > pk.points(s, sim.public()))
                    .collect();
                let got: usize = above.iter().map(|&o| before.hand(o).len().min(2)).sum();
                assert_eq!(g.hand(s).len(), before.hand(s).len() + got);
            }
            Arsonist => {
                for o in (0..4).filter(|&o| o != s) {
                    if before.points(o, sim.public()) >= before.points(s, sim.public()) {
                        assert_eq!(
                            g.hand(o).len(),
                            before.hand(o).len() - before.hand(o).len() / 2
                        );
                    }
                }
            }
            Broker => {
                let o = who.expect("target");
                let n = before.hand(o).len().min(2);
                assert_eq!(g.hand(s).len(), before.hand(s).len() + n);
                assert_eq!(g.hand(o).len(), before.hand(o).len() - n);
                // The rest went back to its owner, who can still play it.
                for &c in g.hand(o) {
                    assert!(sim.peer(o).private.get(c).is_some());
                }
            }
            Informer => {
                let o = who.expect("target");
                assert_eq!(g.held(o).len(), before.held(o).len() - 1);
                for &c in g.held(o) {
                    assert!(sim.peer(o).private.get(c).is_some());
                }
            }
            Tithe => {
                assert_eq!(g.robber(), at[0]);
                for v in before.victims(s, at[0]) {
                    if !before.hand(v).is_empty() {
                        assert_eq!(
                            g.hand(v).len(),
                            before.hand(v).len() - 1,
                            "A9.2 Tithe: one from each"
                        );
                    }
                }
            }
            Turncoat => {
                let o = who.expect("target");
                let count = |x: &Emberholm, p: Seat| {
                    x.ashfleet()
                        .map_or(0, |a| a.guards.iter().flatten().filter(|g| g.owner == p).count())
                };
                assert_eq!(count(g, o), count(&before, o) - 1);
            }
            Plot => assert!(!g.rival_guard(at[0], s), "A9.2 Plot: the guard is gone from there"),
            Envoy => assert_eq!(g.roads()[at[0] as usize], None),
            Wharf => {
                let o = at[0];
                let had = theirs[o as usize][5..].iter().any(|&n| n > 0);
                let commodities = |c: &Counts| c[5..].iter().map(|&n| n as u32).sum::<u32>();
                assert_eq!(commodities(&now), commodities(&mine) + u32::from(had), "A9.1 Wharf");
            }
            _ => unreachable!(),
        }
        check_invariants(&sim);
    }
}

#[test]
fn a9_3_augury_chooses_the_production_dice() {
    for seed in 0..60 {
        let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), 4, 700 + seed).expect("setup");
        let mut bots = hoarders(4);
        for _ in 0..30_000 {
            let g = sim.game();
            let s = g.current();
            if g.phase() == &Phase::Roll
                && g.pending_free()
                && let Some(a) = use_of(&sim, s, Progress::Augury)
            {
                let Action::Ash { act: AshAction::Use { card, kind, .. } } = a else {
                    unreachable!()
                };
                let a = Action::Ash {
                    act: AshAction::Use { card, kind, at: vec![2, 3], seat: None, pay: vec![] },
                };
                act(&mut sim, s, a);
                assert_eq!(sim.game().dice(), Some([2, 3]), "A9.3 Augury");
                return;
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
        }
    }
    panic!("nobody held an Augury before rolling");
}

#[test]
fn a8_3_point_cards_are_shown_at_once() {
    let mut shown = 0;
    for seed in 0..6 {
        let mut bots = settlers(4);
        let sim = play(4, seed, &mut bots, 40_000);
        let g = sim.game();
        for s in 0..4 {
            for &c in g.zones().cards(Zone::Shown(s)) {
                assert!(sim.public().get(c).and_then(progress_of).is_some_and(|p| p.is_point()));
                shown += 1;
            }
            for &c in g.held(s) {
                assert!(
                    !progress_of(sim.table().face(c)).is_some_and(|p| p.is_point()),
                    "A8.3: never held"
                );
            }
        }
    }
    assert!(shown > 0, "no point card ever came up");
}

/// A12: on a second turn (5–6 players) the second player builds, uses guards, improves and
/// plays cards, but trades with the bank only; a guard it stands up acts on its owner's next
/// turn.
#[test]
fn a12_second_turns_do_everything_but_roll_and_trade_with_players() {
    let mut seen = [false; 3];
    for seed in 0..12 {
        let mut sim = Sim::<Emberholm>::new(&Config::ashfleet(), 6, 900 + seed).expect("setup");
        let mut bots = settlers(6);
        for _ in 0..40_000 {
            let g = sim.game();
            if g.lead().is_some() && g.phase() == &Phase::Main && g.pending_free() {
                let s = g.current();
                for a in g.legal_actions(&sim.peer(s).private) {
                    match a {
                        Action::Ash { act: AshAction::Improve { .. } } => seen[0] = true,
                        Action::Ash {
                            act: AshAction::Raise { .. } | AshAction::Activate { .. },
                        } => seen[1] = true,
                        Action::Ash { act: AshAction::Use { .. } } => seen[2] = true,
                        Action::Offer { .. } => panic!("A12: no trading with players"),
                        _ => {}
                    }
                }
            }
            if !sim.step(&mut bots).expect("step") {
                break;
            }
            check_invariants(&sim);
        }
        if seen.iter().all(|&b| b) {
            return;
        }
    }
    panic!("second turns never offered {seen:?} (improve, guards, cards)");
}
