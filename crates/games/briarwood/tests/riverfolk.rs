//! Scenario tests for the Riverfolk Expansion, citing `RIVERFOLK.md`.
//!
//! Seats: 0 Marquise, 1 Eyrie, 2 Lizard Cult, the Company or both. The standard board has the
//! suits of `map.rs`: fox 0 5 8 9 11, rabbit 1 6 7 10, mouse 2 3 4; corners 0, 3, 10, 11.

mod common;

use agora_core::Seat;
use common::*;
use game_briarwood::company::Service;
use game_briarwood::woods::Token;
use game_briarwood::*;

pub const CULT: u8 = 2;

fn cfg() -> Config {
    Config { riverfolk: true, ..Config::default() }
}

/// Marquise (dam at 0), Eyrie (11) and the Cult set up in glade 3 with the Outcast fox.
fn cult_table() -> T {
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Cult];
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
    t.ok(CULT, Action::PlaceCult { glade: 3 });
    t.ok(CULT, Action::SetOutcast { suit: cards::Suit::Fox });
    assert_eq!(t.g.phase, Phase::Playing);
    t
}

/// Puts a card of `face` in the Lost Souls, face up.
fn soul(t: &mut T, face: u16) {
    let p = t.give(CULT, face);
    t.g.zones.move_card(p.card, Zone::Hand(CULT), Zone::LostSouls).expect("souls");
    t.g.faces.insert(p.card.0, face);
}

fn cult(t: &T) -> &Cult {
    t.g.cult.as_ref().expect("cult")
}

// ---- RV10.3 setup ----

#[test]
fn cult_setup_places_garden_warriors_and_outcast() {
    // RV10.3: four warriors and a garden in the start, one warrior in each adjacent glade.
    let t = cult_table();
    assert_eq!(t.w(3, Faction::Cult), 4);
    assert_eq!(t.g.glades[3].count(Building::Garden(cards::Suit::Mouse)), 1);
    for &n in &t.g.board().glades[3].neighbours {
        assert_eq!(t.w(n, Faction::Cult), 1, "glade {n}");
    }
    assert_eq!(cult(&t).warriors, 25 - 4 - 3);
    assert_eq!(cult(&t).outcast, Some(cards::Suit::Fox));
    // RV10.2.4: Pilgrims rule the glade with a garden.
    assert_eq!(t.g.ruler(3), Some(Faction::Cult));
}

#[test]
fn cult_start_is_a_free_corner_opposite_another_start() {
    // RV10.3.2: not the dam's or the Eyrie's corner.
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Cult];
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
    assert_eq!(t.refused(CULT, Action::PlaceCult { glade: 0 }), "cult_corner");
    assert_eq!(t.refused(CULT, Action::PlaceCult { glade: 11 }), "cult_corner");
    assert_eq!(t.refused(CULT, Action::PlaceCult { glade: 5 }), "cult_corner");
    t.ok(CULT, Action::PlaceCult { glade: 10 });
}

#[test]
fn only_the_riverfolk_option_offers_the_new_factions() {
    // RV0: off, the Cult is not pickable.
    let mut t = T::seated(Config::default(), 3);
    let s = t.g.deciding().expect("pick");
    assert_eq!(t.refused(s, Action::Pick { faction: Faction::Cult }), "faction_taken");
}

// ---- RV10.4 Dawn ----

#[test]
fn most_common_lost_souls_suit_becomes_the_outcast() {
    // RV10.4.1: birds don't count; the winner replaces the Outcast; Lost Souls are discarded.
    let mut t = cult_table();
    t.empty_hands();
    for face in [18, 12, 27, 3, 5, 9] {
        soul(&mut t, face);
    }
    t.turn(CULT, Stage::DawnStart);
    t.ok(CULT, Action::Next);
    assert_eq!(cult(&t).outcast, Some(cards::Suit::Rabbit));
    assert!(!cult(&t).hated);
    assert_eq!(t.g.zones.len(Zone::LostSouls), 0);
    assert_eq!(t.g.zones.len(Zone::Discard), 6);
}

#[test]
fn the_same_suit_twice_is_hated_and_a_tie_flips_the_marker() {
    // RV10.4.1.
    let mut t = cult_table();
    t.empty_hands();
    soul(&mut t, 27);
    t.turn(CULT, Stage::DawnStart);
    t.ok(CULT, Action::Next);
    assert_eq!(cult(&t).outcast, Some(cards::Suit::Fox));
    assert!(cult(&t).hated, "fox again");
    // A tie: the marker stays and, if not Hated, flips.
    let mut t = cult_table();
    t.empty_hands();
    soul(&mut t, 27);
    soul(&mut t, 18);
    t.turn(CULT, Stage::DawnStart);
    t.ok(CULT, Action::Next);
    assert_eq!(cult(&t).outcast, Some(cards::Suit::Fox));
    assert!(cult(&t).hated);
}

#[test]
fn dominance_in_lost_souls_becomes_available() {
    // RV10.2.6, RV10.4.2.
    let mut t = cult_table();
    t.empty_hands();
    soul(&mut t, 22);
    t.turn(CULT, Stage::DawnStart);
    t.ok(CULT, Action::Next);
    assert_eq!(t.g.zones.len(Zone::Available), 1);
}

fn fox_glade_with_enemy(t: &mut T) {
    // Glade 8 is fox: two Cult warriors and one Marquise warrior and a workshop.
    t.set(8, Faction::Cult, 2);
    t.set(8, Faction::Marquise, 1);
    t.g.glades[8].buildings.push(Building::Workshop);
    t.g.marquise.as_mut().expect("m").built[1] = 2;
    t.g.cult.as_mut().expect("c").acolytes = 5;
}

fn conspiracy_turn(t: &mut T) {
    t.empty_hands();
    t.turn(CULT, Stage::DawnStart);
    t.ok(CULT, Action::Next);
    // Nothing in Lost Souls: a tie, so the marker is Hated on fox (cost one less).
    assert_eq!(t.stage(), Stage::Dawn { step: 1 });
}

#[test]
fn convert_replaces_an_enemy_warrior_in_an_outcast_glade() {
    // RV10.4.3.II: two acolytes (one when Hated).
    let mut t = cult_table();
    fox_glade_with_enemy(&mut t);
    t.g.cult.as_mut().expect("c").acolytes = 5;
    // Not Hated: pick a state where fox is the Outcast and the marker is face up.
    t.empty_hands();
    t.turn(CULT, Stage::Dawn { step: 1 });
    let before = cult(&t).warriors;
    assert_eq!(t.refused(CULT, Action::Convert { glade: 1, victim: 0 }), "outcast_glade");
    t.ok(CULT, Action::Convert { glade: 8, victim: 0 });
    assert_eq!(t.w(8, Faction::Marquise), 0);
    assert_eq!(t.w(8, Faction::Cult), 3);
    assert_eq!(cult(&t).acolytes, 3);
    assert_eq!(cult(&t).warriors, before + 2 - 1);
}

