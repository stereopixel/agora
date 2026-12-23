//! Scenario tests for the Underworld Expansion, citing `UNDERWORLD.md`.
//!
//! Seats: 0 Marquise, 1 Eyrie, 2 the Duchy. Standard board: fox 0 5 8 9 11, rabbit 1 6 7 10,
//! mouse 2 3 4; corners 0, 3, 10, 11.

mod common;

use agora_core::{CardRef, Game, SeatKnowledge};
use common::*;
use game_briarwood::woods::Token;
use game_briarwood::*;

const DUCHY: u8 = 2;

fn cfg() -> Config {
    Config { underworld: true, ..Config::default() }
}

fn duchy_table() -> T {
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Duchy];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    t.ok(0, Action::PlaceDam { glade: 0 });
    t.ok(0, Action::PlaceWorks { works: Works::Mill, glade: 0 });
    t.ok(0, Action::PlaceWorks { works: Works::Workshop, glade: 1 });
    t.ok(0, Action::PlaceWorks { works: Works::Lodge, glade: 4 });
    t.ok(1, Action::Lord { lord: Lord::Architect });
    if t.g.phase != Phase::Playing {
        t.ok(DUCHY, Action::PlaceDuchy { glade: 3 });
    }
    t
}

fn duchy(t: &T) -> &Duchy {
    t.g.duchy.as_ref().expect("duchy")
}

// ---- UW10.3 setup ----

#[test]
fn duchy_setup_places_tunnel_and_warriors() {
    let t = duchy_table();
    assert_eq!(t.g.phase, Phase::Playing);
    let start = duchy(&t).start.expect("start");
    assert_eq!(t.w(start, Faction::Duchy), 2);
    assert!(t.g.has_tunnel(start));
    for n in t.g.board().glades[start as usize].neighbours.clone() {
        assert_eq!(t.w(n, Faction::Duchy), 2, "glade {n}");
    }
    let burrow = t.g.burrow().expect("burrow");
    assert_eq!(t.w(burrow, Faction::Duchy), 0);
    assert_eq!(duchy(&t).tunnels, 2);
    assert_eq!(
        duchy(&t).warriors,
        20 - 2 - 2 * t.g.board().glades[start as usize].neighbours.len() as u8
    );
    assert_eq!(t.g.ruler(burrow), Some(Faction::Duchy));
}

// ---- UW10.2 the Burrow ----

#[test]
fn only_the_duchy_enters_the_burrow() {
    let mut t = duchy_table();
    let burrow = t.g.burrow().expect("burrow");
    assert_eq!(t.g.place_warriors(Faction::Marquise, burrow, 1), 0);
    assert_eq!(t.g.open_slots(burrow), 0);
    assert!(t.g.neighbours(burrow).is_empty());
}

#[test]
fn a_tunnel_links_its_clearing_to_the_burrow() {
    let t = duchy_table();
    let start = duchy(&t).start.expect("start");
    let burrow = t.g.burrow().expect("burrow");
    assert!(t.g.burrow_link(burrow, start));
    assert!(!t.g.burrow_link(burrow, (start + 5) % 12) || t.g.has_tunnel((start + 5) % 12));
}

// ---- UW10.5 Daylight ----

fn day(t: &mut T) {
    t.turn(DUCHY, Stage::Day);
    if let Some(d) = t.g.duchy.as_mut() {
        d.step = 0;
        d.assembly = 0;
        d.used.clear();
        d.swayed_now = false;
    }
}

#[test]
fn assembly_allows_two_actions_then_closes() {
    let mut t = duchy_table();
    day(&mut t);
    t.ok(DUCHY, Action::Burrow);
    t.ok(DUCHY, Action::Burrow);
    assert_eq!(t.refused(DUCHY, Action::Burrow), "no_actions");
    let burrow = t.g.burrow().expect("burrow");
    assert_eq!(t.w(burrow, Faction::Duchy), 2);
}

#[test]
fn dig_places_a_tunnel_and_moves_warriors_from_the_burrow() {
    let mut t = duchy_table();
    day(&mut t);
    let burrow = t.g.burrow().expect("burrow");
    t.set(burrow, Faction::Duchy, 5);
    let p = t.give(DUCHY, FOX_KETTLE);
    let x = (0..12u8)
        .find(|&x| {
            t.g.glades[x as usize].suit == cards::Suit::Fox
                && !t.g.has_tunnel(x)
                && t.g.dam() != Some(x)
        })
        .expect("a fox glade");
    t.ok(DUCHY, Action::Dig { card: p, glade: x, warriors: 4, remove: None });
    assert!(t.g.has_tunnel(x));
    assert_eq!(t.w(x, Faction::Duchy) % 100, t.w(x, Faction::Duchy));
    assert_eq!(t.w(burrow, Faction::Duchy), 1);
}

