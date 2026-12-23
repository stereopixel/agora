//! Scenario tests, one per rule of `RULES.md`; each cites it as `T<n>`.

mod common;

use agora_core::{Game, Seat};
use common::*;
use game_taproom::cards::{self, Kind, Tile};
use game_taproom::rules::Space;
use game_taproom::*;

fn tbl(i: u8) -> Space {
    Space::Table { index: i }
}

fn face_on_top(t: &T, seat: Seat) -> agora_core::CardId {
    let c = t.g.top(Zone::Deck(seat)).expect("a card on top");
    t.faces[c.index()]
}

#[test]
fn the_start_deck_draws_into_a_full_tavern() {
    // T1.3, T2.2: Brewer, Table, Server, then three "1" Regulars and a "2" fill four tables.
    let t = T::two();
    for s in 0..2 {
        let p = t.p(s);
        let faces: Vec<_> = p.tables.iter().flatten().map(|x| x.face).collect();
        assert_eq!(faces, vec![R1, R1, R1, R2]);
        assert_eq!(p.drawn, [0, 0, 1, 1, 1], "Server, Table and Brewer in play");
        assert_eq!(p.table_capacity(), 4, "T5.5: a drawn Table adds a table");
    }
}

#[test]
fn nobles_share_one_table() {
    // T2.2: the first Noble takes a table, later Nobles go on top of it.
    let deck = vec![NOB, kind(Kind::Table), NOB, NOB, R1, R1, R2];
    let mut t = T::custom(2, &roll(&[6], &[[1, 1, 1, 1], [1, 1, 1, 1]]), &[deck]);
    t.keep_all();
    let p = t.p(0);
    assert_eq!(p.tables[0].as_ref().map(|x| x.cards.len()), Some(3));
    assert_eq!(p.occupied(), 4, "one table of Nobles, three of Regulars");
}

#[test]
fn servers_give_coloured_dice_up_to_three() {
    // T2.3
    let t = T::two();
    assert_eq!(t.p(0).dice.iter().filter(|d| !d.white).count(), 1);
    let deck = vec![kind(Kind::Server); 4].into_iter().chain([R1, R1, R1, R2]).collect::<Vec<_>>();
    let mut t = T::custom(2, &[], &[deck]);
    t.keep_all();
    assert_eq!(t.p(0).dice.iter().filter(|d| !d.white).count(), 3, "capped at three");
}

#[test]
fn the_draft_passes_coasters_to_the_next_seat() {
    // T2.4
    let mut t = T::two();
    assert_eq!(t.g.phase, Phase::Draft);
    t.g.coasters[0] = vec![1, 3, 4, 6];
    t.ok(0, Action::Pick { index: 0 });
    t.ok(1, Action::Pick { index: 0 });
    assert_eq!(t.g.coasters[1], vec![3, 4, 6], "seat 1 now holds what seat 0 left");
    assert_eq!(t.g.coasters[0], vec![2, 5, 5], "and seat 0 what seat 1 left");
    assert_eq!(t.refused(0, Action::Pick { index: 9 }), "no_such_die");
    t.draft();
    assert_eq!(t.p(0).dice.len(), 5, "one coloured and four white");
    assert_eq!(t.phase(), Phase::Plan);
}

#[test]
fn dice_fit_only_their_spaces() {
    // T3.1
    let mut t = T::two();
    t.draft();
    let six = t.die(0, 6);
    assert_eq!(t.refused(0, Action::Place { die: six, space: Space::Monk }), "wrong_die");
    t.ok(0, Action::Place { die: six, space: Space::Brewer });
    let five = t.die(0, 5);
    assert_eq!(
        t.refused(0, Action::Place { die: five, space: tbl(0) }),
        "wrong_die",
        "a 5 isn't a 1"
    );
    t.ok(0, Action::Place { die: five, space: Space::Monk });
    let five2 = t.die(0, 5);
    t.ok(0, Action::Place { die: five2, space: Space::Monk }); // the Monk takes any number
    let one = t.die(0, 1);
    t.ok(0, Action::Place { die: one, space: tbl(0) });
    let two = t.die(0, 2);
    assert_eq!(t.refused(0, Action::Place { die: two, space: tbl(0) }), "wrong_die");
    t.ok(0, Action::Place { die: two, space: tbl(3) });
}