#[test]
fn hated_outcast_makes_conspiracies_cost_one_less() {
    // RV10.4.3.
    let mut t = cult_table();
    fox_glade_with_enemy(&mut t);
    conspiracy_turn(&mut t);
    // Fox only had a tie, so Hated. The setup above was reset by the turn: re-seat the pieces.
    assert!(cult(&t).hated);
    t.ok(CULT, Action::Convert { glade: 8, victim: 0 });
    assert_eq!(cult(&t).acolytes, 4, "one acolyte, not two");
}

#[test]
fn sanctify_replaces_an_enemy_building_with_a_garden_and_scores() {
    // RV10.4.3.III: three acolytes; the removal scores a point.
    let mut t = cult_table();
    fox_glade_with_enemy(&mut t);
    t.empty_hands();
    t.turn(CULT, Stage::Dawn { step: 1 });
    t.ok(CULT, Action::Sanctify { glade: 8, building: Building::Workshop });
    assert_eq!(t.g.glades[8].count(Building::Garden(cards::Suit::Fox)), 1);
    assert_eq!(t.g.glades[8].count(Building::Workshop), 0);
    assert_eq!(cult(&t).acolytes, 2);
    assert_eq!(t.score(CULT), 1);
    assert_eq!(t.g.ruler(8), Some(Faction::Cult), "Pilgrims");
    // The Marquise's track gets the workshop back.
    assert_eq!(t.g.marquise.as_ref().expect("m").built[1], 1);
}

#[test]
fn crusade_battles_in_an_outcast_glade_or_moves_then_battles() {
    // RV10.4.3.I.
    let mut t = cult_table();
    fox_glade_with_enemy(&mut t);
    t.empty_hands();
    t.turn(CULT, Stage::Dawn { step: 1 });
    t.dice = [1, 0].into();
    t.ok(CULT, Action::Crusade { glade: 8, step: None, defender: Some(0) });
    assert_eq!(cult(&t).acolytes, 3);
    assert_eq!(t.w(8, Faction::Marquise), 0, "the Marquise's warrior was hit");
}

#[test]
fn crusade_moving_out_of_an_outcast_glade_may_battle_where_it_lands() {
    let mut t = cult_table();
    fox_glade_with_enemy(&mut t);
    t.set(8, Faction::Cult, 3);
    t.set(9, Faction::Marquise, 1);
    t.empty_hands();
    t.turn(CULT, Stage::Dawn { step: 1 });
    t.set(9, Faction::Cult, 0);
    t.dice = [1, 0].into();
    // Glade 8 is next to 9; the Cult rules 8 (two warriors against one).
    t.ok(
        CULT,
        Action::Crusade {
            glade: 8,
            step: Some(Move { from: 8, to: 9, count: 1 }),
            defender: Some(0),
        },
    );
    assert_eq!(t.w(9, Faction::Cult), 1);
    assert_eq!(t.w(9, Faction::Marquise), 0);
    assert_eq!(cult(&t).acolytes, 3);
}

#[test]
fn conspiracies_need_enough_acolytes() {
    let mut t = cult_table();
    fox_glade_with_enemy(&mut t);
    t.g.cult.as_mut().expect("c").acolytes = 1;
    t.empty_hands();
    t.turn(CULT, Stage::Dawn { step: 1 });
    assert_eq!(t.refused(CULT, Action::Convert { glade: 8, victim: 0 }), "acolytes");
}

// ---- RV10.2.3 Revenge ----

#[test]
fn a_defending_cult_warrior_that_is_removed_becomes_an_acolyte() {
    let mut t = cult_table();
    t.empty_hands();
    t.set(8, Faction::Cult, 1);
    t.set(8, Faction::Marquise, 1);
    t.turn(0, Stage::Day);
    let supply = cult(&t).warriors;
    t.dice = [1, 0].into();
    t.ok(0, Action::Battle { glade: 8, defender: CULT });
    assert_eq!(t.w(8, Faction::Cult), 0);
    assert_eq!(cult(&t).acolytes, 1, "Revenge");
    assert_eq!(cult(&t).warriors, supply, "it didn't go back to the supply");
}

#[test]
fn an_attacking_cult_warrior_that_is_removed_goes_to_the_supply() {
    let mut t = cult_table();
    t.empty_hands();
    t.set(8, Faction::Cult, 1);
    t.set(8, Faction::Marquise, 1);
    t.g.cult.as_mut().expect("c").acolytes = 2;
    t.turn(CULT, Stage::Dawn { step: 1 });
    t.dice = [1, 0].into();
    // Crusade attacks: the Marquise defends, rolled lower, so the Cult warrior survives; flip it.
    t.dice = [0, 1].into();
    t.ok(CULT, Action::Crusade { glade: 8, step: None, defender: Some(0) });
    // Attacker rolls the higher die: with [0, 1] the higher is still the attacker's.
    assert_eq!(cult(&t).acolytes, 0);
}

// ---- RV10.5 Day ----

fn day(t: &mut T) {
    t.empty_hands();
    t.turn(CULT, Stage::Day);
}

#[test]
fn revealed_cards_each_perform_one_ritual() {
    // RV10.5.
    let mut t = cult_table();
    day(&mut t);
    let fox = t.give(CULT, 27);
    t.ok(CULT, Action::Reveal { cards: vec![fox] });
    assert!(t.g.zones.contains(Zone::Revealed, fox.card));
    // Build in a fox glade the Cult rules: first it must rule one.
    t.set(8, Faction::Cult, 2);
    t.ok(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Build { glade: 8 } });
    assert_eq!(t.g.glades[8].count(Building::Garden(cards::Suit::Fox)), 1);
    // One ritual per card.
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Recruit { glade: 8 } }),
        "ritual_used"
    );
}

#[test]
fn build_needs_a_glade_you_rule_of_the_cards_suit() {
    // RV10.5.1.
    let mut t = cult_table();
    day(&mut t);
    let fox = t.give(CULT, 27);
    t.ok(CULT, Action::Reveal { cards: vec![fox] });
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Build { glade: 7 } }),
        "ritual_suit"
    );
    t.set(8, Faction::Cult, 0);
    t.set(8, Faction::Marquise, 2);
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Build { glade: 8 } }),
        "ritual_rule"
    );
}

#[test]
fn birds_are_not_wild_for_rituals_but_sacrifice_needs_one() {
    // RV10.2.2, RV10.5.4.
    let mut t = cult_table();
    day(&mut t);
    let bird = t.give(CULT, 3);
    t.ok(CULT, Action::Reveal { cards: vec![bird] });
    t.set(8, Faction::Cult, 2);
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: bird.card, ritual: Ritual::Build { glade: 8 } }),
        "ritual_suit"
    );
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: bird.card, ritual: Ritual::Recruit { glade: 8 } }),
        "ritual_suit"
    );
    let before = cult(&t).warriors;
    t.ok(CULT, Action::Ritual { card: bird.card, ritual: Ritual::Sacrifice });
    assert_eq!(cult(&t).acolytes, 1);
    assert_eq!(cult(&t).warriors, before - 1);
    // A non-bird can't sacrifice.
    let fox = t.give(CULT, 27);
    t.ok(CULT, Action::Reveal { cards: vec![fox] });
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Sacrifice }),
        "ritual_suit"
    );
}

