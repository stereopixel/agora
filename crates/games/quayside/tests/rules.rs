//! Rule tests, citing RULES.md.

mod common;

use agora_core::{Game, SeatSet};
use common::{Table, lots, money};
use game_quayside::map::{map, neighbours};
use game_quayside::rules::{
    LotState, START_MONEY, business_income, businesses, deeds, group_income, income, rank,
    tiles_drawn,
};
use game_quayside::{Action, Bundle, Phase, Shop};

/// 3 players. Seat 0 is dealt lots 1 2 3 5 6 40 50, seat 1 4 7 8 9 60 61 62, seat 2
/// 10 12 13 15 16 70 71. Tiles: seat 0 Chandler ×3, Fishmonger ×2, Ropewalk, Shipyard; seat 1
/// Chandler, Sailmaker, Lanterns, Bakery, Cooper, Smokehouse, Warehouse; seat 2 Chandler ×2,
/// Tavern ×2, Brewery ×3.
fn dealt() -> Table {
    Table::stacked(
        3,
        &[0, 0, 0, 3, 3, 6, 9, 0, 1, 2, 4, 5, 7, 10, 0, 0, 8, 8, 11, 11, 11],
        &[1, 2, 3, 5, 6, 40, 50, 4, 7, 8, 9, 60, 61, 62, 10, 12, 13, 15, 16, 70, 71],
    )
}

/// [`dealt`], after everyone kept: seat 0 owns 1 2 3 5 6, seat 1 4 7 8 9 60, seat 2 10 12 13
/// 15 16. Trading.
fn trading() -> Table {
    let mut t = dealt();
    t.keep(0, &[1, 2, 3, 5, 6]).expect("keep");
    t.keep(1, &[4, 7, 8, 9, 60]).expect("keep");
    t.keep(2, &[10, 12, 13, 15, 16]).expect("keep");
    assert_eq!(t.phase(), Phase::Trading);
    t
}

fn building() -> Table {
    let mut t = trading();
    t.all_done();
    assert_eq!(t.phase(), Phase::Building);
    t
}

#[test]
fn r1_neighbours_share_a_side_inside_a_quarter() {
    // Chapel Hill: · 1 2 · / · 3 4 5 / 6 7 8 9 / 10 11 12 · / 13 14 15 ·  (· open ground).
    assert_eq!(neighbours(0), &[1, 2], "R1.2: lot 1 touches 2 and 3");
    assert!(!neighbours(1).contains(&4), "R1.2: 2 and 5 only touch at a corner");
    assert!(!neighbours(8).contains(&15), "R1.2: 9 and 16 are across a street");
    assert_eq!(neighbours(5), &[6, 9], "R1.2: open ground above 6 is not a lot");
    assert_eq!(map().quarters.len(), 6, "R1.2");
}

#[test]
fn r1_everyone_starts_with_fifty_thousand() {
    for n in 3..=5 {
        let t = Table::new(n, 1);
        assert_eq!(t.game().money(), vec![START_MONEY; n as usize], "R1.5");
    }
    assert!(
        game_quayside::Quayside::setup(&Default::default(), 2, &mut Default::default()).is_err(),
        "R1.1"
    );
    assert!(
        game_quayside::Quayside::setup(&Default::default(), 6, &mut Default::default()).is_err(),
        "R1.1"
    );
}

#[test]
fn r3_deal_and_keep_counts() {
    let table = [
        (3, [(7, 5), (6, 4), (6, 4), (6, 4), (6, 4), (6, 4)]),
        (4, [(6, 4), (5, 3), (5, 3), (5, 3), (5, 3), (5, 3)]),
        (5, [(5, 3), (5, 3), (5, 3), (4, 2), (4, 2), (4, 2)]),
    ];
    for (n, years) in table {
        for (y, &want) in years.iter().enumerate() {
            assert_eq!(deeds(n, y as u8), want, "R3.1: {n} players, year {}", y + 1);
            assert_eq!(tiles_drawn(n, y as u8), if y == 0 { want.0 } else { want.1 }, "R4.2");
        }
        let kept: usize = years.iter().map(|y| y.1).sum::<usize>() * n as usize;
        assert!(kept <= 85, "{n} players keep {kept} deeds");
        let tiles: usize = (0..6).map(|y| tiles_drawn(n, y)).sum::<usize>() * n as usize;
        assert!(tiles <= 90, "{n} players draw {tiles} tiles");
    }
    let t = Table::new(4, 3);
    for s in 0..4 {
        assert_eq!(t.game().deeds(s).len(), 6, "R3.1: year 1 deals 6 to each of 4");
    }
}

