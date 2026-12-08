//! The Vagabond (R9) on hand-built positions, four players.
//!
//! After `table()`: seat 0 is the Marquise (dam, mill at 0, workshop at 1, lodge at 4, a warrior
//! everywhere but 11), seat 1 the Eyrie (eyrie and six warriors at 11, the Architect), seat 2
//! the Alliance, seat 3 the Vagabond (a Pickpocket in forest 0). Hands and supporters are empty and
//! it is the Vagabond's Day. Standard board suits: 0 A, 1 C, 2 T, 3 T, 4 T, 5 A, 6 C, 7 C, 8 A,
//! 9 A, 10 C, 11 T; ruins at 1 (bag), 6 (boots), 7 (hammer) and 9 (sword). The open quests are
//! three Rabbit ones: a letter (kettle, boots), brigands (sword, sword), a boar (torch, crossbow).

mod common;

use agora_core::{CardRef, Seat};
use common::*;
use game_briarwood::cards::Item::{
    self, Bag, Boots, Coins, Crossbow, Hammer, Kettle, Sword, Torch,
};
use game_briarwood::woods::Token;
use game_briarwood::*;

const RIS: Seat = 2;
const WAN: Seat = 3;
const RABBIT: [u16; 6] = [RABBIT_EXCHANGE, BOOTMAKER, WAR_BURROW, 10, 12, LONG_WALK];

fn fresh(character: Character) -> T {
    let mut t = T::seated(Config::default(), 4);
    // R5.1.1: with these draws turn order is [1, 2, 3, 0]; picks run from the last player.
    assert_eq!(t.g.order, vec![1, 2, 3, 0]);
    t.ok(SAW, Action::Pick { faction: Faction::Marquise });
    t.ok(WAN, Action::Pick { faction: Faction::Vagabond });
    t.ok(RIS, Action::Pick { faction: Faction::Alliance });
    t.ok(EYRIE, Action::Pick { faction: Faction::Eyrie });
    t.ok(SAW, Action::PlaceDam { glade: 0 });
    t.ok(SAW, Action::PlaceWorks { works: Works::Mill, glade: 0 });
    t.ok(SAW, Action::PlaceWorks { works: Works::Workshop, glade: 1 });
    t.ok(SAW, Action::PlaceWorks { works: Works::Lodge, glade: 4 });
    t.ok(EYRIE, Action::Lord { lord: Lord::Architect });
    t.ok(WAN, Action::Character { character });
    t.ok(WAN, Action::PlaceVagabond { forest: 0 });
    assert_eq!(t.g.phase, Phase::Playing);
    t
}

fn table() -> T {
    let mut t = fresh(Character::Pickpocket);
    t.empty_hands();
    for c in t.g.supporters().to_vec() {
        t.g.zones.move_card(c, Zone::Supporters, Zone::Deck).expect("clear");
    }
    t.turn(WAN, Stage::Day);
    t
}

fn w(t: &T) -> &Vagabond {
    t.g.vagabond.as_ref().expect("vagabond")
}

fn wm(t: &mut T) -> &mut Vagabond {
    t.g.vagabond.as_mut().expect("vagabond")
}

fn pawn(t: &mut T, glade: u8) {
    wm(t).place = Some(Place::Glade(glade));
}

fn items(t: &mut T, list: &[Item]) {
    wm(t).items = list.iter().map(|&i| WItem::new(i)).collect();
}

fn standing(t: &mut T, f: Faction, s: Standing) {
    wm(t).standing[f.idx()] = s;
}

fn regard(t: &T, f: Faction) -> Standing {
    w(t).standing[f.idx()]
}

fn open_quest(t: &T, id: u16) -> CardRef {
    *t.g.zones.cards(Zone::QuestsOpen).iter().find(|&&c| t.face(c) == id).expect("open")
}

fn travel(to: u8) -> Action {
    Action::Travel { to, allies: None }
}

fn forests_of(t: &T, glade: u8) -> Vec<u8> {
    t.g.board().glades[usize::from(glade)].forests.clone()
}

