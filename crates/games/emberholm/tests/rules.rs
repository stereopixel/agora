//! Rule tests, citing RULES.md. Tables start from seeded random islands; tests fast-forward with
//! the settler bot to the situation they need, then act by hand.

mod common;

use agora_core::{CardId, CardRef, Ctx, Game, Seat, SeatSet, state_hash};
use agora_sim::{Bot, Sim};
use common::{Quiet, Settler, Table};
use game_emberholm::bot::{my_counts, pick};
use game_emberholm::map::Map;
use game_emberholm::rules::{
    CITY_COST, Counts, DEV_COST, Dev, LARGE, RESOURCES, ROAD_COST, SETTLEMENT_COST, STANDARD,
    Terrain, dev_of, hot_apart, resource_of,
};

/// The standard island (3–4 players), which most tests play on.
fn map() -> &'static Map {
    STANDARD.map()
}

fn deck() -> Vec<CardId> {
    STANDARD.deck()
}
use game_emberholm::{Action, Config, Emberholm, Event, Phase, Zone};

/// Steps with settler bots until `pred` holds (panics after `max` steps).
fn until(t: &mut Table, max: usize, pred: impl Fn(&Emberholm) -> bool) {
    let bots: Vec<Box<dyn Bot<Emberholm>>> =
        (0..t.game().seats()).map(|_| Box::new(Settler) as _).collect();
    until_with(t, bots, max, pred);
}

fn quiet(n: u8) -> Vec<Box<dyn Bot<Emberholm>>> {
    (0..n).map(|_| Box::new(Quiet) as _).collect()
}

fn until_with(
    t: &mut Table,
    mut bots: Vec<Box<dyn Bot<Emberholm>>>,
    max: usize,
    pred: impl Fn(&Emberholm) -> bool,
) {
    for _ in 0..max {
        if pred(t.game()) {
            return;
        }
        assert!(t.sim.step(&mut bots).expect("step"), "game ended first");
    }
    panic!("never got there");
}

/// Plays the opening with the bot.
fn opened(seats: u8, seed: u64) -> Table {
    let mut t = Table::new(seats, seed);
    until(&mut t, 100, |g| matches!(g.phase(), Phase::Roll));
    t
}

/// Fast-forwards (over seeds if need be) to a main phase where `pred` holds for the seat on turn.
fn ready_when(pred: impl Fn(&Table, Seat) -> bool) -> (Table, Seat) {
    for seed in 0..40 {
        let mut t = opened(4, 200 + seed);
        let mut bots = quiet(4);
        for _ in 0..20_000 {
            let g = t.game();
            if g.phase() == &Phase::Main && g.offers().is_empty() && pred(&t, g.current()) {
                let s = g.current();
                return (t, s);
            }
            if !t.sim.step(&mut bots).expect("step") {
                break;
            }
        }
    }
    panic!("never got there");
}

/// Fast-forwards to the current seat's main phase holding `cost`.
fn ready(seed: u64, cost: Counts) -> (Table, Seat) {
    let mut t = opened(4, seed);
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4).map(|_| Box::new(Settler) as _).collect();
    for _ in 0..20_000 {
        let g = t.game();
        if g.phase() == &Phase::Main && g.offers().is_empty() {
            let s = g.current();
            if pick(g, t.sk(s), &cost).is_some() {
                return (t, s);
            }
        }
        assert!(t.sim.step(&mut bots).expect("step"), "game ended first");
    }
    panic!("nobody ever held {cost:?}");
}

fn pay(t: &Table, seat: Seat, cost: &Counts) -> Vec<CardRef> {
    pick(t.game(), t.sk(seat), cost).expect("can pay")
}

fn rejected(t: &mut Table, seat: Seat, a: Action, code: &str) {
    let before = state_hash(t.game());
    // The engine's own check (the simulator also refuses inactive seats before asking it).
    let early = t.game().reveals(seat, &a, t.sim.public()).err();
    match (early, t.submit(seat, a.clone())) {
        (Some(e), Err(_)) => assert_eq!(e.code, code, "{a:?}: {e}"),
        (None, Err(e)) => assert_eq!(e.code, code, "{a:?}: {e}"),
        (_, Ok(())) => panic!("{a:?} was accepted"),
    }
    assert_eq!(state_hash(t.game()), before, "a rejection changes nothing");
}

#[test]
fn r1_1_three_to_six_players() {
    for seats in [2, 7] {
        assert!(Emberholm::setup(&Config::default(), seats, &mut Ctx::new()).is_err());
    }
    for seats in 3..=6 {
        assert!(Emberholm::setup(&Config::default(), seats, &mut Ctx::new()).is_ok());
    }
}

/// R1.2–R1.7, R2.1–R2.3 on the large island.
#[test]
fn r1_five_or_six_players_play_the_large_island() {
    for (seats, seed) in [(5, 1), (6, 2), (6, 3)] {
        let t = Table::new(seats, seed);
        let g = t.game();
        assert!(std::ptr::eq(g.ed(), &LARGE));
        assert!(matches!(g.phase(), Phase::Opening { step: 0 }));
        let m = g.map();
        assert_eq!((m.hexes.len(), m.corners.len(), m.sides.len()), (30, 80, 109), "R1.2");
        for (terrain, n) in LARGE.terrains {
            assert_eq!(g.terrain().iter().filter(|&&t| t == terrain).count(), n, "R1.3");
        }
        let mut tokens: Vec<u8> = g.tokens().iter().flatten().copied().collect();
        tokens.sort_unstable();
        assert_eq!(tokens.len(), 28, "R1.4");
        assert_eq!(tokens, LARGE.tokens.to_vec());
        assert!(hot_apart(m, g.tokens()), "R2.1");
        let mut kinds = g.landings().to_vec();
        kinds.sort();
        assert_eq!(kinds.len(), 11, "R1.5");
        assert_eq!(kinds.iter().filter(|k| k.is_none()).count(), 5);
        assert_eq!(kinds.iter().filter(|&&k| k == Some(2)).count(), 2, "two wool landings");
        for r in 0..RESOURCES as u8 {
            assert_eq!(g.bank(r), 24, "R1.6");
        }
        assert_eq!(g.zones().len(Zone::DevDeck), 34, "R1.7");
        let desert = g.terrain().iter().position(|&t| t == Terrain::Desert).expect("desert");
        assert_eq!(g.robber() as usize, desert, "R2.3: the lower-numbered desert");
        let order: Vec<Seat> = (0..2 * seats).map(|i| t.game().opening_seat(i)).collect();
        let f = |i: u8| (order[0] + i) % seats;
        let out: Vec<Seat> = (0..seats).map(f).collect();
        let back: Vec<Seat> = out.iter().rev().copied().collect();
        assert_eq!(order, [out, back].concat(), "R2.5");
    }
}

