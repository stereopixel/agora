//! The Woodland Alliance (R8) on hand-built positions, three players.
//!
//! After `alliance()`: seat 0 is the Marquise (dam, mill at 0, workshop at 1, lodge at 4, a warrior
//! everywhere but 11), seat 1 the Eyrie (eyrie and six warriors at 11, the Architect), seat 2
//! the Alliance with no supporters (the tests deal the ones they need), and it is the Eyrie's turn.
//! Standard board suits: 0 A, 1 C, 2 T, 3 T, 4 T, 5 A, 6 C, 7 C, 8 A, 9 T, 10 C, 11 A
//! (A fox, C rabbit, T mouse).

mod common;

use agora_core::{Game, Seat, SeatKnowledge};
use common::*;
use game_briarwood::woods::Token;
use game_briarwood::*;

const RIS: Seat = 2;
const RABBIT_STEEL: u16 = LONG_WALK; // any Rabbit card
const FOX: [u16; 3] = [SMITHY, FOX_KETTLE, WALKING_BOOTS];
const RABBIT: [u16; 7] = [RABBIT_EXCHANGE, BOOTMAKER, WAR_BURROW, 10, 12, 13, 14];
/// Any Mouse card (glade 9 is a mouse glade).
const MOUSE_CARD: u16 = EAVESDROPPERS;

fn alliance() -> T {
    let mut t = T::seated(Config::default(), 3);
    // R5.1.1: with these draws turn order is [1, 2, 0]; picks run from the last player.
    assert_eq!(t.g.order, vec![1, 2, 0]);
    t.ok(SAW, Action::Pick { faction: Faction::Marquise });
    t.ok(RIS, Action::Pick { faction: Faction::Alliance });
    t.ok(EYRIE, Action::Pick { faction: Faction::Eyrie });
    t.ok(SAW, Action::PlaceDam { glade: 0 });
    t.ok(SAW, Action::PlaceWorks { works: Works::Mill, glade: 0 });
    t.ok(SAW, Action::PlaceWorks { works: Works::Workshop, glade: 1 });
    t.ok(SAW, Action::PlaceWorks { works: Works::Lodge, glade: 4 });
    t.ok(EYRIE, Action::Lord { lord: Lord::Architect });
    assert_eq!(t.g.phase, Phase::Playing);
    for c in t.g.supporters().to_vec() {
        t.g.zones.move_card(c, Zone::Supporters, Zone::Deck).expect("clear");
    }
    t
}

/// Puts a deck card with `face` among the supporters.
fn support(t: &mut T, face: u16) -> Played {
    let p = t.give(RIS, face);
    t.g.zones.move_card(p.card, Zone::Hand(RIS), Zone::Supporters).expect("support");
    p
}

fn unrest(t: &mut T, glade: u8) {
    t.g.glades[usize::from(glade)].tokens.push(Token::Unrest);
    t.g.alliance.as_mut().expect("alliance").unrest -= 1;
}

fn den(t: &mut T, glade: u8) {
    t.g.glades[usize::from(glade)].buildings.push(Building::Den);
}

fn captains(t: &mut T, n: u8) {
    let r = t.g.alliance.as_mut().expect("alliance");
    r.captains = n;
    r.warriors -= n;
}

fn r(t: &T) -> &Alliance {
    t.g.alliance.as_ref().expect("alliance")
}

fn march(from: u8, to: u8) -> Action {
    Action::March { moves: vec![Move { from, to, count: 1 }] }
}

fn ranked_last(t: &T) -> Seat {
    t.g.outcome().expect("over").0.last().expect("seats").seat
}

#[test]
fn setup_deals_three_supporters_face_down() {
    // R8.3
    let mut t = T::seated(Config::default(), 3);
    t.ok(SAW, Action::Pick { faction: Faction::Marquise });
    t.ok(RIS, Action::Pick { faction: Faction::Alliance });
    t.ok(EYRIE, Action::Pick { faction: Faction::Eyrie });
    assert_eq!(t.g.supporters().len(), 3);
    assert_eq!(r(&t), &Alliance { warriors: 10, unrest: 10, captains: 0 });
    assert!(
        t.g.supporters().iter().all(|c| t.shown[2].contains(c)),
        "only the Alliance reads them"
    );
    assert_eq!(t.g.dens_in_box().len(), 3);
    // R5.1.3: with three players the dominance cards stay in.
    assert_eq!(t.g.zones.len(Zone::Deck), 54 - 12);
}

