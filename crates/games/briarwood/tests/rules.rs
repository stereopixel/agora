//! Scenario tests on hand-built positions, citing `RULES.md`.
//!
//! The harness knows every face (its shuffles leave slots where they are), so a test deals the
//! exact cards it needs with `give` and sets the board directly.
//!
//! The standard board (R11.1): suits 0 A, 1 C, 2 T, 3 T, 4 T, 5 A, 6 C, 7 C, 8 A, 9 A, 10 C,
//! 11 T; corners 0, 3, 10, 11. After `playing()`: seat 0 is the Marquise (dam, mill at 0,
//! workshop at 1, lodge at 4, a warrior everywhere but 11), seat 1 the Eyrie (eyrie and six
//! warriors at 11, the Architect), and it is the Eyrie's turn.

mod common;

use agora_core::{Game, SeatKnowledge};
use common::*;
use game_briarwood::map::BoardId;
use game_briarwood::woods::Token;
use game_briarwood::*;

// ---- Setup (R5, R6.3, R7.3) ----

#[test]
fn setup_places_both_factions() {
    let t = T::playing();
    let g = &t.g;
    // R6.3.3: a warrior everywhere but the corner opposite the dam.
    for x in 0..12u8 {
        assert_eq!(t.w(x, Faction::Marquise), u8::from(x != 11), "glade {x}");
    }
    assert!(g.glades[0].tokens.contains(&Token::Dam));
    assert_eq!(g.marquise.as_ref().expect("set up").built, [1, 1, 1]);
    // R7.3.2: the Eyrie takes the corner opposite the dam by itself.
    assert_eq!(t.w(11, Faction::Eyrie), 6);
    assert_eq!(g.glades[11].count(Building::Eyrie), 1);
    // R7.3.4: the Architect's Stewards.
    assert_eq!(g.eyrie.as_ref().expect("set up").stewards, vec![Column::Recruit, Column::Move]);
    // R5.1.3: three cards each.
    assert!((0..2).all(|s| g.hand(s).len() == 3));
    // R5.1.4: four ruins.
    assert_eq!(g.glades.iter().filter(|x| x.buildings.contains(&Building::Ruin)).count(), 4);
    // The first player is the Eyrie, waiting to add to its Edict.
    assert_eq!(g.current(), Some(EYRIE));
    assert_eq!(t.stage(), Stage::Dawn { step: 1 });
}

#[test]
fn dam_and_starting_buildings_are_placed_by_the_rules() {
    let mut t = T::new(Config::default());
    t.ok(0, Action::Pick { faction: Faction::Marquise });
    // R5.1.1: a faction is picked once.
    assert_eq!(t.refused(1, Action::Pick { faction: Faction::Marquise }), "faction_taken");
    t.ok(1, Action::Pick { faction: Faction::Eyrie });
    // R6.3.2: corners only.
    assert_eq!(t.refused(0, Action::PlaceDam { glade: 5 }), "dam_corner");
    t.ok(0, Action::PlaceDam { glade: 3 });
    // R6.3.4: at the dam or next to it.
    assert_eq!(t.refused(0, Action::PlaceWorks { works: Works::Mill, glade: 9 }), "works_where");
    t.ok(0, Action::PlaceWorks { works: Works::Mill, glade: 3 });
    t.ok(0, Action::PlaceWorks { works: Works::Workshop, glade: 3 });
    // R2.2.3: glade 3 has two slots, both taken.
    assert_eq!(t.refused(0, Action::PlaceWorks { works: Works::Lodge, glade: 3 }), "no_slot");
    t.ok(0, Action::PlaceWorks { works: Works::Lodge, glade: 6 });
    // R7.3.2: opposite the dam (glade 10), placed at once.
    assert_eq!(t.w(10, Faction::Eyrie), 6);
    assert_eq!(t.w(10, Faction::Marquise), 0, "R6.3.3");
}

#[test]
fn advanced_setup_draws_five_and_keeps_three() {
    // R5.3.2
    let mut t = T::new(Config { board: BoardId::Standard, advanced: true, ..Config::default() });
    t.ok(0, Action::Pick { faction: Faction::Marquise });
    t.ok(1, Action::Pick { faction: Faction::Eyrie });
    assert!((0..2).all(|s| t.g.hand(s).len() == 5));
    t.ok(0, Action::PlaceDam { glade: 0 });
    for (works, glade) in [(Works::Mill, 0), (Works::Workshop, 1), (Works::Lodge, 4)] {
        t.ok(0, Action::PlaceWorks { works, glade });
    }
    t.ok(1, Action::Lord { lord: Lord::Marshal });
    assert_eq!(t.g.active_seats().iter().count(), 2, "both choose at once");
    let h = t.g.hand(1).to_vec();
    assert_eq!(t.refused(1, Action::KeepThree { back: vec![h[0]] }), "keep");
    t.ok(1, Action::KeepThree { back: vec![h[0], h[1]] });
    let h = t.g.hand(0).to_vec();
    t.ok(0, Action::KeepThree { back: vec![h[3], h[4]] });
    assert!((0..2).all(|s| t.g.hand(s).len() == 3));
    assert_eq!(t.g.phase, Phase::Playing);
    assert_eq!(t.g.zones.len(Zone::Deck), 50 - 6);
}

#[test]
fn frost_board_deals_four_glades_of_each_suit() {
    // R5.3.1, R5.4
    let mut t = T::new(Config { board: BoardId::Frost, advanced: false, ..Config::default() });
    t.dice = (0..20).map(|i| i * 7 + 3).collect();
    for s in cards::GLADE_SUITS {
        assert_eq!(t.g.glades.iter().filter(|x| x.suit == s).count(), 4);
    }
}