#[test]
fn a_space_with_1x_takes_one_die() {
    // T3.1, T3.4
    let mut t = T::two();
    t.draft();
    let a = t.die(0, 5);
    t.ok(0, Action::Place { die: a, space: Space::Cashbox });
    let b = t.die(0, 6);
    assert_eq!(t.refused(0, Action::Place { die: b, space: Space::Cashbox }), "space_taken");
    t.ok(0, Action::Place { die: a, space: Space::Barrel }); // moving is free in planning
    t.ok(0, Action::Place { die: b, space: Space::Cashbox });
    t.ok(0, Action::Unplace { die: a });
    let one = t.die(0, 1);
    t.ok(0, Action::Place { die: one, space: Space::Barrel });
}

#[test]
fn a_dishwasher_lifts_a_die_by_one_and_never_wraps() {
    // T3.2: two Dishwashers drawn give two steps in all.
    let deck =
        vec![kind(Kind::Dishwasher), kind(Kind::Dishwasher), kind(Kind::Table), R1, R1, R1, R2];
    let mut t = T::custom(2, &roll(&[6], &[[1, 4, 6, 3], [1, 4, 6, 3]]), &[deck]);
    t.keep_all();
    t.draft();
    assert_eq!(t.p(0).dish_cap, 2);
    let (one, four, six) = (t.die(0, 1), t.die(0, 4), t.die(0, 6));
    t.ok(0, Action::Place { die: one, space: tbl(3) }); // a 1 as a 2: one step
    assert_eq!(
        t.refused(0, Action::Place { die: six, space: tbl(3) }),
        "wrong_die",
        "6 never becomes 1"
    );
    t.ok(0, Action::Place { die: four, space: Space::Monk }); // 4 as a 5: second step
    let three = t.die(0, 3);
    assert_eq!(t.refused(0, Action::Place { die: three, space: Space::Brewer }), "no_dishwasher");
}

#[test]
fn serving_pays_thalers_and_beer() {
    // T4.1–T4.6
    let mut t = T::two();
    t.draft();
    t.place(0, 6, Space::Brewer);
    t.place(0, 1, tbl(0));
    t.place(0, 2, tbl(3));
    t.place(0, 5, Space::Monk);
    t.place(0, 5, Space::Cashbox);
    t.ready_all();
    t.remove(0, 6, Space::Brewer);
    assert_eq!(t.p(0).beer, 2, "T4.3: 1, plus 1 for the Brewer drawn");
    t.remove(0, 1, tbl(0));
    t.remove(0, 2, tbl(3));
    assert_eq!(t.p(0).thalers, 3, "T4.1: 1 + 2");
    t.remove(0, 5, Space::Cashbox);
    assert_eq!(t.p(0).thalers, 4, "T4.2: 1 whatever the die");
    t.remove(0, 5, Space::Monk);
    assert_eq!(t.p(0).monastery, 1, "T4.6: a 5 is one step");
}

#[test]
fn upgraded_spaces_pay_more() {
    // T4.2, T4.3, T4.5, T4.6
    let mut t = T::two();
    t.draft();
    for tile in [Tile::Cashbox, Tile::Brewer, Tile::Barrel, Tile::Monk] {
        t.g.players[0].upgraded[tile.idx()] = true;
    }
    t.place(0, 6, Space::Brewer);
    t.place(0, 1, Space::Barrel);
    t.place(0, 5, Space::Cashbox);
    t.place(0, 5, Space::Monk);
    t.ready_all();
    t.remove(0, 6, Space::Brewer);
    t.remove(0, 1, Space::Barrel);
    t.remove(0, 5, Space::Cashbox);
    t.remove(0, 5, Space::Monk);
    assert_eq!(t.p(0).beer, 3 + 2, "Brewer 2 + 1 card, Barrel 2");
    assert_eq!(t.p(0).thalers, 3);
    assert_eq!(t.p(0).monastery, 2, "upgraded Monk: two steps");
}

