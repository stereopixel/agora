//! Rule scenarios on stacked deals. Each test cites RULES.md.

mod common;

use agora_core::{Game, Seat};
use common::{A, B, Table, ids};
use game_hearts::rules::PassDirection;
use game_hearts::{Action, Config, Phase};

#[test]
fn r2_1_each_seat_sees_only_its_own_hand() {
    let t = Table::playing(A);
    for viewer in 0..4u8 {
        for owner in 0..4u8 {
            for &card in t.sim.game().hand(owner) {
                let seen = t.sim.peer(viewer).private.get(card);
                if viewer == owner {
                    assert_eq!(seen, Some(t.sim.table().face(card)));
                } else if seen.is_some() {
                    // Only the cards the viewer passed to its left neighbour.
                    assert_eq!(owner, (viewer + 1) % 4, "seat {viewer} sees seat {owner}'s card");
                }
                assert_eq!(t.sim.public().get(card), None, "no hand card is face up");
            }
        }
    }
}

#[test]
fn r3_2_pass_three_distinct_cards_of_your_own() {
    let mut t = Table::dealt(A);
    let mine = t.find(0, "2C");
    let other = t.find(0, "3D");
    let dup = t.sim.submit(0, game_hearts::Action::Pass { cards: [mine, mine, other] });
    assert_eq!(dup.expect("no desync").expect_err("rejected").code, "duplicate_card");

    let theirs = t.find(1, "3C");
    let foreign = t.sim.submit(0, game_hearts::Action::Pass { cards: [mine, other, theirs] });
    assert_eq!(foreign.expect("no desync").expect_err("rejected").code, "not_your_card");

    t.pass(0, ["2C", "3D", "4D"]).expect("valid pass");
    let twice = t.pass(0, ["5D", "6D", "7D"]).expect_err("already passed");
    assert_eq!(twice.code, "not_active");
}

#[test]
fn r3_3_passes_move_together_and_only_the_receiver_sees_them() {
    let mut t = Table::dealt(A);
    assert_eq!(t.sim.game().pass_direction(), PassDirection::Left); // R3.1
    let passed = [t.find(0, "AD"), t.find(0, "KD"), t.find(0, "QD")];
    t.pass(0, ["AD", "KD", "QD"]).expect("pass");
    t.pass(1, ["3C", "4C", "5C"]).expect("pass");
    t.pass(2, ["2H", "3H", "4H"]).expect("pass");
    // Three of four have chosen: nothing has moved, nobody has learned anything.
    assert!(t.sim.game().hand(0).contains(&passed[0]));
    assert_eq!(t.sim.peer(1).private.get(passed[0]), None);

    t.pass(3, ["6C", "7C", "8C"]).expect("pass");
    assert!(t.sim.game().hand(1).contains(&passed[0]));
    for &c in &passed {
        assert!(t.sim.peer(1).private.get(c).is_some(), "receiver sees passed cards");
        assert!(t.sim.peer(0).private.get(c).is_some(), "passer still knows them");
        assert_eq!(t.sim.peer(2).private.get(c), None, "third parties don't");
        assert_eq!(t.sim.peer(3).private.get(c), None, "third parties don't");
    }
    assert_eq!(t.sim.game().phase(), &Phase::FirstLead { declined: [false; 4] });
}

#[test]
fn r4_1_r8_1_only_the_two_of_clubs_opens() {
    let mut t = Table::playing(A);
    assert_eq!(t.sim.game().active_seats().len(), 4, "anyone may hold the 2♣");
    assert_eq!(t.legal(0), vec!["2C"]);
    assert!(t.legal(1).is_empty());

    let wrong = t.play(1, "3C").expect_err("not the 2♣");
    assert_eq!(wrong.code, "must_lead_two_of_clubs");
    let shown = t.find(1, "3C");
    assert!(t.sim.public().get(shown).is_some(), "a rejected card stays face up");

    t.play(0, "2C").expect("lead");
    assert_eq!(t.sim.game().turn(), Some(1));
}