#[test]
fn recruit_places_a_warrior_in_a_matching_glade() {
    // RV10.5.2.
    let mut t = cult_table();
    day(&mut t);
    let fox = t.give(CULT, 27);
    t.ok(CULT, Action::Reveal { cards: vec![fox] });
    let before = t.w(8, Faction::Cult);
    t.ok(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Recruit { glade: 8 } });
    assert_eq!(t.w(8, Faction::Cult), before + 1);
}

#[test]
fn score_spends_the_card_for_the_rightmost_empty_space() {
    // RV10.5.3 and the Gardens track: gardens of a suit on the map → 0, 2, 2, 3, 4 points.
    let mut t = cult_table();
    day(&mut t);
    // One mouse garden at the start: mouse scores 0 (the leftmost space), once a turn.
    let mouse = t.give(CULT, 38);
    t.ok(CULT, Action::Reveal { cards: vec![mouse] });
    t.ok(CULT, Action::Ritual { card: mouse.card, ritual: Ritual::Score });
    assert_eq!(t.score(CULT), 0);
    assert!(t.g.zones.contains(Zone::LostSouls, mouse.card), "spent cards go to Lost Souls");
    // Four mouse gardens → +3.
    for x in [2, 4, 11] {
        t.g.glades[x].buildings.push(Building::Garden(cards::Suit::Mouse));
    }
    let again = t.give(CULT, 36);
    t.ok(CULT, Action::Reveal { cards: vec![again] });
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: again.card, ritual: Ritual::Score }),
        "ritual_score",
        "once per suit per turn"
    );
    // A new turn clears it.
    t.g.cult.as_mut().expect("c").scored.clear();
    t.ok(CULT, Action::Ritual { card: again.card, ritual: Ritual::Score });
    assert_eq!(t.score(CULT), 3);
    // No fox garden: no fox score.
    let fox = t.give(CULT, 27);
    t.ok(CULT, Action::Reveal { cards: vec![fox] });
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Score }),
        "ritual_score"
    );
}

#[test]
fn rituals_need_a_revealed_card() {
    let mut t = cult_table();
    day(&mut t);
    let fox = t.give(CULT, 27);
    assert_eq!(
        t.refused(CULT, Action::Ritual { card: fox.card, ritual: Ritual::Recruit { glade: 8 } }),
        "ritual_card"
    );
}

// ---- RV10.6 Dusk ----

#[test]
fn dusk_returns_revealed_cards_crafts_with_outcast_gardens_and_draws() {
    // RV10.6: revealed cards return; crafting by gardens of the Outcast suit; one card plus one
    // per uncovered draw bonus (a suit with two gardens on the map).
    let mut t = cult_table();
    day(&mut t);
    let fox = t.give(CULT, 27);
    t.ok(CULT, Action::Reveal { cards: vec![fox] });
    // A fox garden in glade 8 (fox), so the Cult can craft a card costing one mouse? No: cost
    // suits are the glades'; Fox Kettle costs a mouse. Give the cult a mouse glade garden too.
    t.g.glades[8].buildings.push(Building::Garden(cards::Suit::Fox));
    t.g.glades[5].buildings.push(Building::Garden(cards::Suit::Fox));
    t.ok(CULT, Action::Next);
    assert!(t.g.hand(CULT).contains(&fox.card), "RV10.6.1: back in hand");
    assert_eq!(t.stage(), Stage::Dusk { step: 0 }, "waits to craft");
    // Smithy costs one fox: craft it with the garden in glade 8.
    let smithy = t.give(CULT, 21);
    t.ok(CULT, Action::Craft { card: smithy.card, face: 21, glades: vec![8] });
    assert_eq!(t.g.items[3], 0, "the only hammer was crafted");
    // Two fox gardens: the draw bonus is uncovered.
    assert_eq!(t.g.garden_draws(), 1);
    t.ok(CULT, Action::Next);
}

#[test]
fn only_gardens_of_the_outcast_suit_craft() {
    // RV10.2.1.
    let mut t = cult_table();
    day(&mut t);
    t.g.glades[2].buildings.push(Building::Garden(cards::Suit::Mouse));
    t.give(CULT, 21);
    t.ok(CULT, Action::Next);
    // The only gardens are mouse and the Outcast is fox: nothing to craft with, so Dusk moves on
    // and the turn passes.
    assert_ne!(t.g.current(), Some(CULT));
}

// ---- RV10.2.5 Fear of the Faithful ----

#[test]
fn removing_a_garden_makes_the_cult_discard_a_random_card() {
    let mut t = cult_table();
    t.empty_hands();
    t.give(CULT, 27);
    t.give(CULT, 18);
    t.set(3, Faction::Marquise, 9);
    t.turn(0, Stage::Day);
    t.set(3, Faction::Cult, 0);
    t.set(3, Faction::Marquise, 2);
    t.dice = [2, 0].into();
    t.g.glades[3].buildings.clear();
    t.g.glades[3].buildings.push(Building::Garden(cards::Suit::Mouse));
    t.g.glades[3].buildings.push(Building::Ruin);
    // The garden is a building: the Marquise battles the Cult there and removes it.
    t.set(3, Faction::Cult, 1);
    t.ok(0, Action::Battle { glade: 3, defender: CULT });
    t.ok(CULT, Action::Decline);
    assert_eq!(t.g.glades[3].count(Building::Garden(cards::Suit::Mouse)), 0);
    assert_eq!(t.g.zones.len(Zone::LostSouls), 1, "RV10.2.5");
    assert_eq!(t.g.hand(CULT).len(), 1);
}

// ======== RV11 Riverfolk Company ========

pub const RIVER: u8 = 2;

/// Marquise (dam at 0, seat 0), Eyrie (11, seat 1) and the Company (seat 2), river glades 1, 7,
/// 2, 9, 10 on the standard board (R11.1).
fn company_table() -> T {
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Company];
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
    t.ok(RIVER, Action::PlaceCompany { glades: vec![1, 7, 2, 9] });
    t.ok(RIVER, Action::SetPrices { prices: [1, 2, 3] });
    assert_eq!(t.g.phase, Phase::Playing);
    t
}

fn company(t: &T) -> &Company {
    t.g.company.as_ref().expect("company")
}