// ---- Moving and ruling (R2.5, R4.2, R7.2.2) ----

#[test]
fn moving_needs_rule_at_one_end() {
    let mut t = T::playing();
    t.turn(SAW, Stage::Day);
    // R4.2.1: the Eyrie rules 11; the Marquise rules 9 (one warrior).
    t.set(9, Faction::Eyrie, 1); // tie at 9: R7.2.2 gives it to the Eyrie
    assert!(t.g.rules(EYRIE, 9));
    assert_eq!(
        t.refused(SAW, Action::March { moves: vec![Move { from: 9, to: 11, count: 1 }] }),
        "move_rule"
    );
    t.ok(SAW, Action::March { moves: vec![Move { from: 8, to: 9, count: 1 }] });
    // R4.2.2: two moves, the same warriors again.
    t.ok(
        SAW,
        Action::March {
            moves: vec![Move { from: 9, to: 8, count: 2 }, Move { from: 8, to: 10, count: 2 }],
        },
    );
    assert_eq!(t.w(10, Faction::Marquise), 3);
    assert_eq!(t.g.turn.as_ref().expect("set up").actions, 1);
}

#[test]
fn old_right_breaks_ties_for_the_eyrie() {
    // R2.5, R7.2.2
    let mut t = T::playing();
    t.set(5, Faction::Eyrie, 1);
    assert_eq!(t.g.ruler(5), Some(Faction::Eyrie));
    t.set(5, Faction::Marquise, 2);
    assert_eq!(t.g.ruler(5), Some(Faction::Marquise));
    // Buildings count, tokens don't.
    t.set(0, Faction::Eyrie, 2);
    assert_eq!(t.g.ruler(0), Some(Faction::Eyrie), "1 warrior + mill against 2: a tie");
}

// ---- Marquise (R6) ----

#[test]
fn dawn_puts_timber_at_each_mill() {
    // R6.4
    let mut t = T::playing();
    t.empty_hands();
    t.g.glades[5].buildings.push(Building::Mill);
    t.g.marquise.as_mut().expect("set up").built[0] = 2;
    t.turn(SAW, Stage::DawnStart);
    t.ok(SAW, Action::Next);
    assert_eq!(t.g.glades[0].tokens.iter().filter(|&&k| k == Token::Timber).count(), 1);
    assert_eq!(t.g.glades[5].tokens.iter().filter(|&&k| k == Token::Timber).count(), 1);
    assert_eq!(t.g.marquise.as_ref().expect("set up").timber, 6);
    assert_eq!(t.stage(), Stage::Day, "nothing else to do in Dawn");
}

#[test]
fn short_of_timber_the_marquise_chooses_its_mills() {
    // R6.4, R1.5.4: two mills, one timber left.
    let mut t = T::playing();
    t.empty_hands();
    t.g.glades[5].buildings.push(Building::Mill);
    t.g.marquise.as_mut().expect("set up").built[0] = 2;
    t.g.marquise.as_mut().expect("set up").timber = 1;
    t.turn(SAW, Stage::DawnStart);
    t.ok(SAW, Action::Next);
    assert_eq!(t.stage(), Stage::Dawn { step: 0 }, "waits on the choice");
    assert_eq!(t.refused(SAW, Action::Next), "timber");
    assert_eq!(t.refused(SAW, Action::Timber { glades: vec![] }), "timber");
    assert_eq!(t.refused(SAW, Action::Timber { glades: vec![0, 5] }), "timber");
    assert_eq!(t.refused(SAW, Action::Timber { glades: vec![1] }), "timber");
    let sk = SeatKnowledge { seat: SAW, known: t.pk.0.clone() };
    let legal = t.g.legal_actions(&sk);
    for glade in [0, 5] {
        assert!(legal.contains(&Action::Timber { glades: vec![glade] }), "{legal:?}");
    }
    t.ok(SAW, Action::Timber { glades: vec![5] });
    assert!(t.g.glades[0].tokens.iter().all(|&k| k != Token::Timber));
    assert_eq!(t.g.glades[5].tokens.iter().filter(|&&k| k == Token::Timber).count(), 1);
    assert_eq!(t.g.marquise.as_ref().expect("set up").timber, 0);
    assert_eq!(t.stage(), Stage::Day);
}

#[test]
fn building_pays_timber_through_ruled_glades_and_scores() {
    // R6.5.4, R6.3.6
    let mut t = T::playing();
    t.turn(SAW, Stage::Day);
    t.g.glades[0].tokens.push(Token::Timber);
    t.g.marquise.as_mut().expect("set up").timber = 7;
    // The second mill costs 1 and scores 1.
    assert_eq!(
        t.refused(SAW, Action::Build { works: Works::Mill, glade: 5, timber: vec![] }),
        "build_cost"
    );
    t.ok(SAW, Action::Build { works: Works::Mill, glade: 5, timber: vec![0] });
    assert_eq!(t.score(SAW), 1);
    assert_eq!(t.g.marquise.as_ref().expect("set up").timber, 8, "timber goes back to the supply");
    // Not where the Eyrie rules.
    assert_eq!(
        t.refused(SAW, Action::Build { works: Works::Workshop, glade: 11, timber: vec![0] }),
        "build_rule"
    );
    // Timber cut off by a glade the Marquise doesn't rule can't be used.
    t.g.glades[10].tokens.push(Token::Timber);
    t.set(5, Faction::Eyrie, 3);
    t.set(8, Faction::Eyrie, 3);
    assert_eq!(
        t.refused(SAW, Action::Build { works: Works::Workshop, glade: 9, timber: vec![10] }),
        "build_timber"
    );
    // The second workshop scores 2.
    t.g.glades[9].tokens.push(Token::Timber);
    t.ok(SAW, Action::Build { works: Works::Workshop, glade: 9, timber: vec![9] });
    assert_eq!(t.score(SAW), 3);
}