#[test]
fn setup_deals_a_character_quests_and_ruin_items() {
    // R9.3.
    let t = fresh(Character::Mender);
    let w = w(&t);
    assert_eq!(w.items.iter().map(|i| i.item).collect::<Vec<_>>(), [Boots, Torch, Bag, Hammer]);
    assert!(w.items.iter().all(|i| i.ready()));
    assert_eq!(w.standing, [Standing::Wary; 3]);
    assert_eq!(w.place, Some(Place::Forest(0)));
    assert_eq!(t.g.zones.len(Zone::QuestsOpen), 3);
    assert!(t.g.zones.cards(Zone::QuestsOpen).iter().all(|&c| t.g.face(c).is_some()));
    for x in [2u8, 5, 6, 7] {
        assert_eq!(t.g.zones.len(Zone::Ruin(x)), 1);
        let c = t.g.zones.cards(Zone::Ruin(x))[0];
        assert!(t.g.face(c).is_none(), "R9.3.4: nobody has seen it");
    }
}

#[test]
fn the_pawn_is_no_warrior() {
    // R9.2.2: it rules nothing and stops nobody ruling.
    let mut t = table();
    pawn(&mut t, 2);
    assert_eq!(t.g.ruler(2), Some(Faction::Marquise));
    assert!(t.g.has_pieces(2, Faction::Vagabond));
}

#[test]
fn refresh_turns_up_three_and_two_a_kettle() {
    // R9.4.1: a kettle turned up now doesn't count; the player chooses when there are too many.
    let mut t = table();
    items(&mut t, &[Kettle, Kettle, Boots, Boots, Sword, Sword, Torch]);
    for i in 1..7 {
        wm(&mut t).items[i].up = false;
    }
    t.turn(WAN, Stage::Dawn { step: 0 });
    assert_eq!(w(&t).refresh(), 5);
    assert_eq!(t.refused(WAN, Action::Next), "refresh");
    assert_eq!(t.refused(WAN, Action::Refresh { items: vec![1, 2, 3, 4, 5, 6] }), "refresh");
    assert_eq!(t.refused(WAN, Action::Refresh { items: vec![0, 2, 3, 4, 5] }), "refresh");
    t.ok(WAN, Action::Refresh { items: vec![1, 2, 3, 4, 6] });
    assert!(!w(&t).items[5].up);
    assert_eq!(t.stage(), Stage::Dawn { step: 1 });
}

#[test]
fn slink_goes_anywhere_next_door_for_free() {
    // R9.4.2, R9.2.10: into forests, and even into hostile ground, without boots.
    let mut t = table();
    pawn(&mut t, 2);
    standing(&mut t, Faction::Marquise, Standing::Hostile);
    items(&mut t, &[Torch]);
    t.turn(WAN, Stage::Dawn { step: 1 });
    let far = Place::Glade(10);
    assert_eq!(t.refused(WAN, Action::Slink { to: far, allies: None }), "slink");
    let f = forests_of(&t, 2)[0];
    let mut a = t.fork();
    a.ok(WAN, Action::Slink { to: Place::Forest(f), allies: None });
    assert_eq!(w(&a).place, Some(Place::Forest(f)));
    t.ok(WAN, Action::Slink { to: Place::Glade(5), allies: None });
    assert_eq!(t.g.pawn(), Some(5));
}

#[test]
fn moving_costs_boots_and_more_into_hostile_ground() {
    // R9.5.1, R9.2.3 (no rule needed), R9.2.9.III.b.
    let mut t = table();
    pawn(&mut t, 2);
    items(&mut t, &[Boots, Boots, Boots]);
    t.ok(WAN, travel(5));
    standing(&mut t, Faction::Marquise, Standing::Hostile);
    t.set(10, Faction::Marquise, 1);
    t.ok(WAN, travel(10));
    assert_eq!(w(&t).ready(Boots), 0);
    assert_eq!(t.refused(WAN, travel(5)), "no_item");
}

#[test]
fn a_forest_is_left_into_a_glade_only() {
    // R9.2.10, R9.5.1.
    let mut t = table();
    let glades = t.g.board().forests[0].glades.clone();
    let outside = (0..12u8).find(|x| !glades.contains(x)).expect("outside");
    assert_eq!(t.refused(WAN, travel(outside)), "move");
    t.ok(WAN, travel(glades[0]));
    assert_eq!(t.g.pawn(), Some(glades[0]));
}