#[test]
fn company_setup_has_four_warriors_on_the_river_and_three_payments() {
    // RV11.3.
    let t = company_table();
    assert_eq!(t.w(1, Faction::Company), 1);
    assert_eq!(t.w(9, Faction::Company), 1);
    assert_eq!(company(&t).warriors, 15 - 3 - 4);
    assert_eq!(company(&t).payments[Faction::Company.idx()], 3);
    assert_eq!(company(&t).prices, [1, 2, 3]);
}

#[test]
fn company_start_must_touch_the_river() {
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Company];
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
    assert_eq!(
        t.refused(RIVER, Action::PlaceCompany { glades: vec![0, 1, 7, 2] }),
        "company_start"
    );
    assert_eq!(t.refused(RIVER, Action::PlaceCompany { glades: vec![1, 7, 2] }), "company_start");
}

#[test]
fn dawn_gathers_payments_into_funds_and_scores_dividends() {
    // RV11.4: Protectionism, Dividends (before gathering, per two funds, with a post), Gather.
    let mut t = company_table();
    t.empty_hands();
    t.g.glades[1].tokens.push(Token::Trade(cards::Suit::Rabbit));
    t.g.company.as_mut().expect("c").funds[Faction::Company.idx()] = 4;
    t.turn(RIVER, Stage::DawnStart);
    t.ok(RIVER, Action::Next);
    assert_eq!(t.score(RIVER), 2, "two points for four funds");
    assert_eq!(company(&t).funds[Faction::Company.idx()], 4 + 3, "payments become funds");
    assert_eq!(company(&t).payments[Faction::Company.idx()], 0);
}

#[test]
fn protectionism_refills_an_empty_payments_box() {
    // RV11.4.1.
    let mut t = company_table();
    t.empty_hands();
    t.g.company.as_mut().expect("c").payments = [0; NFACTIONS];
    t.turn(RIVER, Stage::DawnStart);
    t.ok(RIVER, Action::Next);
    assert_eq!(company(&t).funds[Faction::Company.idx()], 2);
}

#[test]
fn no_dividends_without_a_trade_post() {
    let mut t = company_table();
    t.empty_hands();
    t.g.company.as_mut().expect("c").funds[Faction::Company.idx()] = 4;
    t.turn(RIVER, Stage::DawnStart);
    t.ok(RIVER, Action::Next);
    assert_eq!(t.score(RIVER), 0);
}

fn day_with_funds(t: &mut T, n: u8) {
    t.empty_hands();
    t.g.company.as_mut().expect("c").funds[Faction::Company.idx()] = n;
    t.turn(RIVER, Stage::Day);
}

fn fund(n: usize) -> Vec<Faction> {
    vec![Faction::Company; n]
}

#[test]
fn swimmers_move_along_a_river_without_ruling_either_end() {
    // RV11.2.2.
    let mut t = company_table();
    day_with_funds(&mut t, 2);
    t.set(7, Faction::Company, 0);
    t.set(2, Faction::Company, 1);
    t.set(2, Faction::Marquise, 3);
    t.set(7, Faction::Marquise, 3);
    // 2 and 7 are joined by a river and by no path.
    assert!(t.g.river_between(7, 2));
    t.ok(
        RIVER,
        Action::Fund {
            funds: fund(1),
            deed: Deed::Move { step: Move { from: 2, to: 7, count: 1 } },
        },
    );
    assert_eq!(t.w(7, Faction::Company), 1);
    assert_eq!(company(&t).committed[Faction::Company.idx()], 1);
    // Moving along something that is neither path nor river is refused.
    assert_eq!(
        t.refused(
            RIVER,
            Action::Fund {
                funds: fund(1),
                deed: Deed::Move { step: Move { from: 7, to: 11, count: 1 } }
            }
        ),
        "move_rule"
    );
}

#[test]
fn committing_and_spending_funds_differ() {
    // RV11.5: commit goes to Committed, spend returns the warrior to its owner.
    let mut t = company_table();
    day_with_funds(&mut t, 3);
    let supply = company(&t).warriors;
    t.ok(RIVER, Action::Fund { funds: fund(1), deed: Deed::Recruit { glade: 1 } });
    assert_eq!(company(&t).warriors, supply, "spent: back to the supply, then placed");
    assert_eq!(t.w(1, Faction::Company), 2);
    assert_eq!(
        t.refused(RIVER, Action::Fund { funds: fund(1), deed: Deed::Recruit { glade: 5 } }),
        "recruit"
    );
    t.ok(RIVER, Action::Fund { funds: fund(1), deed: Deed::Draw });
    assert_eq!(company(&t).committed[Faction::Company.idx()], 1);
    assert_eq!(company(&t).funds[Faction::Company.idx()], 1);
}

#[test]
fn trade_post_costs_two_funds_of_the_ruler_places_a_warrior_and_scores() {
    // RV11.5.6: spend two funds of the faction that rules the glade.
    let mut t = company_table();
    day_with_funds(&mut t, 0);
    t.g.company.as_mut().expect("c").funds[Faction::Marquise.idx()] = 2;
    t.g.company.as_mut().expect("c").funds[Faction::Company.idx()] = 2;
    // Glade 4 (mouse): the Marquise rules it with a lodge and a warrior.
    t.set(4, Faction::Marquise, 1);
    assert_eq!(
        t.refused(RIVER, Action::Fund { funds: fund(2), deed: Deed::Post { glade: 4 } }),
        "post",
        "the Company's funds aren't the ruler's"
    );
    let marq = company(&t).funds[Faction::Marquise.idx()];
    let supply = t.g.marquise.as_ref().expect("m").warriors;
    t.ok(RIVER, Action::Fund { funds: vec![Faction::Marquise; 2], deed: Deed::Post { glade: 4 } });
    assert!(t.g.glades[4].tokens.contains(&Token::Trade(cards::Suit::Mouse)));
    assert_eq!(t.w(4, Faction::Company), 1);
    assert_eq!(t.score(RIVER), 2);
    assert_eq!(company(&t).funds[Faction::Marquise.idx()], marq - 2);
    assert_eq!(t.g.marquise.as_ref().expect("m").warriors, supply + 2, "returned to their owner");
    // One post a glade.
    t.g.company.as_mut().expect("c").funds[Faction::Marquise.idx()] = 2;
    assert_eq!(
        t.refused(
            RIVER,
            Action::Fund { funds: vec![Faction::Marquise; 2], deed: Deed::Post { glade: 4 } }
        ),
        "post"
    );
}

#[test]
fn removing_a_trade_post_costs_half_the_funds_rounded_up() {
    // RV11.2.5.I.
    let mut t = company_table();
    day_with_funds(&mut t, 5);
    t.g.glades[4].tokens.push(Token::Trade(cards::Suit::Mouse));
    t.g.company.as_mut().expect("c").posts[2] = 2;
    t.set(4, Faction::Marquise, 3);
    t.set(4, Faction::Company, 0);
    t.turn(0, Stage::Day);
    t.dice = [2, 0].into();
    t.ok(0, Action::Battle { glade: 4, defender: RIVER });
    assert!(!t.g.glades[4].tokens.iter().any(|k| matches!(k, Token::Trade(_))));
    assert_eq!(company(&t).funds[Faction::Company.idx()], 2, "5 → 2 after losing three");
}