#[test]
fn recruit_once_and_hawks_add_actions() {
    // R6.5.3, R6.5
    let mut t = T::playing();
    t.empty_hands();
    let bird = t.give(SAW, BARK_ARMOUR);
    let plain = t.give(SAW, SMITHY);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Recruit { glades: vec![4] });
    assert_eq!(t.w(4, Faction::Marquise), 2);
    assert_eq!(t.refused(SAW, Action::Recruit { glades: vec![4] }), "recruited");
    assert_eq!(t.refused(SAW, Action::Hawk { card: plain }), "hawk");
    t.ok(SAW, Action::Hawk { card: bird });
    assert_eq!(t.g.turn.as_ref().expect("set up").actions, 3);
}

#[test]
fn crafting_comes_before_actions() {
    // R6.5, R4.1
    let mut t = T::playing();
    t.empty_hands();
    let boots = t.give(SAW, LONG_WALK);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Craft { card: boots.card, face: boots.face, glades: vec![1] });
    assert_eq!(t.score(SAW), 1, "R3.2.2: the item's points");
    assert_eq!(t.g.players[0].crafted, vec![cards::Item::Boots]);
    let more = t.give(SAW, SMITHY);
    t.ok(SAW, Action::Recruit { glades: vec![4] });
    assert_eq!(
        t.refused(SAW, Action::Craft { card: more.card, face: more.face, glades: vec![1] }),
        "craft_window"
    );
}

#[test]
fn crafting_needs_matching_unused_pieces() {
    // R4.1.1, R4.1.2, R4.1.4
    let mut t = T::playing();
    t.empty_hands();
    let a = t.give(SAW, LONG_WALK);
    let b = t.give(SAW, RABBIT_EXCHANGE);
    let c = t.give(SAW, SMITHY);
    t.turn(SAW, Stage::Day);
    assert_eq!(
        t.refused(SAW, Action::Craft { card: c.card, face: c.face, glades: vec![1] }),
        "craft_suit"
    );
    t.ok(SAW, Action::Craft { card: a.card, face: a.face, glades: vec![1] });
    // The workshop at 1 is used for this turn.
    t.g.glades[6].buildings.push(Building::Workshop);
    assert_eq!(
        t.refused(SAW, Action::Craft { card: b.card, face: b.face, glades: vec![1, 6] }),
        "craft_pieces"
    );
    t.g.glades[10].buildings.push(Building::Workshop);
    t.ok(SAW, Action::Craft { card: b.card, face: b.face, glades: vec![6, 10] });
    assert!(t.g.has_effect(SAW, cards::Effect::RabbitExchange).is_some(), "R4.1.3");
    // R4.1.4: not a second one.
    let b2 = t.give(SAW, RABBIT_EXCHANGE);
    t.turn(SAW, Stage::Day);
    assert_eq!(
        t.refused(SAW, Action::Craft { card: b2.card, face: b2.face, glades: vec![6, 10] }),
        "craft_duplicate"
    );
    // R4.1.2: no boots left in the supply.
    t.g.items[0] = 0;
    let d = t.give(SAW, WALKING_BOOTS);
    assert_eq!(
        t.refused(SAW, Action::Craft { card: d.card, face: d.face, glades: vec![1] }),
        "craft_item"
    );
}

#[test]
fn overtime_puts_timber_at_a_mill() {
    // R6.5.5
    let mut t = T::playing();
    t.empty_hands();
    let mouse = t.give(SAW, MOUSE_KETTLE);
    let fox = t.give(SAW, SMITHY);
    t.turn(SAW, Stage::Day);
    assert_eq!(t.refused(SAW, Action::Overtime { card: mouse, glade: 0 }), "overtime_suit");
    assert_eq!(t.refused(SAW, Action::Overtime { card: fox, glade: 5 }), "overtime");
    t.ok(SAW, Action::Overtime { card: fox, glade: 0 });
    assert_eq!(t.g.glades[0].tokens.iter().filter(|&&k| k == Token::Timber).count(), 1);
}

#[test]
fn dusk_draws_with_lodge_bonuses_and_discards_to_five() {
    // R6.6, R6.3.6
    let mut t = T::playing();
    t.empty_hands();
    for f in [SMITHY, LONG_WALK, FOX_KETTLE, MOUSE_KETTLE, BIRD_AMBUSH] {
        t.give(SAW, f);
    }
    for x in [5, 8] {
        t.g.glades[x].buildings.push(Building::Lodge);
    }
    t.g.marquise.as_mut().expect("set up").built[2] = 3;
    t.turn(SAW, Stage::DuskStart);
    t.ok(SAW, Action::Next);
    assert_eq!(t.g.hand(SAW).len(), 7, "one plus the third lodge's bonus");
    assert_eq!(t.prompt(), Some(Prompt::Discard { seat: SAW }));
    let h: Vec<Played> =
        t.g.hand(SAW).iter().map(|&c| Played { card: c, face: t.face(c) }).collect();
    assert_eq!(t.refused(SAW, Action::Discard { cards: vec![h[0]] }), "discard");
    t.ok(SAW, Action::Discard { cards: vec![h[0], h[1]] });
    assert_eq!(t.g.hand(SAW).len(), 5);
    assert_eq!(t.g.current(), Some(EYRIE), "the next turn starts");
}

// ---- Battle (R4.3) ----

