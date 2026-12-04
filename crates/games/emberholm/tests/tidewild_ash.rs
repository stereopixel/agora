//! Tidewild with Ashfleet (`TIDEWILD.md` TA1–TA7): both rule sets in one game. Whole games of
//! every scenario at every size, random players, and the rulings. Tests cite `TA<n>`.

mod common;

use agora_core::{Game, Seat};
use agora_sim::{Bot, RandomBot, Sim};
use common::{Settler, ash_scenarios, check_invariants, combos};
use game_emberholm::ashfleet::rules::Progress;
use game_emberholm::ashfleet::{AshAction, AshEvent};
use game_emberholm::modules::BASE;
use game_emberholm::rules::Terrain;
use game_emberholm::tidewild::TideEvent;
use game_emberholm::tidewild::scenarios::Scenario;
use game_emberholm::{Action, Config, Emberholm, Event, Phase};

fn both(s: Scenario) -> Config {
    Config { ashfleet: true, tidewild: Some(s) }
}

fn play(
    s: Scenario,
    seats: u8,
    seed: u64,
    bots: &mut [Box<dyn Bot<Emberholm>>],
    cap: usize,
) -> Sim<Emberholm> {
    let mut sim = Sim::<Emberholm>::new(&both(s), seats, seed).expect("setup");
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
fn every_scenario_with_ashfleet_plays_to_a_winner_at_every_size() {
    for s in ash_scenarios() {
        for seats in 3..=6 {
            let seed = 20 + seats as u64;
            let sim = play(s, seats, seed, &mut settlers(seats), 120_000);
            let g = sim.game();
            assert!(
                matches!(g.phase(), Phase::Over),
                "{s:?}, {seats} seats: no winner (turn {})",
                g.turn()
            );
            let w = g.winner().expect("winner");
            assert!(g.points(w, sim.public()) >= s.rules().win_with_ashfleet, "TA1");
        }
    }
}

#[test]
fn random_players_keep_both_rule_sets() {
    for s in ash_scenarios() {
        for (seats, seed) in [(3u8, 4u64), (4, 5), (6, 6)] {
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..seats).map(|i| Box::new(RandomBot::new(seed * 10 + i as u64)) as _).collect();
            play(s, seats, seed, &mut bots, 2_500);
        }
    }
}

/// TA1, and each number has one owner: Ashfleet keeps its dice, decks and opening city,
/// Tidewild's scenario sets the points, and the draws cover both.
#[test]
fn ta1_the_numbers_of_both() {
    for s in ash_scenarios() {
        let r = both(s).rules();
        let (ash, tide) = (Config::ashfleet().rules(), Config::tidewild(s).rules());
        assert_eq!(r.win_points, s.rules().win_with_ashfleet, "TA1");
        assert!(r.win_points > ash.win_points.max(tide.win_points), "TA1: a longer game");
        assert_eq!((r.dice, r.dev_deck, r.opening_city), (ash.dice, ash.dev_deck, true));
        assert!(r.random_draws > ash.random_draws.max(tide.random_draws));
    }
    // Every valid set composes, and only the modules on change anything.
    for cfg in combos() {
        let r = cfg.rules();
        if !cfg.ashfleet {
            assert_eq!((r.dice, r.dev_deck, r.opening_city), (BASE.dice, true, false));
        }
        if cfg.tidewild.is_none() && !cfg.ashfleet {
            assert_eq!(r, BASE);
        }
    }
}