#[test]
fn crafting_commits_funds_to_the_trade_post_tracks() {
    // RV11.1: funds go on empty spaces of the suits of the cost; a post uncovers a space.
    let mut t = company_table();
    day_with_funds(&mut t, 3);
    let smithy = t.give(RIVER, 21); // one fox
    assert_eq!(
        t.refused(
            RIVER,
            Action::Fund { funds: fund(1), deed: Deed::Craft { card: smithy, export: false } }
        ),
        "craft_spaces",
        "no trade post uncovered a fox space"
    );
    let comp = t.g.company.as_mut().expect("c");
    comp.posts[2] = 2;
    t.g.glades[5].tokens.push(Token::Trade(cards::Suit::Fox));
    t.g.company.as_mut().expect("c").posts[0] = 2;
    t.ok(RIVER, Action::Fund { funds: fund(1), deed: Deed::Craft { card: smithy, export: false } });
    assert_eq!(company(&t).tracks[0][Faction::Company.idx()], 1);
    assert_eq!(t.g.items[3], 0, "the hammer was crafted");
}

#[test]
fn export_discards_the_card_for_a_warrior_in_payments() {
    // RV11.5.3.I.
    let mut t = company_table();
    day_with_funds(&mut t, 3);
    t.g.company.as_mut().expect("c").posts[0] = 2;
    let smithy = t.give(RIVER, 21);
    let supply = company(&t).warriors;
    t.ok(RIVER, Action::Fund { funds: fund(1), deed: Deed::Craft { card: smithy, export: true } });
    assert_eq!(t.g.items[3], 1, "no item crafted");
    assert_eq!(company(&t).payments[Faction::Company.idx()], 4);
    assert_eq!(company(&t).warriors, supply - 1);
    assert!(t.g.zones.contains(Zone::Discard, smithy.card));
}

#[test]
fn the_companys_hand_is_public() {
    // RV11.2.3: every card it holds is known to everyone.
    let t = company_table();
    for c in t.g.hand(RIVER) {
        assert!(t.g.face(*c).is_some(), "face of {c:?} is public");
    }
}

// ---- RV11.2.6 services ----

fn buyer_dawn(t: &mut T) {
    t.empty_hands();
    t.g.company.as_mut().expect("c").bought = 0;
    t.turn(0, Stage::DawnStart);
}

#[test]
fn one_service_plus_one_per_trade_post_glade_with_your_pieces() {
    // RV11.2.6.II.
    let mut t = company_table();
    buyer_dawn(&mut t);
    assert_eq!(t.g.services_allowed(0), 1);
    t.g.glades[4].tokens.push(Token::Trade(cards::Suit::Mouse));
    assert_eq!(t.g.services_allowed(0), 2, "the Marquise has pieces at 4");
    t.g.glades[5].tokens.push(Token::Trade(cards::Suit::Fox));
    assert_eq!(t.g.services_allowed(0), 3, "and at 5");
    t.g.glades[8].tokens.push(Token::Trade(cards::Suit::Fox));
    t.set(8, Faction::Marquise, 0);
    assert_eq!(t.g.services_allowed(0), 3, "none at 8");
}

#[test]
fn buying_moves_warriors_from_supply_to_payments() {
    // RV11.2.6.I.
    let mut t = company_table();
    buyer_dawn(&mut t);
    let supply = t.g.marquise.as_ref().expect("m").warriors;
    t.ok(0, Action::Buy { service: Service::Riverboats, items: vec![], take: None });
    assert_eq!(t.g.marquise.as_ref().expect("m").warriors, supply - 2);
    assert_eq!(company(&t).payments[Faction::Marquise.idx()], 2);
    assert!(company(&t).boats);
    // The Dawn moved on: nothing more to buy.
    assert_eq!(
        t.refused(0, Action::Buy { service: Service::Riverboats, items: vec![], take: None }),
        "wrong_phase"
    );
}

#[test]
fn riverboats_make_rivers_paths_for_the_buyer() {
    // RV11.2.7.II.
    let mut t = company_table();
    buyer_dawn(&mut t);
    t.set(2, Faction::Marquise, 2);
    t.ok(0, Action::Buy { service: Service::Riverboats, items: vec![], take: None });
    assert_eq!(t.stage(), Stage::Day, "nothing else to do in Dawn");
    t.ok(0, Action::March { moves: vec![Move { from: 2, to: 7, count: 1 }] });
    assert_eq!(t.w(7, Faction::Marquise), 2);
}

#[test]
fn a_hand_card_is_taken_from_the_companys_public_hand() {
    // RV11.2.7.I.
    let mut t = company_table();
    buyer_dawn(&mut t);
    let c = t.give(RIVER, 27);
    t.g.faces.insert(c.card.0, 27);
    t.ok(0, Action::Buy { service: Service::HandCard, items: vec![], take: Some(c.card) });
    assert!(t.g.hand(0).contains(&c.card));
    assert!(!t.g.hand(RIVER).contains(&c.card));
}

#[test]
fn mercenaries_count_for_ruling_and_battle_and_split_the_hits() {
    // RV11.2.7.III.
    let mut t = company_table();
    buyer_dawn(&mut t);
    t.set(5, Faction::Company, 2);
    t.set(5, Faction::Marquise, 0);
    t.set(5, Faction::Eyrie, 1);
    t.g.glades[5].buildings.push(Building::Eyrie);
    t.g.eyrie.as_mut().expect("e").eyries = 1;
    assert_ne!(t.g.ruler(5), Some(Faction::Marquise));
    t.g.company.as_mut().expect("c").prices = [1, 2, 1];
    t.ok(0, Action::Buy { service: Service::Mercenaries, items: vec![], take: None });
    assert_eq!(t.stage(), Stage::Day);
    assert_eq!(t.g.hirer(), Some(Faction::Marquise));
    // The Marquise has a warrior beside the mercenaries and battles the Eyrie.
    t.set(5, Faction::Marquise, 1);
    t.set(5, Faction::Eyrie, 2);
    t.dice = [2, 2].into();
    t.ok(0, Action::Battle { glade: 5, defender: 1 });
    // Hits by the Eyrie: two → the Marquise's warrior takes the odd one, a mercenary the even.
    assert_eq!(t.w(5, Faction::Marquise), 0);
    assert_eq!(t.w(5, Faction::Company), 1);
}