#[test]
fn attacker_deals_the_higher_roll_capped_by_warriors() {
    // R4.3.3
    let mut t = T::playing();
    t.empty_hands();
    t.set(5, Faction::Marquise, 2);
    t.set(5, Faction::Eyrie, 3);
    t.turn(SAW, Stage::Day);
    t.dice = [1, 3].into();
    t.ok(SAW, Action::Battle { glade: 5, defender: EYRIE });
    assert_eq!(t.w(5, Faction::Eyrie), 1, "3 rolled, capped at 2");
    assert_eq!(t.w(5, Faction::Marquise), 1);
    assert!(t.g.battle.is_none());
    // The Marquise's lost warrior goes back to its supply (no card to mend with).
    // (the test set the glade directly, so only the warrior lost shows in the supply)
    assert_eq!(t.g.marquise.as_ref().expect("set up").warriors, 25 - 11 + 1);
}

#[test]
fn defenceless_defenders_take_an_extra_hit_and_buildings_score() {
    // R4.3.5.II, R3.2.1, R4.3.6
    let mut t = T::playing();
    t.empty_hands();
    t.set(11, Faction::Eyrie, 0);
    t.set(11, Faction::Marquise, 1);
    t.turn(SAW, Stage::Day);
    t.dice = [0, 0].into();
    t.ok(SAW, Action::Battle { glade: 11, defender: EYRIE });
    assert_eq!(t.g.glades[11].count(Building::Eyrie), 0);
    assert_eq!(t.g.eyrie.as_ref().expect("set up").eyries, 0);
    assert_eq!(t.score(SAW), 1);
}

#[test]
fn warriors_go_before_buildings_and_the_owner_picks_which() {
    // R4.3.6
    let mut t = T::playing();
    t.empty_hands();
    t.set(11, Faction::Eyrie, 6);
    t.set(11, Faction::Marquise, 0);
    t.set(0, Faction::Eyrie, 3);
    t.g.glades[0].tokens.push(Token::Timber);
    let w = t.in_play(EYRIE, WAR_BURROW);
    t.turn(EYRIE, Stage::DayStart);
    t.dice = [3, 0].into();
    t.ok(EYRIE, Action::WarBurrow { card: w, glade: 0, defender: SAW });
    // Three hits: the warrior, then two of mill, dam, timber: the Marquise chooses.
    assert_eq!(t.prompt(), Some(Prompt::Losses { seat: SAW, glade: 0, count: 2 }));
    assert_eq!(
        t.refused(SAW, Action::Losses { buildings: vec![Building::Mill], tokens: vec![] }),
        "losses_count"
    );
    t.ok(SAW, Action::Losses { buildings: vec![], tokens: vec![Token::Dam, Token::Timber] });
    assert_eq!(t.g.dam(), None, "R6.2.2: the dam is gone for good");
    assert_eq!(t.g.glades[0].count(Building::Mill), 1);
    assert_eq!(t.score(EYRIE), 2);
}

#[test]
fn an_ambush_hits_twice_before_the_roll() {
    // R4.3.1.II
    let mut t = T::playing();
    t.empty_hands();
    let amb = t.give(EYRIE, FOX_AMBUSH);
    t.set(5, Faction::Marquise, 2);
    t.set(5, Faction::Eyrie, 1);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Battle { glade: 5, defender: EYRIE });
    assert_eq!(t.prompt(), Some(Prompt::Ambush { seat: EYRIE }));
    // A Mouse ambush doesn't match an Fox glade.
    let wrong = t.give(EYRIE, 31);
    assert_eq!(t.refused(EYRIE, Action::Ambush { card: wrong }), "ambush_suit");
    t.ok(EYRIE, Action::Ambush { card: amb });
    assert_eq!(t.w(5, Faction::Marquise), 0);
    assert!(t.g.battle.is_none(), "no attackers left: no roll");
    assert!(t.g.zones.contains(Zone::Discard, amb.card));
}

#[test]
fn a_matching_ambush_foils_one() {
    // R4.3.1.I
    let mut t = T::playing();
    t.empty_hands();
    let amb = t.give(EYRIE, FOX_AMBUSH);
    let foil = t.give(SAW, BIRD_AMBUSH);
    t.set(5, Faction::Marquise, 2);
    t.set(5, Faction::Eyrie, 1);
    t.turn(SAW, Stage::Day);
    t.dice = [2, 0].into();
    t.ok(SAW, Action::Battle { glade: 5, defender: EYRIE });
    t.ok(EYRIE, Action::Ambush { card: amb });
    assert_eq!(t.prompt(), Some(Prompt::Foil { seat: SAW }));
    t.ok(SAW, Action::Ambush { card: foil });
    assert_eq!(t.w(5, Faction::Marquise), 2, "no ambush hits");
    assert_eq!(t.w(5, Faction::Eyrie), 0, "the roll went ahead");
    assert!(
        t.g.zones.contains(Zone::Discard, amb.card) && t.g.zones.contains(Zone::Discard, foil.card)
    );
}

#[test]
fn mending_puts_removed_warriors_at_the_dam() {
    // R6.2.3
    let mut t = T::playing();
    t.empty_hands();
    let card = t.give(SAW, SMITHY);
    t.set(5, Faction::Marquise, 2);
    t.set(5, Faction::Eyrie, 2);
    t.turn(EYRIE, Stage::DayStart);
    let w = t.in_play(EYRIE, WAR_BURROW);
    t.dice = [2, 2].into();
    t.ok(EYRIE, Action::WarBurrow { card: w, glade: 5, defender: SAW });
    t.ok(SAW, Action::Decline); // no ambush
    assert_eq!(t.prompt(), Some(Prompt::Mend { seat: SAW, glade: 5, count: 2 }));
    let wrong = t.give(SAW, MOUSE_KETTLE);
    assert_eq!(t.refused(SAW, Action::Mend { card: wrong }), "mend_suit");
    t.ok(SAW, Action::Mend { card });
    assert_eq!(t.w(0, Faction::Marquise), 3);
}