#[test]
fn r3_deeds_are_dealt_privately_and_kept_sealed() {
    let t = dealt();
    assert!(t.game().sealed(), "R3.2");
    for c in t.game().deeds(1) {
        assert_eq!(t.sk(0).get(*c), None, "R3.1: seat 0 can't read seat 1's deeds");
        assert!(t.sk(1).get(*c).is_some(), "seat 1 reads its own");
    }
}

#[test]
fn r3_keep_exactly_your_own_deeds() {
    let mut t = dealt();
    assert_eq!(t.keep(0, &[1, 2, 3, 5]).map_err(|e| e.code), Err("keep_count".into()), "R3.1");
    assert_eq!(t.keep(0, &[1, 1, 2, 3, 5]).map_err(|e| e.code), Err("keep_count".into()));
    let theirs = t.deed(1, 4);
    let mine: Vec<_> = [1, 2, 3, 5].iter().map(|&l| t.deed(0, l)).chain([theirs]).collect();
    let r = t.submit(0, Action::Keep { deeds: mine });
    assert_eq!(r.map_err(|e| e.code), Err("not_your_deed".into()));
}

#[test]
fn r3_kept_lots_are_owned_and_the_rest_go_back_unseen() {
    let t = trading();
    for (seat, owned) in [(0, [1, 2, 3, 5, 6]), (1, [4, 7, 8, 9, 60]), (2, [10, 12, 13, 15, 16])] {
        for lot in owned {
            assert_eq!(t.owner(lot), Some(seat), "R3.3: lot {lot}");
        }
    }
    assert_eq!(t.owner(40), None, "R3.4: a discarded deed's lot stays unowned");
    let v = t.game().public_view(t.sim.public());
    assert_eq!(v.deeds_left, 85 - 15, "R3.3, R3.4: kept deeds leave, the others return");
    for s in 0..3 {
        assert!(t.game().deeds(s).is_empty());
    }
}

#[test]
fn r3_discards_are_shuffled_back_next_year() {
    let mut t = building();
    t.all_done();
    assert!(matches!(t.phase(), Phase::Keeping { .. }), "year 2");
    let dealt: Vec<u8> = (0..3).flat_map(|s| t.dealt(s)).collect();
    assert_eq!(dealt.len(), 18, "R3.1: 6 each in year 2");
    for lot in dealt {
        assert_eq!(t.owner(lot), None, "only unowned lots are dealt");
    }
}

#[test]
fn r4_tiles_are_drawn_face_up() {
    let t = trading();
    assert_eq!(t.trades(0), vec![0, 0, 0, 3, 3, 6, 9], "R4.2: year 1 draws as many as dealt");
    for &c in t.game().tiles(1) {
        assert!(t.sim.public().get(c).is_some(), "R4.2: everyone sees every tile");
    }
}

#[test]
fn r5_an_accepted_offer_moves_everything_at_once() {
    let mut t = trading();
    let tavern = t.tile(2, 8);
    // Seat 0 gives lot 6 and 10,000 for seat 2's lot 10 and a Tavern tile.
    let give = Bundle { lots: vec![5], money: 10_000, ..Bundle::default() };
    let take = Bundle { lots: vec![9], tiles: vec![tavern], ..Bundle::default() };
    t.offer(0, 2, give, take).expect("R5.2");
    assert_eq!(t.owner(6), Some(0), "nothing moves before acceptance");
    t.submit(2, Action::Accept { id: t.last_offer(), tiles: vec![] }).expect("accept");
    assert_eq!(t.owner(6), Some(2));
    assert_eq!(t.owner(10), Some(0));
    assert!(t.game().tiles(0).contains(&tavern));
    assert_eq!(t.game().money(), &[40_000, 50_000, 60_000]);
    assert!(t.game().offers().is_empty());
    assert_eq!(t.game().deals().len(), 1);
}