#[test]
fn dig_needs_a_matching_clearing_without_a_tunnel() {
    let mut t = duchy_table();
    day(&mut t);
    let burrow = t.g.burrow().expect("burrow");
    t.set(burrow, Faction::Duchy, 5);
    let p = t.give(DUCHY, FOX_KETTLE);
    let start = duchy(&t).start.expect("start");
    assert_eq!(
        t.refused(DUCHY, Action::Dig { card: p, glade: start, warriors: 1, remove: None }),
        "dig_where"
    );
}

#[test]
fn a_fourth_tunnel_replaces_one() {
    let mut t = duchy_table();
    day(&mut t);
    let burrow = t.g.burrow().expect("burrow");
    t.set(burrow, Faction::Duchy, 5);
    let start = duchy(&t).start.expect("start");
    if let Some(d) = t.g.duchy.as_mut() {
        d.tunnels = 0;
    }
    let p = t.give(DUCHY, FOX_KETTLE);
    let x = (0..12u8)
        .find(|&x| {
            t.g.glades[x as usize].suit == cards::Suit::Fox
                && !t.g.has_tunnel(x)
                && t.g.dam() != Some(x)
        })
        .expect("a fox glade");
    assert_eq!(
        t.refused(DUCHY, Action::Dig { card: p, glade: x, warriors: 1, remove: None }),
        "dig_tunnel"
    );
    t.ok(DUCHY, Action::Dig { card: p, glade: x, warriors: 1, remove: Some(start) });
    assert!(!t.g.has_tunnel(start) && t.g.has_tunnel(x));
}

// ---- Sway ----

fn parliament(t: &mut T) {
    day(t);
    if let Some(d) = t.g.duchy.as_mut() {
        d.step = 2;
    }
}

#[test]
fn a_sway_needs_the_ranks_card_count() {
    let mut t = duchy_table();
    parliament(&mut t);
    let a = t.give(DUCHY, FOX_KETTLE);
    let before = t.score(DUCHY);
    assert_eq!(
        t.refused(DUCHY, Action::Sway { minister: Minister::Foremole, cards: vec![a] }),
        "sway_cards"
    );
    assert_eq!(t.score(DUCHY), before);
}

#[test]
fn sway_once_a_turn() {
    let mut t = duchy_table();
    parliament(&mut t);
    if let Some(d) = t.g.duchy.as_mut() {
        d.swayed_now = true;
    }
    let a = t.give(DUCHY, FOX_KETTLE);
    assert_eq!(
        t.refused(DUCHY, Action::Sway { minister: Minister::Foremole, cards: vec![a] }),
        "sway_once"
    );
}

// ---- Price of Failure ----

#[test]
fn losing_a_building_costs_the_highest_minister() {
    let mut t = duchy_table();
    day(&mut t);
    let x = 5u8;
    t.g.glades[x as usize].buildings.push(Building::Market);
    if let Some(d) = t.g.duchy.as_mut() {
        d.swayed = vec![Minister::Foremole, Minister::Banker];
        d.unswayed.retain(|m| !matches!(m, Minister::Foremole | Minister::Banker));
    }
    t.g.remove(x, Faction::Duchy, 0, &[Building::Market], &[], None);
    assert_eq!(duchy(&t).price, 1);
    let _ = Token::Tunnel;
}

// ---- UW11 Corvid Conspiracy ----

const CORVID: u8 = 2;

fn corvid_table() -> T {
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Corvid];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    t.ok(0, Action::PlaceDam { glade: 0 });
    t.ok(0, Action::PlaceWorks { works: Works::Mill, glade: 0 });
    t.ok(0, Action::PlaceWorks { works: Works::Workshop, glade: 1 });
    t.ok(0, Action::PlaceWorks { works: Works::Lodge, glade: 4 });
    t.ok(1, Action::Lord { lord: Lord::Architect });
    // One warrior in a clearing of each suit: fox 5, rabbit 6, mouse 2.
    t.ok(CORVID, Action::PlaceCorvid { glades: vec![5, 6, 2] });
    assert_eq!(t.g.phase, Phase::Playing);
    t
}