/// TA2, TA3, TA7 in play: veins pay resource picks inside Ashfleet's roll, guards go where
/// ships reach, and the fleet lands.
#[test]
fn ta2_ta3_ta7_happen_in_play() {
    let (mut picked, mut guard_by_ship, mut attacked) = (false, false, false);
    for s in ash_scenarios() {
        for seed in 0..3 {
            let mut sim = Sim::<Emberholm>::new(&both(s), 4, 200 + seed).expect("setup");
            let mut bots = settlers(4);
            while sim.step(&mut bots).expect("step") {
                check_invariants(&sim);
                let g = sim.game();
                // TA3: a corner beside land joined to a seat's ship but none of its roads.
                if !guard_by_ship && g.current() == 0 && matches!(g.phase(), Phase::Main) {
                    let m = g.map();
                    guard_by_ship = g.raise_corners(0).iter().any(|&c| {
                        let sides = &m.corners[c as usize].sides;
                        !sides.iter().any(|&x| g.roads()[x as usize] == Some(0 as Seat))
                    });
                }
            }
            for e in sim.game().events() {
                match e {
                    Event::Tide { event: TideEvent::Picked { .. } } => picked = true,
                    Event::Ash { event: AshEvent::Attack { .. } } => attacked = true,
                    _ => {}
                }
            }
        }
    }
    assert!(picked, "TA2: veins paid picks");
    assert!(guard_by_ship, "TA3: a guard could go where only a ship reaches");
    assert!(attacked, "TA7: the fleet landed");
}

/// TA6: the second opening placement is a city, whether its route is a road or a ship.
#[test]
fn ta6_an_opening_city_may_set_out_by_ship() {
    let mut by_ship = false;
    for s in ash_scenarios() {
        for seed in 0..8 {
            let mut sim = Sim::<Emberholm>::new(&both(s), 4, 300 + seed).expect("setup");
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..4).map(|i| Box::new(RandomBot::new(seed * 10 + i)) as _).collect();
            while !matches!(sim.game().phase(), Phase::Roll) {
                assert!(sim.step(&mut bots).expect("step"), "the opening ends");
                check_invariants(&sim);
            }
            let g = sim.game();
            for seat in 0..4 {
                assert_eq!((g.settlements(seat), g.cities(seat)), (1, 1), "TA6: {s:?} seat {seat}");
            }
            by_ship |= g.tidewild().expect("tidewild").ships.iter().any(Option::is_some);
        }
    }
    assert!(by_ship, "TA6: an opening set out by ship");
}

/// TA4: until the fleet lands, a 7 moves neither the robber nor the corsair.
#[test]
fn ta4_both_thieves_wait_for_the_fleet() {
    for s in ash_scenarios() {
        let mut sim = Sim::<Emberholm>::new(&both(s), 4, 7).expect("setup");
        let mut bots = settlers(4);
        while sim.step(&mut bots).expect("step") {
            let g = sim.game();
            let landed = g.ashfleet().expect("ashfleet").attacks > 0;
            if !landed {
                assert!(!matches!(g.phase(), Phase::Robber { .. }), "TA4: {s:?}");
                assert!(
                    !g.events()
                        .iter()
                        .any(|e| matches!(e, Event::Tide { event: TideEvent::Corsair { .. } })),
                    "TA4: the corsair moved before the fleet landed"
                );
            } else {
                break;
            }
        }
    }
}

/// A table, the seat on turn (main phase, nothing open) and a legal action `pick` chose there.
fn find_play(
    pick: impl Fn(&Emberholm, Seat, &[Action]) -> Option<Action>,
) -> (Sim<Emberholm>, Seat, Action) {
    for s in ash_scenarios() {
        for seed in 0..12u64 {
            let mut sim = Sim::<Emberholm>::new(&both(s), 4, 400 + seed).expect("setup");
            let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
                (0..4).map(|i| Box::new(RandomBot::new(seed * 10 + i)) as _).collect();
            for _ in 0..6_000 {
                let g = sim.game();
                let seat = g.current();
                if g.phase() == &Phase::Main && g.pending_free() && g.offers().is_empty() {
                    let legal = g.legal_actions(&sim.peer(seat).private);
                    if let Some(a) = pick(g, seat, &legal) {
                        return (sim, seat, a);
                    }
                }
                if !sim.step(&mut bots).expect("step") {
                    break;
                }
            }
        }
    }
    panic!("never found such a play");
}