#[test]
fn allies_walk_along_and_owe_their_own_outcry() {
    // R9.2.9.II.b, R1.5.5, R8.2.6.
    let mut t = table();
    pawn(&mut t, 2);
    t.set(2, Faction::Marquise, 3);
    t.g.glades[5].tokens.push(Token::Unrest);
    t.g.alliance.as_mut().expect("alliance").unrest -= 1;
    let go =
        Action::Travel { to: 5, allies: Some(Allies { faction: Faction::Marquise, count: 2 }) };
    assert_eq!(t.refused(WAN, go.clone()), "allies");
    standing(&mut t, Faction::Marquise, Standing::Allied);
    let before = t.w(5, Faction::Marquise);
    t.give(SAW, SMITHY); // an Fox card for glade 5
    t.ok(WAN, go);
    assert_eq!((t.w(2, Faction::Marquise), t.w(5, Faction::Marquise)), (1, before + 2));
    assert_eq!(t.prompt(), Some(Prompt::Outcry { seat: SAW, glade: 5 }));
}

#[test]
fn exploring_takes_the_item_under_the_ruin() {
    // R9.5.3.
    let mut t = table();
    pawn(&mut t, 6);
    t.ok(WAN, Action::Explore);
    assert_eq!(t.score(WAN), 1);
    assert!(w(&t).items.contains(&WItem::new(Boots)));
    assert_eq!(t.g.glades[6].count(Building::Ruin), 0);
    assert_eq!(w(&t).ready(Torch), 0);
    pawn(&mut t, 0);
    wm(&mut t).items.push(WItem::new(Torch));
    assert_eq!(t.refused(WAN, Action::Explore), "no_ruin");
}

#[test]
fn aid_gives_a_card_and_wins_regard_step_by_step() {
    // R9.5.4, R9.2.9.I: one, two and three Aids, scoring 1, 2 and 2; the fourth scores 2.
    let mut t = table();
    pawn(&mut t, 6);
    items(&mut t, &[Bag; 3]);
    wm(&mut t).items.extend([WItem::new(Torch); 5]);
    t.g.players[usize::from(SAW)].crafted.push(Kettle);
    let aid = |t: &mut T, face: u16, take| {
        let p = t.give(WAN, face);
        let item = (0..w(t).items.len()).find(|&i| w(t).items[i].ready()).expect("item") as u8;
        t.ok(WAN, Action::Aid { target: SAW, item, card: p.card, take });
        p.card
    };
    let first = aid(&mut t, RABBIT[0], Some(Kettle));
    assert!(t.g.hand(SAW).contains(&first), "the card changed hands");
    assert!(t.shown[usize::from(SAW)].contains(&first), "and only they saw it");
    assert!(w(&t).items.contains(&WItem::new(Kettle)));
    assert!(t.g.players[usize::from(SAW)].crafted.is_empty());
    assert_eq!((regard(&t, Faction::Marquise), t.score(WAN)), (Standing::FriendlyOne, 1));
    aid(&mut t, RABBIT[1], None);
    assert_eq!(regard(&t, Faction::Marquise), Standing::FriendlyOne);
    aid(&mut t, RABBIT[2], None);
    assert_eq!((regard(&t, Faction::Marquise), t.score(WAN)), (Standing::FriendlyTwo, 3));
    for &face in &RABBIT[3..] {
        aid(&mut t, face, None);
    }
    assert_eq!((regard(&t, Faction::Marquise), t.score(WAN)), (Standing::Allied, 5));
    aid(&mut t, BIRD_AMBUSH, None); // R2.1.1
    assert_eq!(t.score(WAN), 7);
}

#[test]
fn aids_count_within_one_turn() {
    // R9.2.9.I.a.
    let mut t = table();
    pawn(&mut t, 6);
    standing(&mut t, Faction::Marquise, Standing::FriendlyOne);
    let p = t.give(WAN, RABBIT[0]);
    t.ok(WAN, Action::Aid { target: SAW, item: 0, card: p.card, take: None });
    assert_eq!(w(&t).aided[0], 1);
    t.empty_hands();
    t.turn(RIS, Stage::Day);
    t.ok(RIS, Action::Next);
    assert_eq!(t.g.current(), Some(WAN));
    assert_eq!(w(&t).aided, [0; 3]);
}

#[test]
fn a_hostile_faction_takes_aid_but_stays_hostile() {
    // R9.2.9.III.c.
    let mut t = table();
    pawn(&mut t, 6);
    standing(&mut t, Faction::Marquise, Standing::Hostile);
    let p = t.give(WAN, RABBIT[0]);
    t.ok(WAN, Action::Aid { target: SAW, item: 0, card: p.card, take: None });
    assert_eq!((regard(&t, Faction::Marquise), t.score(WAN)), (Standing::Hostile, 0));
}