fn corvid(t: &T) -> &Corvid {
    t.g.corvid.as_ref().expect("corvid")
}

/// A plot of `kind` from the supply.
fn slot(t: &T, kind: Plot) -> CardRef {
    *t.g.zones
        .cards(Zone::PlotSupply)
        .iter()
        .find(|&&c| t.pk.get(c) == Some(agora_core::CardId(kind.face())))
        .expect("a plot of that kind in the supply")
}

/// Puts a plot of `kind` face down in `x`.
fn lay(t: &mut T, x: u8, kind: Plot) -> CardRef {
    let c = slot(t, kind);
    t.g.zones.move_card(c, Zone::PlotSupply, Zone::Plot(x)).expect("lay");
    t.g.glades[x as usize].tokens.push(Token::Plot);
    c
}

fn corvid_day(t: &mut T) {
    t.turn(CORVID, Stage::Day);
    if let Some(c) = t.g.corvid.as_mut() {
        c.placed = 0;
    }
}

#[test]
fn corvid_setup_scatters_one_warrior_per_suit() {
    let t = corvid_table();
    assert_eq!(t.w(5, Faction::Corvid) + t.w(6, Faction::Corvid) + t.w(2, Faction::Corvid), 3);
    assert_eq!(corvid(&t).warriors, 12);
    assert_eq!(t.g.zones.cards(Zone::PlotSupply).len(), 8);
}

#[test]
fn corvid_scatter_needs_each_suit_once() {
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Corvid];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    t.ok(0, Action::PlaceDam { glade: 0 });
    t.ok(0, Action::PlaceWorks { works: Works::Mill, glade: 0 });
    t.ok(0, Action::PlaceWorks { works: Works::Workshop, glade: 1 });
    t.ok(0, Action::PlaceWorks { works: Works::Lodge, glade: 4 });
    t.ok(1, Action::Lord { lord: Lord::Architect });
    assert_eq!(t.refused(CORVID, Action::PlaceCorvid { glades: vec![5, 8, 2] }), "scatter");
}

#[test]
fn a_plot_costs_a_warrior_and_one_more_per_plot_already_placed() {
    let mut t = corvid_table();
    corvid_day(&mut t);
    t.set(5, Faction::Corvid, 1);
    t.set(6, Faction::Corvid, 1);
    let a = slot(&t, Plot::Bomb);
    t.ok(CORVID, Action::Scheme { glade: 5, plot: a });
    assert_eq!(t.w(5, Faction::Corvid), 0);
    assert!(t.g.plot_at(5).is_some());
    // The second one costs two warriors.
    let b = slot(&t, Plot::Snare);
    assert_eq!(t.refused(CORVID, Action::Scheme { glade: 6, plot: b }), "scheme_warriors");
    t.set(6, Faction::Corvid, 2);
    t.ok(CORVID, Action::Scheme { glade: 6, plot: b });
    // One plot a clearing.
    t.set(6, Faction::Corvid, 5);
    let c = slot(&t, Plot::Raid);
    assert_eq!(t.refused(CORVID, Action::Scheme { glade: 6, plot: c }), "scheme_where");
}

#[test]
fn flipping_scores_for_every_face_up_plot_and_a_bomb_clears_the_clearing() {
    let mut t = corvid_table();
    t.turn(CORVID, Stage::Dawn { step: 2 });
    t.set(5, Faction::Corvid, 1);
    t.set(5, Faction::Marquise, 3);
    t.set(6, Faction::Corvid, 1);
    let snare = lay(&mut t, 6, Plot::Snare);
    let bomb = lay(&mut t, 5, Plot::Bomb);
    let before = t.score(CORVID);
    t.g.faces.insert(snare.0, Plot::Snare.face());
    t.ok(CORVID, Action::Flip { glade: 5, plot: bomb });
    // The snare was already up: two face-up plots, the bomb included.
    assert_eq!(t.score(CORVID) - before, 2);
    assert_eq!(t.w(5, Faction::Marquise), 0);
    assert!(t.g.plot_at(5).is_none(), "the bomb is removed");
}

#[test]
fn a_flip_needs_corvid_warriors_and_a_face_down_plot() {
    let mut t = corvid_table();
    t.turn(CORVID, Stage::Dawn { step: 2 });
    t.set(8, Faction::Corvid, 0);
    let p = lay(&mut t, 8, Plot::Raid);
    let r = t.g.reveals(CORVID, &Action::Flip { glade: 8, plot: p }, &t.pk);
    assert!(r.is_err(), "no warriors there");
}

