//! The simulator's runtime guarantees, on the tiny game in `common`.

mod common;

use agora_sim::{Bot, RandomBot, Sim, SimError};
use common::*;

fn bots(n: u8) -> Vec<Box<dyn Bot<HighCard>>> {
    (0..n).map(|s| Box::new(RandomBot::new(s as u64)) as Box<dyn Bot<HighCard>>).collect()
}

#[test]
fn each_seat_sees_only_its_own_card_until_shown() {
    let sim = Sim::<HighCard>::new(&Config::default(), 3, 42).expect("setup");
    for viewer in 0..3u8 {
        for owner in 0..3u8 {
            let card = sim.game().zones.cards(Zone::Hand(owner))[0];
            let known = sim.peer(viewer).private.get(card);
            if viewer == owner {
                assert_eq!(known, Some(sim.table().face(card)));
            } else {
                assert_eq!(known, None, "seat {viewer} must not see seat {owner}'s card");
            }
            assert_eq!(sim.public().get(card), None);
        }
    }
    // The undealt deck was shuffled: nobody knows it any more.
    let deck = sim.game().zones.cards(Zone::Deck);
    assert!(deck.iter().all(|&c| sim.peer(0).private.get(c).is_none()));
}

#[test]
fn plays_to_an_outcome_with_the_highest_card_winning() {
    for seed in 0..50 {
        let mut sim = Sim::<HighCard>::new(&Config::default(), 4, seed).expect("setup");
        let winner = sim.run(&mut bots(4), 100).expect("run");
        let best = (0..4u8)
            .map(|s| sim.table().face(sim.game().zones.cards(Zone::Hand(s))[0]))
            .max()
            .expect("cards");
        assert_eq!(sim.game().shown[winner as usize], Some(best));
    }
}

#[test]
fn rejects_actions_out_of_turn_and_with_foreign_cards() {
    let mut sim = Sim::<HighCard>::new(&Config::default(), 2, 1).expect("setup");
    let theirs = sim.game().zones.cards(Zone::Hand(1))[0];
    let res = sim.submit(0, Action::Show(theirs)).expect("no desync");
    assert_eq!(res.expect_err("rejected").code, "not_your_card");
    assert_eq!(sim.public().get(theirs), None, "a rejected action reveals nothing");

    let mine = sim.game().zones.cards(Zone::Hand(0))[0];
    sim.submit(0, Action::Show(mine)).expect("no desync").expect("accepted");
    let again = sim.submit(0, Action::Show(mine)).expect("no desync");
    assert_eq!(again.expect_err("rejected").code, "not_active");
}

#[test]
fn nondeterministic_engines_are_caught() {
    let mut sim =
        Sim::<HighCard>::new(&Config { flaky: true, ..Config::default() }, 2, 3).expect("setup");
    let err = sim.run(&mut bots(2), 10).expect_err("must desync");
    assert!(matches!(err, SimError::Desync(_)), "{err}");
}