#[test]
fn a_barback_is_one_beer() {
    // T4.4
    let deck = vec![kind(Kind::Barback), kind(Kind::Barback), kind(Kind::Table), R1, R1, R1, R2];
    let mut t = T::custom(2, &roll(&[6], &[[1; 4], [1; 4]]), &[deck]);
    t.keep_all();
    t.serve();
    assert_eq!(t.p(0).beer, 2, "one each, and the Brewer doesn't raise it");
}

#[test]
fn the_monastery_pays_bonuses_on_the_way() {
    // T4.6, T10
    let mut t = T::two();
    t.draft();
    t.g.players[0].monastery = 1;
    t.place(0, 5, Space::Monk);
    t.ready_all();
    t.remove(0, 5, Space::Monk);
    assert_eq!(face_on_top(&t, 0), kind(Kind::Barback), "space 2");
}

#[test]
fn the_monastery_wraps_past_22() {
    // T4.6: from 21, two steps pass the Noble on 22 and land on the start.
    let mut t = T::two();
    t.draft();
    t.g.players[0].monastery = 21;
    t.g.players[0].upgraded[Tile::Monk.idx()] = true;
    t.place(0, 5, Space::Monk);
    t.ready_all();
    t.remove(0, 5, Space::Monk);
    assert_eq!(t.p(0).monastery, 0);
    assert_eq!(face_on_top(&t, 0), cards::NOBLE);
}

#[test]
fn tavern_cards_are_one_per_type() {
    // T5.1
    let mut t = T::two();
    t.serve();
    t.g.players[0].thalers = 20;
    t.ok(0, Action::Buy { kind: Kind::Server });
    assert_eq!(face_on_top(&t, 0), kind(Kind::Server), "face down on top of the deck");
    assert_eq!(t.refused(0, Action::Buy { kind: Kind::Server }), "already_bought");
    t.ok(0, Action::Buy { kind: Kind::Table });
    assert_eq!(t.p(0).thalers, 20 - 4 - 5);
    t.g.players[0].thalers = 1;
    assert_eq!(t.refused(0, Action::Buy { kind: Kind::Brewer }), "too_poor");
}

#[test]
fn an_upgrade_flips_the_tile_and_brings_a_noble() {
    // T5.2, T5.4
    let mut t = T::two();
    t.serve();
    t.g.players[0].thalers = 6;
    t.ok(0, Action::Upgrade { tile: Tile::Safe, returns: 0 });
    assert!(t.p(0).is_up(Tile::Safe));
    assert_eq!(t.p(0).thalers, 0);
    assert_eq!(face_on_top(&t, 0), cards::NOBLE);
    assert_eq!(t.refused(0, Action::Upgrade { tile: Tile::Safe, returns: 0 }), "already_upgraded");
}

#[test]
fn the_special_offer_returns_cards_for_a_discount() {
    // T5.3: the rulebook's example, a Dishwasher Area for 9 less 3 per card returned.
    let deck =
        vec![kind(Kind::Dishwasher), kind(Kind::Dishwasher), kind(Kind::Table), R1, R1, R1, R2];
    let mut t = T::custom(2, &roll(&[6], &[[1; 4], [1; 4]]), &[deck]);
    t.keep_all();
    t.serve();
    t.g.players[0].thalers = 3;
    assert_eq!(t.refused(0, Action::Upgrade { tile: Tile::Dishwasher, returns: 0 }), "too_poor");
    assert_eq!(t.refused(0, Action::Upgrade { tile: Tile::Dishwasher, returns: 3 }), "not_drawn");
    t.ok(0, Action::Upgrade { tile: Tile::Dishwasher, returns: 2 });
    assert_eq!(t.p(0).thalers, 0, "9 - 6 = 3");
    assert_eq!(t.p(0).drawn[Kind::Dishwasher.idx()], 0);
    assert_eq!(t.g.zones.len(Zone::Supply(Kind::Dishwasher)), 16, "back in the supply");
}