#[test]
fn mending_in_the_dam_glade_keeps_the_attack_going() {
    // R6.2.4
    let mut t = T::playing();
    t.empty_hands();
    let amb = t.give(EYRIE, FOX_AMBUSH);
    let card = t.give(SAW, SMITHY);
    t.set(0, Faction::Eyrie, 1);
    t.turn(SAW, Stage::Day);
    t.dice = [1, 1].into();
    t.ok(SAW, Action::Battle { glade: 0, defender: EYRIE });
    t.ok(EYRIE, Action::Ambush { card: amb });
    t.ok(SAW, Action::Decline); // no foil
    // Two hits: the warrior, then the mill or the dam.
    t.ok(SAW, Action::Losses { buildings: vec![Building::Mill], tokens: vec![] });
    t.ok(SAW, Action::Mend { card });
    // The mended warrior is back before the check, so the roll happens.
    assert_eq!(t.w(0, Faction::Eyrie), 0);
    assert_eq!(t.w(0, Faction::Marquise), 0, "and the defender's lower roll removed it again");
}

// ---- Battle cards (R10) ----

#[test]
fn bark_armour_ignores_rolled_hits() {
    let mut t = T::playing();
    t.empty_hands();
    let armour = t.in_play(SAW, BARK_ARMOUR);
    t.set(5, Faction::Marquise, 2);
    t.set(5, Faction::Eyrie, 2);
    t.turn(SAW, Stage::Day);
    t.dice = [2, 2].into();
    t.ok(SAW, Action::Battle { glade: 5, defender: EYRIE });
    assert_eq!(t.prompt(), Some(Prompt::Effects { seat: SAW }));
    t.ok(SAW, Action::Effects { cards: vec![armour] });
    assert_eq!(t.w(5, Faction::Marquise), 2);
    assert_eq!(t.w(5, Faction::Eyrie), 0);
    assert!(t.g.zones.contains(Zone::Discard, armour), "discarded");
}

#[test]
fn no_quarter_and_tunnellers_add_hits() {
    let mut t = T::playing();
    t.empty_hands();
    let nq = t.in_play(SAW, NO_QUARTER);
    let tun = t.in_play(EYRIE, TUNNELLERS);
    t.set(5, Faction::Marquise, 3);
    t.set(5, Faction::Eyrie, 3);
    t.turn(SAW, Stage::Day);
    t.dice = [1, 0].into();
    t.ok(SAW, Action::Battle { glade: 5, defender: EYRIE });
    t.ok(SAW, Action::Effects { cards: vec![nq] });
    assert_eq!(t.score(EYRIE), 1, "No Quarter: the defender scores");
    assert_eq!(t.prompt(), Some(Prompt::Effects { seat: EYRIE }), "attacker's effects first");
    t.ok(EYRIE, Action::Effects { cards: vec![tun] });
    assert_eq!(t.w(5, Faction::Eyrie), 1);
    assert_eq!(t.w(5, Faction::Marquise), 2);
    assert!(t.g.zones.contains(Zone::Area(SAW), nq), "No Quarter stays");
    assert!(t.g.zones.contains(Zone::Discard, tun), "Tunnellers is discarded");
}

#[test]
fn pathfinders_are_never_ambushed() {
    let mut t = T::playing();
    t.empty_hands();
    t.in_play(SAW, PATHFINDERS);
    t.give(EYRIE, FOX_AMBUSH);
    t.set(5, Faction::Eyrie, 1);
    t.turn(SAW, Stage::Day);
    t.dice = [1, 0].into();
    t.ok(SAW, Action::Battle { glade: 5, defender: EYRIE });
    assert_eq!(t.prompt(), None);
    assert_eq!(t.w(5, Faction::Eyrie), 0);
}

// ---- Other cards (R10) ----

#[test]
fn grand_claim_scores_ruled_glades_in_dawn() {
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, GRAND_CLAIM);
    t.turn(SAW, Stage::Day);
    assert_eq!(t.refused(SAW, Action::GrandClaim { card: c }), "wrong_phase");
    t.turn(SAW, Stage::DawnFree);
    t.ok(SAW, Action::GrandClaim { card: c });
    assert_eq!(t.score(SAW), 11, "every glade but the Eyrie's corner");
    assert!(t.g.zones.contains(Zone::Discard, c));
}

#[test]
fn tithe_reeve_trades_a_warrior_for_a_card_once() {
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, TITHE_REEVE);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Tithe { card: c, glade: 5 });
    assert_eq!(t.w(5, Faction::Marquise), 0);
    assert_eq!(t.g.hand(SAW).len(), 1);
    assert_eq!(t.refused(SAW, Action::Tithe { card: c, glade: 8 }), "wrong_phase");
}

#[test]
fn rabbit_exchange_draws_for_both() {
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, RABBIT_EXCHANGE);
    t.turn(SAW, Stage::DawnStart);
    t.ok(SAW, Action::Exchange { card: c, target: EYRIE });
    assert_eq!((t.g.hand(SAW).len(), t.g.hand(EYRIE).len()), (1, 1));
    assert_eq!(t.stage(), Stage::Day, "only at the start of Dawn");
}

#[test]
fn bootmaker_moves_at_the_start_of_dusk() {
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, BOOTMAKER);
    t.turn(SAW, Stage::DuskStart);
    t.ok(SAW, Action::Bootmaker { card: c, step: Move { from: 5, to: 9, count: 1 } });
    assert_eq!(t.w(9, Faction::Marquise), 2);
}