#[test]
fn a_face_up_snare_stops_enemies_entering_and_leaving() {
    let mut t = corvid_table();
    let c = lay(&mut t, 4, Plot::Snare);
    t.g.faces.insert(c.0, Plot::Snare.face());
    assert!(t.g.snared(4, Faction::Marquise));
    assert!(!t.g.snared(4, Faction::Corvid));
    assert_eq!(t.g.place_warriors(Faction::Marquise, 4, 1), 0);
    assert!(!t.g.may_move(SAW, 4, 3));
}

#[test]
fn the_corvids_move_whoever_rules_the_ends() {
    let mut t = corvid_table();
    corvid_day(&mut t);
    t.set(2, Faction::Corvid, 1);
    t.set(2, Faction::Marquise, 4);
    let to = t.g.neighbours(2)[0];
    t.set(to, Faction::Marquise, 4);
    assert!(t.g.may_move(CORVID, 2, to));
}

#[test]
fn exposure_right_removes_the_plot_and_scores_wrong_gives_the_card() {
    let mut t = corvid_table();
    t.turn(SAW, Stage::Day);
    t.set(5, Faction::Marquise, 2);
    lay(&mut t, 5, Plot::Extortion);
    let before = t.score(SAW);
    let card = t.give(SAW, FOX_KETTLE);
    let mut miss = t.fork();
    miss.ok(SAW, Action::Expose { glade: 5, card, plot: Plot::Bomb });
    assert_eq!(miss.g.hand(CORVID).len(), t.g.hand(CORVID).len() + 1, "the card is given");
    assert!(miss.g.plot_at(5).is_some());
    assert_eq!(miss.score(SAW), before);
    t.ok(SAW, Action::Expose { glade: 5, card, plot: Plot::Extortion });
    assert!(t.g.plot_at(5).is_none());
    assert_eq!(t.score(SAW), before + 1);
}

#[test]
fn the_legal_list_offers_every_guess_only_where_exposure_is_possible() {
    let mut t = corvid_table();
    t.turn(SAW, Stage::Day);
    t.set(5, Faction::Marquise, 2);
    lay(&mut t, 5, Plot::Extortion);
    lay(&mut t, 11, Plot::Raid);
    let card = t.give(SAW, FOX_KETTLE);
    let sk = SeatKnowledge { seat: SAW, known: t.pk.0.clone() };
    let legal = t.g.legal_actions(&sk);
    let guesses = |x: u8| {
        legal.iter().filter(|a| matches!(a, Action::Expose { glade, card: c, .. } if *glade == x && c.card == card.card)).count()
    };
    // The card is a fox card: glade 5's suit must match it; glade 11 has no Marquise piece.
    assert_eq!(guesses(11), 0);
    let fits = t.g.glades[5].suit == cards::Suit::Fox;
    assert_eq!(guesses(5), if fits { 4 } else { 0 }, "{card:?}");
}

#[test]
fn exposure_needs_a_piece_in_the_clearing_and_a_face_down_plot() {
    let mut t = corvid_table();
    t.turn(SAW, Stage::Day);
    // The Marquise has no warrior in the corner opposite its dam.
    lay(&mut t, 11, Plot::Raid);
    let card = t.give(SAW, FOX_KETTLE);
    let r = t.g.reveals(SAW, &Action::Expose { glade: 11, card, plot: Plot::Raid }, &t.pk);
    assert!(r.is_err(), "no Marquise piece in 11");
}

#[test]
fn a_raid_removed_in_battle_raids_the_neighbours_but_not_by_exposure() {
    let mut t = corvid_table();
    t.set(5, Faction::Marquise, 3);
    lay(&mut t, 5, Plot::Raid);
    let n = t.g.neighbours(5);
    let supply = corvid(&t).warriors;
    t.g.remove(5, Faction::Corvid, 0, &[], &[Token::Plot], Some(SAW));
    t.g.pending = None;
    let mut ctx = agora_core::Ctx::new();
    game_briarwood::flow::advance(&mut t.g, &mut ctx);
    t.settle(ctx.take());
    for x in &n {
        assert!(t.w(*x, Faction::Corvid) >= 1, "raid warrior in {x}");
    }
    assert!(corvid(&t).warriors < supply);
}