#[test]
fn r5_offers_are_checked_against_what_each_side_owns() {
    let mut t = trading();
    let code = |r: Result<(), agora_core::RuleError>| r.map_err(|e| e.code);
    assert_eq!(code(t.offer(0, 1, lots(&[4]), money(0))), Err("not_yours".into()), "R5.2");
    assert_eq!(code(t.offer(0, 1, money(0), lots(&[1]))), Err("not_theirs".into()));
    assert_eq!(code(t.offer(0, 1, money(60_000), lots(&[4]))), Err("not_yours".into()), "R1.5");
    assert_eq!(code(t.offer(0, 0, money(1), money(0))), Err("bad_partner".into()));
    assert_eq!(code(t.offer(0, 1, money(0), money(0))), Err("empty_offer".into()));
    t.offer(0, 1, money(10_000), lots(&[4])).expect("fine");
    let id = t.last_offer();
    assert_eq!(code(t.submit(0, Action::Accept { id, tiles: vec![] })), Err("not_to_you".into()));
    assert_eq!(code(t.submit(2, Action::Decline { id })), Err("not_to_you".into()));
    assert_eq!(code(t.submit(1, Action::Withdraw { id })), Err("not_yours".into()));
    t.submit(1, Action::Decline { id }).expect("decline");
    assert_eq!(code(t.submit(1, Action::Accept { id, tiles: vec![] })), Err("no_offer".into()));
}

#[test]
fn r5_offers_that_can_no_longer_be_met_are_withdrawn() {
    let mut t = trading();
    t.offer(1, 0, money(10_000), lots(&[1])).expect("seat 1 bids for lot 1");
    let first = t.last_offer();
    t.offer(2, 0, money(20_000), lots(&[1])).expect("seat 2 bids for lot 1");
    let second = t.last_offer();
    t.submit(0, Action::Accept { id: second, tiles: vec![] }).expect("sold to seat 2");
    assert!(t.game().offers().iter().all(|o| o.id != first), "R5.3: seat 0 no longer owns lot 1");
    assert_eq!(t.owner(1), Some(2));
}

#[test]
fn r5_trading_ends_when_everyone_is_done_and_deals_undo_done() {
    let mut t = trading();
    assert_eq!(t.game().active_seats(), SeatSet::all(3), "R5.1: anyone may deal");
    t.done(0).expect("done");
    t.done(1).expect("done");
    assert_eq!(t.game().waiting(), SeatSet::one(2), "only seat 2 holds the table up");
    assert_eq!(t.done(0).map_err(|e| e.code), Err("already_done".into()));
    t.submit(0, Action::Say { text: "anyone want lot 40?".into() }).expect("R5.7");
    assert!(t.game().is_done(0), "talking isn't trading");
    t.offer(2, 1, money(5_000), lots(&[60])).expect("offer");
    assert!(!t.game().is_done(2) && t.game().is_done(1), "R5.5: offering undoes your own done");
    t.submit(1, Action::Accept { id: t.last_offer(), tiles: vec![] }).expect("accept");
    assert!(!t.game().is_done(1), "R5.5: a deal undoes both");
    t.done(1).expect("done");
    t.offer(1, 0, money(5_000), lots(&[2])).expect("seat 1 offers, then says done");
    t.done(1).expect("done");
    t.submit(0, Action::Accept { id: t.last_offer(), tiles: vec![] }).expect("accept");
    assert!(!t.game().is_done(1), "R5.5: the offerer is pulled back in too");
    t.done(1).expect("done");
    t.done(0).expect("done");
    t.offer(2, 0, money(5_000), lots(&[1])).expect("an offer left open");
    t.done(2).expect("done");
    assert_eq!(t.phase(), Phase::Building, "R5.6");
    assert!(t.game().offers().is_empty(), "R5.6: open offers lapse");
}