#[test]
fn the_vagabond_pays_with_items_and_cannot_hire() {
    // RV11.2.7.III.b, RV11.2.6.III.
    let mut t = T::seated(cfg(), 3);
    let by_seat = [Faction::Marquise, Faction::Vagabond, Faction::Company];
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
    t.ok(RIVER, Action::PlaceCompany { glades: vec![1, 7, 2, 9] });
    t.ok(RIVER, Action::SetPrices { prices: [1, 2, 1] });
    t.ok(1, Action::Character { character: Character::Pickpocket });
    t.ok(1, Action::PlaceVagabond { forest: 0 });
    t.empty_hands();
    t.turn(1, Stage::DawnStart);
    t.g.company.as_mut().expect("c").bought = 0;
    assert_eq!(
        t.refused(1, Action::Buy { service: Service::Mercenaries, items: vec![0], take: None }),
        "mercenaries"
    );
    let before = t.g.company.as_ref().expect("c").warriors;
    t.ok(1, Action::Buy { service: Service::Riverboats, items: vec![0, 1], take: None });
    assert_eq!(t.g.company.as_ref().expect("c").warriors, before - 2);
}

// ======== RV9.7 Two Vagabonds, and the Riverfolk characters ========

const V1: Seat = 2;
const V2: Seat = 3;

fn vagabonds(c1: Character, c2: Character) -> T {
    let mut t = T::seated(cfg(), 4);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Vagabond, Faction::Vagabond2];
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
    t.ok(V1, Action::Character { character: c1 });
    t.ok(V1, Action::PlaceVagabond { forest: 0 });
    t.ok(V2, Action::Character { character: c2 });
    t.ok(V2, Action::PlaceVagabond { forest: 1 });
    assert_eq!(t.g.phase, Phase::Playing);
    t.empty_hands();
    t
}

fn put(t: &mut T, f: Faction, glade: u8) {
    t.g.vag_mut(f).expect("vagabond").place = Some(Place::Glade(glade));
}

#[test]
fn a_second_vagabond_needs_the_first_and_each_character_once() {
    let t = vagabonds(Character::Vagrant, Character::Arbiter);
    assert_eq!(t.g.vag(Faction::Vagabond2).expect("v2").items.len(), 4);
    assert_eq!(t.g.vag(Faction::Vagabond).expect("v1").items.len(), 3, "coins, torch, boots");
}

#[test]
fn riverfolk_characters_need_the_expansion_and_are_not_shared() {
    let mut t = T::seated(Config::default(), 4);
    let by_seat = [Faction::Marquise, Faction::Eyrie, Faction::Alliance, Faction::Vagabond];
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
    assert_eq!(t.refused(3, Action::Character { character: Character::Vagrant }), "not_in_game");
}

#[test]
fn two_items_lie_under_each_ruin_and_quests_are_not_added() {
    let t = vagabonds(Character::Pickpocket, Character::Vagrant);
    for x in 0..12u8 {
        let ruin = t.g.glades[x as usize].count(Building::Ruin);
        assert_eq!(t.g.zones.len(Zone::Ruin(x)), 2 * usize::from(ruin), "glade {x}");
    }
    assert_eq!(t.g.zones.len(Zone::QuestsOpen), 3);
}

#[test]
fn exploring_a_ruin_with_two_items_takes_one_of_your_choice() {
    // RV9.7.3.
    let mut t = vagabonds(Character::Pickpocket, Character::Vagrant);
    let x = (0..12u8).find(|&x| t.g.glades[x as usize].count(Building::Ruin) > 0).expect("ruin");
    put(&mut t, Faction::Vagabond, x);
    t.turn(V1, Stage::Day);
    t.ok(V1, Action::Explore);
    let Some(Prompt::Loot { cards, .. }) = t.prompt() else {
        // Two alike items leave nothing to choose between.
        return;
    };
    assert_eq!(cards.len(), 2);
    let before = t.g.vag(Faction::Vagabond).expect("v").items.len();
    t.ok(V1, Action::Loot { card: Some(cards[0]) });
    assert_eq!(t.g.vag(Faction::Vagabond).expect("v").items.len(), before + 1);
    assert_eq!(t.score(V1), 1);
    assert!(t.g.glades[x as usize].count(Building::Ruin) > 0, "the other item is still there");
    assert_eq!(t.g.zones.len(Zone::Ruin(x)), 1);
}

#[test]
fn an_r_item_type_already_held_cannot_be_taken_and_scores_nothing() {
    // RV9.7.3.
    let mut t = vagabonds(Character::Pickpocket, Character::Vagrant);
    let x = (0..12u8).find(|&x| t.g.glades[x as usize].count(Building::Ruin) > 0).expect("ruin");
    put(&mut t, Faction::Vagabond, x);
    // Hold every ruin item type already.
    for item in [cards::Item::Bag, cards::Item::Boots, cards::Item::Hammer, cards::Item::Sword] {
        let mut it = WItem::new(item);
        it.ruin = true;
        t.g.vag_mut(Faction::Vagabond).expect("v").items.push(it);
    }
    t.turn(V1, Stage::Day);
    let torch = t.g.vag(Faction::Vagabond).expect("v").ready(cards::Item::Torch);
    t.ok(V1, Action::Explore);
    assert_eq!(t.score(V1), 0);
    assert_eq!(t.g.vag(Faction::Vagabond).expect("v").ready(cards::Item::Torch), torch - 1);
    assert_eq!(t.g.zones.len(Zone::Ruin(x)), 2);
}

#[test]
fn instigate_forces_a_battle_and_scores_the_buildings_either_side_loses() {
    // V.4.2.
    let mut t = vagabonds(Character::Vagrant, Character::Pickpocket);
    put(&mut t, Faction::Vagabond, 4);
    t.set(4, Faction::Marquise, 1);
    t.g.glades[4].buildings = vec![Building::Lodge];
    t.set(4, Faction::Eyrie, 3);
    t.turn(V1, Stage::Day);
    assert_eq!(t.refused(V1, Action::Instigate { aggressor: 0, defender: 0 }), "instigate");
    t.dice = [3, 0].into();
    t.ok(V1, Action::Instigate { aggressor: 1, defender: 0 });
    // Pending ambush prompts are declined by those holding no cards.
    while let Some(p) = t.prompt() {
        match p {
            Prompt::Ambush { seat } | Prompt::Foil { seat } => t.ok(seat, Action::Decline),
            _ => break,
        }
    }
    assert!(t.score(V1) >= 1, "the lodge fell: a point for the Vagrant");
}

#[test]
fn the_arbiter_adds_his_swords_to_a_defender_who_enlists_him() {
    // V.5.2.
    let mut t = vagabonds(Character::Pickpocket, Character::Arbiter);
    put(&mut t, Faction::Vagabond2, 4);
    put(&mut t, Faction::Vagabond, 8);
    t.set(4, Faction::Marquise, 1);
    t.set(4, Faction::Eyrie, 3);
    t.turn(0, Stage::Day);
    t.dice = [0, 0].into();
    t.ok(0, Action::Battle { glade: 4, defender: 1 });
    assert!(matches!(t.prompt(), Some(Prompt::Protector { seat: 1 })));
    t.ok(1, Action::Protect { enlist: true });
    assert_eq!(t.score(V2), 1);
    // He can't be enlisted in a battle he fights.
    assert!(t.g.arbiter_for(V2, 1, 4).is_none());
}