#[test]
fn recruiting_a_guest_costs_beer_once_a_turn() {
    // T6.1
    let mut t = T::two();
    t.serve();
    let cheap = t.g.top(Zone::Pile3).expect("3-Beer pile");
    t.g.players[0].beer = 3;
    t.ok(0, Action::Recruit { card: cheap });
    assert_eq!(t.p(0).beer, 0);
    assert_eq!(t.g.zones.len(Zone::Pile3), 7);
    let other = t.g.zones.cards(Zone::Display)[0];
    t.g.players[0].beer = 20;
    assert_eq!(t.refused(0, Action::Recruit { card: other }), "already_recruited");
}

#[test]
fn a_recruited_guest_refills_the_display_and_pays_its_bonus() {
    // T6.1, T10: Guest 2 (cost 4) gives a Barback.
    let mut t = T::two();
    t.serve();
    let c = t.take(guest(2), Zone::Display);
    let shown = t.g.zones.len(Zone::Display);
    t.g.players[0].beer = 4;
    t.ok(0, Action::Recruit { card: c });
    assert_eq!(t.g.zones.len(Zone::Display), shown, "refilled");
    // The bonus Barback went on top of the deck after the Guest.
    assert_eq!(face_on_top(&t, 0), kind(Kind::Barback));
}

#[test]
fn the_last_cheap_guest_pulls_a_fifth_display_card() {
    // T6.1
    let mut t = T::two();
    t.serve();
    for c in t.g.zones.cards(Zone::Pile3).to_vec().into_iter().skip(1) {
        t.g.zones.move_card(c, Zone::Pile3, Zone::Box).expect("clear");
    }
    let last = t.g.top(Zone::Pile3).expect("one left");
    t.g.players[0].beer = 3;
    t.ok(0, Action::Recruit { card: last });
    assert_eq!(t.g.zones.len(Zone::Display), 5);
}

#[test]
fn nobles_cost_9_14_or_18_beer() {
    // T6.2: not part of the one-Guest limit.
    let mut t = T::two();
    t.serve();
    t.g.players[0].beer = 13;
    assert_eq!(t.refused(0, Action::Nobles { count: 2 }), "too_poor");
    t.ok(0, Action::Nobles { count: 1 });
    assert_eq!(t.p(0).beer, 4);
    t.g.players[0].beer = 14;
    t.ok(0, Action::Nobles { count: 2 });
    assert_eq!(t.g.zones.len(Zone::Nobles), 61 - 3);
    t.g.players[0].beer = 18;
    t.ok(0, Action::Nobles { count: 3 });
    assert_eq!(t.refused(0, Action::Nobles { count: 4 }), "bad_count");
}

#[test]
fn a_counter_guest_moves_the_marker() {
    // T7.1
    let mut t = T::two();
    t.serve();
    t.ok(0, Action::Counter);
    assert_eq!(t.p(0).monastery, 1);
    assert_eq!(t.refused(0, Action::Counter), "no_counter_guest");
}

#[test]
fn a_counter_guest_restarts_the_draw() {
    // T7.1: discard everything drawn and draw again, reshuffling when the deck runs out (T2.2).
    let mut t = T::custom(2, &roll(&[6, 6], &[[1; 4], [1; 4]]), &[]);
    assert_eq!(t.g.phase, Phase::Draw);
    assert!(t.g.active_seats().contains(0));
    t.ok(0, Action::Redo);
    assert_eq!(t.p(0).counter_guests, 0);
    assert_eq!(t.p(0).occupied(), t.p(0).table_capacity(), "tables full again");
    assert_eq!(t.refused(0, Action::Redo), "not_your_turn", "nothing left to decide");
}

#[test]
fn service_denied_removes_a_guest_without_a_die() {
    // T10
    let mut t = T::two();
    t.draft();
    t.g.players[0].monastery = 3;
    t.place(0, 5, Space::Monk);
    t.place(0, 1, tbl(0));
    t.ready_all();
    t.remove(0, 5, Space::Monk); // space 4
    assert_eq!(t.p(0).denied, 1);
    assert_eq!(t.refused(0, Action::Done), "choose_first");
    assert_eq!(t.refused(0, Action::Deny { table: 0 }), "cannot_deny", "a die is on it");
    t.ok(0, Action::Deny { table: 1 });
    assert!(t.p(0).tables[1].is_none());
    assert_eq!(t.g.zones.len(Zone::Box), 1);
    t.ok(0, Action::Done);
}

