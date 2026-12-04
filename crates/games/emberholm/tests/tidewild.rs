//! Tidewild (`TIDEWILD.md`): whole games of every scenario at every size, invariants, and rule
//! scenarios. Tests cite `T<n>`.

mod common;

use agora_core::{Game, Seat};
use agora_sim::{Bot, RandomBot, Sim};
use common::{Settler, check_invariants};
use game_emberholm::rules::{Building, Terrain, longest_route};
use game_emberholm::tidewild::goals::Goal;
use game_emberholm::tidewild::scenarios::{SCENARIOS, Scenario};
use game_emberholm::tidewild::{TideAction, TideEvent};
use game_emberholm::{Action, Config, Emberholm, Event, Phase};

fn play(
    s: Scenario,
    seats: u8,
    seed: u64,
    bots: &mut [Box<dyn Bot<Emberholm>>],
    cap: usize,
) -> Sim<Emberholm> {
    let mut sim = Sim::<Emberholm>::new(&Config::tidewild(s), seats, seed).expect("setup");
    let mut steps = 0;
    while steps < cap
        && sim
            .step(bots)
            .unwrap_or_else(|e| panic!("{s:?}, {seats} seats, seed {seed}, step {steps}: {e}"))
    {
        check_invariants(&sim);
        steps += 1;
    }
    sim
}

fn settlers(n: u8) -> Vec<Box<dyn Bot<Emberholm>>> {
    (0..n).map(|_| Box::new(Settler) as _).collect()
}

#[test]
fn every_scenario_plays_to_a_winner_at_every_size() {
    for s in SCENARIOS {
        for seats in 3..=6 {
            let seed = 10 + seats as u64;
            let sim = play(s, seats, seed, &mut settlers(seats), 80_000);
            let g = sim.game();
            assert!(
                matches!(g.phase(), Phase::Over),
                "{s:?}, {seats} seats: no winner (turn {})",
                g.turn()
            );
            let w = g.winner().expect("winner");
            assert!(g.points(w, sim.public()) >= g.rules().win_points, "T9.1");
        }
    }
}

#[test]
fn random_players_keep_every_rule() {
    for s in SCENARIOS {
        for (seats, seed) in [(3u8, 1u64), (4, 2), (6, 3)] {
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|i| Box::new(RandomBot::new(seed * 10 + i as u64)) as _).collect();
            play(s, seats, seed, &mut bots, 2_500);
        }
    }
}

#[test]
fn t3_t4_t6_t8_happen_in_play() {
    let (mut ships, mut moved, mut picked, mut landfall, mut revealed, mut corsair) =
        (false, false, false, false, false, false);
    for s in SCENARIOS {
        for seed in 0..4 {
            let sim = play(s, 4, 100 + seed, &mut settlers(4), 80_000);
            for e in sim.game().events() {
                let Event::Tide { event } = e else { continue };
                match event {
                    TideEvent::Ship { .. } => ships = true,
                    TideEvent::Moved { .. } => moved = true,
                    TideEvent::Picked { .. } => picked = true,
                    TideEvent::Landfall { .. } => landfall = true,
                    TideEvent::Revealed { .. } => revealed = true,
                    TideEvent::Corsair { .. } => corsair = true,
                    _ => {}
                }
            }
        }
    }
    assert!(ships && picked && landfall && revealed, "{ships} {picked} {landfall} {revealed}");
    // The bot doesn't move ships or the corsair; random players do (below).
    let _ = (moved, corsair);
}

#[test]
fn t3_6_and_t5_random_players_move_ships_and_the_corsair() {
    let (mut moved, mut corsair) = (false, false);
    for seed in 0..6 {
        let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
            (0..4).map(|i| Box::new(RandomBot::new(seed * 10 + i)) as _).collect();
        let sim = play(Scenario::Archipelago, 4, seed, &mut bots, 4_000);
        for e in sim.game().events() {
            match e {
                Event::Tide { event: TideEvent::Moved { .. } } => moved = true,
                Event::Tide { event: TideEvent::Corsair { .. } } => corsair = true,
                _ => {}
            }
        }
    }
    assert!(moved && corsair, "moved {moved}, corsair {corsair}");
}