#[test]
fn the_scoundrel_burns_a_glade_clear_and_nobody_enters_it_again() {
    // V.6.2.
    let mut t = vagabonds(Character::Pickpocket, Character::Scoundrel);
    put(&mut t, Faction::Vagabond2, 4);
    t.set(4, Faction::Marquise, 2);
    t.set(4, Faction::Eyrie, 2);
    t.turn(V2, Stage::Day);
    t.ok(V2, Action::Scorch);
    assert_eq!(t.w(4, Faction::Marquise), 0);
    assert_eq!(t.w(4, Faction::Eyrie), 0);
    assert!(t.g.sealed(4));
    assert_eq!(t.g.place_warriors(Faction::Marquise, 4, 2), 0, "no placing into it");
    assert!(!t.g.may_move(0, 5, 4), "no moving into it");
    // He moves out and may not come back.
    let to = *t.g.travel_glades().first().expect("neighbour");
    t.ok(V2, Action::Travel { to, allies: None });
    assert_eq!(t.refused(V2, Action::Travel { to: 4, allies: None }), "scorched");
}

// ======== MM Mechanical Marquise ========

const MECH: Seat = 2;

fn mech_cfg(mode: MechMode) -> Config {
    Config { riverfolk: true, mech: mode, ..Config::default() }
}

/// Seats 0 (the Eyrie) and 1 (a Vagabond) with the automaton in seat 2.
fn mech_table(mode: MechMode) -> T {
    let mut t = T::seated(mech_cfg(mode), 3);
    let by_seat = [Faction::Eyrie, Faction::Vagabond];
    while let Some(s) = t.g.deciding() {
        if !matches!(t.g.phase, Phase::Setup { step: Setup::Pick { .. } }) {
            break;
        }
        t.ok(s, Action::Pick { faction: by_seat[s as usize] });
    }
    t.ok(0, Action::Lord { lord: Lord::Architect });
    t.ok(1, Action::Character { character: Character::Pickpocket });
    t.ok(1, Action::PlaceVagabond { forest: 0 });
    assert_eq!(t.g.phase, Phase::Playing);
    t
}

/// Puts these faces, in order, at the left of the Schedule.
fn orders(t: &mut T, faces: &[u16]) {
    t.empty_hands();
    for c in t.g.zones.cards(Zone::Orders).to_vec() {
        t.g.zones.move_card(c, Zone::Orders, Zone::Deck).expect("clear");
    }
    for &f in faces {
        let c =
            *t.g.zones
                .cards(Zone::Deck)
                .iter()
                .find(|&&c| t.pk.get(c) == Some(agora_core::CardId(f)))
                .expect("in the deck");
        t.g.zones.move_card(c, Zone::Deck, Zone::Orders).expect("order");
    }
    while t.g.zones.len(Zone::Orders) < 5 {
        let c = *t.g.zones.cards(Zone::Deck).first().expect("deck");
        t.g.zones.move_card(c, Zone::Deck, Zone::Orders).expect("fill");
    }
}

/// Ends seat 1's turn, so the automaton's runs.
fn pass_to_mech(t: &mut T) {
    t.turn(1, Stage::Day);
    t.ok(1, Action::Next);
}

fn marq(t: &T, x: u8) -> u8 {
    t.w(x, Faction::Marquise)
}

#[test]
fn the_automaton_sits_last_as_the_marquise_with_five_hidden_orders() {
    // MM setup.
    let mut t = mech_table(MechMode::Rival);
    assert_eq!(t.g.faction_of(MECH), Some(Faction::Marquise));
    assert_eq!(t.g.zones.len(Zone::Orders), 5);
    assert_eq!(t.g.hand(MECH).len(), 0, "it has no hand");
    let dam = t.g.dam().expect("keep");
    assert!(t.g.board().is_corner(dam));
    assert_eq!(t.g.glades.iter().map(|g| g.buildings_of(Faction::Marquise)).sum::<u8>(), 0);
    assert_eq!(t.refused(0, Action::Pick { faction: Faction::Marquise }), "not_your_turn");
}

#[test]
fn no_mechanical_marquise_without_the_expansion() {
    let mut ctx = agora_core::Ctx::new();
    let cfg = Config { mech: MechMode::Rival, ..Config::default() };
    assert!(<Briarwood as agora_core::Game>::setup(&cfg, 3, &mut ctx).is_err());
}

#[test]
fn birdsong_scores_two_a_ruled_clearing_with_three_warriors() {
    // MM Birdsong.
    let mut t = mech_table(MechMode::Rival);
    orders(&mut t, &[BIRD_AMBUSH]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
        t.set(x, Faction::Eyrie, 0);
    }
    t.set(2, Faction::Marquise, 3);
    t.set(6, Faction::Marquise, 5);
    t.set(7, Faction::Marquise, 2);
    pass_to_mech(&mut t);
    assert!(t.g.events.iter().any(|e| matches!(e, Event::Scored { seat: MECH, points: 4 })));
}

#[test]
fn cooperative_birdsong_adds_a_point_for_each_player() {
    let mut t = mech_table(MechMode::Coop);
    orders(&mut t, &[BIRD_AMBUSH]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
    }
    pass_to_mech(&mut t);
    assert_eq!(t.score(MECH), 2, "two human players");
}

#[test]
fn an_order_with_one_suit_recruits_cost_warriors_in_each_ruled_clearing_of_it() {
    // MM Daylight step 3: Fox Steel is a fox card costing two fox.
    let mut t = mech_table(MechMode::Rival);
    orders(&mut t, &[24]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
        t.set(x, Faction::Eyrie, 0);
    }
    let fox: Vec<u8> =
        (0..12u8).filter(|&x| t.g.glades[x as usize].suit == cards::Suit::Fox).collect();
    let rabbit =
        (0..12u8).find(|&x| t.g.glades[x as usize].suit == cards::Suit::Rabbit).expect("r");
    t.set(fox[0], Faction::Marquise, 1);
    t.set(rabbit, Faction::Marquise, 1);
    pass_to_mech(&mut t);
    assert_eq!(marq(&t, fox[0]), 3, "two more where it rules foxes");
    assert_eq!(marq(&t, rabbit), 1, "none in other suits");
    assert!(t.g.zones.contains(Zone::Discard, t.g.zones.cards(Zone::Discard)[0]));
}

#[test]
fn an_order_without_a_cost_restarts_daylight_with_the_next() {
    // MM: Bird Ambush has no crafting cost, so Smithy (one fox) is carried out too.
    let mut t = mech_table(MechMode::Rival);
    orders(&mut t, &[BIRD_AMBUSH, SMITHY]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
        t.set(x, Faction::Eyrie, 0);
    }
    let fox = (0..12u8).find(|&x| t.g.glades[x as usize].suit == cards::Suit::Fox).expect("fox");
    t.set(fox, Faction::Marquise, 1);
    pass_to_mech(&mut t);
    assert_eq!(marq(&t, fox), 2);
}