#[test]
fn service_denied_is_lost_when_no_guest_qualifies() {
    // T10: a Guest with a die on it can't go, and Nobles never do; the bonus is lost.
    let deck = vec![NOB, kind(Kind::Table), NOB, NOB, R1, R1, R2];
    let mut t = T::custom(2, &roll(&[6], &[[1, 1, 2, 2], [1, 1, 2, 2]]), &[deck]);
    t.keep_all();
    t.draft();
    t.place(0, 2, tbl(0)); // the Noble stack
    t.place(0, 1, tbl(1));
    t.place(0, 1, tbl(2));
    t.place(0, 2, tbl(3));
    t.ready_all();
    t.g.players[0].monastery = 3;
    t.ok(0, Action::Counter); // space 4: Service Denied
    assert_eq!(t.p(0).denied, 0, "every table holds a die: nothing to remove");
    assert!(t.g.deniable(0).is_empty());
    t.remove(0, 1, tbl(1));
    assert_eq!(t.g.deniable(0), vec![1], "now a Regular is free, but the Noble never is");
}

#[test]
fn your_turn_stores_two_or_five() {
    // T8.1
    let mut t = T::two();
    t.serve();
    t.g.players[0].thalers = 4;
    t.g.players[0].beer = 9;
    t.ok(0, Action::Done);
    assert_eq!((t.p(0).stored_thalers, t.p(0).stored_beer), (2, 2));
    t.g.players[1].upgraded[Tile::Safe.idx()] = true;
    t.g.players[1].upgraded[Tile::Storage.idx()] = true;
    t.g.players[1].thalers = 4;
    t.g.players[1].beer = 9;
    t.ok(1, Action::Done);
    assert_eq!((t.p(1).stored_thalers, t.p(1).stored_beer), (4, 5));
}

#[test]
fn only_the_serving_seat_acts_in_phase_f() {
    // T2.6
    let mut t = T::two();
    t.serve();
    assert_eq!(t.refused(1, Action::Done), "not_your_turn");
    t.ok(0, Action::Done);
    t.ok(1, Action::Done);
}

#[test]
fn the_turn_track_offers_a_choice_on_turns_2_3_5_and_7() {
    // T9
    let mut t = T::two();
    t.skip_to(2);
    assert_eq!(t.phase(), Phase::Bonus);
    t.ok(0, Action::Choose { option: 0 });
    assert_eq!(face_on_top(&t, 0).0, cards::GUEST_BASE, "turn 2: a 3-Beer Guest");
    assert_eq!(t.refused(0, Action::Choose { option: 0 }), "not_your_turn");
    assert_eq!(t.phase(), Phase::Bonus, "seat 1 hasn't chosen");
    t.ok(1, Action::Choose { option: 1 });
    assert_eq!(t.phase(), Phase::Draw, "everyone chose, the turn goes on");
    // Cards taken go on top of the deck, so they are drawn first this turn.
    assert_eq!(t.p(1).drawn[Kind::Barback.idx()], 1, "or a Barback");
}

#[test]
fn counter_guests_arrive_on_turns_1_4_and_6() {
    // T9
    let mut t = T::two();
    assert_eq!(t.p(0).counter_guests, 1);
    t.skip_to(4);
    assert_eq!(t.p(0).counter_guests, 2);
    t.skip_to(6);
    assert_eq!(t.p(0).counter_guests, 3);
}

#[test]
fn turn_three_can_give_a_coloured_die() {
    // T9
    let mut t = T::two();
    t.skip_to(3);
    t.ok(0, Action::Choose { option: 0 });
    t.ok(1, Action::Choose { option: 1 });
    t.keep_all();
    let coloured = |t: &T, s: Seat| t.p(s).dice.iter().filter(|d| !d.white).count();
    assert_eq!(
        coloured(&t, 0),
        usize::from((t.p(0).drawn[Kind::Server.idx()] + 1).min(3)),
        "the bonus die"
    );
    assert_eq!(coloured(&t, 1), usize::from(t.p(1).drawn[Kind::Server.idx()].min(3)));
    assert_eq!(t.p(1).drawn[Kind::Dishwasher.idx()], 1, "or a Dishwasher, drawn first");
}