#[test]
fn r8_2_once_three_decline_the_table_waits_on_the_holder_alone() {
    let mut t = Table::playing(A); // seat 0 holds the 2♣
    for s in [3, 1] {
        t.decline(s).expect("doesn't hold it");
        assert_eq!(t.sim.game().turn(), None, "still unknown");
    }
    assert_eq!(t.sim.game().active_seats().iter().collect::<Vec<_>>(), vec![0, 2]);
    t.decline(0).expect("a lie can't be checked yet");
    // Seat 0 lied. With three declines, the table waits on seat 2 alone...
    assert_eq!(t.sim.game().turn(), Some(2));
    assert_eq!(t.sim.game().active_seats().iter().collect::<Vec<_>>(), vec![2]);
    let peer = t.sim.peer(2);
    assert_eq!(peer.game.legal_actions(&peer.private), vec![Action::NoTwoOfClubs]);
}

#[test]
fn r8_2_the_last_seat_standing_must_lead_the_two_of_clubs() {
    let mut t = Table::playing(A);
    for s in [1, 2, 3] {
        t.decline(s).expect("doesn't hold it");
    }
    assert_eq!(t.sim.game().turn(), Some(0));
    assert_eq!(t.legal(0), vec!["2C"]);
    assert_eq!(t.play(0, "3D").expect_err("not the 2♣").code, "must_lead_two_of_clubs");
    t.play(0, "2C").expect("lead");
    assert_eq!(t.sim.game().turn(), Some(1));
    assert_eq!(t.decline(2).expect_err("first lead is over").code, "not_active");
}

#[test]
fn r8_3_when_everyone_denies_it_the_liar_revokes() {
    let mut t = Table::playing(A); // seat 0 holds the 2♣
    for s in [0, 1, 2, 3] {
        t.decline(s).expect("accepted");
    }
    let g = t.sim.game();
    assert_eq!(g.history()[0].revoke, Some(0), "seat 0 held it");
    assert_eq!(g.scores(), [26, 0, 0, 0]);
    assert!(matches!(g.phase(), Phase::Passing { .. }), "next hand dealt");
    assert!(g.zones().is_partition(52));
}

#[test]
fn r4_2_must_follow_suit() {
    let mut t = Table::playing(A);
    t.play(0, "2C").expect("lead");
    assert_eq!(t.legal(1), Table::sorted("3C 4C 5C"));
    assert_eq!(t.play(2, "2H").expect_err("not seat 2's turn").code, "not_active");
}

#[test]
fn r4_3_first_trick_point_cards_only_when_nothing_else() {
    // Seat 2 holds only hearts and the Q♠: anything goes.
    let mut a = Table::playing(A);
    a.play(0, "2C").expect("lead");
    a.play(1, "5C").expect("follow");
    assert_eq!(a.legal(2).len(), 13);

    // Seat 1 is void in clubs but holds spades: no hearts. Seat 3 must throw its 2♦.
    let mut b = Table::playing(B);
    b.play(0, "2C").expect("lead");
    assert_eq!(b.legal(1), Table::sorted("2S 3S 4S 5S 6S 7S 8S 9S TS JS KS AS"));
    b.play(1, "AS").expect("discard");
    b.play(2, "AC").expect("follow");
    assert_eq!(b.legal(3), vec!["2D"]);
}

#[test]
fn r4_4_r4_5_hearts_not_led_until_broken_and_high_card_of_led_suit_wins() {
    let mut t = Table::playing(B);
    t.play(0, "2C").expect("lead");
    t.play(1, "AS").expect("discard");
    t.play(2, "AC").expect("follow");
    t.play(3, "2D").expect("discard");
    let last = t.sim.game().public_view(t.sim.public()).last_trick.expect("trick done");
    assert_eq!(last.winner, 2, "A♣ beats the off-suit A♠");
    assert_eq!(t.sim.game().turn(), Some(2));
    assert!(!t.legal(2).contains(&"3H".to_string()), "hearts not broken");
    assert_eq!(t.legal(2).len(), 11);
}