/// Fast-forwards a large-island table to a lead's main phase with nothing pending.
fn lead_turn(seats: u8, seed: u64) -> Table {
    let mut t = Table::new(seats, seed);
    until(&mut t, 2000, |g| matches!(g.phase(), Phase::Main) && g.lead().is_none() && g.turn() > 2);
    t
}

/// R3.3: after a lead ends their turn, the player three seats on takes a second turn without
/// rolling or trading with players; then the lead's left neighbour rolls.
#[test]
fn r3_4_paired_turns() {
    for (seats, seed) in [(5, 4), (6, 5)] {
        let mut t = lead_turn(seats, seed);
        for _ in 0..3 {
            let lead = t.game().current();
            let turn = t.game().turn();
            t.submit(lead, Action::End).expect("end");
            let second = (lead + 3) % seats;
            let g = t.game();
            assert_eq!((g.current(), g.lead()), (second, Some(lead)));
            assert_eq!(g.turn(), turn + 1, "a second turn is a turn");
            assert!(matches!(g.phase(), Phase::Main), "no roll on a second turn");
            assert_eq!(g.active_seats(), SeatSet::one(second), "nobody trades with them");
            let legal = g.legal_actions(t.sk(second));
            assert!(legal.contains(&Action::End));
            assert!(!legal.iter().any(|a| matches!(a, Action::Offer { .. } | Action::Roll)));
            // No player trades either way.
            let give = vec![t.game().hand(second)[0]];
            let offer = Action::Offer { to: None, give, want: Counts::one(0, 1) };
            rejected(&mut t, second, offer, "second_turn");
            let other = (second + 1) % seats;
            if let Some(&c) = t.game().hand(other).first() {
                let offer =
                    Action::Offer { to: Some(second), give: vec![c], want: Counts::one(1, 1) };
                rejected(&mut t, other, offer, "not_your_turn");
            }
            rejected(&mut t, second, Action::Roll, "wrong_phase");
            t.submit(second, Action::End).expect("end the second turn");
            let g = t.game();
            assert_eq!((g.current(), g.lead()), ((lead + 1) % seats, None));
            assert!(matches!(g.phase(), Phase::Roll), "the next lead rolls");
            until(&mut t, 400, |g| matches!(g.phase(), Phase::Main) && g.lead().is_none());
        }
    }
}

/// R3.3: a second turn may trade with the bank, build and play a card bought on its lead turn.
#[test]
fn r3_4_a_second_turn_builds_and_plays() {
    use game_emberholm::bot::legal;
    let mut found = (false, false, false);
    for seed in 0..40 {
        let mut t = Table::new(5, 300 + seed);
        let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
            (0..5).map(|_| Box::new(Settler) as _).collect();
        for _ in 0..4000 {
            let g = t.game();
            if g.lead().is_some() && matches!(g.phase(), Phase::Main) && g.outcome().is_none() {
                let acts = legal(g, t.sk(g.current()));
                found.0 |= acts.iter().any(|a| matches!(a, Action::Bank { .. }));
                found.1 |= acts.iter().any(|a| {
                    matches!(
                        a,
                        Action::Road { .. } | Action::Settlement { .. } | Action::City { .. }
                    )
                });
                found.2 |= acts.iter().any(|a| matches!(a, Action::Play { .. }));
            }
            if found == (true, true, true) || !t.sim.step(&mut bots).expect("step") {
                break;
            }
        }
        if found == (true, true, true) {
            return;
        }
    }
    panic!("second turns never offered bank trades, building and playing: {found:?}");
}

#[test]
fn r1_6_r1_7_the_deck() {
    let d = deck();
    assert_eq!(d.len(), 120);
    assert_eq!(d.iter().filter(|&&c| dev_of(c).is_some()).count(), 25);
    assert_eq!(d.iter().filter(|&&c| resource_of(c) == Some(3)).count(), 19);
}

#[test]
fn r2_the_island_is_laid_out_at_random() {
    let mut boards = Vec::new();
    for seed in 0..6 {
        let t = Table::new(4, seed);
        let g = t.game();
        assert!(matches!(g.phase(), Phase::Opening { step: 0 }));
        let desert = g.terrain().iter().position(|&t| t == Terrain::Desert).expect("desert");
        assert_eq!(g.robber() as usize, desert, "R2.3: the robber starts on the desert");
        assert_eq!(g.tokens()[desert], None, "R1.4");
        assert!(hot_apart(g.map(), g.tokens()), "R2.1");
        let mut kinds = g.landings().to_vec();
        kinds.sort();
        let mut want = STANDARD.landings.to_vec();
        want.sort();
        assert_eq!(kinds, want, "R2.2");
        boards.push(g.terrain().to_vec());
        // R2.3: the development deck is shuffled face down.
        for &c in g.zones().cards(Zone::DevDeck) {
            assert_eq!(t.sim.public().get(c), None);
        }
    }
    boards.dedup();
    assert!(boards.len() > 1, "layouts differ between games");
}