#[test]
fn an_aid_card_that_does_not_match_forfeits_when_shown() {
    // R12.1.
    let mut t = table();
    pawn(&mut t, 6);
    let p = t.give(WAN, SMITHY); // Fox into a Rabbit glade
    t.ok(WAN, Action::Aid { target: SAW, item: 0, card: p.card, take: None });
    t.turn(SAW, Stage::Dusk { step: 2 });
    for face in [FOX_KETTLE, WALKING_BOOTS, WRATH_RABBIT, NO_QUARTER, TUNNELLERS] {
        t.give(SAW, face);
    }
    let hand = t.g.hand(SAW).len();
    t.g.prompts.push(Prompt::Discard { seat: SAW });
    let mut cards = vec![Played { card: p.card, face: SMITHY }];
    for &c in &t.g.hand(SAW)[..hand] {
        if cards.len() < hand - 5 && c != p.card {
            cards.push(Played { card: c, face: t.face(c) });
        }
    }
    t.ok(SAW, Action::Discard { cards });
    assert_eq!(t.g.revoked, Some(WAN));
    let o = t.g.outcome.clone().expect("over");
    assert_eq!(o.0.last().map(|s| s.seat), Some(WAN));
}

#[test]
fn a_quest_scores_by_its_suit_or_draws_two() {
    // R9.5.5.
    let mut t = table();
    pawn(&mut t, 6);
    items(&mut t, &[Kettle, Boots, Sword, Sword]);
    let letter = open_quest(&t, cards::QUEST_BASE);
    let brigands = open_quest(&t, cards::QUEST_BASE + 1);
    pawn(&mut t, 5);
    assert_eq!(t.refused(WAN, Action::Quest { card: letter, draw: false }), "quest_suit");
    pawn(&mut t, 6);
    t.ok(WAN, Action::Quest { card: letter, draw: false });
    assert_eq!(t.score(WAN), 1);
    assert_eq!(t.g.zones.len(Zone::QuestsOpen), 3, "a new one is dealt");
    t.ok(WAN, Action::Quest { card: brigands, draw: false });
    assert_eq!(t.score(WAN), 3, "two Rabbit quests done");
    assert_eq!(w(&t).items.iter().filter(|i| i.up).count(), 0);
    let mut u = table();
    pawn(&mut u, 6);
    items(&mut u, &[Kettle, Boots]);
    let letter = open_quest(&u, cards::QUEST_BASE);
    u.ok(WAN, Action::Quest { card: letter, draw: true });
    assert_eq!((u.score(WAN), u.g.hand(WAN).len()), (0, 2));
}

#[test]
fn a_strike_takes_a_warrior_first_and_makes_an_enemy() {
    // R9.5.6, R9.2.9.III; no Infamy outside battle.
    let mut t = table();
    pawn(&mut t, 1);
    items(&mut t, &[Crossbow, Crossbow, Crossbow]);
    let workshop = Action::Strike { target: SAW, building: Some(Building::Workshop), token: None };
    assert_eq!(t.refused(WAN, workshop.clone()), "strike");
    t.ok(WAN, Action::Strike { target: SAW, building: None, token: None });
    assert_eq!((regard(&t, Faction::Marquise), t.score(WAN)), (Standing::Hostile, 0));
    t.ok(WAN, workshop);
    assert_eq!(t.score(WAN), 1, "R3.2.1");
}

#[test]
fn repair_keeps_an_items_side() {
    // R9.5.7.
    let mut t = table();
    items(&mut t, &[Hammer, Sword]);
    wm(&mut t).items[1] = WItem { item: Sword, up: false, damaged: true, ruin: false };
    t.ok(WAN, Action::Repair { item: 1 });
    assert_eq!(w(&t).items[1], WItem { item: Sword, up: false, damaged: false, ruin: false });
    assert_eq!(w(&t).ready(Hammer), 0);
}

#[test]
fn crafting_takes_hammers_in_a_matching_glade() {
    // R9.2.1.
    let mut t = table();
    pawn(&mut t, 5);
    items(&mut t, &[Hammer, Hammer]);
    let steel = t.give(WAN, 24); // Fox Steel: two Fox
    pawn(&mut t, 6);
    let craft = |x| Action::Craft { card: steel.card, face: steel.face, glades: vec![x; 2] };
    assert_eq!(t.refused(WAN, craft(6)), "craft_suit");
    pawn(&mut t, 5);
    t.ok(WAN, craft(5));
    assert!(w(&t).items.contains(&WItem::new(Sword)), "straight into the pack");
    assert!(t.g.players[usize::from(WAN)].crafted.is_empty());
    assert_eq!((t.score(WAN), w(&t).ready(Hammer)), (2, 0));
}