#[test]
fn r7_1_r7_2_a_discard_while_holding_the_suit_is_caught_later() {
    let mut t = Table::playing(B);
    t.play(0, "2C").expect("lead");
    // Seat 1 cheats: a heart on the first trick while holding spades. It's accepted for now...
    t.play(1, "2H").expect("can't be checked yet");
    t.play(2, "AC").expect("follow");
    t.play(3, "2D").expect("discard");
    t.play(2, "3C").expect("lead");
    t.play(3, "4H").expect("discard");
    t.play(0, "3D").expect("discard");
    // ...and caught when the spade it denied holding appears.
    t.play(1, "2S").expect("accepted as a revoke");

    let g = t.sim.game();
    let hand = &g.history()[0];
    assert_eq!(hand.revoke, Some(1));
    assert_eq!(g.scores(), [0, 26, 0, 0]);
    assert_eq!(g.hand_number(), 1);
    assert_eq!(g.pass_direction(), PassDirection::Right);
    assert!(matches!(g.phase(), Phase::Passing { .. }), "next hand dealt");
    assert!(g.zones().is_partition(52));
}

#[test]
fn r7_1_a_claim_contradicted_by_a_shown_card_revokes_at_once() {
    let mut t = Table::playing(B);
    t.play(1, "2S").expect_err("not the 2♣"); // 2♠ is now face up in seat 1's hand
    t.play(0, "2C").expect("lead");
    t.play(1, "2H").expect("accepted as a revoke"); // claims "no safe cards" while showing 2♠
    assert_eq!(t.sim.game().history()[0].revoke, Some(1));
}

#[test]
fn r7_1_leading_an_unbroken_heart_claims_a_hearts_only_hand() {
    let mut t = Table::playing(B);
    t.play(0, "2C").expect("lead");
    t.play(1, "AS").expect("discard");
    t.play(2, "AC").expect("follow");
    t.play(3, "2D").expect("discard");
    t.play(2, "3H").expect("can't be checked yet");
    let claims = t.sim.game().claims();
    assert!(ids("3C KC").into_iter().all(|c| claims.contradicts(2, c)));
}

#[test]
fn r6_game_ends_at_target_with_lowest_winning() {
    let mut sim = agora_sim::Sim::<game_hearts::Hearts>::new(&Config { target_score: 1 }, 4, 9)
        .expect("setup");
    let mut bots: Vec<Box<dyn agora_sim::Bot<game_hearts::Hearts>>> =
        (0..4).map(|s| Box::new(agora_sim::RandomBot::new(s)) as _).collect();
    let standings = sim.run(&mut bots, 1000).expect("finishes");
    let scores = sim.game().scores();
    assert_eq!(sim.game().history().len(), 1, "any points end a game to 1");
    for w in standings.0.windows(2) {
        assert!(w[0].score <= w[1].score);
    }
    for p in &standings.0 {
        assert_eq!(p.score, scores[p.seat as usize] as i64);
    }
    assert_eq!(sim.game().phase(), &Phase::Finished);
    assert!(sim.game().active_seats().is_empty());
    let _: Seat = standings.0[0].seat;
}

#[test]
fn r1_1_exactly_four_players() {
    for seats in [3, 5] {
        let err = agora_sim::Sim::<game_hearts::Hearts>::new(&Config::default(), seats, 0);
        assert!(err.is_err(), "{seats} seats must be refused");
    }
}

#[test]
fn achievements_after_a_revoke_ends_the_game() {
    let mut t = Table::playing_with(B, Config { target_score: 1 });
    t.play(0, "2C").expect("lead");
    t.play(1, "2H").expect("can't be checked yet");
    t.play(2, "AC").expect("follow");
    t.play(3, "2D").expect("discard");
    t.play(2, "3C").expect("lead");
    t.play(3, "4H").expect("discard");
    t.play(0, "3D").expect("discard");
    t.play(1, "2S").expect("accepted as a revoke");
    let g = t.sim.game();
    assert!(g.outcome().is_some(), "26 points end a game to 1");
    // A revoke hand counts for nobody's clean hand; the queen was never taken.
    for s in [0, 2, 3] {
        assert_eq!(g.achievements(s), vec!["hearts.win", "hearts.dodge"], "seat {s}");
    }
    assert!(g.achievements(1).is_empty());
}