#[test]
fn r2_5_opening_goes_out_and_back() {
    let mut t = Table::new(4, 3);
    let first = t.game().opening_seat(0);
    let order: Vec<Seat> = (0..8).map(|i| t.game().opening_seat(i)).collect();
    let f = |i: u8| (first + i) % 4;
    assert_eq!(order, vec![f(0), f(1), f(2), f(3), f(3), f(2), f(1), f(0)]);
    // Out of turn.
    let other = (first + 1) % 4;
    let c = t.game().legal_settlements(first)[0];
    let side = t.game().opening_sides(c)[0];
    rejected(&mut t, other, Action::Settle { corner: c, side }, "not_your_turn");
    // A road that doesn't touch the settlement.
    let far = (0..72u8).find(|s| !t.game().opening_sides(c).contains(s)).expect("side");
    rejected(&mut t, first, Action::Settle { corner: c, side: far }, "bad_side");
    t.submit(first, Action::Settle { corner: c, side }).expect("settle");
    assert!(t.game().hand(first).is_empty(), "R2.6: nothing for the first settlement");
    // R6.3 applies in the opening: next door is taken.
    let next = map().corners[c as usize].neighbours[0];
    let s2 = map().corners[next as usize].sides[0];
    rejected(&mut t, other, Action::Settle { corner: next, side: s2 }, "bad_corner");
}

#[test]
fn r2_6_the_second_settlement_yields() {
    let mut t = Table::new(3, 5);
    until(&mut t, 100, |g| matches!(g.phase(), Phase::Opening { step: 3 }));
    let g = t.game();
    let seat = g.opening_seat(3);
    let corner = *g
        .legal_settlements(seat)
        .iter()
        .max_by_key(|&&c| map().corners[c as usize].hexes.len())
        .expect("corner");
    let side = g.opening_sides(corner)[0];
    let expect: usize = map().corners[corner as usize]
        .hexes
        .iter()
        .filter(|&&h| g.terrain()[h as usize].yields().is_some())
        .count();
    let before = g.hand(seat).len();
    t.submit(seat, Action::Settle { corner, side }).expect("settle");
    assert_eq!(t.game().hand(seat).len(), before + expect);
    for &c in t.game().hand(seat) {
        assert!(t.sim.public().get(c).is_some(), "R10.1: bank cards arrive face up");
    }
}

#[test]
fn r3_1_roll_before_building() {
    let mut t = opened(4, 1);
    let s = t.game().current();
    rejected(&mut t, s, Action::End, "wrong_phase");
    rejected(&mut t, (s + 1) % 4, Action::Roll, "not_your_turn");
    t.submit(s, Action::Roll).expect("roll");
    assert!(
        matches!(t.game().events().iter().rev().find(|e| matches!(e, Event::Rolled { .. })), Some(Event::Rolled { seat, .. }) if *seat == s)
    );
}

#[test]
fn r4_1_production_matches_the_board() {
    let mut t = opened(4, 2);
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4).map(|_| Box::new(Settler) as _).collect();
    let mut checked = 0;
    for _ in 0..4000 {
        let g = t.game().clone();
        if g.phase() == &Phase::Roll && g.offers().is_empty() {
            let s = g.current();
            if t.sim.peer(s).game.bot(t.sk(s)) == Some(Action::Roll) {
                let hands: Vec<usize> = (0..4).map(|p| g.hand(p).len()).collect();
                t.submit(s, Action::Roll).expect("roll");
                let after = t.game();
                let Some(Event::Rolled { dice, .. }) =
                    after.events().iter().rev().find(|e| matches!(e, Event::Rolled { .. }))
                else {
                    panic!("rolled");
                };
                let roll = dice[0] + dice[1];
                if roll != 7
                    && !after
                        .events()
                        .iter()
                        .rev()
                        .take(3)
                        .any(|e| matches!(e, Event::Shortage { .. }))
                {
                    for p in 0..4u8 {
                        let mut want = 0;
                        for (h, hex) in map().hexes.iter().enumerate() {
                            if g.tokens()[h] != Some(roll) || h == g.robber() as usize {
                                continue;
                            }
                            for &c in &hex.corners {
                                if let Some(b) = g.buildings()[c as usize]
                                    && b.owner == p
                                {
                                    want += if b.city { 2 } else { 1 };
                                }
                            }
                        }
                        assert_eq!(
                            after.hand(p as Seat).len(),
                            hands[p as usize] + want,
                            "R4.1 seat {p} on {roll}"
                        );
                    }
                    checked += 1;
                }
                continue;
            }
        }
        if !t.sim.step(&mut bots).expect("step") {
            break;
        }
    }
    assert!(checked > 20);
}

#[test]
fn r4_3_a_seven_makes_big_hands_discard_half() {
    let mut t = opened(4, 4);
    until(&mut t, 20_000, |g| matches!(g.phase(), Phase::Discard { .. }));
    let Phase::Discard { owed } = t.game().phase().clone() else { unreachable!() };
    let s = (0..4u8).find(|&s| owed[s as usize] > 0).expect("someone discards");
    assert_eq!(owed[s as usize] as usize, t.game().hand(s).len() / 2);
    let hand = t.game().hand(s).to_vec();
    let n = owed[s as usize] as usize;
    rejected(&mut t, s, Action::Discard { cards: hand[..n - 1].to_vec() }, "discard_count");
    // Someone else's cards.
    let other = (0..4u8).find(|&o| o != s && !t.game().hand(o).is_empty()).expect("other");
    let mut wrong = hand[..n - 1].to_vec();
    wrong.push(t.game().hand(other)[0]);
    rejected(&mut t, s, Action::Discard { cards: wrong }, "not_yours");
    let bank_before: usize = (0..5).map(|r| t.game().bank(r)).sum();
    t.submit(s, Action::Discard { cards: hand[..n].to_vec() }).expect("discard");
    assert_eq!(t.game().hand(s).len(), hand.len() - n);
    let bank_after: usize = (0..5).map(|r| t.game().bank(r)).sum();
    assert_eq!(bank_after, bank_before + n);
    for &c in &hand[..n] {
        assert!(t.sim.public().get(c).is_some(), "R10.2: discards are shown");
    }
}