/// The Vagabond at 5 with these items against the Eyrie's `warriors` there.
fn duel(list: &[Item], warriors: u8) -> T {
    let mut t = table();
    pawn(&mut t, 5);
    items(&mut t, list);
    t.set(5, Faction::Eyrie, warriors);
    t.set(5, Faction::Marquise, 0);
    t
}

#[test]
fn swords_cap_his_rolls_and_hits_damage_items() {
    // R9.5.2, R9.2.6, R9.2.7.
    let mut t = duel(&[Sword, Boots, Torch], 3);
    t.dice.extend([3, 2]);
    t.ok(WAN, Action::Battle { glade: 5, defender: EYRIE });
    assert_eq!(t.prompt(), Some(Prompt::Damage { seat: WAN, count: 2 }));
    assert_eq!(t.refused(WAN, Action::Damage { items: vec![1], allies: 0 }), "damage");
    t.ok(WAN, Action::Damage { items: vec![1, 2], allies: 0 });
    assert!(w(&t).items[1].damaged && w(&t).items[2].damaged);
    assert_eq!(t.w(5, Faction::Eyrie), 2, "one sword, one rolled hit");
    assert_eq!(regard(&t, Faction::Eyrie), Standing::Hostile);
    assert!(t.g.battle.is_none());
}

#[test]
fn without_a_sword_he_is_defenceless_and_extra_hits_are_ignored() {
    // R9.2.4, R9.2.7.
    let mut t = table();
    pawn(&mut t, 5);
    items(&mut t, &[Boots]);
    t.set(5, Faction::Eyrie, 3);
    t.turn(EYRIE, Stage::DayStart);
    let burrow = t.in_play(EYRIE, WAR_BURROW);
    t.dice.extend([3, 3]);
    t.ok(EYRIE, Action::WarBurrow { card: burrow, glade: 5, defender: WAN });
    assert!(w(&t).items[0].damaged);
    assert!(t.g.battle.is_none(), "the rest are ignored");
    assert_eq!(t.w(5, Faction::Eyrie), 3, "no sword, no rolled hits");
    assert_eq!(t.g.pawn(), Some(5), "R9.2.2: never removed");
}

#[test]
fn infamy_scores_every_piece_but_the_first_blood() {
    // R9.2.9.III.a.
    let mut t = duel(&[Sword, Sword, Sword], 2);
    t.g.glades[5].buildings.push(Building::Eyrie);
    t.g.eyrie.as_mut().expect("eyrie").eyries += 1;
    t.dice.extend([3, 0]);
    t.ok(WAN, Action::Battle { glade: 5, defender: EYRIE });
    // Three hits: two warriors and the eyrie. 1 for the eyrie, 2 of Infamy.
    assert_eq!(t.w(5, Faction::Eyrie), 0);
    assert_eq!((regard(&t, Faction::Eyrie), t.score(WAN)), (Standing::Hostile, 3));
}

#[test]
fn allies_fight_as_his_own_and_resent_bearing_the_brunt() {
    // R9.2.9.II.c, II.d.
    let mut t = duel(&[Sword, Boots], 4);
    t.set(5, Faction::Marquise, 2);
    standing(&mut t, Faction::Marquise, Standing::Allied);
    t.dice.extend([3, 2]);
    t.ok(WAN, Action::Battle { glade: 5, defender: EYRIE });
    assert_eq!(t.prompt(), Some(Prompt::Allies { seat: WAN }));
    t.ok(WAN, Action::Allies { faction: Some(Faction::Marquise) });
    assert_eq!(t.prompt(), Some(Prompt::Damage { seat: WAN, count: 2 }));
    assert_eq!(t.refused(WAN, Action::Damage { items: vec![], allies: 0 }), "damage");
    let mut u = t.fork();
    u.ok(WAN, Action::Damage { items: vec![1], allies: 1 });
    assert_eq!(regard(&u, Faction::Marquise), Standing::Allied, "an even share is borne");
    assert_eq!(u.w(5, Faction::Eyrie), 1, "cap: two allies and a sword");
    t.ok(WAN, Action::Damage { items: vec![], allies: 2 });
    assert_eq!(t.w(5, Faction::Marquise), 0);
    assert_eq!(regard(&t, Faction::Marquise), Standing::Hostile);
}