#[test]
fn turn_eight_upgrades_a_tile_for_free_without_a_noble() {
    // T9
    let mut t = T::two();
    t.skip_to(8);
    assert_eq!(t.phase(), Phase::Bonus);
    let before = t.g.zones.len(Zone::Nobles);
    t.ok(0, Action::FreeUpgrade { tile: Tile::Brewer });
    assert!(t.p(0).is_up(Tile::Brewer));
    assert_eq!(t.g.zones.len(Zone::Nobles), before, "no Noble for this one");
    assert_eq!(t.refused(0, Action::FreeUpgrade { tile: Tile::Brewer }), "not_your_turn");
}

#[test]
fn the_game_ends_after_turn_8_and_counts_every_card() {
    // T11: each starting deck is 5 VP, plus a 3-Beer Guest (1), a Table (2) and the rest.
    let mut t = T::two();
    t.skip_to(8);
    t.g.players[1].stored_beer = 2;
    t.skip_to(9);
    assert_eq!(t.phase(), Phase::Over);
    let out = t.g.outcome().expect("outcome");
    assert_eq!(t.g.scores, vec![8, 8]);
    assert_eq!(out.0[0].seat, 1, "T11: more stored Thalers + Beer wins the tie");
    assert_eq!(out.0[1].rank, 2);
}

#[test]
fn a_full_tie_is_shared() {
    // T11
    let mut t = T::two();
    t.skip_to(9);
    let out = t.g.outcome().expect("outcome");
    assert!(out.0.iter().all(|p| p.rank == 1));
}

#[test]
fn points_so_far_follow_every_card_gained_or_lost() {
    // T11.2: counted as cards change hands, never by looking into a deck.
    let mut t = T::two();
    let worth = |t: &T, s: Seat| t.g.worth(s);
    assert_eq!(worth(&t, 0).total(), 5, "a Server, a Table and a Brewer");
    t.draft();
    t.ready_all();
    let p = &mut t.g.players[0];
    (p.thalers, p.beer) = (60, 60);
    t.ok(0, Action::Buy { kind: Kind::Brewer });
    assert_eq!(worth(&t, 0).staff, 7);
    t.ok(0, Action::Nobles { count: 2 });
    t.ok(0, Action::Upgrade { tile: Tile::Safe, returns: 0 });
    assert_eq!(worth(&t, 0).nobles, 30, "an improved tile brings a Noble too");
    t.ok(0, Action::Upgrade { tile: Tile::Server, returns: 1 });
    assert_eq!(worth(&t, 0).staff, 6, "the Server given back is worth 1");
    assert_eq!(worth(&t, 0).nobles, 40);
    let card = t.g.zones.cards(Zone::Display)[0];
    let def = cards::guest_def(t.faces[card.index()]).expect("a guest");
    t.ok(0, Action::Recruit { card });
    assert!(worth(&t, 0).guests >= u16::from(def.vp));
    assert_eq!(worth(&t, 1).total(), 5, "nobody else's moved");
}

#[test]
fn a_finished_game_says_how_each_evening_went() {
    // T11.2: only once it is over; the last evening's points are the final score.
    let mut t = T::two();
    let pk = |t: &T| t.g.public_view(&t.pk);
    assert!(pk(&t).tally.is_none());
    t.skip_to(9);
    let v = pk(&t);
    let tally = v.tally.expect("the game is over");
    assert_eq!(tally.evenings.len(), 8);
    let last = tally.evenings.last().expect("evenings");
    assert_eq!(last.points, t.g.scores);
    assert!(tally.evenings.windows(2).all(|w| w[0].points[0] <= w[1].points[0]));
}

#[test]
fn an_evenings_earnings_are_counted() {
    // T11.2: what the dice and bonuses paid, not what was kept or spent.
    let mut t = T::two();
    t.draft();
    t.place(0, 6, Space::Brewer);
    t.place(0, 5, Space::Cashbox);
    t.ready_all();
    t.remove(0, 6, Space::Brewer);
    t.remove(0, 5, Space::Cashbox);
    t.ok(0, Action::Done);
    assert_eq!(t.g.earned(0), (1, 2));
}