#[test]
fn r4_4_the_robber_moves_and_takes_a_hidden_card() {
    let mut t = opened(4, 6);
    // A robber move where the victim has cards.
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4).map(|_| Box::new(Settler) as _).collect();
    loop {
        let g = t.game();
        if let Phase::Robber { .. } = g.phase() {
            let s = g.current();
            let target = (0..19u8).filter(|&h| h != g.robber()).find_map(|h| {
                g.victims(s, h).into_iter().find(|&v| g.hand(v).len() >= 2).map(|v| (h, v))
            });
            if let Some((hex, victim)) = target {
                // Must move.
                let here = t.game().robber();
                rejected(&mut t, s, Action::Robber { hex: here, victim: Some(victim) }, "bad_hex");
                // The victim must be on the hex.
                let bystander = (0..4u8)
                    .find(|&o| o != s && !t.game().victims(s, hex).contains(&o))
                    .expect("bystander");
                rejected(&mut t, s, Action::Robber { hex, victim: Some(bystander) }, "bad_victim");
                rejected(&mut t, s, Action::Robber { hex, victim: None }, "bad_victim");
                let before = t.game().hand(victim).to_vec();
                let mine = t.game().hand(s).to_vec();
                t.submit(s, Action::Robber { hex, victim: Some(victim) }).expect("robber");
                let g = t.game();
                assert_eq!(g.robber(), hex);
                assert_eq!(g.hand(victim).len(), before.len() - 1);
                let taken = *g.hand(s).iter().find(|c| !mine.contains(c)).expect("a new card");
                assert!(before.contains(&taken));
                // R10.1: the taker knows it; nobody else does, and the robbed hand is reshuffled
                // so even cards everyone had seen are hidden again.
                assert!(t.sk(s).get(taken).is_some());
                for o in (0..4u8).filter(|&o| o != s) {
                    assert_eq!(t.sk(o).get(taken), None, "seat {o} sees the taken card");
                }
                for &c in g.hand(victim) {
                    assert_eq!(t.sim.public().get(c), None, "the robbed hand is hidden again");
                    assert!(t.sk(victim).get(c).is_some(), "the victim still knows its own cards");
                }
                return;
            }
        }
        assert!(t.sim.step(&mut bots).expect("step"), "game ended");
    }
}

#[test]
fn r5_trading_with_the_player_on_turn() {
    let (mut t, s) = ready(7, Counts::of([0, 0, 0, 0, 0]));
    // Find a partner with a card.
    let p = (1..4u8).map(|i| (s + i) % 4).find(|&p| !t.game().hand(p).is_empty()).expect("partner");
    let q = (1..4u8).map(|i| (s + i) % 4).find(|&q| q != p).expect("third");
    let give = vec![t.game().hand(s)[0]];
    let r = t.face(give[0]).expect("resource");
    let other = (r + 1) % 5;
    // R5.1: no trading between players off turn.
    let qcard = t.game().hand(q).first().copied();
    if let Some(qc) = qcard {
        rejected(
            &mut t,
            q,
            Action::Offer { to: Some(p), give: vec![qc], want: Counts::one(0, 1) },
            "bad_partner",
        );
    }
    // R5.2: both sides give, no resource on both sides.
    rejected(
        &mut t,
        s,
        Action::Offer { to: Some(p), give: vec![], want: Counts::one(other, 1) },
        "empty_offer",
    );
    rejected(
        &mut t,
        s,
        Action::Offer { to: Some(p), give: give.clone(), want: Counts::ZERO },
        "empty_offer",
    );
    // The same-resource check needs the face: the offer is shown, then refused.
    assert_eq!(
        t.submit(s, Action::Offer { to: Some(p), give: give.clone(), want: Counts::one(r, 1) })
            .map_err(|e| e.code),
        Err("same_resource".into())
    );
    t.submit(s, Action::Offer { to: Some(p), give: give.clone(), want: Counts::one(other, 1) })
        .expect("offer");
    let id = t.game().offers().last().expect("offer").id;
    assert!(t.sim.public().get(give[0]).is_some(), "R5.2: an offer shows what it gives");
    assert_eq!(
        t.game().waiting(),
        [s, p].into_iter().collect::<SeatSet>(),
        "an unanswered offer holds the table up on its receiver too"
    );
    // Only the receiver answers.
    rejected(&mut t, q, Action::Decline { id }, "not_to_you");
    // Accepting with the wrong cards fails.
    let pk_hand = t.game().hand(p).to_vec();
    let has_other = pick(t.game(), t.sk(p), &Counts::one(other, 1));
    let wrong = pk_hand.iter().copied().find(|&c| t.face(c) != Some(other));
    if let Some(w) = wrong {
        let res = t.submit(p, Action::Accept { id, give: vec![w] });
        assert!(res.is_err(), "R5.3: give exactly what was asked");
    }
    match has_other {
        Some(cards) => {
            t.submit(p, Action::Accept { id, give: cards.clone() }).expect("accept");
            assert!(t.game().hand(p).contains(&give[0]));
            assert!(t.game().hand(s).contains(&cards[0]));
            assert!(t.game().offers().is_empty());
            assert!(matches!(t.game().events().last(), Some(Event::Traded { .. })));
        }
        None => {
            t.submit(p, Action::Decline { id }).expect("decline");
            assert!(t.game().offers().is_empty());
        }
    }
    // R5.3: offers end with the turn.
    let give2 = vec![t.game().hand(s)[0]];
    let r2 = t.face(give2[0]).expect("resource");
    t.submit(s, Action::Offer { to: Some(q), give: give2, want: Counts::one((r2 + 2) % 5, 1) })
        .expect("offer");
    t.submit(s, Action::End).expect("end");
    assert!(t.game().offers().is_empty());
}

/// For the seat on turn: a resource it holds, one two others hold, and those two others.
fn open_trade(t: &Table, s: Seat) -> Option<(u8, u8, Seat, Seat)> {
    let g = t.game();
    let mine = my_counts(g, t.sk(s));
    let others: Vec<Seat> = (0..g.seats()).filter(|&p| p != s).collect();
    (0..5u8).filter(|&r| mine[r as usize] > 0).find_map(|r| {
        (0..5u8).filter(|&w| w != r).find_map(|w| {
            let has: Vec<Seat> =
                others.iter().copied().filter(|&p| my_counts(g, t.sk(p))[w as usize] > 0).collect();
            (has.len() >= 2).then(|| (r, w, has[0], has[1]))
        })
    })
}