#[test]
fn exerting_skips_the_draw() {
    let mut t = corvid_table();
    t.turn(CORVID, Stage::Dusk { step: 0 });
    assert_eq!(game_briarwood::corvid::dusk_bonus(&t.g), Some(0));
    if let Some(c) = t.g.corvid.as_mut() {
        c.exerted = true;
    }
    assert_eq!(game_briarwood::corvid::dusk_bonus(&t.g), None);
}

// ---- UW12 maps ----

fn lake_table() -> T {
    let mut t = T::seated(Config { board: game_briarwood::map::BoardId::Lake, ..cfg() }, 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Duchy];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    // Setup is not the point here: play from the first turn.
    t.g.phase = Phase::Playing;
    t
}

#[test]
fn the_ferry_starts_in_the_coastal_corner() {
    let t = lake_table();
    let f = t.g.ferry.expect("ferry");
    assert!(t.g.board().is_corner(f) && t.g.board().lake.contains(&f));
}

#[test]
fn the_ferry_crosses_once_a_turn_and_its_player_draws() {
    let mut t = lake_table();
    let from = t.g.ferry.expect("ferry");
    let to =
        *t.g.board()
            .lake
            .iter()
            .find(|&&y| y != from && !t.g.adjacent(from, y))
            .expect("far shore");
    t.turn(SAW, Stage::Day);
    t.set(from, Faction::Marquise, 3);
    // The Marquise rules the origin.
    assert_eq!(t.g.ruler(from), Some(Faction::Marquise));
    let hand = t.g.hand(SAW).len();
    t.ok(SAW, Action::March { moves: vec![Move { from, to, count: 2 }] });
    assert_eq!(t.g.ferry, Some(to));
    assert_eq!(t.w(to, Faction::Marquise), 2);
    assert_eq!(t.g.hand(SAW).len(), hand + 1, "a card for the crossing");
    // The Ferry is somewhere else now, and has been used.
    assert!(!t.g.ferry_ok(SAW, to, from));
}

#[test]
fn a_move_off_the_ferry_clearing_by_lake_needs_the_ferry() {
    let mut t = lake_table();
    let from = t.g.ferry.expect("ferry");
    let other =
        *t.g.board().lake.iter().find(|&&y| y != from && !t.g.adjacent(from, y)).expect("shore");
    t.turn(SAW, Stage::Day);
    t.set(other, Faction::Marquise, 3);
    assert!(!t.g.may_move(SAW, other, from), "no Ferry at {other}");
}

fn mountain_table() -> T {
    let mut t = T::seated(Config { board: game_briarwood::map::BoardId::Mountain, ..cfg() }, 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Duchy];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    // Setup is not the point here: play from the first turn.
    t.g.phase = Phase::Playing;
    t
}

#[test]
fn closed_paths_are_not_adjacent_until_removed() {
    let mut t = mountain_table();
    let [a, b] = t.g.closed[0];
    assert!(!t.g.adjacent(a, b));
    assert!(!t.g.neighbours(a).contains(&b));
    t.turn(SAW, Stage::Day);
    t.set(a, Faction::Marquise, 1);
    let card = t.give(SAW, FOX_KETTLE);
    let before = t.score(SAW);
    t.ok(SAW, Action::Clear { card, path: [a, b] });
    assert_eq!(t.score(SAW), before + 1);
    assert!(t.g.adjacent(a, b));
    assert_eq!(t.g.closed.len(), 5);
    let again = t.give(SAW, MOUSE_KETTLE);
    let [c, d] = t.g.closed[0];
    t.set(c, Faction::Marquise, 1);
    assert_eq!(t.refused(SAW, Action::Clear { card: again, path: [c, d] }), "not_now");
}

#[test]
fn clearing_a_path_needs_a_piece_at_an_end() {
    let mut t = mountain_table();
    t.turn(SAW, Stage::Day);
    let [a, b] = t.g.closed[0];
    for x in [a, b] {
        t.set(x, Faction::Marquise, 0);
        t.g.glades[x as usize].buildings.clear();
        t.g.glades[x as usize].tokens.clear();
    }
    let card = t.give(SAW, FOX_KETTLE);
    assert_eq!(t.refused(SAW, Action::Clear { card, path: [a, b] }), "not_now");
}

#[test]
fn the_ruler_of_the_pass_scores_at_the_end_of_evening() {
    let mut t = mountain_table();
    let pass = t.g.board().pass.expect("pass");
    t.set(pass, Faction::Marquise, 9);
    assert!(t.g.rules(SAW, pass));
    t.turn(SAW, Stage::Dusk { step: 3 });
    let before = t.score(SAW);
    let mut ctx = agora_core::Ctx::new();
    game_briarwood::flow::advance(&mut t.g, &mut ctx);
    t.settle(ctx.take());
    assert_eq!(t.score(SAW), before + 1);
}