/// Plays settlers through the opening.
fn opened(s: Scenario, seats: u8, seed: u64) -> Sim<Emberholm> {
    let mut sim = Sim::<Emberholm>::new(&Config::tidewild(s), seats, seed).expect("setup");
    let mut bots = settlers(seats);
    while matches!(sim.game().phase(), Phase::Laying | Phase::Opening { .. } | Phase::Tide(_))
        || !sim.game().pending_free()
    {
        sim.step(&mut bots).expect("step");
    }
    sim
}

#[test]
fn t2_2_openings_only_beside_the_opening_hexes() {
    for s in SCENARIOS {
        let sim = opened(s, 4, 5);
        let g = sim.game();
        let b = s.board(g.ed());
        for (c, building) in g.buildings().iter().enumerate() {
            if building.is_some() {
                let ok = g.map().corners[c].hexes.iter().any(|&h| b.cells[h as usize].opening);
                assert!(ok, "{s:?}: opening settlement on corner {c}");
            }
        }
    }
}

#[test]
fn t3_2_to_t3_5_where_ships_go() {
    let sim = opened(Scenario::NewShores, 4, 7);
    let g = sim.game();
    let t = g.tidewild().expect("tide");
    for seat in 0..4 {
        for side in g.legal_ship_sides(seat) {
            assert!(g.sea_side(side), "T3.2");
            assert!(!g.map().hexes[t.corsair as usize].sides.contains(&side), "T3.5");
            let sd = &g.map().sides[side as usize];
            let touches = [sd.a, sd.b].iter().any(|&c| {
                g.buildings()[c as usize].is_some_and(|b| b.owner == seat)
                    || g.map().corners[c as usize]
                        .sides
                        .iter()
                        .any(|&o| t.ships[o as usize] == Some(seat))
            });
            assert!(touches, "T3.3: a ship touches your building or ship");
        }
        // T3.2: roads never go out to sea.
        for side in g.legal_sides(seat) {
            let land = g.map().sides[side as usize]
                .hexes
                .iter()
                .any(|&h| g.terrain()[h as usize].is_land());
            assert!(land, "T3.2: road on side {side} has land beside it");
            assert!(!g.map().hexes[t.corsair as usize].sides.contains(&side), "T3.5");
        }
    }
}

#[test]
fn t3_5_no_opening_ship_beside_the_corsair() {
    let mut tried = 0;
    for s in SCENARIOS {
        for seats in [3, 4, 5] {
            let Ok(mut sim) = Sim::<Emberholm>::new(&Config::tidewild(s), seats, 11) else {
                continue;
            };
            let mut bots = settlers(seats);
            while matches!(sim.game().phase(), Phase::Laying | Phase::Opening { .. }) {
                let g = sim.game();
                if let Phase::Opening { step } = g.phase() {
                    let seat = g.opening_seat(*step);
                    let corsair = &g.map().hexes[g.tidewild().expect("tide").corsair as usize];
                    for c in g.legal_settlements(seat) {
                        for &side in &g.map().corners[c as usize].sides {
                            if g.sea_side(side) && corsair.sides.contains(&side) {
                                tried += 1;
                                let a =
                                    Action::Tide { act: TideAction::Settle { corner: c, side } };
                                assert!(!g.legal_actions(&sim.peer(seat).private).contains(&a));
                                assert!(g.reveals(seat, &a, sim.public()).is_err(), "T3.5");
                            }
                        }
                    }
                }
                sim.step(&mut bots).expect("step");
            }
        }
    }
    assert!(tried > 0, "no opening ever touched the corsair");
}