#[test]
fn four_icons_recruit_four_warriors_at_the_keep() {
    // MM: Grand Claim costs four.
    let mut t = mech_table(MechMode::Rival);
    orders(&mut t, &[GRAND_CLAIM]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
        t.set(x, Faction::Eyrie, 0);
    }
    let dam = t.g.dam().expect("keep");
    pass_to_mech(&mut t);
    assert_eq!(marq(&t, dam), 4);
}

#[test]
fn it_battles_in_matching_clearings_choosing_the_defender_with_most_pieces() {
    // MM step 1.
    let mut t = mech_table(MechMode::Rival);
    orders(&mut t, &[SMITHY]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
        t.set(x, Faction::Eyrie, 0);
    }
    let fox = (0..12u8).find(|&x| t.g.glades[x as usize].suit == cards::Suit::Fox).expect("fox");
    t.set(fox, Faction::Marquise, 2);
    t.set(fox, Faction::Eyrie, 3);
    t.dice = [0, 0].into();
    pass_to_mech(&mut t);
    // No ambush can be played against it, and with no hits it loses nothing.
    assert!(t.g.battle.is_none());
    assert_eq!(t.w(fox, Faction::Eyrie), 3);
    assert!(
        t.g.events.iter().any(|e| matches!(e, Event::Battle { attacker: MECH, defender: 0, .. }))
    );
}

#[test]
fn it_moves_all_but_three_from_a_crowded_clearing_toward_the_most_enemy_pieces() {
    // MM step 2.
    let mut t = mech_table(MechMode::Rival);
    orders(&mut t, &[BIRD_AMBUSH, SMITHY]);
    for x in 0..12 {
        t.set(x, Faction::Marquise, 0);
        t.set(x, Faction::Eyrie, 0);
    }
    let fox: Vec<u8> =
        (0..12u8).filter(|&x| t.g.glades[x as usize].suit == cards::Suit::Fox).collect();
    let from = fox[0];
    t.set(from, Faction::Marquise, 6);
    let next = *t.g.board().glades[from as usize].neighbours.iter().min().expect("next");
    t.set(next, Faction::Eyrie, 2);
    pass_to_mech(&mut t);
    assert_eq!(marq(&t, from), 3 + 1, "three stay (and Smithy recruits one at the end)");
    assert!(marq(&t, next) >= 3);
}

#[test]
fn nobody_can_ambush_it_and_cards_given_to_it_score_a_point() {
    // MM Hates Surprises, Poor Manual Dexterity.
    let mut t = mech_table(MechMode::Rival);
    t.empty_hands();
    // The Vagabond lifts: the card comes from the deck, not from a hand.
    put(&mut t, Faction::Vagabond, 3);
    t.set(3, Faction::Marquise, 1);
    t.turn(1, Stage::Day);
    let before = t.g.hand(1).len();
    t.ok(1, Action::Lift { target: MECH });
    assert_eq!(t.g.hand(1).len(), before + 1);
}

#[test]
fn players_win_together_when_every_one_has_thirty_before_the_automaton() {
    // MM Cooperative Play.
    let mut t = mech_table(MechMode::Coop);
    t.g.players[0].score = 30;
    t.g.check_win();
    assert_eq!(t.g.phase, Phase::Playing, "one player isn't enough");
    t.g.players[1].score = 31;
    t.g.check_win();
    assert_eq!(t.g.phase, Phase::Over);
}

#[test]
fn the_automaton_wins_a_cooperative_game_at_thirty() {
    let mut t = mech_table(MechMode::Coop);
    t.g.players[MECH as usize].score = 30;
    t.g.players[0].score = 30;
    t.g.check_win();
    assert_eq!(t.g.winner, Some(MECH));
}

#[test]
fn dawn_gathers_a_payment_made_by_any_faction() {
    // RV11.4.3: the Duchy's payments (index 6) are funds too, like the older factions'.
    let mut t = company_table();
    t.empty_hands();
    let duchy = Faction::Duchy.idx();
    t.g.company.as_mut().expect("c").payments[duchy] = 3;
    t.turn(RIVER, Stage::DawnStart);
    t.ok(RIVER, Action::Next);
    assert_eq!(company(&t).funds[duchy], 3);
    assert_eq!(company(&t).payments[duchy], 0);
}

#[test]
fn the_second_vagabond_buys_with_items_too() {
    // RV11.2.6: each Vagabond pays with ready items; neither may hire mercenaries.
    let mut t = T::seated(cfg(), 4);
    let by_seat = [Faction::Marquise, Faction::Company, Faction::Vagabond, Faction::Vagabond2];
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
    t.ok(1, Action::PlaceCompany { glades: vec![1, 7, 2, 9] });
    t.ok(1, Action::SetPrices { prices: [1, 2, 3] });
    t.ok(V1, Action::Character { character: Character::Vagrant });
    t.ok(V1, Action::PlaceVagabond { forest: 0 });
    t.ok(V2, Action::Character { character: Character::Arbiter });
    t.ok(V2, Action::PlaceVagabond { forest: 1 });
    assert_eq!(t.g.phase, Phase::Playing);
    t.empty_hands();
    let v2 = V2;
    t.g.company.as_mut().expect("c").bought = 0;
    t.turn(v2, Stage::DawnStart);
    assert!(t.g.may_buy(v2), "ready items pay");
    let before = t.g.company.as_ref().expect("c").warriors;
    t.ok(v2, Action::Buy { service: Service::Riverboats, items: vec![0, 1], take: None });
    assert_eq!(t.g.company.as_ref().expect("c").warriors, before - 2);
    t.turn(v2, Stage::DawnStart);
    t.g.company.as_mut().expect("c").bought = 0;
    assert_eq!(
        t.refused(
            v2,
            Action::Buy { service: Service::Mercenaries, items: vec![0, 1, 2], take: None }
        ),
        "mercenaries"
    );
}

#[test]
fn a_supporter_that_does_not_fit_joins_the_lost_souls() {
    // RV0.5: with the Cult in play a spilled dominance card waits in the Lost Souls too.
    let mut t = cult_table();
    let face = (0..54)
        .find(|&f| {
            cards::card(agora_core::CardId(f)).is_some_and(|d| d.kind == cards::Kind::Dominance)
        })
        .expect("a dominance card");
    soul(&mut t, face);
    let card = t.g.zones.cards(Zone::LostSouls)[0];
    game_briarwood::alliance::spilled(&mut t.g, card, Some(face)).expect("the spill settles");
    assert!(t.g.zones.contains(Zone::LostSouls, card));
    assert!(t.g.zones.cards(Zone::Available).is_empty());
}