#[test]
fn removing_everything_damages_three_items() {
    // R9.2.2.I: a Wrath card.
    let mut t = table();
    pawn(&mut t, 6);
    items(&mut t, &[Sword, Sword, Sword, Sword]);
    t.turn(SAW, Stage::Day);
    for x in [1, 6, 7] {
        t.g.glades[x].buildings.push(Building::Workshop);
    }
    t.g.marquise.as_mut().expect("marquise").built[1] += 3;
    t.turn(EYRIE, Stage::Day);
    for x in [1, 6, 7] {
        t.g.glades[x].buildings.retain(|&b| b != Building::Workshop);
        t.g.glades[x].buildings.push(Building::Eyrie);
    }
    t.g.eyrie.as_mut().expect("eyrie").eyries += 3;
    let wrath = t.give(EYRIE, WRATH_RABBIT);
    t.ok(EYRIE, Action::Craft { card: wrath.card, face: wrath.face, glades: vec![1, 6, 7] });
    assert_eq!(w(&t).items.iter().filter(|i| i.damaged).count(), 3);
}

#[test]
fn resting_in_a_forest_mends_everything() {
    // R9.6.1, R9.6.2: one card and one per coins on the track.
    let mut t = table();
    items(&mut t, &[Coins, Coins, Sword]);
    wm(&mut t).items[2] = WItem { item: Sword, up: false, damaged: true, ruin: false };
    t.turn(WAN, Stage::Day);
    t.ok(WAN, Action::Next);
    assert_eq!(w(&t).items[2], WItem::new(Sword));
    assert_eq!(t.g.hand(WAN).len(), 3);
}

#[test]
fn the_pack_holds_six_and_two_a_bag() {
    // R9.6.4: tracked items don't count; the excess leaves for good.
    let mut t = table();
    pawn(&mut t, 5);
    items(&mut t, &[Bag, Sword, Sword, Sword, Sword, Sword, Sword, Sword, Sword, Boots, Boots]);
    assert_eq!((w(&t).packed(), w(&t).limit()), (10, 8));
    t.ok(WAN, Action::Next);
    assert_eq!(t.prompt(), Some(Prompt::Capacity { seat: WAN, count: 2 }));
    assert_eq!(t.refused(WAN, Action::Capacity { items: vec![0, 1] }), "capacity");
    t.ok(WAN, Action::Capacity { items: vec![1, 2] });
    assert_eq!(w(&t).items.len(), 9);
    assert_ne!(t.g.current(), Some(WAN));
}

#[test]
fn the_pickpocket_lifts_a_card() {
    // R9.8.1.
    let mut t = table();
    pawn(&mut t, 5);
    assert_eq!(t.refused(WAN, Action::Lift { target: SAW }), "lift");
    t.give(SAW, SMITHY);
    t.ok(WAN, Action::Lift { target: SAW });
    assert_eq!((t.g.hand(SAW).len(), t.g.hand(WAN).len()), (0, 1));
    assert_eq!(w(&t).ready(Torch), 0);
}

#[test]
fn the_mender_takes_a_matching_card_from_the_discards() {
    // R9.8.2.
    let mut t = table();
    pawn(&mut t, 5);
    wm(&mut t).character = Some(Character::Mender);
    let discard = |t: &mut T, face| {
        let p = t.give(WAN, face);
        t.g.zones.move_card(p.card, Zone::Hand(WAN), Zone::Discard).expect("discard");
        t.g.faces.insert(p.card.0, face);
        p.card
    };
    let rabbit = discard(&mut t, LONG_WALK);
    let fox = discard(&mut t, SMITHY);
    assert_eq!(t.refused(WAN, Action::OddJobs { card: rabbit }), "odd_jobs");
    t.ok(WAN, Action::OddJobs { card: fox });
    assert_eq!(t.g.hand(WAN), [fox]);
}

#[test]
fn the_warden_lies_low_and_the_day_ends() {
    // R9.8.3.
    let mut t = table();
    wm(&mut t).character = Some(Character::Warden);
    pawn(&mut t, 5);
    items(&mut t, &[Torch, Sword, Sword, Sword, Sword]);
    for i in 1..5 {
        wm(&mut t).items[i].damaged = true;
    }
    assert_eq!(t.refused(WAN, Action::LieLow { items: vec![1, 2] }), "lie_low");
    t.ok(WAN, Action::LieLow { items: vec![1, 2, 3] });
    assert_eq!(w(&t).items.iter().filter(|i| i.damaged).count(), 1);
    assert_ne!(t.g.current(), Some(WAN), "Dusk follows at once");
}