#[test]
fn r5_offers_to_anyone_and_the_sender_chooses() {
    let (mut t, s) = ready_when(|t, s| open_trade(t, s).is_some());
    let (r, w, a, b) = open_trade(&t, s).expect("trade");
    let give = pay(&t, s, &Counts::one(r, 1));
    // R5.1: only the player on turn offers to anyone.
    if let Some(&ac) = t.game().hand(a).first() {
        rejected(
            &mut t,
            a,
            Action::Offer { to: None, give: vec![ac], want: Counts::one(r, 1) },
            "bad_partner",
        );
    }
    t.submit(s, Action::Offer { to: None, give: give.clone(), want: Counts::one(w, 1) })
        .expect("offer");
    let id = t.game().offers()[0].id;
    // Taking it trades nothing yet; the cards a taker would give are shown.
    let a_give = pay(&t, a, &Counts::one(w, 1));
    t.submit(a, Action::Accept { id, give: a_give.clone() }).expect("a takes");
    assert!(t.game().hand(s).contains(&give[0]), "no trade before the sender chooses");
    assert!(t.sim.public().get(a_give[0]).is_some(), "a taker's cards are shown");
    rejected(&mut t, a, Action::Accept { id, give: a_give.clone() }, "already_taken");
    let b_give = pay(&t, b, &Counts::one(w, 1));
    t.submit(b, Action::Accept { id, give: b_give.clone() }).expect("b takes");
    assert_eq!(t.game().offers()[0].takers.len(), 2);
    // Only the sender chooses, and only a taker.
    rejected(&mut t, a, Action::Choose { id, seat: a }, "not_yours");
    let c = (0..4u8).find(|&x| x != s && x != a && x != b).expect("fourth");
    rejected(&mut t, s, Action::Choose { id, seat: c }, "no_taker");
    // R5.3: anyone else may refuse it, once; the sender cannot.
    rejected(&mut t, s, Action::Decline { id }, "not_to_you");
    t.submit(c, Action::Decline { id }).expect("c refuses");
    assert_eq!(t.game().offers()[0].declined, [c]);
    rejected(&mut t, c, Action::Decline { id }, "already_declined");
    // A taker may back out.
    t.submit(a, Action::Decline { id }).expect("a backs out");
    assert_eq!(t.game().offers()[0].takers.len(), 1);
    rejected(&mut t, s, Action::Choose { id, seat: a }, "no_taker");
    t.submit(s, Action::Choose { id, seat: b }).expect("choose b");
    assert!(t.game().hand(b).contains(&give[0]));
    assert!(t.game().hand(s).contains(&b_give[0]));
    assert!(t.game().offers().is_empty());
    assert!(matches!(t.game().events().last(), Some(Event::Traded { to, .. }) if *to == b));
}

#[test]
fn r5_3_an_offer_drops_when_its_cards_are_spent() {
    let (mut t, s) = ready(8, ROAD_COST);
    let pay = pay(&t, s, &ROAD_COST);
    let p = (s + 1) % 4;
    let want = (0..5u8).find(|&r| ROAD_COST[r as usize] == 0).expect("other resource");
    t.submit(s, Action::Offer { to: Some(p), give: vec![pay[0]], want: Counts::one(want, 1) })
        .expect("offer");
    assert_eq!(t.game().offers().len(), 1);
    let side = t.game().legal_sides(s)[0];
    t.submit(s, Action::Road { side, pay }).expect("road");
    assert!(t.game().offers().is_empty(), "the offered card was spent");
}

#[test]
fn r5_4_bank_trades_at_the_seats_rate() {
    let rich = |t: &Table, s: Seat| {
        let have = my_counts(t.game(), t.sk(s));
        (0..5u8).any(|r| have[r as usize] >= 4 && t.game().ratio(s, r) >= 3)
    };
    let (mut t, s) = ready_when(rich);
    let have = my_counts(t.game(), t.sk(s));
    let r = (0..5u8).find(|&r| have[r as usize] >= 4 && t.game().ratio(s, r) >= 3).expect("r");
    let ratio = t.game().ratio(s, r);
    let take = (0..5u8).find(|&x| x != r && t.game().bank(x) > 0).expect("bank");
    let short = pay(&t, s, &Counts::one(r, ratio - 1));
    assert_eq!(
        t.submit(s, Action::Bank { good: r, give: short.clone(), take }).map_err(|e| e.code),
        Err("bad_ratio".into())
    );
    let give = pay(&t, s, &Counts::one(r, ratio));
    assert_eq!(
        t.submit(s, Action::Bank { good: r, give: give.clone(), take: r }).map_err(|e| e.code),
        Err("bad_trade".into())
    );
    let other = (0..5u8).find(|&x| x != r && x != take).expect("another");
    assert_eq!(
        t.submit(s, Action::Bank { good: other, give: give.clone(), take }).map_err(|e| e.code),
        Err("wrong_card".into()),
        "the shown cards must be what was named"
    );
    let give = pay(&t, s, &Counts::one(r, ratio));
    let before = t.game().hand(s).len();
    t.submit(s, Action::Bank { good: r, give, take }).expect("bank");
    assert_eq!(t.game().hand(s).len(), before - ratio as usize + 1);
}

#[test]
fn r6_1_pay_exactly_the_cost() {
    // Two cards that aren't lumber and brick, and somewhere to put a road.
    let wrong = |t: &Table, s: Seat| -> Option<Vec<CardRef>> {
        let g = t.game();
        if g.legal_sides(s).is_empty() {
            return None;
        }
        let hand = g.hand(s);
        for (i, &a) in hand.iter().enumerate() {
            for &b in &hand[i + 1..] {
                let mut c = Counts::ZERO;
                c[t.face(a)? as usize] += 1;
                c[t.face(b)? as usize] += 1;
                if c != ROAD_COST {
                    return Some(vec![a, b]);
                }
            }
        }
        None
    };
    let (mut t, s) = ready_when(|t, s| wrong(t, s).is_some());
    let cards = wrong(&t, s).expect("cards");
    let side = t.game().legal_sides(s)[0];
    rejected(&mut t, s, Action::Road { side, pay: cards.clone() }, "wrong_payment");
    rejected(&mut t, s, Action::Road { side, pay: cards[..1].to_vec() }, "wrong_payment");
}