/// Lets everyone answer until play is back with `s` in its main phase.
fn settle(sim: &mut Sim<Emberholm>, s: Seat) {
    let mut bots = settlers(4);
    for _ in 0..200 {
        let g = sim.game();
        if g.phase() == &Phase::Main && g.current() == s && g.pending_free() {
            return;
        }
        assert!(sim.step(&mut bots).expect("step"), "game ended");
    }
    panic!("never settled");
}

fn act(sim: &mut Sim<Emberholm>, s: Seat, a: &Action) {
    sim.submit(s, a.clone()).expect("no desync").unwrap_or_else(|e| panic!("{a:?}: {e}"));
    settle(sim, s);
    check_invariants(sim);
}

/// TA3: a guard sails along its owner's ships to a corner of open water, and holds them there.
#[test]
fn ta3_a_guard_sails_out_to_open_water() {
    let (mut sim, s, a) = find_play(|g, _, legal| {
        legal
            .iter()
            .find(|a| matches!(a, Action::Ash { act: AshAction::Move { to, .. } } if g.afloat(*to)))
            .cloned()
    });
    let Action::Ash { act: AshAction::Move { to, .. } } = a else { unreachable!() };
    act(&mut sim, s, &a);
    let g = sim.game();
    assert!(g.ashfleet().expect("ash").guard(to).is_some_and(|x| x.owner == s), "TA3");
    // TA3, T3.6: no ship may sail off and leave the guard adrift.
    let sides = &g.map().corners[to as usize].sides;
    for &side in sides.iter().filter(|&&x| g.movable(s, x)) {
        let other = sides.iter().any(|&o| o != side && g.route_of(o) == Some(s));
        assert!(other, "TA3, T3.6: ship {side} holds the guard on corner {to}");
    }
}

/// TA4: a ready guard beside the corsair chases it, robbing a ship's owner.
#[test]
fn ta4_a_guard_chases_the_corsair() {
    let (mut sim, s, a) = find_play(|g, _, legal| {
        legal
            .iter()
            .find(|a| {
                matches!(a, Action::Ash { act: AshAction::Chase { hex, .. } }
                    if g.terrain()[*hex as usize] == Terrain::Sea)
            })
            .cloned()
    });
    let Action::Ash { act: AshAction::Chase { hex, .. } } = a else { unreachable!() };
    let robber = sim.game().robber();
    act(&mut sim, s, &a);
    let g = sim.game();
    assert_eq!(g.tidewild().expect("tide").corsair, hex, "TA4: the corsair moved");
    assert_eq!(g.robber(), robber, "TA4: the robber stayed");
}

/// TA5: Envoy lifts an open ship as it would an open road.
#[test]
fn ta5_envoy_lifts_an_open_ship() {
    let ship = |g: &Emberholm, seat: Seat| {
        let t = g.tidewild()?;
        (0..t.ships.len() as u8)
            .find(|&x| t.ships[x as usize].is_some_and(|o| o != seat) && g.open_route(x))
    };
    let (mut sim, s, a) = find_play(|g, seat, legal| {
        let side = ship(g, seat)?;
        legal.iter().find_map(|a| match a {
            Action::Ash {
                act: AshAction::Use { card, kind: Progress::Envoy, seat: who, pay, .. },
            } => Some(Action::Ash {
                act: AshAction::Use {
                    card: *card,
                    kind: Progress::Envoy,
                    at: vec![side],
                    seat: *who,
                    pay: pay.clone(),
                },
            }),
            _ => None,
        })
    });
    let Action::Ash { act: AshAction::Use { ref at, .. } } = a else { unreachable!() };
    let side = at[0];
    act(&mut sim, s, &a);
    assert_eq!(sim.game().tidewild().expect("tide").ships[side as usize], None, "TA5");
}