#[test]
fn two_players_do_not_pick_the_alliance() {
    // R5.1.1
    let mut t = T::new(Config::default());
    assert_eq!(t.refused(0, Action::Pick { faction: Faction::Alliance }), "faction_taken");
}

#[test]
fn an_uprising_clears_the_glade_and_sets_up_a_den() {
    // R8.4.1
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    unrest(&mut t, 2);
    unrest(&mut t, 4);
    t.g.glades[9].buildings.push(Building::Workshop);
    t.g.marquise.as_mut().expect("saw").built[1] += 1;
    let a = support(&mut t, MOUSE_CARD);
    let b = support(&mut t, BIRD_AMBUSH);
    let c = support(&mut t, RABBIT_STEEL);
    t.turn(RIS, Stage::Dawn { step: 0 });
    // I: restless only; II: two supporters of the glade's suit.
    assert_eq!(
        t.refused(RIS, Action::Uprising { glade: 0, supporters: vec![a, b] }),
        "uprising_where"
    );
    assert_eq!(
        t.refused(RIS, Action::Uprising { glade: 9, supporters: vec![a, c] }),
        "supporter_suit"
    );
    assert_eq!(t.refused(RIS, Action::Uprising { glade: 9, supporters: vec![a] }), "uprising_cost");
    t.ok(RIS, Action::Uprising { glade: 9, supporters: vec![a, b] });
    // III: enemies gone (a point for the workshop), the den, a warrior per restless Mouse glade.
    assert_eq!(t.w(9, Faction::Marquise), 0);
    assert_eq!(t.g.glades[9].count(Building::Workshop), 0);
    assert_eq!(t.g.glades[9].count(Building::Den), 1);
    assert_eq!(t.score(RIS), 1);
    assert_eq!(t.w(9, Faction::Alliance), 3);
    assert_eq!(r(&t), &Alliance { warriors: 6, unrest: 7, captains: 1 });
    assert_eq!(t.g.dens_in_box().len(), 2);
    assert_eq!(t.g.supporters().len(), 1);
}

#[test]
fn stirring_follows_the_track_adjacency_and_crackdowns() {
    // R8.4.2, R8.3.5
    let mut t = alliance();
    let s: Vec<Played> = [MOUSE_CARD, FOX_KETTLE, WALKING_BOOTS, 25, 26]
        .iter()
        .map(|&f| support(&mut t, f))
        .collect();
    t.turn(RIS, Stage::Dawn { step: 1 });
    // I: nothing restless yet, so anywhere; the first costs one and scores nothing.
    t.ok(RIS, Action::Stir { glade: 9, supporters: vec![s[0]] });
    assert_eq!(t.score(RIS), 0);
    assert_eq!(t.refused(RIS, Action::Stir { glade: 0, supporters: vec![s[1]] }), "stir_where");
    // II: the second costs one, and one more where an enemy has three warriors.
    t.set(8, Faction::Eyrie, 3);
    assert_eq!(t.refused(RIS, Action::Stir { glade: 8, supporters: vec![s[1]] }), "stir_cost");
    t.ok(RIS, Action::Stir { glade: 8, supporters: vec![s[1], s[2]] });
    assert_eq!(t.score(RIS), 1, "III: the second space scores one");
    assert_eq!(r(&t).unrest, 8);
}

#[test]
fn the_alliance_defends_with_the_higher_roll() {
    // R8.2.2
    let mut t = alliance();
    t.empty_hands();
    t.set(11, Faction::Alliance, 3);
    t.turn(EYRIE, Stage::Day);
    t.g.turn.as_mut().expect("turn").todo = vec![EdictSlot { column: Column::Battle, card: None }];
    t.g.turn.as_mut().expect("turn").column = 2;
    t.dice = [3, 1].into();
    let slot = EdictSlot { column: Column::Battle, card: None };
    t.ok(EYRIE, Action::EdictBattle { slot, glade: 11, defender: RIS });
    assert_eq!(t.w(11, Faction::Alliance), 2, "the Eyrie deals only the lower roll");
    assert_eq!(t.w(11, Faction::Eyrie), 3, "the Alliance deals the higher");
}