#[test]
fn t3_6_only_the_open_end_moves_once_a_turn() {
    // Find a turn where a player holds a line of ships, and check what may move.
    let mut bots = settlers(4);
    let mut sim =
        Sim::<Emberholm>::new(&Config::tidewild(Scenario::NewShores), 4, 3).expect("setup");
    let mut checked = 0;
    while sim.step(&mut bots).expect("step") && checked < 20 {
        let g = sim.game();
        let seat = g.current();
        if g.phase() != &Phase::Main || !g.pending_free() {
            continue;
        }
        let moves = g.ship_moves(seat);
        let t = g.tidewild().expect("tide");
        for &(from, to) in &moves {
            assert!(!t.fresh.contains(&from), "T3.6: not a ship built this turn");
            assert!(g.movable(seat, from) && from != to);
            // T3.6: one end holds nothing else of the owner's: no building, road or ship.
            let sd = &g.map().sides[from as usize];
            let bare = [sd.a, sd.b].iter().any(|&c| {
                g.buildings()[c as usize].is_none_or(|b| b.owner != seat)
                    && !g.map().corners[c as usize]
                        .sides
                        .iter()
                        .any(|&o| o != from && g.route_of(o) == Some(seat))
            });
            assert!(bare, "T3.6: ship {from} is the loose end of a line");
            checked += 1;
        }
        if t.moved {
            assert!(moves.is_empty(), "T3.6: once a turn");
        }
    }
    assert!(checked > 0, "no ship could ever move");
}

#[test]
fn t3_6_a_move_lands_where_a_ship_could_be_built() {
    let mut bots = settlers(4);
    let mut sim =
        Sim::<Emberholm>::new(&Config::tidewild(Scenario::Archipelago), 4, 4).expect("setup");
    while sim.step(&mut bots).expect("step") {
        let g = sim.game();
        let seat = g.current();
        if g.phase() != &Phase::Main || !g.pending_free() || seat != 0 {
            continue;
        }
        let Some(&(from, to)) = g.ship_moves(seat).first() else { continue };
        sim.submit(seat, Action::Tide { act: TideAction::Move { from, to } })
            .expect("no desync")
            .expect("legal move");
        let g = sim.game();
        let t = g.tidewild().expect("tide");
        assert_eq!((t.ships[from as usize], t.ships[to as usize]), (None, Some(seat)));
        let again = sim.submit(seat, Action::Tide { act: TideAction::Move { from: to, to: from } });
        assert!(again.expect("no desync").is_err(), "T3.6: once a turn");
        return;
    }
    panic!("seat 0 never had a ship to move");
}

#[test]
fn t7_1_a_route_changes_kind_only_at_your_own_building() {
    let b = Scenario::NewShores.board(&game_emberholm::rules::STANDARD);
    let m = &b.map;
    // A coastal corner of the home island and two sides from it: one along the coast (a road),
    // one out to sea (a ship).
    let sea = |h: u8| b.cells[h as usize].fixed == Some(Terrain::Sea);
    let corner = (0..m.corners.len() as u8)
        .find(|&c| {
            let cs = &m.corners[c as usize];
            cs.sides.len() == 3
                && cs.sides.iter().any(|&s| m.sides[s as usize].hexes.iter().all(|&h| sea(h)))
                && cs.sides.iter().any(|&s| m.sides[s as usize].hexes.iter().any(|&h| !sea(h)))
        })
        .expect("a coastal corner");
    let sides = &m.corners[corner as usize].sides;
    let ship =
        *sides.iter().find(|&&s| m.sides[s as usize].hexes.iter().all(|&h| sea(h))).expect("sea");
    let road =
        *sides.iter().find(|&&s| m.sides[s as usize].hexes.iter().any(|&h| !sea(h))).expect("land");
    let mut roads: Vec<Option<Seat>> = vec![None; m.sides.len()];
    let mut ships: Vec<Option<Seat>> = vec![None; m.sides.len()];
    roads[road as usize] = Some(0);
    ships[ship as usize] = Some(0);
    let none = |_: u8| false;
    let mut buildings: Vec<Option<Building>> = vec![None; m.corners.len()];
    let home = |c: u8| buildings[c as usize].is_some_and(|b: Building| b.owner == 0);
    assert_eq!(longest_route(m, &roads, Some(&ships), &none, &home, 0), 1, "T7.1: no join");
    buildings[corner as usize] = Some(Building { owner: 0, city: false });
    let home = |c: u8| buildings[c as usize].is_some_and(|b: Building| b.owner == 0);
    assert_eq!(longest_route(m, &roads, Some(&ships), &none, &home, 0), 2, "T7.1: joined");
}