#[test]
fn a_bootmaker_walks_the_pawn_without_boots() {
    let mut t = table();
    pawn(&mut t, 5);
    items(&mut t, &[Torch]);
    t.turn(WAN, Stage::DuskStart);
    let card = t.in_play(WAN, BOOTMAKER);
    t.ok(WAN, Action::Bootwalk { card, to: 2, allies: None });
    assert_eq!(t.g.pawn(), Some(2));
}

#[test]
fn a_coalition_joins_the_player_with_fewest_points() {
    // R9.2.8, R9.2.9.III.d, R3.3.
    let mut t = table();
    let bird = t.give(WAN, 6);
    t.g.players[usize::from(WAN)].score = 12;
    t.g.players[usize::from(SAW)].score = 15;
    t.g.players[usize::from(EYRIE)].score = 4;
    t.g.players[usize::from(RIS)].score = 9;
    standing(&mut t, Faction::Eyrie, Standing::Hostile);
    assert_eq!(
        t.refused(WAN, Action::Activate { card: bird.card, face: bird.face }),
        "vagabond_dominance"
    );
    let join = |partner| Action::Coalition { card: bird.card, face: bird.face, partner };
    assert_eq!(t.refused(WAN, join(RIS)), "coalition");
    t.ok(WAN, join(EYRIE));
    assert_eq!(regard(&t, Faction::Eyrie), Standing::Wary);
    assert!(!t.g.enemies(WAN).any(|s| s == EYRIE), "R4.3: partners don't fight");
    t.g.score(WAN, 5);
    assert_eq!(t.score(WAN), 12, "no more points of its own");
    // The partner's win is his too (R12.3).
    t.g.players[usize::from(EYRIE)].score = 29;
    pawn(&mut t, 6);
    t.g.players[usize::from(SAW)].score = 15;
    t.turn(EYRIE, Stage::Day);
    t.set(11, Faction::Marquise, 0);
    t.set(5, Faction::Eyrie, 4);
    t.set(5, Faction::Marquise, 0);
    t.g.glades[5].tokens.push(Token::Timber);
    t.g.marquise.as_mut().expect("marquise").timber -= 1;
    let burrow = t.in_play(EYRIE, WAR_BURROW);
    t.turn(EYRIE, Stage::DayStart);
    t.dice.extend([3, 0]);
    t.ok(EYRIE, Action::WarBurrow { card: burrow, glade: 5, defender: SAW });
    assert_eq!(t.g.winner, Some(EYRIE));
    let o = t.g.outcome.clone().expect("over");
    let ranked: Vec<Seat> = o.0.iter().map(|s| s.seat).collect();
    assert!(ranked[..2].contains(&EYRIE) && ranked[..2].contains(&WAN), "{ranked:?}");
}

#[test]
fn war_burrow_and_the_bootmaker_are_offered_to_the_vagabond() {
    // R10, R9.2: he fights with no warriors, and (R12.6) walks with allies on the Bootmaker.
    let mut t = table();
    pawn(&mut t, 5);
    t.set(5, Faction::Eyrie, 2);
    let burrow = t.in_play(WAN, WAR_BURROW);
    t.turn(WAN, Stage::DayStart);
    let offered = |t: &T| {
        let sk = agora_core::SeatKnowledge { seat: WAN, known: t.pk.0.clone() };
        agora_core::Game::legal_actions(&t.g, &sk)
    };
    let fight = Action::WarBurrow { card: burrow, glade: 5, defender: EYRIE };
    assert!(offered(&t).contains(&fight), "{:?}", offered(&t));
    standing(&mut t, Faction::Eyrie, Standing::Allied);
    let boot = t.in_play(WAN, BOOTMAKER);
    t.turn(WAN, Stage::DuskStart);
    let with = Some(Allies { faction: Faction::Eyrie, count: 2 });
    assert!(
        offered(&t)
            .iter()
            .any(|a| matches!(a, Action::Bootwalk { card, allies, .. } if *card == boot && *allies == with)),
        "{:?}",
        offered(&t)
    );
}