#[test]
fn moving_into_a_restless_glade_costs_a_matching_card() {
    // R8.2.6, R12.1
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    let card = t.give(SAW, MOUSE_CARD);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, march(8, 9));
    assert_eq!(t.prompt(), Some(Prompt::Outcry { seat: SAW, glade: 9 }));
    // The card goes in face down: showing it is refused.
    assert_eq!(
        t.refused(SAW, Action::Outcry { card: card.card, face: Some(card.face) }),
        "not_now"
    );
    t.ok(SAW, Action::Outcry { card: card.card, face: None });
    assert_eq!(t.g.supporters(), [card.card]);
    assert!(t.shown[2].contains(&card.card), "the Alliance reads it");
    assert!(t.g.hand(SAW).is_empty());
    assert_eq!(t.g.claims.len(), 1);
}

#[test]
fn with_no_matching_card_the_hand_is_shown_and_the_alliance_draws() {
    // R8.2.6
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    let card = t.give(SAW, RABBIT_STEEL);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, march(8, 9));
    t.ok(SAW, Action::NoMatch);
    assert!(t.shown[2].contains(&card.card));
    assert_eq!(t.g.supporters().len(), 1, "a card from the deck");
    assert_eq!(t.g.hand(SAW).len(), 1);
}

#[test]
fn an_empty_hand_has_nothing_to_give() {
    // R8.2.6
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, march(8, 9));
    assert_eq!(t.prompt(), None, "answered by itself");
    assert_eq!(t.g.supporters().len(), 1);
}

#[test]
fn removing_unrest_is_an_outcry_but_the_alliance_moving_is_not() {
    // R8.2.6
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 11);
    t.set(11, Faction::Alliance, 0);
    t.turn(EYRIE, Stage::Day);
    t.g.turn.as_mut().expect("turn").todo = vec![EdictSlot { column: Column::Battle, card: None }];
    t.g.turn.as_mut().expect("turn").column = 2;
    let slot = EdictSlot { column: Column::Battle, card: None };
    t.give(EYRIE, FOX[0]);
    t.ok(EYRIE, Action::EdictBattle { slot, glade: 11, defender: RIS });
    assert_eq!(t.score(EYRIE), 1);
    assert_eq!(t.prompt(), Some(Prompt::Outcry { seat: EYRIE, glade: 11 }));
    assert_eq!(r(&t).unrest, 10, "the token is back");

    let mut t = alliance();
    unrest(&mut t, 9);
    t.set(8, Faction::Alliance, 2);
    captains(&mut t, 1);
    t.turn(RIS, Stage::Dusk { step: 0 });
    t.set(8, Faction::Marquise, 0);
    t.ok(RIS, Action::RaidMove { step: Move { from: 8, to: 9, count: 1 } });
    assert!(!t.g.prompts.iter().any(|p| matches!(p, Prompt::Outcry { .. })));
}

#[test]
fn a_false_match_is_found_out_when_the_card_is_shown() {
    // R12.1: the Marquise gives a Rabbit card for a Mouse glade; the Alliance spends it.
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    unrest(&mut t, 8);
    let lie = t.give(SAW, RABBIT_STEEL);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, march(8, 9));
    t.ok(SAW, Action::Outcry { card: lie.card, face: None });
    assert_eq!(t.g.phase, Phase::Playing, "nobody can know yet");
    t.turn(RIS, Stage::Dawn { step: 1 });
    t.ok(RIS, Action::Stir { glade: 10, supporters: vec![lie] });
    assert_eq!(t.g.phase, Phase::Over);
    assert_eq!(t.g.revoked, Some(SAW));
    assert_eq!(ranked_last(&t), SAW);
}

#[test]
fn a_false_no_match_is_found_out_when_the_card_is_shown() {
    // R12.1, R8.2.6
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    t.give(SAW, MOUSE_CARD);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, march(8, 9));
    t.ok(SAW, Action::NoMatch);
    // The game ends with the held Mouse card still in hand: the false claim is shown.
    t.g.players[usize::from(SAW)].score = 30;
    t.ok(SAW, Action::Next);
    assert_eq!(t.g.phase, Phase::Over);
    assert_eq!(t.g.revoked, Some(SAW));
    assert_eq!(ranked_last(&t), SAW);
}