#[test]
fn highway_robbery_takes_a_random_card() {
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, HIGHWAY_ROBBERY);
    let taken = t.give(EYRIE, SMITHY);
    t.turn(SAW, Stage::DawnFree);
    t.ok(SAW, Action::Rob { card: c, target: EYRIE });
    assert_eq!(t.g.hand(SAW), &[taken.card]);
    assert!(t.shown[SAW as usize].contains(&taken.card), "only the thief sees it");
    assert_eq!(t.score(EYRIE), 1);
}

#[test]
fn eavesdroppers_show_a_hand_to_one_player() {
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, EAVESDROPPERS);
    let a = t.give(EYRIE, SMITHY);
    let b = t.give(EYRIE, LONG_WALK);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Eavesdrop { card: c, target: EYRIE });
    assert!(t.shown[SAW as usize].ends_with(&[a.card, b.card]));
    // The cards are still the Eyrie's to play.
    assert!([a, b].iter().all(|p| t.holder[&p.card.0] == EYRIE));
}

#[test]
fn wrath_clears_every_enemy_piece_of_its_suit() {
    let mut t = T::playing();
    t.empty_hands();
    let w = t.give(EYRIE, WRATH_RABBIT);
    for x in [1, 6, 10] {
        t.g.glades[x].buildings.push(Building::Eyrie);
    }
    t.g.eyrie.as_mut().expect("set up").eyries = 4;
    t.turn(EYRIE, Stage::DayStart);
    t.ok(EYRIE, Action::Next);
    t.ok(EYRIE, Action::Craft { card: w.card, face: w.face, glades: vec![1, 6, 10] });
    for x in [1u8, 6, 7, 10] {
        assert_eq!(t.w(x, Faction::Marquise), 0, "glade {x}");
    }
    assert_eq!(t.g.glades[1].count(Building::Workshop), 0);
    assert_eq!(t.score(EYRIE), 1, "one point for the workshop");
}

// ---- Eyrie (R7) ----

/// The Eyrie's Day, with `extra` added to the Edict beside the Architect's Stewards.
fn eyrie_day(t: &mut T, extra: &[(u16, Column)]) {
    for &(face, column) in extra {
        let p = t.give(EYRIE, face);
        t.g.zones.move_card(p.card, Zone::Hand(EYRIE), Zone::Edict(column)).expect("edict");
        t.g.faces.insert(p.card.0, face);
    }
    t.turn(EYRIE, Stage::DayStart);
    t.ok(EYRIE, Action::Next);
}

fn steward(column: Column) -> EdictSlot {
    EdictSlot { column, card: None }
}

#[test]
fn the_edict_resolves_column_by_column() {
    // R7.5.2
    let mut t = T::playing();
    t.empty_hands();
    eyrie_day(&mut t, &[]);
    assert_eq!(
        t.refused(
            EYRIE,
            Action::EdictMove {
                slot: steward(Column::Move),
                step: Move { from: 11, to: 9, count: 1 }
            }
        ),
        "edict_slot"
    );
    assert_eq!(t.refused(EYRIE, Action::Next), "edict");
    t.ok(EYRIE, Action::EdictRecruit { slot: steward(Column::Recruit), glade: 11 });
    assert_eq!(t.w(11, Faction::Eyrie), 7);
    t.ok(
        EYRIE,
        Action::EdictMove { slot: steward(Column::Move), step: Move { from: 11, to: 9, count: 3 } },
    );
    t.ok(EYRIE, Action::Next);
    // Dusk runs on its own: the Marquise's turn has begun and waits in its Day.
    assert_eq!(t.g.current(), Some(SAW));
    assert_eq!(t.stage(), Stage::Day);
}

#[test]
fn a_card_of_a_suit_acts_only_in_glades_of_that_suit() {
    // R7.5.2.I–IV
    let mut t = T::playing();
    t.empty_hands();
    eyrie_day(&mut t, &[(MOUSE_KETTLE, Column::Recruit)]);
    let slot = EdictSlot {
        column: Column::Recruit,
        card: Some(t.g.zones.cards(Zone::Edict(Column::Recruit))[0]),
    };
    // Mouse card, but the only eyrie is in a Fox glade: it can't be carried out.
    assert_eq!(t.refused(EYRIE, Action::EdictRecruit { slot, glade: 11 }), "edict_recruit");
    t.ok(EYRIE, Action::EdictRecruit { slot: steward(Column::Recruit), glade: 11 });
    // The Steward is done; the Mouse card can't be; disgrace.
    t.ok(EYRIE, Action::Disgrace { slot });
    assert_eq!(t.prompt(), Some(Prompt::Lord { seat: EYRIE }));
}

#[test]
fn disgrace_costs_bird_points_and_changes_lord() {
    // R7.7
    let mut t = T::playing();
    t.empty_hands();
    t.g.players[EYRIE as usize].score = 5;
    t.g.eyrie.as_mut().expect("set up").warriors = 0;
    eyrie_day(&mut t, &[(BARK_ARMOUR, Column::Build), (SMITHY, Column::Move)]);
    assert_eq!(
        t.refused(EYRIE, Action::EdictRecruit { slot: steward(Column::Recruit), glade: 11 }),
        "edict_recruit"
    );
    // A Disgrace is only for a card that can't be carried out.
    t.g.eyrie.as_mut().expect("set up").warriors = 1;
    assert_eq!(t.refused(EYRIE, Action::Disgrace { slot: steward(Column::Recruit) }), "disgrace");
    t.g.eyrie.as_mut().expect("set up").warriors = 0;
    t.ok(EYRIE, Action::Disgrace { slot: steward(Column::Recruit) });
    assert_eq!(t.score(EYRIE), 2, "two Stewards and one Bird card");
    assert!(COLUMNS.iter().all(|&c| t.g.zones.is_empty(Zone::Edict(c))), "R7.7.2");
    assert_eq!(t.refused(EYRIE, Action::Lord { lord: Lord::Architect }), "lord");
    t.ok(EYRIE, Action::Lord { lord: Lord::Tyrant });
    let c = t.g.eyrie.as_ref().expect("set up");
    assert_eq!(c.stewards, vec![Column::Move, Column::Build]);
    assert_eq!(c.spent, vec![Lord::Architect]);
    assert_eq!(t.g.current(), Some(SAW), "R7.7.4: Day ended, Dusk ran, the turn passed");
}