#[test]
fn r5_limits() {
    let mut t = trading();
    let code = |r: Result<(), agora_core::RuleError>| r.map_err(|e| e.code);
    let long = "x".repeat(201);
    assert_eq!(code(t.submit(0, Action::Say { text: long })), Err("bad_text".into()), "R5.7");
    assert_eq!(code(t.submit(0, Action::Say { text: "  ".into() })), Err("bad_text".into()));
    for i in 0..6 {
        t.offer(0, 1, money(1_000 + i), money(0)).expect("open offer");
    }
    assert_eq!(code(t.offer(0, 1, money(1), money(0))), Err("open_limit".into()), "R5.8");
}

#[test]
fn r6_build_on_your_own_empty_lots_from_your_hand() {
    let mut t = building();
    let code = |r: Result<(), agora_core::RuleError>| r.map_err(|e| e.code);
    assert_eq!(code(t.build(0, &[(4, 0)])), Err("not_your_lot".into()), "R6.1");
    assert_eq!(code(t.build(0, &[(40, 0)])), Err("not_your_lot".into()), "R6.1: unowned");
    let theirs = t.tile(1, 1);
    let r = t.submit(0, Action::Build { shops: vec![Shop { lot: 0, tile: theirs }] });
    assert_eq!(code(r), Err("not_your_tile".into()));
    let mine = t.tile(0, 0);
    let twice = vec![Shop { lot: 0, tile: mine }, Shop { lot: 1, tile: mine }];
    assert_eq!(code(t.submit(0, Action::Build { shops: twice })), Err("twice".into()));
    let lot_twice = vec![Shop { lot: 0, tile: mine }, Shop { lot: 0, tile: t.tile(0, 3) }];
    assert_eq!(code(t.submit(0, Action::Build { shops: lot_twice })), Err("twice".into()));
    assert!(t.game().lots().iter().all(|l| l.shop.is_none()), "rejected builds change nothing");
    t.build(0, &[(1, 0)]).expect("build");
    assert_eq!(t.game().lots()[0], LotState { owner: Some(0), shop: Some(0) });
    assert!(t.game().is_done(0), "R6.1: one sealed build for the year");
    assert_eq!(code(t.build(0, &[(2, 0)])), Err("not_active".into()), "R6.1: no second build");
}

#[test]
fn r6_building_is_sealed() {
    let t = building();
    assert!(t.game().sealed(), "R6.1: plans are committed before any is shown");
    let empty = Action::Build { shops: vec![] };
    assert!(t.game().legal_actions(t.sk(0)).contains(&empty), "building nothing is allowed");
}

#[test]
fn r6_building_ends_when_everyone_is_done_and_income_is_paid() {
    let mut t = building();
    // R7.2: Chandlers complete, 50,000; two Fishmongers incomplete, 20,000.
    t.build(0, &[(1, 0), (2, 0), (3, 0), (5, 3), (6, 3)]).expect("seat 0");
    t.build(1, &[(4, 0)]).expect("seat 1's Chandler next to seat 0's"); // R7.1: its own, 10,000
    t.all_done();
    assert_eq!(t.game().history(), &[vec![70_000, 10_000, 0]], "R7.4");
    assert_eq!(t.game().money(), &[120_000, 60_000, 50_000]);
    assert!(matches!(t.phase(), Phase::Keeping { .. }), "R2.1: year 2 starts");
    assert_eq!(t.game().year(), 1);
}

#[test]
fn r6_a_seat_that_cannot_build_is_done() {
    let mut t = trading();
    // Seat 2 sells every lot it owns to seat 1.
    t.offer(2, 1, lots(&[10, 12, 13, 15, 16]), money(1)).expect("offer");
    t.submit(1, Action::Accept { id: t.last_offer(), tiles: vec![] }).expect("accept");
    t.all_done();
    assert!(t.game().is_done(2), "R6.3: no lots, nothing to build");
    assert!(!t.game().is_done(1));
}