#[test]
fn every_claimed_card_is_shown_when_the_game_ends() {
    // R12.1: even a winner's lie costs the game.
    for (face, forfeits) in [(MOUSE_CARD, true), (RABBIT_STEEL, false)] {
        let mut t = alliance();
        t.empty_hands();
        unrest(&mut t, 9);
        t.give(SAW, face);
        t.turn(SAW, Stage::Day);
        t.ok(SAW, march(8, 9));
        t.ok(SAW, Action::NoMatch);
        t.g.players[usize::from(SAW)].score = 30;
        t.ok(SAW, Action::Next);
        assert_eq!(t.g.phase, Phase::Over);
        assert_eq!(t.g.revoked, forfeits.then_some(SAW));
        assert_eq!(ranked_last(&t) == SAW, forfeits);
    }
}

#[test]
fn without_a_den_the_pile_holds_five() {
    // R8.2.3.I
    let mut t = alliance();
    t.empty_hands();
    for &f in &RABBIT[..5] {
        support(&mut t, f);
    }
    unrest(&mut t, 9);
    let card = t.give(SAW, MOUSE_CARD);
    t.turn(SAW, Stage::Day);
    t.ok(SAW, march(8, 9));
    assert_eq!(t.refused(SAW, Action::Outcry { card: card.card, face: None }), "not_now");
    t.ok(SAW, Action::Outcry { card: card.card, face: Some(card.face) });
    assert_eq!(t.g.supporters().len(), 5);
    assert!(t.g.zones.contains(Zone::Discard, card.card), "it didn't fit");
    // A drawn card that doesn't fit is shown and discarded too.
    let before = t.g.zones.len(Zone::Discard);
    t.turn(SAW, Stage::Day);
    t.set(8, Faction::Marquise, 1);
    // Its hand is empty now: the draw happens by itself.
    t.ok(SAW, march(8, 9));
    assert_eq!(t.g.supporters().len(), 5);
    assert_eq!(t.g.zones.len(Zone::Discard), before + 1);
    // With a den out it holds any number.
    den(&mut t, 5);
    assert!(!t.g.supporters_full());
}

#[test]
fn losing_a_den_costs_supporters_and_captains() {
    // R8.2.4
    let mut t = alliance();
    t.empty_hands();
    den(&mut t, 11);
    captains(&mut t, 3);
    let fox: Vec<Played> =
        [SMITHY, FOX_KETTLE, BIRD_AMBUSH].iter().map(|&f| support(&mut t, f)).collect();
    for &f in &RABBIT[..7] {
        support(&mut t, f);
    }
    t.turn(EYRIE, Stage::Day);
    t.g.turn.as_mut().expect("turn").todo = vec![EdictSlot { column: Column::Battle, card: None }];
    t.g.turn.as_mut().expect("turn").column = 2;
    let slot = EdictSlot { column: Column::Battle, card: None };
    t.ok(EYRIE, Action::EdictBattle { slot, glade: 11, defender: RIS });
    assert_eq!(t.g.glades[11].count(Building::Den), 0);
    assert_eq!(r(&t).captains, 1, "half, rounded up, are lost");
    assert_eq!(t.prompt(), Some(Prompt::Purge { seat: RIS, glade: 11 }));
    // Every Fox and Bird supporter goes.
    t.ok(RIS, Action::Purge { cards: fox });
    assert_eq!(t.g.supporters().len(), 7);
    // No den left: down to five.
    assert_eq!(t.prompt(), Some(Prompt::Trim { seat: RIS }));
    let two: Vec<Played> = t.g.supporters()[..2]
        .to_vec()
        .iter()
        .map(|&card| Played { card, face: t.face(card) })
        .collect();
    t.ok(RIS, Action::Trim { cards: two });
    assert_eq!(t.g.supporters().len(), 5);
}