#[test]
fn all_lords_spent_turn_face_up_again() {
    // R7.7.3.I
    let mut t = T::playing();
    t.empty_hands();
    t.g.eyrie.as_mut().expect("set up").spent = vec![Lord::Orator, Lord::Marshal, Lord::Tyrant];
    t.g.eyrie.as_mut().expect("set up").warriors = 0;
    eyrie_day(&mut t, &[]);
    t.ok(EYRIE, Action::Disgrace { slot: steward(Column::Recruit) });
    t.ok(EYRIE, Action::Lord { lord: Lord::Architect });
    assert!(t.g.eyrie.as_ref().expect("set up").spent.is_empty());
}

#[test]
fn hasty_orders_and_the_bird_limit() {
    // R7.4.1, R7.4.2
    let mut t = T::playing();
    t.empty_hands();
    t.turn(EYRIE, Stage::Dawn { step: 0 });
    // Nothing in hand: the first act of Dawn draws one; the test steps it with a harmless Next.
    t.g.turn.as_mut().expect("set up").stage = Stage::DawnStart;
    t.ok(EYRIE, Action::Next);
    assert_eq!(t.g.hand(EYRIE).len(), 1);
    assert_eq!(t.stage(), Stage::Dawn { step: 1 });
    let a = t.give(EYRIE, BARK_ARMOUR);
    let b = t.give(EYRIE, NO_QUARTER);
    let two_birds = vec![
        EdictAdd { card: a.card, face: a.face, column: Column::Battle },
        EdictAdd { card: b.card, face: b.face, column: Column::Build },
    ];
    assert_eq!(t.refused(EYRIE, Action::Edict { cards: two_birds }), "edict_bird");
    assert_eq!(t.refused(EYRIE, Action::Next), "edict");
    t.ok(
        EYRIE,
        Action::Edict {
            cards: vec![EdictAdd { card: a.card, face: a.face, column: Column::Battle }],
        },
    );
    assert_eq!(t.g.zones.cards(Zone::Edict(Column::Battle)), &[a.card]);
}

#[test]
fn a_new_eyrie_goes_where_warriors_are_fewest() {
    // R7.4.3, R6.2.2
    let mut t = T::playing();
    t.empty_hands();
    t.g.glades[11].buildings.clear();
    t.g.eyrie.as_mut().expect("set up").eyries = 0;
    t.set(5, Faction::Marquise, 0);
    t.set(8, Faction::Marquise, 0);
    let c = t.give(EYRIE, SMITHY);
    t.turn(EYRIE, Stage::Dawn { step: 1 });
    t.ok(
        EYRIE,
        Action::Edict {
            cards: vec![EdictAdd { card: c.card, face: c.face, column: Column::Move }],
        },
    );
    assert_eq!(t.prompt(), Some(Prompt::Eyrie { seat: EYRIE }));
    assert_eq!(t.refused(EYRIE, Action::NewEyrie { glade: 9 }), "eyrie");
    t.ok(EYRIE, Action::NewEyrie { glade: 8 });
    assert_eq!(t.w(8, Faction::Eyrie), 3);
    assert_eq!(t.g.eyrie.as_ref().expect("set up").eyries, 1);
}

#[test]
fn the_eyrie_scores_its_eyries_at_dusk() {
    // R7.6.1, R7.3.6
    let mut t = T::playing();
    t.empty_hands();
    for x in [2, 3, 4] {
        t.g.glades[x].buildings.push(Building::Eyrie);
    }
    t.g.eyrie.as_mut().expect("set up").eyries = 4;
    t.turn(EYRIE, Stage::DuskStart);
    t.ok(EYRIE, Action::Next);
    assert_eq!(t.score(EYRIE), 3);
    assert_eq!(t.g.hand(EYRIE).len(), 2, "R7.6.2: one plus the third space's bonus");
}

#[test]
fn scorn_for_coin_unless_the_architect() {
    // R7.2.3, R7.8.1
    let mut t = T::playing();
    t.empty_hands();
    let k = t.give(EYRIE, FOX_KETTLE);
    eyrie_day(&mut t, &[]);
    // The kettle's icon is Mouse steel: it is crafted in a Mouse glade with an eyrie.
    t.g.glades[9].buildings.push(Building::Eyrie);
    t.ok(EYRIE, Action::Craft { card: k.card, face: k.face, glades: vec![9] });
    assert_eq!(t.score(EYRIE), 2, "the Architect scores the card");
    t.g.eyrie.as_mut().expect("set up").lord = Some(Lord::Marshal);
    let k = t.give(EYRIE, SMITHY);
    eyrie_day(&mut t, &[]);
    t.ok(EYRIE, Action::Craft { card: k.card, face: k.face, glades: vec![11] });
    assert_eq!(t.score(EYRIE), 3, "others score one");
}