/// UW0.4: the Company needs a river, and the Mountain has none.
#[test]
fn the_company_stays_off_the_mountain() {
    let on = |board: game_briarwood::map::BoardId| Config {
        board,
        underworld: true,
        riverfolk: true,
        ..Config::default()
    };
    assert!(playable(&on(game_briarwood::map::BoardId::Standard)).contains(&Faction::Company));
    assert!(playable(&on(game_briarwood::map::BoardId::Lake)).contains(&Faction::Company));
    assert!(!playable(&on(game_briarwood::map::BoardId::Mountain)).contains(&Faction::Company));
    assert_eq!(playable(&on(game_briarwood::map::BoardId::Mountain)).len(), 8);
}

/// A wrong guess reshuffles the Corvids' hand, so a claim about one of its cards now speaks of them all.
#[test]
fn a_wrong_exposure_loosens_claims_about_the_shuffled_hand() {
    let mut t = corvid_table();
    t.turn(SAW, Stage::Day);
    t.set(5, Faction::Marquise, 2);
    lay(&mut t, 5, Plot::Extortion);
    let held = t.give(CORVID, MOUSE_KETTLE);
    t.give(CORVID, SMITHY);
    t.g.claims.push(game_briarwood::claims::Claim::matches(EYRIE, held.card, cards::Suit::Mouse));
    let card = t.give(SAW, FOX_KETTLE);
    t.ok(SAW, Action::Expose { glade: 5, card, plot: Plot::Bomb });
    let hand = t.g.hand(CORVID).len();
    assert!(hand >= 3);
    assert_eq!(t.g.claims.len(), 1, "still open");
    assert_eq!(t.g.claims[0].cards.len(), hand, "it now covers the whole shuffled hand");
}

/// UW12.2: a Vagabond's Slink does not cross a path that is still closed.
#[test]
fn slink_does_not_cross_a_closed_path() {
    let mut t =
        T::seated(Config { board: game_briarwood::map::BoardId::Mountain, ..Config::default() }, 4);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Alliance, Faction::Vagabond];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    // Setup is not the point here: play from the first turn, the Vagabond on the map.
    t.g.phase = Phase::Playing;
    t.g.vagabond = Some(Vagabond::default());
    let wan = 3;
    let [a, b] = t.g.closed[0];
    t.turn(wan, Stage::Day);
    t.g.vag_mut(Faction::Vagabond).expect("vagabond").place = Some(Place::Glade(a));
    assert!(!t.g.slink_places().contains(&Place::Glade(b)), "closed");
    t.g.closed.retain(|p| *p != [a, b]);
    assert!(t.g.slink_places().contains(&Place::Glade(b)), "open once cleared");
}

#[test]
fn an_eyrie_snared_out_of_its_only_roost_falls_into_disgrace() {
    // UW11.7.2 with R7.7: with nowhere to recruit the card can't be carried out, so the turn goes on.
    let mut t = corvid_table();
    let c = lay(&mut t, 11, Plot::Snare);
    t.g.faces.insert(c.0, Plot::Snare.face());
    t.turn(1, Stage::Day);
    let slot = EdictSlot { column: Column::Recruit, card: None };
    let turn = t.g.turn.as_mut().expect("turn");
    turn.todo = vec![slot];
    turn.column = 0;
    t.refused(1, Action::EdictRecruit { slot, glade: 11 });
    t.ok(1, Action::Disgrace { slot });
}

#[test]
fn a_face_up_snare_stops_builds_and_timber() {
    // UW11.7: "enemy pieces can't be placed", buildings and tokens included.
    let mut t = corvid_table();
    let c = lay(&mut t, 0, Plot::Snare);
    assert!(t.g.may_place(Faction::Marquise, 0), "face down it does nothing");
    t.g.faces.insert(c.0, Plot::Snare.face());
    assert!(!t.g.may_place(Faction::Marquise, 0));
    assert!(t.g.may_place(Faction::Corvid, 4));
    t.turn(SAW, Stage::Day);
    t.g.glades[1].tokens.push(Token::Timber);
    t.g.glades[0].tokens.push(Token::Timber);
    let why = t.refused(SAW, Action::Build { works: Works::Mill, glade: 0, timber: vec![0] });
    assert_eq!(why, "no_place");
}