#[test]
fn holding_back_a_matching_supporter_forfeits() {
    // R8.2.4, R12.1
    let mut t = alliance();
    t.empty_hands();
    den(&mut t, 11);
    let kept = support(&mut t, SMITHY);
    t.turn(EYRIE, Stage::Day);
    t.g.turn.as_mut().expect("turn").todo = vec![EdictSlot { column: Column::Battle, card: None }];
    t.g.turn.as_mut().expect("turn").column = 2;
    let slot = EdictSlot { column: Column::Battle, card: None };
    t.ok(EYRIE, Action::EdictBattle { slot, glade: 11, defender: RIS });
    t.ok(RIS, Action::Purge { cards: vec![] });
    t.g.players[usize::from(EYRIE)].score = 30;
    t.turn(EYRIE, Stage::Day);
    t.g.turn.as_mut().expect("turn").column = 4;
    t.ok(EYRIE, Action::Next);
    assert_eq!(t.g.revoked, Some(RIS), "shown at the end: {kept:?}");
}

#[test]
fn rally_and_drill() {
    // R8.5.2, R8.5.3
    let mut t = alliance();
    t.empty_hands();
    den(&mut t, 9);
    let a = t.give(RIS, RABBIT_STEEL);
    let b = t.give(RIS, MOUSE_CARD);
    t.turn(RIS, Stage::Day);
    t.ok(RIS, Action::Rally { card: a.card, face: None });
    assert_eq!(t.g.supporters(), [a.card]);
    assert_eq!(t.refused(RIS, Action::Drill { card: a }), "not_in_hand");
    t.ok(RIS, Action::Drill { card: b });
    assert_eq!(r(&t), &Alliance { warriors: 9, unrest: 10, captains: 1 });
    let c = t.give(RIS, RABBIT[1]);
    assert_eq!(t.refused(RIS, Action::Drill { card: c }), "drill_suit");
}

#[test]
fn the_alliance_crafts_with_its_unrest() {
    // R8.2.1
    let mut t = alliance();
    t.empty_hands();
    unrest(&mut t, 9);
    let hammer = t.give(RIS, SMITHY);
    let kettle = t.give(RIS, MOUSE_KETTLE);
    t.turn(RIS, Stage::Day);
    assert_eq!(
        t.refused(RIS, Action::Craft { card: hammer.card, face: hammer.face, glades: vec![0] }),
        "craft_pieces"
    );
    t.ok(RIS, Action::Craft { card: kettle.card, face: kettle.face, glades: vec![9] });
    assert_eq!(t.score(RIS), 2);
}

#[test]
fn night_raids_one_per_captain_then_dens_add_draws() {
    // R8.6
    let mut t = alliance();
    t.empty_hands();
    den(&mut t, 9);
    captains(&mut t, 3);
    t.set(9, Faction::Marquise, 0);
    t.set(9, Faction::Alliance, 2);
    t.turn(RIS, Stage::Dusk { step: 0 });
    // III: recruit at a den.
    assert_eq!(t.refused(RIS, Action::RaidRecruit { glade: 8 }), "raid_recruit");
    t.ok(RIS, Action::RaidRecruit { glade: 9 });
    assert_eq!(t.w(9, Faction::Alliance), 3);
    // I: a move.
    t.ok(RIS, Action::RaidMove { step: Move { from: 9, to: 8, count: 1 } });
    // IV: organise: the warrior becomes unrest.
    t.ok(RIS, Action::Organise { glade: 8 });
    assert_eq!(t.w(8, Faction::Alliance), 0);
    assert!(t.g.restless(8));
    // Three captains, three raids: Dusk draws one plus one per den out, then the next turn.
    assert_eq!(t.g.hand(RIS).len(), 2);
    assert_ne!(t.g.current(), Some(RIS));
}

#[test]
fn every_legal_action_of_the_alliance_is_accepted() {
    let mut t = alliance();
    unrest(&mut t, 9);
    den(&mut t, 5);
    captains(&mut t, 2);
    t.set(9, Faction::Alliance, 2);
    for &f in &FOX[..3] {
        support(&mut t, f);
    }
    for stage in [Stage::Dawn { step: 1 }, Stage::Day, Stage::Dusk { step: 0 }] {
        t.turn(RIS, stage);
        let sk = SeatKnowledge { seat: RIS, known: t.pk.0.clone() };
        let legal = t.g.legal_actions(&sk);
        assert!(legal.len() > 1, "{stage:?}");
        for a in legal {
            let mut u = t.fork();
            u.ok(RIS, a);
        }
    }
}