#[test]
fn t12_mist_reveals_what_the_pool_holds() {
    let sim = play(Scenario::Fogbound, 4, 21, &mut settlers(4), 80_000);
    let g = sim.game();
    let t = g.tidewild().expect("tide");
    let spec = Scenario::Fogbound.spec(g.ed());
    let start: usize = spec.mist.iter().map(|m| m.1).sum();
    assert!(t.mist.len() < start, "T8.1: something was revealed");
    // T8.2: every revealed land hex has a token; sea none.
    let b = Scenario::Fogbound.board(g.ed());
    for (h, c) in b.cells.iter().enumerate() {
        if c.fixed == Some(Terrain::Mist) && g.terrain()[h] != Terrain::Mist {
            assert_eq!(g.terrain()[h].numbered(), g.tokens()[h].is_some(), "T8.2: hex {h}");
        }
    }
}

#[test]
fn t9_1_each_scenario_sets_its_points() {
    for s in SCENARIOS {
        assert_eq!(Config::tidewild(s).rules().win_points, s.rules().win_points);
    }
    assert_eq!(Config::tidewild(Scenario::NewShores).rules().win_points, 14);
}

const GOALS: [Scenario; 4] =
    [Scenario::Weavers, Scenario::LostKin, Scenario::GreatWorks, Scenario::WolfKeeps];

/// T14–T17 in play: every goal pays out somewhere in a few games, and a keep falls.
/// `check_invariants` checks each step that what the spots hold and what was gained add up.
#[test]
fn t14_to_t17_goals_happen_in_play() {
    for s in GOALS {
        let goal = s.rules().goal.expect("a goal");
        let mut paid = false;
        for seed in 0..4 {
            let sim = play(s, 4, 400 + seed, &mut settlers(4), 80_000);
            let k = sim.game().tidewild().and_then(|t| t.goal.clone()).expect("goal state");
            paid |= match goal {
                Goal::Keeps => k.left.contains(&0),
                _ => k.tally.iter().any(|&n| n > 0),
            };
        }
        assert!(paid, "{s:?}: the goal paid out (T14 cloth, T15 kin, T16 stages, T17 keeps)");
    }
}

#[test]
fn t14_to_t17_points() {
    use game_emberholm::tidewild::goals::GoalState;
    let with = |goal, n| {
        let mut k = GoalState::new(goal, vec![0], 3);
        k.tally[1] = n;
        k.points(1)
    };
    assert_eq!((with(Goal::Weavers, 5), with(Goal::Weavers, 6)), (2, 3), "T14: 2 cloth a point");
    assert_eq!(with(Goal::Kin, 3), 3, "T15");
    assert_eq!((with(Goal::Works, 4), with(Goal::Works, 5)), (4, 7), "T16: +2 for the fifth");
    assert_eq!(with(Goal::Keeps, 2), 4, "T17: 2 a keep");
}

/// T17: one raid a turn, from a ship beside a standing keep.
#[test]
fn t17_one_raid_a_turn() {
    let mut raids_seen = 0;
    for seed in 0..4 {
        let mut sim = Sim::<Emberholm>::new(&Config::tidewild(Scenario::WolfKeeps), 4, 500 + seed)
            .expect("setup");
        let mut bots = settlers(4);
        let (mut turn, mut this_turn) = (0, 0);
        let mut before = vec![];
        while sim.step(&mut bots).expect("step") {
            let g = sim.game();
            if g.turn() != turn {
                (turn, this_turn) = (g.turn(), 0);
            }
            // A wall fell this step (the event log only keeps the latest events).
            let k = g.tidewild().and_then(|t| t.goal.as_ref()).expect("keeps");
            let fell = (0..before.len()).find(|&i| k.left[i] < before[i]);
            before = k.left.clone();
            let Some(i) = fell else { continue };
            this_turn += 1;
            raids_seen += 1;
            assert_eq!(this_turn, 1, "T17: once a turn");
            assert!(k.raided && g.raids(g.current()).is_empty(), "T17: no second raid");
            let ships = &g.tidewild().expect("tide").ships;
            let beside = g.map().hexes[k.spots[i] as usize]
                .sides
                .iter()
                .any(|&s| ships[s as usize] == Some(g.current()));
            assert!(beside, "T17: a ship beside the keep");
        }
    }
    assert!(raids_seen > 0);
}