#[test]
fn r5_4_ratios_follow_landings() {
    for seed in 0..10 {
        let t = opened(4, seed);
        let g = t.game();
        for s in 0..4u8 {
            for r in 0..5u8 {
                let ratio = g.ratio(s, r);
                let on = |kind: Option<u8>| {
                    map().landings.iter().zip(g.landings()).any(|(l, k)| {
                        *k == kind && {
                            let side = &map().sides[l.side as usize];
                            [side.a, side.b]
                                .iter()
                                .any(|&c| g.buildings()[c as usize].is_some_and(|b| b.owner == s))
                        }
                    })
                };
                let want = if on(Some(r)) {
                    2
                } else if on(None) {
                    3
                } else {
                    4
                };
                assert_eq!(ratio, want);
            }
        }
    }
}

#[test]
fn r6_building_costs_and_places() {
    let (mut t, s) = ready(10, SETTLEMENT_COST);
    let g = t.game();
    // R6.1: the wrong cards (a road's worth plus two) don't buy a settlement.
    let have = my_counts(g, t.sk(s));
    let mut wrong_cost = ROAD_COST;
    let spare = (0..5).find(|&r| have[r] > SETTLEMENT_COST[r].max(ROAD_COST[r])).map(|r| r as u8);
    let corners = g.legal_settlements(s);
    if let (Some(x), Some(&c)) = (spare, corners.first()) {
        wrong_cost[x as usize] += 1;
        let mut cards = pay(&t, s, &wrong_cost);
        if cards.len() < 4 {
            let extra =
                t.game().hand(s).iter().copied().find(|c| !cards.contains(c)).expect("card");
            cards.push(extra);
        }
        if cards.len() == 4 {
            assert!(t.submit(s, Action::Settlement { corner: c, pay: cards }).is_err(), "R6.1");
        }
    }
    // Someone else's cards.
    let other = (s + 1) % 4;
    if let Some(&c) = t.game().legal_settlements(s).first()
        && t.game().hand(other).len() >= 4
    {
        let theirs = t.game().hand(other)[..4].to_vec();
        rejected(&mut t, s, Action::Settlement { corner: c, pay: theirs }, "not_yours");
    }
    // R6.3: the distance rule and a road of your own.
    let taken =
        (0..54u8).find(|&c| t.game().buildings()[c as usize].is_some()).expect("a building");
    let next = map().corners[taken as usize].neighbours[0];
    let cards = pay(&t, s, &SETTLEMENT_COST);
    rejected(&mut t, s, Action::Settlement { corner: next, pay: cards.clone() }, "bad_corner");
    let unconnected = (0..54u8)
        .find(|&c| {
            !t.game().legal_settlements(s).contains(&c)
                && t.game().buildings()[c as usize].is_none()
                && map().corners[c as usize]
                    .neighbours
                    .iter()
                    .all(|&n| t.game().buildings()[n as usize].is_none())
        })
        .expect("a free, unconnected corner");
    rejected(
        &mut t,
        s,
        Action::Settlement { corner: unconnected, pay: cards.clone() },
        "bad_corner",
    );
    // R6.4: a city only on your own settlement.
    let theirs = (0..54u8)
        .find(|&c| t.game().buildings()[c as usize].is_some_and(|b| b.owner != s))
        .expect("someone else's settlement");
    rejected(&mut t, s, Action::City { corner: theirs, pay: cards.clone() }, "bad_corner");
    // R6.2: a road must connect.
    let loose = (0..72u8)
        .find(|&e| t.game().roads()[e as usize].is_none() && !t.game().can_road(s, e))
        .expect("loose side");
    let tcards = pay(&t, s, &ROAD_COST);
    rejected(&mut t, s, Action::Road { side: loose, pay: tcards }, "bad_side");
    if let Some(&c) = t.game().legal_settlements(s).first() {
        let before = t.game().settlements(s);
        t.submit(s, Action::Settlement { corner: c, pay: cards }).expect("settlement");
        assert_eq!(t.game().settlements(s), before + 1);
        assert_eq!(t.game().buildings()[c as usize].map(|b| b.owner), Some(s));
    }
}

#[test]
fn r6_4_a_city_replaces_a_settlement() {
    let (mut t, s) = ready(11, CITY_COST);
    let c = t.game().legal_cities(s)[0];
    let (v, w) = (t.game().settlements(s), t.game().cities(s));
    let pts = t.game().points(s, t.sim.public());
    let cards = pay(&t, s, &CITY_COST);
    t.submit(s, Action::City { corner: c, pay: cards }).expect("city");
    assert_eq!((t.game().settlements(s), t.game().cities(s)), (v - 1, w + 1));
    assert!(t.game().points(s, t.sim.public()) > pts, "R7.1");
}

/// A sim whose development deck is stacked: these kinds on top, then the rest.
fn stacked(seats: u8, seed: u64, top: &[Dev]) -> Table {
    let all: Vec<CardId> = deck().into_iter().filter(|&c| dev_of(c).is_some()).collect();
    let mut pool = all.clone();
    let mut out = Vec::new();
    for d in top {
        let i = pool.iter().position(|&c| dev_of(c) == Some(*d)).expect("left");
        out.push(pool.remove(i));
    }
    out.extend(pool);
    Table { sim: Sim::stacked(&Config::default(), seats, seed, vec![out]).expect("setup") }
}

/// Buys development cards (top of the stacked deck) for the player on turn.
fn buy(t: &mut Table, s: Seat) -> CardRef {
    let cards = pay(t, s, &DEV_COST);
    let before = t.game().devs(s).to_vec();
    t.submit(s, Action::Buy { pay: cards }).expect("buy");
    *t.game().devs(s).iter().find(|c| !before.contains(c)).expect("bought")
}