#[test]
fn lords_change_recruits_and_battles() {
    // R7.8.2 Orator
    let mut t = T::playing();
    t.empty_hands();
    t.g.eyrie.as_mut().expect("set up").lord = Some(Lord::Orator);
    t.g.eyrie.as_mut().expect("set up").stewards = vec![Column::Recruit, Column::Battle];
    eyrie_day(&mut t, &[]);
    t.ok(EYRIE, Action::EdictRecruit { slot: steward(Column::Recruit), glade: 11 });
    assert_eq!(t.w(11, Faction::Eyrie), 8);

    // R7.8.3 Marshal: one extra hit as attacker.
    let mut t = T::playing();
    t.empty_hands();
    t.g.eyrie.as_mut().expect("set up").lord = Some(Lord::Marshal);
    t.g.eyrie.as_mut().expect("set up").stewards = vec![Column::Move, Column::Battle];
    t.set(11, Faction::Marquise, 2);
    eyrie_day(&mut t, &[]);
    t.ok(
        EYRIE,
        Action::EdictMove { slot: steward(Column::Move), step: Move { from: 11, to: 9, count: 1 } },
    );
    t.dice = [0, 0].into();
    t.ok(EYRIE, Action::EdictBattle { slot: steward(Column::Battle), glade: 11, defender: SAW });
    assert_eq!(t.w(11, Faction::Marquise), 1);

    // R7.8.4 Tyrant: one more point for removing a building in battle.
    let mut t = T::playing();
    t.empty_hands();
    t.g.eyrie.as_mut().expect("set up").lord = Some(Lord::Tyrant);
    t.set(4, Faction::Marquise, 0);
    t.set(4, Faction::Eyrie, 1);
    let w = t.in_play(EYRIE, WAR_BURROW);
    t.turn(EYRIE, Stage::DayStart);
    t.dice = [1, 0].into();
    t.ok(EYRIE, Action::WarBurrow { card: w, glade: 4, defender: SAW });
    assert_eq!(t.g.glades[4].count(Building::Lodge), 0);
    assert_eq!(t.score(EYRIE), 1 + 1, "the lodge, and one more for the Tyrant");
}

#[test]
fn the_eyrie_cant_place_at_the_dam() {
    // R6.2.2
    let mut t = T::playing();
    t.empty_hands();
    t.g.glades[0].buildings.clear();
    t.g.glades[0].buildings.push(Building::Eyrie);
    t.g.eyrie.as_mut().expect("set up").eyries = 2;
    eyrie_day(&mut t, &[]);
    assert_eq!(
        t.refused(EYRIE, Action::EdictRecruit { slot: steward(Column::Recruit), glade: 0 }),
        "edict_recruit"
    );
}

// ---- Cards, victory (R2.1, R3) ----

#[test]
fn an_empty_deck_is_the_discard_pile_shuffled_at_once() {
    // R2.1
    let mut t = T::playing();
    t.empty_hands();
    let c = t.in_play(SAW, TITHE_REEVE);
    // Everything but one card goes to the discard pile.
    let deck = t.g.zones.cards(Zone::Deck).to_vec();
    let last = deck[0];
    for &d in &deck[1..] {
        t.g.zones.move_card(d, Zone::Deck, Zone::Discard).expect("discard");
        t.g.faces.insert(d.0, t.face(d));
    }
    let pile = t.g.zones.len(Zone::Discard);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Tithe { card: c, glade: 5 });
    assert_eq!(t.g.hand(SAW), &[last]);
    assert!(t.g.zones.is_empty(Zone::Discard), "the deck ran out: the pile is the deck at once");
    assert_eq!(t.g.zones.len(Zone::Deck), pile);
    assert!(
        t.g.zones.cards(Zone::Deck).iter().all(|c| t.g.face(*c).is_none()),
        "shuffled: faces unknown"
    );
}

#[test]
fn thirty_points_wins_at_once() {
    // R3.1
    let mut t = T::playing();
    t.empty_hands();
    t.g.players[SAW as usize].score = 29;
    t.g.glades[0].tokens.push(Token::Timber);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, Action::Build { works: Works::Workshop, glade: 5, timber: vec![0] });
    assert_eq!(t.g.winner, Some(SAW));
    assert_eq!(t.g.phase, Phase::Over);
    let o = t.g.outcome().expect("outcome");
    assert_eq!(o.winners().collect::<Vec<_>>(), vec![SAW]);
}

#[test]
fn a_dominance_player_wins_at_dawn_ruling_three_of_its_suit() {
    // R3.3.1.I: the four dominance cards only come with three or more players (R5.1.3); the
    // check itself is the same.
    let mut t = T::playing();
    t.empty_hands();
    t.g.players[EYRIE as usize].dominance = Some(34); // Mouse
    for x in [2, 3, 4] {
        t.set(x, Faction::Eyrie, 2);
    }
    t.turn(SAW, Stage::DuskStart);
    t.ok(SAW, Action::Next);
    assert_eq!(t.g.winner, Some(EYRIE));
    // The bots never play a dominance card, so its achievement is checked here.
    assert!(t.g.achievements(EYRIE).contains(&"briarwood.dominion"));
    assert!(t.g.achievements(SAW).is_empty());
    // R3.3.1: no more points once it is played.
    let mut t = T::playing();
    t.g.players[SAW as usize].dominance = Some(6);
    t.g.score(SAW, 3);
    assert_eq!(t.score(SAW), 0);
}

#[test]
fn legal_actions_are_all_accepted() {
    let t = T::playing();
    let sk = SeatKnowledge { seat: EYRIE, known: t.pk.0.clone() };
    let legal = t.g.legal_actions(&sk);
    assert!(!legal.is_empty());
    for a in legal {
        let mut u = t.fork();
        u.ok(EYRIE, a);
    }
}