#[test]
fn r5_a_built_lot_keeps_its_shop_when_traded() {
    let mut t = building();
    t.build(0, &[(1, 0)]).expect("build");
    t.all_done();
    t.keep_first();
    t.offer(0, 1, lots(&[1]), money(20_000)).expect("offer the built lot");
    t.submit(1, Action::Accept { id: t.last_offer(), tiles: vec![] }).expect("accept");
    assert_eq!(t.game().lots()[0], LotState { owner: Some(1), shop: Some(0) }, "R5.4");
}

#[test]
fn r7_businesses_by_owner_and_trade() {
    let mut lots = vec![LotState::default(); 85];
    let set = |l: &mut Vec<LotState>, lot: u8, owner, shop| {
        l[lot as usize - 1] = LotState { owner: Some(owner), shop: Some(shop) }
    };
    // Chapel Hill 1 2 3 4 in a row: three of seat 0's Bakery (full 4) and one of seat 1's.
    for lot in [1, 2, 3] {
        set(&mut lots, lot, 0, 4);
    }
    set(&mut lots, 4, 1, 4);
    // Diagonal Cooper shops: 5 and 2 only touch at a corner, but 2 is a Bakery anyway; use 6
    // and 9 (corner) for seat 2.
    set(&mut lots, 6, 2, 5);
    set(&mut lots, 9, 2, 5);
    let b = businesses(&lots);
    assert_eq!(b.len(), 4, "R7.1: {b:?}");
    assert_eq!(income(&lots, 3), vec![40_000, 10_000, 20_000], "R7.1, R1.2: corners don't join");
    assert_eq!(group_income(3, 4), business_income(3, 4));
}

#[test]
fn r7_income_table() {
    let incomplete = [10_000, 20_000, 40_000, 60_000, 80_000];
    for (i, want) in incomplete.iter().enumerate() {
        assert_eq!(business_income(i as u8 + 1, 6), *want, "R7.2");
    }
    for (full, want) in [(3, 50_000), (4, 80_000), (5, 110_000), (6, 140_000)] {
        assert_eq!(business_income(full, full), want, "R7.2 complete");
    }
    assert_eq!(group_income(7, 3), 2 * 50_000 + 10_000, "R7.3");
    assert_eq!(group_income(5, 3), 50_000 + 20_000, "R7.3");
    assert_eq!(group_income(6, 6), 140_000);
}

#[test]
fn r8_most_money_then_most_shops() {
    let s = rank(&[100, 120, 120, 90], &[5, 3, 4, 9]);
    let order: Vec<(u8, u8)> = s.0.iter().map(|p| (p.seat, p.rank)).collect();
    assert_eq!(order, vec![(2, 1), (1, 2), (0, 3), (3, 4)], "R8.2");
    let tied = rank(&[100, 100], &[2, 2]);
    assert!(tied.0.iter().all(|p| p.rank == 1), "R8.2: still tied, shared");
}

#[test]
fn r8_the_game_ends_after_six_years() {
    let mut t = Table::new(3, 7);
    for year in 0..6 {
        assert_eq!(t.game().year(), year);
        t.keep_first();
        t.all_done();
        if t.phase() == Phase::Building {
            t.all_done();
        }
    }
    assert_eq!(t.phase(), Phase::Finished, "R8.1");
    assert_eq!(t.game().history().len(), 6);
    assert!(t.sim.outcome().is_some());
    assert!(t.game().legal_actions(t.sk(0)).is_empty());
}