fn ready_stacked(seed: u64, top: &[Dev], cost: Counts) -> (Table, Seat) {
    let mut t = stacked(4, seed, top);
    let mut bots = quiet(4);
    // Quiet bots never buy, so the stacked cards wait on top.
    for _ in 0..20_000 {
        let g = t.game();
        if g.phase() == &Phase::Main && g.offers().is_empty() {
            let s = g.current();
            if pick(g, t.sk(s), &cost).is_some() && g.zones().len(Zone::DevDeck) == 25 {
                return (t, s);
            }
        }
        if g.zones().len(Zone::DevDeck) < 25 {
            panic!("a bot bought first");
        }
        assert!(t.sim.step(&mut bots).expect("step"));
    }
    panic!("never ready");
}

#[test]
fn r8_1_buying_draws_a_hidden_card() {
    let (mut t, s) = ready_stacked(12, &[Dev::Harvest], DEV_COST);
    let card = buy(&mut t, s);
    assert_eq!(t.sk(s).get(card).and_then(dev_of), Some(Dev::Harvest));
    for o in (0..4u8).filter(|&o| o != s) {
        assert_eq!(t.sk(o).get(card), None, "R8.1: drawn privately");
    }
    // R8.2: not this turn.
    rejected(&mut t, s, Action::Play { card, dev: Dev::Harvest, resources: vec![0, 1] }, "fresh");
}

#[test]
fn r8_2_one_card_per_turn_and_r8_5_harvest() {
    for seed in 13..40 {
        let Some((mut t, s)) = std::panic::catch_unwind(|| {
            ready_stacked(seed, &[Dev::Harvest, Dev::Harvest], Counts::of([0, 0, 2, 2, 2]))
        })
        .ok() else {
            continue;
        };
        let a = buy(&mut t, s);
        let b = buy(&mut t, s);
        t.submit(s, Action::End).expect("end");
        // Play on the next turn of this seat.
        until_with(&mut t, quiet(4), 20_000, |g| g.current() == s && g.phase() == &Phase::Roll);
        assert!(
            t.game().devs(s).contains(&a) && t.game().devs(s).contains(&b),
            "bots don't play our cards"
        );
        // A play the declared kind can't make is refused before the card is shown (R10).
        rejected(
            &mut t,
            s,
            Action::Play { card: a, dev: Dev::Harvest, resources: vec![4] },
            "bad_resource",
        );
        rejected(&mut t, s, Action::Play { card: a, dev: Dev::Relic, resources: vec![] }, "relic");
        assert_eq!(t.sim.public().get(a), None, "a refused play keeps the card hidden");
        let before = t.game().hand(s).len();
        t.submit(s, Action::Play { card: a, dev: Dev::Harvest, resources: vec![4, 4] })
            .expect("harvest");
        assert_eq!(t.game().hand(s).len(), before + 2);
        rejected(
            &mut t,
            s,
            Action::Play { card: b, dev: Dev::Harvest, resources: vec![0, 1] },
            "one_card",
        );
        return;
    }
    panic!("no seed got there");
}

#[test]
fn r8_6_corner_the_market_takes_every_hidden_card_of_a_kind() {
    for seed in 40..80 {
        let Ok((mut t, s)) =
            std::panic::catch_unwind(|| ready_stacked(seed, &[Dev::Corner], DEV_COST))
        else {
            continue;
        };
        let card = buy(&mut t, s);
        t.submit(s, Action::End).expect("end");
        // Wait for this seat's next turn, after some theft has hidden cards.
        let mut bots = quiet(4);
        let mut got = false;
        for _ in 0..20_000 {
            let g = t.game();
            if g.current() == s && g.phase() == &Phase::Roll {
                let hidden: usize = (0..4u8)
                    .filter(|&o| o != s)
                    .flat_map(|o| g.hand(o).iter())
                    .filter(|&&c| t.sim.public().get(c).is_none())
                    .count();
                if hidden >= 2 {
                    got = true;
                    break;
                }
            }
            if !t.sim.step(&mut bots).expect("step") {
                break;
            }
            if !t.game().devs(s).contains(&card) {
                break;
            }
        }
        if !got {
            continue;
        }
        // Pick the resource the others hold most of, hidden or not (the simulator knows).
        let g = t.game().clone();
        let mut counts = [0usize; 5];
        for o in (0..4u8).filter(|&o| o != s) {
            for &c in g.hand(o) {
                counts[t.face(c).expect("resource") as usize] += 1;
            }
        }
        let r = (0..5u8).max_by_key(|&r| counts[r as usize]).expect("r");
        let hidden_misses: Vec<CardRef> = (0..4u8)
            .filter(|&o| o != s)
            .flat_map(|o| g.hand(o).to_vec())
            .filter(|&c| t.sim.public().get(c).is_none() && t.face(c) != Some(r))
            .collect();
        let mine = g.hand(s).len();
        t.submit(s, Action::Play { card, dev: Dev::Corner, resources: vec![r] }).expect("corner");
        let after = t.game();
        assert_eq!(after.hand(s).len(), mine + counts[r as usize], "R8.6: every one of them");
        for o in (0..4u8).filter(|&o| o != s) {
            for &c in after.hand(o) {
                assert_ne!(t.face(c), Some(r), "seat {o} kept one");
            }
        }
        // R10.3: cards that weren't the resource stay hidden.
        for c in hidden_misses {
            assert_eq!(t.sim.public().get(c), None, "a miss was shown");
        }
        return;
    }
    panic!("no seed got there");
}