/// T16: a stage is paid for in full.
#[test]
fn t16_a_stage_is_paid_for() {
    for seed in 0..8 {
        let mut sim = Sim::<Emberholm>::new(&Config::tidewild(Scenario::GreatWorks), 4, 600 + seed)
            .expect("setup");
        let mut bots = settlers(4);
        while sim.step(&mut bots).expect("step") {
            let g = sim.game();
            let seat = g.current();
            if g.phase() != &Phase::Main || !g.pending_free() || !g.can_work(seat) {
                continue;
            }
            let free = sim.submit(seat, Action::Tide { act: TideAction::Work { pay: vec![] } });
            assert!(free.expect("no desync").is_err(), "T16: a stage costs 1 brick, grain, ore");
            return;
        }
    }
    panic!("no one could ever build a stage");
}

/// T17 / TA1: Wolf Keeps can't be played with Ashfleet.
#[test]
fn t17_wolf_keeps_is_not_played_with_ashfleet() {
    assert!(!Scenario::WolfKeeps.rules().ashfleet_ok);
    let cfg = Config { ashfleet: true, tidewild: Some(Scenario::WolfKeeps) };
    assert!(Sim::<Emberholm>::new(&cfg, 4, 1).is_err());
    for s in SCENARIOS.into_iter().filter(|s| s.rules().ashfleet_ok) {
        assert!(Sim::<Emberholm>::new(&Config { ashfleet: true, tidewild: Some(s) }, 4, 1).is_ok());
    }
}

#[test]
fn t8_1_a_route_reaching_any_corner_of_the_mist_reveals_it() {
    for seed in [21, 22] {
        let mut sim =
            Sim::<Emberholm>::new(&Config::tidewild(Scenario::Fogbound), 4, seed).expect("setup");
        let mut bots = settlers(4);
        while sim.step(&mut bots).expect("step") {
            let g = sim.game();
            if !g.pending_free() || g.tidewild().expect("tide").mist.is_empty() {
                continue;
            }
            let m = g.map();
            for h in (0..m.hexes.len()).filter(|&h| g.terrain()[h] == Terrain::Mist) {
                let reached = m.hexes[h]
                    .corners
                    .iter()
                    .any(|&c| m.corners[c as usize].sides.iter().any(|&x| g.route_of(x).is_some()));
                assert!(!reached, "T8.1: seed {seed}: mist hex {h} is reached but hidden");
            }
        }
    }
}

#[test]
fn t4_3_a_vein_beside_the_second_opening_settlement_gives_a_pick() {
    use game_emberholm::tidewild::TidePhase;
    let mut seen = 0;
    for s in SCENARIOS {
        for seed in 0..30 {
            let mut sim =
                Sim::<Emberholm>::new(&Config::tidewild(s), 4, 900 + seed).expect("setup");
            let mut bots = settlers(4);
            while !matches!(sim.game().phase(), Phase::Roll) {
                let before: Vec<_> = sim.game().buildings().to_vec();
                let mist = sim.game().tidewild().expect("tide").mist.len();
                assert!(sim.step(&mut bots).expect("step"), "the opening ends");
                let g = sim.game();
                // A reveal's own pick (T8.2) isn't the opening's.
                if g.tidewild().expect("tide").mist.len() != mist || !g.pending_free() {
                    continue;
                }
                let Some(c) =
                    (0..before.len()).find(|&c| before[c].is_none() && g.buildings()[c].is_some())
                else {
                    continue;
                };
                let seat = g.buildings()[c].expect("built").owner;
                let mine = g.buildings().iter().flatten().filter(|b| b.owner == seat).count();
                let veins = g.map().corners[c]
                    .hexes
                    .iter()
                    .filter(|&&h| g.terrain()[h as usize] == Terrain::Vein)
                    .count() as u8;
                let owed = match g.phase() {
                    Phase::Tide(TidePhase::Pick { owed, .. }) => owed[seat as usize],
                    _ => 0,
                };
                let want = if mine == 2 { veins } else { 0 };
                assert_eq!(owed, want, "T4.3: {s:?} seed {seed} seat {seat} corner {c}");
                seen += usize::from(want > 0);
            }
        }
    }
    assert!(seen > 0, "T4.3: no second opening settlement ever stood by a vein");
}