#[test]
fn r5_2_offers_to_anyone_and_the_sender_chooses() {
    let mut t = trading();
    let code = |r: Result<(), agora_core::RuleError>| r.map_err(|e| e.code);
    let (one, two) = (t.trades(1), t.trades(2));
    let trade = *one.iter().find(|x| two.contains(x)).expect("a trade seats 1 and 2 both hold");
    // Seat 0 sells lot 6 to anyone for 10,000 and a tile of that trade.
    let give = lots(&[6]);
    let ask = Bundle { money: 10_000, trades: vec![trade], ..Bundle::default() };
    let open = |give: Bundle, take: Bundle| Action::Offer { to: None, give, take };
    assert_eq!(code(t.submit(0, open(give.clone(), lots(&[4])))), Err("bad_ask".into()));
    let direct = Action::Offer { to: Some(1), give: give.clone(), take: ask.clone() };
    assert_eq!(code(t.submit(0, direct)), Err("bad_ask".into()), "trades only from anyone");
    t.submit(0, open(give, ask)).expect("R5.2");
    let id = t.last_offer();
    // Taking it moves nothing; the tile given must be of the trade asked for.
    let wrong = t.game().tiles(1).iter().copied().find(|&c| c != t.tile(1, trade));
    if let Some(w) = wrong.filter(|_| one.iter().any(|&x| x != trade)) {
        let r = t.submit(1, Action::Accept { id, tiles: vec![w] });
        assert_eq!(code(r), Err("wrong_tiles".into()));
    }
    let tile1 = t.tile(1, trade);
    let tile2 = t.tile(2, trade);
    t.submit(1, Action::Accept { id, tiles: vec![tile1] }).expect("1 takes");
    assert_eq!(
        code(t.submit(1, Action::Accept { id, tiles: vec![tile1] })),
        Err("already_taken".into())
    );
    t.submit(2, Action::Accept { id, tiles: vec![tile2] }).expect("2 takes");
    assert_eq!(t.owner(6), Some(0), "nothing moves until the sender chooses");
    assert_eq!(t.game().offers()[0].takers.len(), 2);
    // R5.2: the sender can't refuse its own offer.
    assert_eq!(code(t.submit(0, Action::Decline { id })), Err("not_to_you".into()));
    assert_eq!(code(t.submit(1, Action::Choose { id, seat: 2 })), Err("not_yours".into()));
    // A taker backs out; the sender can't choose them any more.
    t.submit(1, Action::Decline { id }).expect("1 backs out");
    assert_eq!(code(t.submit(0, Action::Choose { id, seat: 1 })), Err("no_taker".into()));
    t.submit(0, Action::Choose { id, seat: 2 }).expect("deal with 2");
    assert_eq!(t.owner(6), Some(2));
    assert!(t.game().tiles(0).contains(&tile2));
    assert_eq!(t.game().money(), &[60_000, 50_000, 40_000]);
    assert!(t.game().offers().is_empty());
    let deal = t.game().deals().last().expect("a deal");
    assert_eq!(deal.offer.to, Some(2), "the log names who took it");
    assert_eq!(deal.offer.take.tiles, vec![tile2]);
}

#[test]
fn r5_2_an_offer_to_anyone_can_be_refused_once() {
    let mut t = trading();
    let code = |r: Result<(), agora_core::RuleError>| r.map_err(|e| e.code);
    t.submit(0, Action::Offer { to: None, give: lots(&[6]), take: money(10_000) }).expect("offer");
    let id = t.last_offer();
    t.submit(1, Action::Decline { id }).expect("1 refuses");
    assert_eq!(t.game().offers()[0].declined, [1]);
    assert_eq!(code(t.submit(1, Action::Decline { id })), Err("already_declined".into()));
    // A change of mind is still possible.
    t.submit(1, Action::Accept { id, tiles: vec![] }).expect("1 takes after all");
    assert!(t.game().offers()[0].declined.is_empty());
}

#[test]
fn r5_3_a_taker_who_can_no_longer_pay_is_dropped() {
    let mut t = trading();
    t.submit(0, Action::Offer { to: None, give: lots(&[6]), take: money(40_000) }).expect("offer");
    let id = t.last_offer();
    t.submit(1, Action::Accept { id, tiles: vec![] }).expect("1 takes");
    // Seat 1 spends 20,000 elsewhere: it can't pay 40,000 any more.
    t.offer(1, 2, money(20_000), lots(&[10])).expect("bid");
    t.submit(2, Action::Accept { id: t.last_offer(), tiles: vec![] }).expect("sold");
    let o = t.game().offers().iter().find(|o| o.id == id).expect("still open");
    assert!(o.takers.is_empty(), "R5.3");
}