#[test]
fn r7_2_longest_road_needs_five_and_a_settlement_can_cut_it() {
    use game_emberholm::rules::{Building, longest_route};
    let m = map();
    // A path of 6 sides along the coast.
    let coast = &m.coast;
    let mut roads = vec![None; 72];
    for &s in &coast[..6] {
        roads[s as usize] = Some(0);
    }
    let mut buildings: Vec<Option<Building>> = vec![None; 54];
    assert_eq!(
        longest_route(
            m,
            &roads,
            None,
            &|c| buildings[c as usize].is_some_and(|b: Building| b.owner != 0),
            &|_| false,
            0
        ),
        6
    );
    assert_eq!(
        longest_route(
            m,
            &roads,
            None,
            &|c| buildings[c as usize].is_some_and(|b: Building| b.owner != 1),
            &|_| false,
            1
        ),
        0
    );
    // An opponent's settlement where the path meets an inland side cuts it in two.
    let shared = |i: usize| {
        let (a, b) = (&m.sides[coast[i] as usize], &m.sides[coast[i + 1] as usize]);
        *[a.a, a.b].iter().find(|c| [b.a, b.b].contains(c)).expect("shared corner")
    };
    let k = (1..4).find(|&i| m.corners[shared(i) as usize].sides.len() == 3).expect("a fork");
    let mid = shared(k);
    buildings[mid as usize] = Some(Building { owner: 1, city: false });
    assert_eq!(
        longest_route(
            m,
            &roads,
            None,
            &|c| buildings[c as usize].is_some_and(|b: Building| b.owner != 0),
            &|_| false,
            0
        ),
        (k as u8 + 1).max(5 - k as u8)
    );
    // One's own settlement doesn't.
    buildings[mid as usize] = Some(Building { owner: 0, city: false });
    assert_eq!(
        longest_route(
            m,
            &roads,
            None,
            &|c| buildings[c as usize].is_some_and(|b: Building| b.owner != 0),
            &|_| false,
            0
        ),
        6
    );
    // A fork counts only the longest branch.
    let branch = m.corners[mid as usize]
        .sides
        .iter()
        .copied()
        .find(|s| roads[*s as usize].is_none())
        .expect("branch");
    roads[branch as usize] = Some(0);
    assert_eq!(
        longest_route(
            m,
            &roads,
            None,
            &|c| buildings[c as usize].is_some_and(|b: Building| b.owner != 0),
            &|_| false,
            0
        ),
        6
    );
}

#[test]
fn r7_bonuses_go_to_the_right_seat() {
    // Over whole bot games: whoever holds a bonus deserves it at every step.
    for seed in 0..6 {
        let mut t = opened(4, 20 + seed);
        let mut bots: Vec<Box<dyn Bot<Emberholm>>> =
            (0..4).map(|_| Box::new(Settler) as _).collect();
        while t.sim.step(&mut bots).expect("step") {
            let g = t.game();
            let lens: Vec<u8> = (0..4).map(|s| g.road_len(s)).collect();
            if let Some(h) = g.longest() {
                assert!(lens[h as usize] >= 5, "R7.2: at least 5");
                assert!(lens.iter().all(|&l| l <= lens[h as usize]), "R7.2: nobody longer");
            }
            if let Some(h) = g.largest() {
                assert!(g.knights(h) >= 3, "R7.3");
                assert!((0..4).all(|s| g.knights(s) <= g.knights(h)), "R7.3: nobody more");
            }
        }
    }
}

#[test]
fn r9_1_claims_need_ten_points_and_real_relics() {
    let (mut t, s) = ready_stacked(90, &[Dev::Relic, Dev::Knight], Counts::of([0, 0, 2, 2, 2]));
    let relic = buy(&mut t, s);
    let knight = buy(&mut t, s);
    assert!(t.game().points(s, t.sim.public()) + 1 < 10);
    rejected(&mut t, s, Action::Claim { relics: vec![] }, "no_relics");
    // Not enough: refused before the relic is shown.
    assert_eq!(
        t.submit(s, Action::Claim { relics: vec![relic] }).map_err(|e| e.code),
        Err("not_enough".into())
    );
    assert_eq!(t.sim.public().get(relic), None, "a short claim shows nothing");
    // A non-relic counts for nothing (checked once shown; here it is also short).
    assert_eq!(
        t.submit(s, Action::Claim { relics: vec![knight] }).map_err(|e| e.code),
        Err("not_enough".into())
    );
    // R8.7: a relic can't be played.
    assert_eq!(
        t.submit(s, Action::Play { card: relic, dev: Dev::Relic, resources: vec![] })
            .map_err(|e| e.code),
        Err("fresh".into())
    );
}

#[test]
fn r9_1_a_game_ends_on_the_winners_turn_with_everything_shown() {
    let mut t = opened(4, 31);
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4).map(|_| Box::new(Settler) as _).collect();
    while t.sim.step(&mut bots).expect("step") {}
    let g = t.game();
    let w = g.winner().expect("winner");
    assert!(g.points(w, t.sim.public()) >= 10);
    assert_eq!(g.outcome().expect("outcome").0[0].seat, w);
    for s in 0..4u8 {
        for &c in g.devs(s) {
            assert!(t.sim.public().get(c).is_some(), "R9.2: every development card shown");
        }
    }
    assert!(g.active_seats().is_empty());
}

#[test]
fn r9_3_how_the_game_went_is_told_at_the_end() {
    let mut t = opened(4, 31);
    assert!(t.game().public_view(t.sim.public()).tally.is_none(), "only once it's over");
    let mut bots: Vec<Box<dyn Bot<Emberholm>>> = (0..4).map(|_| Box::new(Settler) as _).collect();
    let mut rolls = [0u16; 11];
    let mut turn = 0;
    loop {
        let g = t.game();
        if let Some([a, b]) = g.dice() {
            if g.turn() != turn {
                turn = g.turn();
                rolls[(a + b - 2) as usize] += 1;
            }
        }
        if !t.sim.step(&mut bots).expect("step") {
            break;
        }
    }
    let g = t.game();
    let tally = g.public_view(t.sim.public()).tally.expect("the game is over");
    assert_eq!(tally.rolls, rolls);
    assert_eq!(tally.turns.len() as u32, g.turn(), "one entry a turn");
    let last = tally.turns.last().expect("turns");
    for s in 0..4u8 {
        assert_eq!(last.points[s as usize], g.points(s, t.sim.public()));
    }
    for w in tally.turns.windows(2) {
        assert!(w[0].got.iter().zip(&w[1].got).all(|(a, b)| a <= b), "cards only add up");
    }
    assert!(last.got.iter().all(|&n| n > 0));
}
