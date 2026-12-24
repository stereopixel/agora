//! The rules, one by one, on stacked decks. `H4.2` is a rule of RULES.md.

mod common;

use common::*;
use game_hedgerow::cards::{Ask, Eff, Nest, Power, SURVEYS, Where};
use game_hedgerow::rules::{self, Cost, Face, Food, PLACES};
use game_hedgerow::{
    Action, Config, Counting, Event, Paid, Phase, Step, Zone, birds::BIRDS, cards,
};

const NONE: [u8; 5] = [0; 5];

/// Two seats who kept all their birds; it is seat 0's turn. Seat 0 holds `mine`.
fn table(mine: &[&str]) -> Table {
    let mut all: Vec<&str> = mine.to_vec();
    let spare = ["Mute Swan", "Whooper Swan", "Cormorant", "Fulmar", "Hawfinch"];
    all.extend(spare.iter().filter(|b| !mine.contains(b)).take(5 - mine.len()));
    all.extend(["Grey Heron", "Buzzard", "Goshawk", "Avocet", "Bittern"]);
    // The path, then the deck.
    all.extend(["Curlew", "Knot", "Dunlin", "Ruff", "Wren", "Robin", "Merlin"]);
    // A seed where seat 0 starts and the dice aren't all alike.
    let mut t = (1..200)
        .map(|seed| Table::stacked(2, seed, &all))
        .find(|t| t.game().start == 0 && !rules::alike(&t.game().tray))
        .expect("a seed");
    t.keep_all();
    t
}

fn tray(t: &mut Table, dice: &[Face]) {
    let dice = dice.to_vec();
    t.arrange(|g| g.tray = dice.clone());
}

// ---- H1, H2: what there is, and setting up

#[test]
fn h1_the_pieces() {
    assert_eq!(BIRDS.len(), 180); // H1.2
    assert_eq!(cards::STUDIES.len(), 26); // H1.6
    assert_eq!(SURVEYS.len() * 2, 16);
    assert_eq!(rules::DICE, 5); // H1.4
    let mut names: Vec<&str> = BIRDS.iter().map(|b| b.name).collect();
    names.sort_unstable();
    names.dedup();
    assert_eq!(names.len(), 180, "each a different species");
    for b in &BIRDS {
        assert!(!b.homes.is_empty() && b.homes.len() <= 3, "{}", b.name);
        assert_eq!(b.nest == Nest::None, b.room == 0, "{}", b.name); // H1.5
        assert!(b.room <= 6 && (0..=9).contains(&b.points) && b.cost.meals() <= 3, "{}", b.name);
        assert!((10..=260).contains(&b.span), "{}", b.name);
    }
    // H1.5: an odd nest counts as every kind.
    assert!(Nest::Odd.is(Nest::Hole) && Nest::Odd.is(Nest::Ground) && !Nest::None.is(Nest::Hole));
}

#[test]
fn h2_setup() {
    let t = Table::new(5, 3);
    let g = t.game();
    assert_eq!(g.phase, Phase::Keeping);
    assert_eq!(g.zones.len(Zone::Path), 3); // H2.1
    assert_eq!(g.tray.len(), 5);
    for s in 0..5 {
        assert_eq!(g.zones.len(Zone::Hand(s)), 5); // H2.3
        assert_eq!(g.zones.len(Zone::Offered(s)), 2);
    }
    // H2.2: four different tiles.
    let mut tiles: Vec<u8> = g.surveys.iter().map(|s| s / 2).collect();
    tiles.sort_unstable();
    tiles.dedup();
    assert_eq!((g.surveys.len(), tiles.len()), (4, 4));
    // Only their owner knows a hand and the studies.
    let c = g.zones.cards(Zone::Hand(1))[0];
    assert!(t.sk(1).get(c).is_some() && t.sk(0).get(c).is_none());
}

#[test]
fn h2_2_every_layout_comes_up() {
    let mut seen = [[false; 16]; 4];
    for seed in 0..400 {
        for (i, s) in Table::new(2, seed).game().surveys.iter().enumerate() {
            seen[i][usize::from(*s)] = true;
        }
    }
    assert!(seen.iter().flatten().all(|x| *x));
}

#[test]
fn h2_4_a_food_back_for_each_bird_kept() {
    let mut t = Table::new(2, 1);
    let hand = t.game().zones.cards(Zone::Hand(0)).to_vec();
    let offered = t.game().zones.cards(Zone::Offered(0)).to_vec();
    let theirs = t.game().zones.cards(Zone::Offered(1))[0];
    let keep = |birds: &[_], study, food| Action::Keep { birds: birds.to_vec(), study, food };
    assert_eq!(t.refused(0, keep(&hand[..2], offered[0], [1; 5])), "wrong_food");
    assert_eq!(t.refused(0, keep(&hand[..2], offered[0], [3, 0, 0, 0, 0])), "wrong_food");
    assert_eq!(t.refused(0, keep(&[hand[0], hand[0]], offered[0], [1, 1, 1, 0, 0])), "not_in_hand");
    assert_eq!(t.refused(0, keep(&hand[..2], theirs, [1, 1, 1, 0, 0])), "not_offered");
    t.ok(0, keep(&hand[..2], offered[1], [1, 0, 1, 0, 1]));
    assert_eq!(t.game().player(0).food, [1, 0, 1, 0, 1]);
    assert_eq!(t.hand(0), 2);
    // H2.5
    assert_eq!(t.game().zones.len(Zone::Discard), 3);
    assert_eq!(t.game().zones.len(Zone::StudyDiscard), 1);
    assert_eq!(t.game().zones.cards(Zone::Held(0)), [offered[1]]);
    // H7.7: what was sent back lies face up; what was kept stays unknown to the others.
    for c in &hand[2..] {
        let id = t.sk(1).get(*c).and_then(game_hedgerow::bird_id).expect("face up");
        assert!(t.discards().contains(&id));
    }
    assert!(hand[..2].iter().all(|&c| t.sk(1).get(c).is_none()));
    let sent = t.events().iter().find_map(|e| match e {
        Event::Kept { seat: 0, sent, .. } => Some(sent.len()),
        _ => None,
    });
    assert_eq!(sent, Some(3));
    let hand = t.game().zones.cards(Zone::Hand(1)).to_vec();
    t.ok(1, keep(&[], theirs, [1; 5]));
    assert_eq!(t.game().phase, Phase::Playing);
    assert_eq!(hand.len(), 5);
}

// ---- H3: rounds and turns

#[test]
fn h3_1_h9_3_rounds_of_eight_seven_six_and_five_turns() {
    let mut t = Table::new(3, 4);
    t.keep_all();
    let mut turns = vec![vec![0; 3]; 4];
    let first = t.game().start;
    let mut starts = vec![];
    while t.game().phase == Phase::Playing {
        let (round, now) = (usize::from(t.game().round), t.now());
        if turns[round] == [0; 3] {
            starts.push(now);
        }
        turns[round][usize::from(now)] += 1;
        t.use_habitat(now, Meadow);
        t.decline();
    }
    assert_eq!(turns, vec![vec![8; 3], vec![7; 3], vec![6; 3], vec![5; 3]]);
    assert_eq!(starts, (0..4).map(|i| (first + i) % 3).collect::<Vec<_>>());
    assert_eq!(t.game().phase, Phase::Over);
}

// ---- H4: playing a bird

#[test]
fn h4_1_h4_3_a_bird_goes_leftmost_for_its_food() {
    let mut t = table(&["Wheatear", "Avocet"]);
    t.feed(0);
    // Wheatear lives in the Meadow only.
    let cost = BIRDS[usize::from(bird("Wheatear"))].cost;
    let food = cost.payment(&[9; 5]).expect("enough");
    assert_eq!(t.play(0, "Wheatear", Copse, food, &[]).expect_err("no").code, "wrong_habitat");
    assert_eq!(t.play(0, "Wheatear", Meadow, NONE, &[]).expect_err("no").code, "wrong_food");
    t.play(0, "Wheatear", Meadow, food, &[]).expect("played");
    assert_eq!(t.perch(0, spot(Meadow, 0)).bird, bird("Wheatear"));
    let left: u8 = t.game().player(0).food.iter().sum();
    assert_eq!(left, 45 - cost.meals());
    assert_eq!(t.now(), 1, "one action a turn");
}

#[test]
fn h4_1_the_card_must_be_the_bird_named() {
    let mut t = table(&["Wheatear", "Skylark"]);
    t.feed(0);
    let card = t.card(0, "Wheatear");
    let id = bird("Skylark");
    let food = BIRDS[usize::from(id)].cost.payment(&[9; 5]).expect("enough");
    let a = Action::Play { card, bird: id, habitat: Meadow, food, eggs: vec![] };
    assert_eq!(t.act(0, a).expect_err("a lie").code, "wrong_card");
}

#[test]
fn h4_2_eggs_for_the_later_spaces() {
    assert_eq!((0..5).map(rules::egg_cost).collect::<Vec<_>>(), [0, 1, 1, 2, 2]);
    let mut t = table(&["Skylark", "Wheatear", "Linnet", "Quail"]);
    t.feed(0);
    let a = t.place(0, "Skylark", Meadow, 1);
    let food = BIRDS[usize::from(bird("Wheatear"))].cost.payment(&[9; 5]).expect("enough");
    assert_eq!(t.play(0, "Wheatear", Meadow, food, &[]).expect_err("no").code, "wrong_eggs");
    assert_eq!(t.play(0, "Wheatear", Meadow, food, &[a, a]).expect_err("no").code, "wrong_eggs");
    assert_eq!(
        t.play(0, "Wheatear", Meadow, food, &[spot(Meadow, 3)]).expect_err("no").code,
        "no_egg"
    );
    t.play(0, "Wheatear", Meadow, food, &[a]).expect("played");
    assert_eq!(t.perch(0, a).eggs, 0);
    t.until(0);
    let b = t.place(0, "Linnet", Meadow, 1);
    t.arrange(|g| g.players[0].rows[1][0].eggs = 1);
    t.feed(0);
    // Two of one bird's eggs when it has only one.
    let food = BIRDS[usize::from(bird("Quail"))].cost.payment(&[9; 5]).expect("enough");
    assert_eq!(t.play(0, "Quail", Meadow, food, &[b, b]).expect_err("no").code, "no_egg");
    t.play(0, "Quail", Meadow, food, &[a, b]).expect("two different birds pay");
}

#[test]
fn h4_1_a_full_habitat_takes_no_more() {
    let mut t = table(&["Skylark", "Wheatear", "Linnet", "Quail", "Yellowhammer"]);
    for b in ["Skylark", "Wheatear", "Linnet", "Quail", "Yellowhammer"] {
        t.place(0, b, Meadow, 2);
    }
    t.use_habitat(0, Mere);
    t.decline();
    t.until(0);
    t.feed(0);
    t.arrange(|g| {
        let c = g.zones.cards(Zone::Deck)[0];
        g.zones.move_card(c, Zone::Deck, Zone::Hand(0)).expect("a card");
    });
    let card = *t.game().zones.cards(Zone::Hand(0)).last().expect("a card");
    let id = t.sim.table().face(card).0 as u8;
    let a = Action::Play { card, bird: bird("Skylark"), habitat: Meadow, food: NONE, eggs: vec![] };
    assert_eq!(t.refused(0, a), "habitat_full");
    assert!(id < 180);
}

#[test]
fn h4_3_h4_4_what_pays_for_what() {
    let c = |food| Cost { food, either: false };
    let grub_seed = c([1, 1, 0, 0, 0, 0]);
    assert!(grub_seed.paid_by(&[1, 1, 0, 0, 0]));
    // Two for one.
    assert!(grub_seed.paid_by(&[1, 0, 2, 0, 0]) && grub_seed.paid_by(&[1, 0, 1, 1, 0]));
    assert!(grub_seed.paid_by(&[0, 0, 0, 4, 0]) && grub_seed.paid_by(&[3, 0, 0, 0, 0]));
    assert!(!grub_seed.paid_by(&[1, 0, 1, 0, 0]) && !grub_seed.paid_by(&[1, 1, 1, 0, 0]));
    // Any food.
    let any = c([0, 0, 0, 1, 0, 1]);
    assert!(any.paid_by(&[0, 0, 1, 1, 0]) && any.paid_by(&[0, 0, 0, 2, 0]));
    assert!(!any.paid_by(&[0, 0, 0, 1, 0]));
    // One or the other.
    let or = Cost { food: [1, 0, 1, 0, 0, 0], either: true };
    assert!(or.paid_by(&[1, 0, 0, 0, 0]) && or.paid_by(&[0, 0, 1, 0, 0]));
    assert!(or.paid_by(&[0, 2, 0, 0, 0]) && !or.paid_by(&[1, 0, 1, 0, 0].map(|n| n * 2)));
    // Free.
    let free = c([0; 6]);
    assert!(free.paid_by(&NONE) && !free.paid_by(&[1, 0, 0, 0, 0]));
}

#[test]
fn h4_4_a_way_to_pay_is_found_whenever_there_is_one() {
    for b in &BIRDS {
        for n in 0..243u32 {
            let purse = [n % 3, n / 3 % 3, n / 9 % 3, n / 27 % 3, n / 81 % 3].map(|x| x as u8);
            let ways = b.cost.payments(&purse);
            let one = b.cost.payment(&purse);
            assert_eq!(one.is_some(), !ways.is_empty(), "{} with {purse:?}", b.name);
            if let Some(p) = one {
                assert!(ways.contains(&p));
                assert!(rules::total(&p) == ways.iter().map(rules::total).min().expect("a way"));
            }
        }
    }
}

#[test]
fn h4_5_only_an_arriving_power_works_on_arrival() {
    let mut t = table(&["Pochard", "Dipper"]);
    t.feed(0);
    let food = BIRDS[usize::from(bird("Pochard"))].cost.payment(&[9; 5]).expect("enough");
    t.play(0, "Pochard", Mere, food, &[]).expect("played");
    // Three seeds.
    assert_eq!(t.food(0, Food::Seed), 9 - food[1] + 3);
    t.until(0);
    t.feed(0);
    let egg = spot(Mere, 0);
    t.arrange(|g| g.players[0].rows[2][0].eggs = 1);
    let food = BIRDS[usize::from(bird("Dipper"))].cost.payment(&[9; 5]).expect("enough");
    t.play(0, "Dipper", Mere, food, &[egg]).expect("played");
    assert_eq!(t.food(0, Food::Grub), 9 - food[0], "a call isn't used by arriving");
}

// ---- H5: the Copse

#[test]
fn h5_1_what_a_habitat_gives() {
    let row = |h| (0..=5).map(|n| rules::yields(h, n)).collect::<Vec<_>>();
    assert_eq!(row(Copse), [1, 1, 2, 2, 3, 3]);
    assert_eq!(row(Meadow), [2, 2, 3, 3, 4, 4]);
    assert_eq!(row(Mere), [1, 1, 2, 2, 3, 3]);
    assert_eq!((0..=5).filter(|&n| rules::one_more(n)).collect::<Vec<_>>(), [1, 3, 5]);
}

#[test]
fn h5_1_h5_4_a_die_a_food() {
    let mut t = table(&[]);
    tray(&mut t, &[Face::Fish, Face::Either, Face::Vole, Face::Vole, Face::Grub]);
    t.use_habitat(0, Copse);
    assert_eq!(t.asked(), Some((0, Step::Dice { left: 1, base: true })));
    assert_eq!(t.refused(0, Action::Take { face: Face::Berry, food: Food::Berry }), "no_die");
    assert_eq!(t.refused(0, Action::Take { face: Face::Either, food: Food::Berry }), "no_die");
    assert_eq!(t.refused(0, Action::Reroll), "no_reroll");
    t.ok(0, Action::Take { face: Face::Either, food: Food::Seed });
    assert_eq!(t.food(0, Food::Seed), 1);
    assert_eq!(t.game().tray, [Face::Fish, Face::Vole, Face::Vole, Face::Grub]);
    assert_eq!(t.now(), 1);
}

#[test]
fn h5_4_an_empty_feeder_is_filled_at_once() {
    let mut t = table(&[]);
    tray(&mut t, &[Face::Fish]);
    t.use_habitat(0, Copse);
    t.ok(0, Action::Take { face: Face::Fish, food: Food::Fish });
    assert_eq!(t.game().tray.len(), 5);
}

#[test]
fn h5_5_dice_all_alike_may_be_rolled_first() {
    let mut t = table(&[]);
    tray(&mut t, &[Face::Either, Face::Either]);
    t.use_habitat(0, Copse);
    t.ok(0, Action::Reroll);
    assert_eq!(t.game().tray.len(), 5);
    assert_eq!(t.asked(), Some((0, Step::Dice { left: 1, base: true })), "still to take");
    // The two-food face is its own: with a grub beside it they aren't alike.
    tray(&mut t, &[Face::Either, Face::Grub]);
    assert_eq!(t.refused(0, Action::Reroll), "no_reroll");
}

#[test]
fn h5_2_a_bird_from_the_hand_for_one_more() {
    let mut t = table(&["Nuthatch", "Wheatear"]);
    t.place(0, "Nuthatch", Copse, 0);
    tray(&mut t, &[Face::Fish, Face::Vole, Face::Vole]);
    t.use_habitat(0, Copse);
    t.ok(0, Action::Take { face: Face::Fish, food: Food::Fish });
    assert_eq!(t.asked(), Some((0, Step::Extra { habitat: Copse })));
    assert_eq!(t.refused(0, Action::Give { paid: Paid::Food(Food::Fish) }), "wrong_price");
    let card = t.card(0, "Wheatear");
    t.ok(0, Action::Give { paid: Paid::Card(card) });
    // H7.7
    assert!(t.game().zones.contains(Zone::Discard, card));
    assert!(t.discards().contains(&bird("Wheatear")));
    let gave = Event::Gave { seat: 0, paid: Paid::Card(card), bird: Some(bird("Wheatear")) };
    assert!(t.events().contains(&gave));
    t.ok(0, Action::Take { face: Face::Vole, food: Food::Vole });
    assert_eq!((t.food(0, Food::Fish), t.food(0, Food::Vole)), (1, 1));
    // Once only, then the Nuthatch calls: a seed stored on it.
    assert_eq!(t.now(), 1);
    assert_eq!(t.perch(0, spot(Copse, 0)).stored, [0, 1, 0, 0, 0]);
}

#[test]
fn h5_2_no_extra_with_none_or_two_birds() {
    let mut t = table(&["Nuthatch", "Coal Tit", "Wheatear"]);
    t.use_habitat(0, Copse);
    let a = t.legal(0)[0].clone();
    t.ok(0, a);
    assert_eq!(t.now(), 1);
    t.until(0);
    t.place(0, "Nuthatch", Copse, 0);
    t.place(0, "Coal Tit", Copse, 0);
    tray(&mut t, &[Face::Fish, Face::Vole, Face::Vole]);
    t.use_habitat(0, Copse);
    t.ok(0, Action::Take { face: Face::Fish, food: Food::Fish });
    t.ok(0, Action::Take { face: Face::Vole, food: Food::Vole });
    assert_eq!(t.now(), 1);
}

#[test]
fn h5_3_birds_call_from_right_to_left() {
    let mut t = table(&["Nuthatch", "Coal Tit", "Chiffchaff"]);
    for b in ["Nuthatch", "Coal Tit", "Chiffchaff"] {
        t.place(0, b, Copse, 0);
    }
    t.use_habitat(0, Copse);
    t.decline();
    let cols: Vec<u8> = t
        .events()
        .iter()
        .filter_map(|e| if let Event::Power { spot, .. } = e { Some(spot.col) } else { None })
        .collect();
    assert_eq!(cols, [2, 1, 0]);
}

// ---- H6: the Meadow

#[test]
fn h6_1_h1_7_eggs_go_where_there_is_room() {
    let mut t = table(&["Puffin", "Mute Swan"]);
    // Nothing to lay on: the eggs are lost.
    t.use_habitat(0, Meadow);
    assert_eq!(t.now(), 1);
    t.until(0);
    let puffin = t.place(0, "Puffin", Mere, 0); // Room for one.
    let swan = t.place(0, "Mute Swan", Mere, 3); // Room for five.
    t.use_habitat(0, Meadow);
    let lay = |spots: &[_]| Action::Lay { spots: spots.to_vec(), pay: None };
    assert_eq!(t.refused(0, lay(&[puffin])), "wrong_eggs");
    assert_eq!(t.refused(0, lay(&[puffin, puffin])), "no_room");
    t.ok(0, lay(&[puffin, swan]));
    assert_eq!((t.perch(0, puffin).eggs, t.perch(0, swan).eggs), (1, 4));
    t.until(0);
    // Only one fits now: it is the whole of it.
    t.use_habitat(0, Meadow);
    t.ok(0, lay(&[swan]));
    assert_eq!(t.perch(0, swan).eggs, 5);
}

#[test]
fn h6_2_a_food_for_one_more_egg() {
    let mut t = table(&["Skylark", "Mute Swan"]);
    let lark = t.place(0, "Skylark", Meadow, 0);
    let swan = t.place(0, "Mute Swan", Mere, 0);
    t.arrange(|g| g.players[0].food = [0, 1, 0, 0, 0]);
    t.use_habitat(0, Meadow);
    let lay = |spots: &[_], pay| Action::Lay { spots: spots.to_vec(), pay };
    assert_eq!(t.refused(0, lay(&[swan; 3], Some(Food::Fish))), "no_food");
    assert_eq!(t.refused(0, lay(&[swan; 3], None)), "wrong_eggs");
    t.ok(0, lay(&[swan; 3], Some(Food::Seed)));
    assert_eq!(t.food(0, Food::Seed), 0);
    assert_eq!(t.perch(0, swan).eggs, 3);
    // H6.3: then the Skylark lays on itself.
    assert_eq!(t.perch(0, lark).eggs, 1);
    t.until(0);
    t.place(0, "Whooper Swan", Meadow, 0);
    t.feed(0);
    t.use_habitat(0, Meadow);
    assert_eq!(t.refused(0, lay(&[swan, swan, lark, lark], Some(Food::Seed))), "no_extra");
}

// ---- H7: the Mere

#[test]
fn h7_1_h7_2_the_path_fills_at_the_end_of_the_turn() {
    let mut t = table(&["Teal", "Shoveler"]);
    t.place(0, "Teal", Mere, 0);
    t.place(0, "Shoveler", Mere, 0);
    let hand = t.hand(0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawPath { slot: 1 });
    assert_eq!(t.game().path[1], None);
    assert_eq!(t.refused(0, Action::DrawPath { slot: 1 }), "empty_slot");
    assert_eq!(t.refused(0, Action::DrawPath { slot: 7 }), "empty_slot");
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.hand(0), hand + 2);
    assert_eq!(t.game().path[1], None, "the birds still call this turn");
    t.decline();
    assert!(t.game().path.iter().all(Option::is_some));
    // A bird from the path is known to all; one from the deck only to its owner.
    let seen = t.game().zones.cards(Zone::Hand(0));
    let known = |c| t.sim.public().get(c).is_some();
    assert_eq!(seen.iter().filter(|c| known(**c)).count(), 1);
}

#[test]
fn h7_3_an_egg_for_one_more_bird() {
    let mut t = table(&["Teal", "Skylark"]);
    t.place(0, "Teal", Mere, 0);
    let lark = t.place(0, "Skylark", Meadow, 1);
    let hand = t.hand(0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.asked(), Some((0, Step::Extra { habitat: Mere })));
    t.ok(0, Action::Give { paid: Paid::Egg(lark) });
    t.ok(0, Action::DrawPath { slot: 0 });
    assert_eq!((t.hand(0), t.perch(0, lark).eggs), (hand + 2, 0));
}

#[test]
fn h7_6_the_discards_become_a_new_deck() {
    let mut t = table(&[]);
    t.arrange(|g| {
        let n = g.zones.len(Zone::Deck);
        g.zones.deal(Zone::Deck, Zone::Discard, n).expect("cards");
    });
    let all = t.game().zones.len(Zone::Discard);
    let hand = t.hand(0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.hand(0), hand + 1);
    assert_eq!(t.game().zones.len(Zone::Deck), all - 1);
    assert!(t.game().zones.is_empty(Zone::Discard));
    // With neither, nothing is drawn and the path stays short.
    t.until(0);
    t.arrange(|g| g.zones.move_all(Zone::Deck, Zone::Tucked(1)));
    t.use_habitat(0, Mere);
    assert_eq!(t.refused(0, Action::DrawDeck), "empty_deck");
    t.ok(0, Action::DrawPath { slot: 0 });
    assert_eq!(t.game().path[0], None);
}

// ---- H8: powers

#[test]
fn h8_2_h8_4_tuck_for_a_gain_or_not() {
    let mut t = table(&["Lapwing", "Skylark", "Wheatear"]);
    let lapwing = t.place(0, "Lapwing", Mere, 0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.asked(), Some((0, Step::Swap { spot: lapwing, bird: bird("Lapwing") })));
    assert_eq!(t.refused(0, Action::Give { paid: Paid::Food(Food::Seed) }), "wrong_price");
    let card = t.card(0, "Wheatear");
    t.ok(0, Action::Give { paid: Paid::Card(card) });
    assert_eq!((t.perch(0, lapwing).tucked, t.perch(0, lapwing).eggs), (1, 1));
    assert!(t.game().zones.contains(Zone::Tucked(0), card));
    // Nobody learns what lies there.
    assert!(t.sk(1).get(card).is_none());
    t.until(0);
    t.use_habitat(0, Mere);
    t.decline();
    assert_eq!(t.perch(0, lapwing).tucked, 1);
}

#[test]
fn h8_5_a_die_of_one_food_if_it_shows() {
    let mut t = table(&["Razorbill"]);
    let at = t.place(0, "Razorbill", Mere, 0);
    tray(&mut t, &[Face::Grub, Face::Fish, Face::Fish]);
    t.use_habitat(0, Mere);
    t.decline();
    assert_eq!(t.perch(0, at).stored, [0, 0, 0, 1, 0]); // H8.3
    assert_eq!(t.food(0, Food::Fish), 0);
    assert_eq!(t.game().tray, [Face::Grub, Face::Fish]);
    t.until(0);
    // Not there, and the dice differ: nothing.
    tray(&mut t, &[Face::Grub, Face::Vole]);
    t.use_habitat(0, Mere);
    t.decline();
    assert_eq!(t.perch(0, at).stored, [0, 0, 0, 1, 0]);
    t.until(0);
    // All alike: a roll to see whether it turns up (H5.5).
    tray(&mut t, &[Face::Grub, Face::Grub]);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.asked(), Some((0, Step::From { food: Food::Fish, all: false, store: Some(at) })));
    t.ok(0, Action::Reroll);
    assert!(t.game().tray.len() >= 4);
}

#[test]
fn h8_5_seed_takes_the_two_food_face_too() {
    let mut t = table(&["Marsh Tit"]);
    let at = t.place(0, "Marsh Tit", Copse, 0);
    tray(&mut t, &[Face::Either, Face::Fish, Face::Fish]);
    t.use_habitat(0, Copse);
    t.ok(0, Action::Take { face: Face::Fish, food: Food::Fish });
    t.decline();
    assert_eq!(t.perch(0, at).stored, [0, 1, 0, 0, 0]);
}

#[test]
fn h8_5_all_the_dice_of_a_food() {
    let mut t = table(&["Gannet"]);
    t.feed(0);
    tray(&mut t, &[Face::Fish, Face::Grub, Face::Fish, Face::Fish]);
    let food = BIRDS[usize::from(bird("Gannet"))].cost.payment(&[9; 5]).expect("enough");
    t.play(0, "Gannet", Mere, food, &[]).expect("played");
    assert_eq!(t.food(0, Food::Fish), 9 - food[3] + 3);
    assert_eq!(t.game().tray, [Face::Grub]);
}

#[test]
fn h8_6_a_hunt_catches_what_is_smaller() {
    // After the five and five and the path comes the deck: Ruff first, Wren, Robin.
    let mut t = table(&["Marsh Harrier"]);
    let at = t.place(0, "Marsh Harrier", Mere, 0);
    let limit = match BIRDS[usize::from(bird("Marsh Harrier"))].power {
        Power::Calls(Eff::Hunt(n)) => n,
        p => panic!("{p:?}"),
    };
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawPath { slot: 0 });
    let hunted = t.events().iter().rev().find_map(|e| match e {
        Event::Hunted { bird, caught, .. } => Some((*bird, *caught)),
        _ => None,
    });
    let ruff = bird("Ruff");
    let small = BIRDS[usize::from(ruff)].span < limit;
    assert_eq!(hunted, Some((ruff, small)));
    assert_eq!(t.perch(0, at).tucked, u8::from(small));
    // Equal isn't under.
    t.until(0);
    t.arrange(|g| {
        g.zones.move_all(Zone::Deck, Zone::Discard);
    });
    for want in [true, false] {
        let next = (0..180u16).find(|&i| {
            let s = BIRDS[usize::from(i)].span;
            let c = t.game().zones.cards(Zone::Discard).iter();
            (if want { s + 1 == limit } else { s == limit })
                && c.clone().any(|&c| t.sim.table().face(c).0 == i)
        });
        let Some(next) = next else { continue };
        let card = *t
            .game()
            .zones
            .cards(Zone::Discard)
            .iter()
            .find(|&&c| t.sim.table().face(c).0 == next)
            .expect("there");
        t.arrange(|g| g.zones.move_card(card, Zone::Discard, Zone::Deck).expect("a card"));
        let before = t.perch(0, at).tucked;
        t.arrange(|g| g.ask = None);
        t.use_habitat(0, Mere);
        t.ok(0, Action::DrawPath { slot: 1 });
        t.decline();
        assert_eq!(
            t.perch(0, at).tucked - before,
            u8::from(want),
            "{}",
            BIRDS[usize::from(next)].name
        );
        t.until(0);
    }
}

#[test]
fn h8_7_a_search_stores_one_at_most() {
    let mut found = [0, 0];
    for seed in 0..40 {
        let mut t = Table::stacked(2, seed, &["Grey Heron"]);
        t.keep_all();
        t.until(0);
        let at = t.place(0, "Grey Heron", Mere, 0);
        // Four beside it.
        tray(&mut t, &[Face::Grub]);
        t.use_habitat(0, Mere);
        t.decline();
        let dice = t.events().iter().rev().find_map(|e| match e {
            Event::Searched { dice, found, .. } => Some((dice.clone(), *found)),
            _ => None,
        });
        let (dice, hit) = dice.expect("searched");
        assert_eq!(dice.len(), 4);
        assert_eq!(hit, dice.contains(&Face::Fish));
        assert_eq!(t.perch(0, at).stored[3], u8::from(hit));
        assert_eq!(t.game().tray, [Face::Grub], "they stay beside it");
        found[usize::from(hit)] += 1;
    }
    assert!(found[0] > 5 && found[1] > 5, "{found:?}");
}

#[test]
fn h8_8_everyone_gains_but_only_if_you_want() {
    let mut t = table(&["Pheasant"]);
    let at = t.place(0, "Pheasant", Meadow, 0);
    t.use_habitat(0, Meadow);
    let a = t.legal(0)[0].clone();
    t.ok(0, a);
    assert_eq!(t.asked(), Some((0, Step::Confirm { spot: at, bird: bird("Pheasant") })));
    t.ok(0, Action::Yes);
    assert_eq!((t.food(0, Food::Seed), t.food(1, Food::Seed)), (1, 1));
    t.until(0);
    t.use_habitat(0, Meadow);
    t.decline();
    assert_eq!((t.food(0, Food::Seed), t.food(1, Food::Seed)), (1, 1));
}

#[test]
fn h8_8_a_die_each_from_whoever_you_say() {
    let mut t = table(&["Blackcap"]);
    t.place(0, "Blackcap", Copse, 0);
    tray(&mut t, &[Face::Grub, Face::Fish, Face::Vole, Face::Berry]);
    t.use_habitat(0, Copse);
    t.ok(0, Action::Take { face: Face::Grub, food: Food::Grub });
    t.ok(0, Action::Skip); // No extra die.
    assert_eq!(t.asked(), Some((0, Step::First)));
    t.ok(0, Action::First { seat: 1 });
    assert_eq!(t.asked().map(|a| a.0), Some(1));
    assert_eq!(t.refused(0, Action::Take { face: Face::Fish, food: Food::Fish }), "not_active");
    t.ok(1, Action::Take { face: Face::Fish, food: Food::Fish });
    t.ok(0, Action::Take { face: Face::Vole, food: Food::Vole });
    assert_eq!((t.food(0, Food::Vole), t.food(1, Food::Fish)), (1, 1));
}

#[test]
fn h8_8_an_egg_each_and_a_second_for_you() {
    let mut t = table(&["Red-legged Partridge", "Skylark", "Mute Swan"]);
    let a = t.place(0, "Red-legged Partridge", Meadow, 0);
    let b = t.place(0, "Skylark", Meadow, 0);
    let c = t.place(1, "Avocet", Mere, 0);
    t.place(1, "Grey Heron", Mere, 0); // A branch nest: not asked for.
    t.use_habitat(0, Meadow);
    t.ok(0, Action::Lay { spots: vec![a, a, a], pay: None });
    // The Skylark lays on itself, then the Partridge calls.
    assert_eq!(t.perch(0, b).eggs, 1);
    t.ok(0, Action::Yes);
    let lay = |spots: &[_]| Action::Lay { spots: spots.to_vec(), pay: None };
    assert_eq!(t.refused(0, lay(&[a, a])), "no_room", "on two different birds");
    t.ok(0, lay(&[a, b]));
    assert_eq!((t.perch(0, a).eggs, t.perch(0, b).eggs), (4, 2));
    assert_eq!(t.perch(1, c).eggs, 1, "the only way: laid for them");
}

#[test]
fn h8_9_the_fewest_birds_all_of_them() {
    let mut t = table(&["Red-throated Diver", "Mute Swan"]);
    t.place(0, "Red-throated Diver", Mere, 0);
    let (mine, theirs) = (t.hand(0), t.hand(1));
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    t.ok(0, Action::Yes);
    assert_eq!(t.asked().map(|a| a.0), Some(1), "the other seat has fewer there");
    t.ok(1, Action::DrawPath { slot: 0 });
    assert_eq!((t.hand(0), t.hand(1)), (mine + 1, theirs + 1));
    t.until(0);
    t.place(1, "Avocet", Mere, 0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    t.ok(0, Action::Yes);
    assert_eq!(t.asked().map(|a| a.0), Some(0), "level: both, you first");
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.asked().map(|a| a.0), Some(1));
}

#[test]
fn h8_10_draw_now_drop_at_the_end() {
    let mut t = table(&["Teal", "Spoonbill"]);
    t.place(0, "Teal", Mere, 0);
    t.place(0, "Spoonbill", Mere, 0);
    let hand = t.hand(0);
    t.use_habitat(0, Mere);
    for _ in 0..5 {
        t.ok(0, Action::DrawDeck); // Two, then two for the Spoonbill, one for the Teal.
    }
    assert_eq!(t.asked(), Some((0, Step::Drop { count: 3 })));
    assert_eq!(t.refused(0, Action::Skip), "must_choose");
    let cards = t.game().zones.cards(Zone::Hand(0)).to_vec();
    assert_eq!(t.refused(0, Action::Drop { cards: cards[..2].into() }), "wrong_count");
    t.ok(0, Action::Drop { cards: cards[..3].into() });
    // H7.7: everyone sees what was dropped, and only that.
    let dropped = t.events().iter().find_map(|e| match e {
        Event::Dropped { seat: 0, birds } => Some(birds.clone()),
        _ => None,
    });
    let dropped = dropped.expect("told");
    assert!(dropped.len() == 3 && dropped.iter().all(|b| t.discards().contains(b)));
    assert!(cards[3..].iter().all(|&c| t.sk(1).get(c).is_none()));
    assert_eq!(t.hand(0), hand + 2);
    // Not drawn, not dropped.
    t.until(0);
    t.use_habitat(0, Mere);
    t.decline();
    assert_eq!(t.now(), 1);
}

#[test]
fn h8_11_the_deal_round() {
    let mut t = table(&["White Stork"]);
    t.feed(0);
    let food = BIRDS[usize::from(bird("White Stork"))].cost.payment(&[9; 5]).expect("enough");
    let (mine, theirs) = (t.hand(0) - 1, t.hand(1));
    t.play(0, "White Stork", Meadow, food, &[]).expect("played");
    t.ok(0, Action::Yes);
    let cards = t.game().zones.cards(Zone::Table).to_vec();
    assert_eq!(cards.len(), 3);
    assert_eq!(t.refused(0, Action::Skip), "must_choose");
    t.ok(0, Action::Choose { card: cards[1] });
    t.ok(1, Action::Choose { card: cards[0] });
    assert_eq!((t.hand(0), t.hand(1)), (mine + 2, theirs + 1));
    assert!(t.game().zones.contains(Zone::Hand(0), cards[2]), "the last is yours");
}

#[test]
fn h8_12_h12_4_copy_another_call_in_the_habitat() {
    let mut t = table(&["Turnstone", "Sedge Warbler", "Dipper"]);
    let a = t.place(0, "Turnstone", Mere, 0);
    let b = t.place(0, "Sedge Warbler", Mere, 0);
    let c = t.place(0, "Dipper", Mere, 0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.food(0, Food::Grub), 1);
    assert_eq!(t.asked(), Some((0, Step::Copy { spot: b, hunts: false })));
    assert_eq!(t.refused(0, Action::Copy { spot: a }), "no_copy");
    assert_eq!(t.refused(0, Action::Copy { spot: b }), "no_copy");
    t.ok(0, Action::Copy { spot: c });
    assert_eq!(t.food(0, Food::Grub), 2);
    t.ok(0, Action::Copy { spot: c });
    assert_eq!(t.food(0, Food::Grub), 3);
}

#[test]
fn h8_13_another_bird_at_its_full_cost() {
    let mut t = table(&["Common Sandpiper", "Pochard", "Skylark"]);
    t.feed(0);
    let f = |n: &str| BIRDS[usize::from(bird(n))].cost.payment(&[9; 5]).expect("enough");
    let egg = t.place(0, "Skylark", Meadow, 1);
    t.play(0, "Common Sandpiper", Mere, f("Common Sandpiper"), &[]).expect("played");
    assert_eq!(t.asked(), Some((0, Step::More { habitat: Mere })));
    let seeds = t.food(0, Food::Seed);
    assert_eq!(t.play(0, "Pochard", Mere, f("Pochard"), &[]).expect_err("no").code, "wrong_eggs");
    t.play(0, "Pochard", Mere, f("Pochard"), &[egg]).expect("played");
    assert_eq!(t.food(0, Food::Seed), seeds - f("Pochard")[1] + 3, "its own arrival works");
    assert_eq!(t.now(), 1);
}

#[test]
fn h8_14_a_new_study() {
    let mut t = table(&["Bittern"]);
    t.arrange(|g| {
        // The other seat holds the Bittern in this deal: give it to seat 0.
        g.start = 0;
    });
    t.use_habitat(0, Meadow);
    t.feed(1);
    let food = BIRDS[usize::from(bird("Bittern"))].cost.payment(&[9; 5]).expect("enough");
    let seat = if t.now() == 1 { 1 } else { 0 };
    let who = (0..2).find(|&s| {
        t.game()
            .zones
            .cards(Zone::Hand(s))
            .iter()
            .any(|&c| t.sim.table().face(c).0 == u16::from(bird("Bittern")))
    });
    let who = who.expect("someone holds it");
    if who != seat {
        t.use_habitat(seat, Meadow);
    }
    t.feed(who);
    t.play(who, "Bittern", Mere, food, &[]).expect("played");
    let two = t.game().zones.cards(Zone::Offered(who)).to_vec();
    assert_eq!(two.len(), 2);
    assert!(t.sk(who).get(two[0]).is_some() && t.sk(1 - who).get(two[0]).is_none());
    assert_eq!(t.refused(who, Action::Skip), "must_choose");
    t.ok(who, Action::Choose { card: two[1] });
    assert_eq!(t.game().zones.len(Zone::Held(who)), 2);
    assert!(t.game().zones.contains(Zone::StudyDiscard, two[0]));
}

#[test]
fn h8_14_study_discards_come_back() {
    let mut t = table(&["Curlew", "Shelduck"]);
    t.feed(0);
    t.arrange(|g| {
        let n = g.zones.len(Zone::Studies);
        g.zones.deal(Zone::Studies, Zone::StudyDiscard, n - 1).expect("cards");
    });
    let food = BIRDS[usize::from(bird("Curlew"))].cost.payment(&[9; 5]).expect("enough");
    t.play(0, "Curlew", Mere, food, &[]).expect("played");
    assert_eq!(t.game().zones.len(Zone::Offered(0)), 2);
    assert!(t.game().zones.is_empty(Zone::StudyDiscard));
}

#[test]
fn h8_15_h12_3_the_rightmost_bird_may_move() {
    let mut t = table(&["Pied Wagtail", "Skylark", "Wheatear"]);
    let wag = t.place(0, "Pied Wagtail", Meadow, 2);
    t.arrange(|g| g.players[0].rows[1][0].tucked = 3);
    t.use_habitat(0, Meadow);
    t.ok(0, Action::Lay { spots: vec![wag, wag], pay: None });
    assert_eq!(t.asked(), Some((0, Step::Move { spot: wag })));
    // It lives in the Meadow and the Mere.
    assert_eq!(t.refused(0, Action::Move { habitat: Copse }), "no_move");
    t.ok(0, Action::Move { habitat: Mere });
    let p = t.perch(0, spot(Mere, 0));
    assert_eq!((p.eggs, p.tucked), (4, 3), "with all that is on it");
    assert!(t.game().player(0).row(Meadow).is_empty());
    // With a bird to its right it stays.
    t.until(0);
    t.place(0, "Mute Swan", Mere, 0);
    t.use_habitat(0, Mere);
    t.ok(0, Action::DrawDeck);
    t.ok(0, Action::DrawDeck);
    assert_eq!(t.now(), 1);
}

#[test]
fn h8_1_h8_16_a_watching_bird_acts_once_between_turns() {
    // Seat 1 watches seat 0's Mere with a Kingfisher: a fish when a bird is played there.
    let mut all = vec!["Pochard", "Goldeneye", "Eider", "Teal", "Dipper"];
    all.extend(["Kingfisher", "Water Rail", "Merlin", "Hobby", "Osprey"]);
    let mut t = Table::stacked(3, 2, &all);
    t.keep_all();
    t.until(0);
    let k = t.place(1, "Kingfisher", Mere, 0);
    t.feed(0);
    let f = |n: &str| BIRDS[usize::from(bird(n))].cost.payment(&[9; 5]).expect("enough");
    t.play(0, "Pochard", Mere, f("Pochard"), &[]).expect("played");
    assert_eq!(t.food(1, Food::Fish), 1);
    // It is seat 1's turn: watching starts afresh.
    assert!(!t.perch(1, k).watched);
    t.use_habitat(1, Meadow);
    t.decline();
    // Seats 2 and 0 both play there: only the first counts.
    let extra = t.game().zones.cards(Zone::Hand(2)).to_vec();
    let mere = extra.iter().find_map(|&c| {
        let id = t.sim.table().face(c).0 as u8;
        BIRDS[usize::from(id)].homes.contains(&2).then_some((c, id))
    });
    let (card, id) = mere.expect("a bird of the Mere");
    t.feed(2);
    let food = BIRDS[usize::from(id)].cost.payment(&[9; 5]).expect("enough");
    t.ok(2, Action::Play { card, bird: id, habitat: Mere, food, eggs: vec![] });
    t.decline();
    assert_eq!(t.food(1, Food::Fish), 2);
    assert!(t.perch(1, k).watched);
    t.arrange(|g| g.players[0].rows[2][0].eggs = 1);
    t.play(0, "Eider", Mere, f("Eider"), &[spot(Mere, 0)]).expect("played");
    assert_eq!(t.food(1, Food::Fish), 2);
}

#[test]
fn h8_16_h8_17_a_guest_lays_in_another_nest() {
    let mut t = table(&["Skylark"]);
    t.arrange(|g| g.players[1].food = [0; 5]);
    // Seat 1's Ringed Plover watches layings: an egg on another bird with a ground nest.
    let ids = [bird("Ringed Plover"), bird("Avocet")];
    let cards: Vec<_> = t.game().zones.cards(Zone::Hand(1)).to_vec();
    t.arrange(|g| {
        for (i, id) in ids.iter().enumerate() {
            g.zones.move_card(cards[i], Zone::Hand(1), Zone::Reserve(1)).expect("a card");
            let perch = game_hedgerow::Perch {
                card: cards[i],
                bird: *id,
                eggs: 0,
                stored: NONE,
                tucked: 0,
                watched: false,
            };
            g.players[1].rows[2].push(perch);
        }
    });
    assert!(matches!(
        BIRDS[usize::from(ids[0])].power,
        Power::Watches(_, Eff::Egg(Where::Other(Nest::Ground), 1))
    ));
    t.use_habitat(0, Meadow);
    t.decline();
    assert_eq!(t.perch(1, spot(Mere, 0)).eggs, 0, "never on itself");
    assert_eq!(t.perch(1, spot(Mere, 1)).eggs, 1);
}

// ---- H9, H10: scoring

#[test]
fn h9_1_most_of_it() {
    assert_eq!(PLACES, [[4, 1, 0], [5, 2, 1], [6, 3, 2], [7, 4, 3]]);
    assert_eq!(rules::most_points(&[3, 1, 2], 1), [5, 1, 2]);
    // Tied: the places they fill, shared, rounded down.
    assert_eq!(rules::most_points(&[3, 3, 2], 1), [3, 3, 1]);
    assert_eq!(rules::most_points(&[3, 1, 1, 1], 2), [6, 1, 1, 1]);
    assert_eq!(rules::most_points(&[2, 2, 2, 2, 2], 3), [2; 5]);
    // None of it scores nothing, whatever the place.
    assert_eq!(rules::most_points(&[1, 0], 3), [7, 0]);
    assert_eq!(rules::most_points(&[0, 0], 3), [0, 0]);
    // Fourth and fifth.
    assert_eq!(rules::most_points(&[5, 4, 3, 2, 1], 3), [7, 4, 3, 0, 0]);
}

#[test]
fn h9_1_one_for_each() {
    assert_eq!(rules::each_points(&[0, 3, 5, 9]), [0, 3, 5, 5]);
    let cfg = Config { surveys: Counting::Each, ..Config::default() };
    let mut t = Table::with(&cfg, 2, 1, &[], &[]);
    t.keep_all();
    while t.game().round == 0 {
        let now = t.now();
        t.use_habitat(now, Copse);
        t.decline();
    }
    let s = &t.game().scored[0];
    assert_eq!(s.points, rules::each_points(&s.counts));
}

#[test]
fn h9_2_a_new_path_each_round() {
    let mut t = Table::new(2, 5);
    t.keep_all();
    let mut old = t.game().path.clone();
    while t.game().round == 0 {
        old = t.game().path.clone();
        let now = t.now();
        t.use_habitat(now, Meadow);
        t.decline();
    }
    let new = &t.game().path;
    assert!(new.iter().all(Option::is_some) && new.iter().all(|c| !old.contains(c)));
}

#[test]
fn h10_1_the_final_count() {
    let mut t = table(&["Mute Swan", "Skylark", "Nuthatch"]);
    let swan = t.place(0, "Mute Swan", Mere, 4);
    t.arrange(|g| {
        let p = &mut g.players[0].rows[2][usize::from(swan.col)];
        p.tucked = 3;
        p.stored = [0, 2, 0, 0, 0];
    });
    while t.game().phase == Phase::Playing {
        let now = t.now();
        t.use_habitat(now, Copse);
        t.decline();
    }
    let f = &t.game().finals[0];
    assert_eq!((f.eggs, f.stored, f.tucked), (4, 2, 3));
    assert_eq!(f.birds, BIRDS[usize::from(bird("Mute Swan"))].points);
    let surveys: i32 = t.game().scored.iter().map(|s| s.points[0]).sum();
    assert_eq!(f.surveys, surveys);
    let studies: i32 = f.studies.iter().map(|s| s.points).sum();
    assert_eq!(f.total, f.birds + 9 + surveys + studies);
}

#[test]
fn h10_1_what_a_study_counts() {
    let mut t = table(&["Mute Swan", "Puffin", "Skylark", "Goldcrest", "Kestrel"]);
    t.place(0, "Mute Swan", Mere, 3);
    t.place(0, "Puffin", Mere, 0);
    t.place(0, "Skylark", Meadow, 1);
    t.place(0, "Goldcrest", Copse, 2);
    let n = |a: Ask| a.count(&t.game().player(0).rows);
    // Swan and Skylark, and the two odd nests.
    assert_eq!(n(Ask::Nest(Nest::Ground)), 4);
    assert_eq!(n(Ask::Nest(Nest::Hole)), 2);
    assert_eq!(n(Ask::BirdsIn(Mere)), 2);
    assert_eq!(n(Ask::EggsIn(Mere)), 3);
    assert_eq!(n(Ask::Clutch(2)), 2);
    assert_eq!(n(Ask::Kinds), 4);
    assert_eq!((n(Ask::Emptiest), n(Ask::Fullest), n(Ask::Columns)), (1, 2, 1));
    assert_eq!(n(Ask::Wide(100)), 1);
    let s = &cards::STUDIES[usize::from(study("Mind Your Feet"))];
    assert_eq!((s.points(3), s.points(4), s.points(5), s.points(6), s.points(9)), (0, 3, 3, 7, 7));
    let s = &cards::STUDIES[usize::from(study("Hooked Bills"))];
    assert_eq!((s.points(0), s.points(3)), (0, 6));
}

// ---- H11: alone

fn alone(seed: u64, cfg: &Config) -> Table {
    let mut t = Table::with(cfg, 1, seed, &[], &[]);
    t.keep_all();
    t
}

#[test]
fn h11_1_his_study_is_one_a_bird_can_meet() {
    for seed in 0..60 {
        let t = Table::new(1, seed);
        let his = t.game().twitcher.as_ref().expect("him").study;
        assert!(cards::STUDIES[usize::from(his)].for_twitcher());
        assert_eq!(t.game().zones.len(Zone::TwitcherStudy), 1);
        assert_eq!(t.game().zones.len(Zone::Studies) + 3, 26);
        // The rest are shuffled again: nobody knows what is left.
        let left = t.game().zones.cards(Zone::Studies);
        assert!(left.iter().all(|&c| t.sim.public().get(c).is_none()));
    }
}

#[test]
fn h11_2_h11_7_a_plan_after_each_of_your_turns() {
    let mut t = alone(3, &Config::default());
    let mut turns = 0;
    while t.game().phase == Phase::Playing {
        let round = t.game().round;
        assert_eq!(t.game().twitcher.as_ref().expect("him").plans.len(), 10 - usize::from(round));
        t.use_habitat(0, Meadow);
        t.decline();
        turns += 1;
    }
    let plans = t.events().iter().filter(|e| matches!(e, Event::Planned { .. })).count();
    assert_eq!((turns, plans), (26, 26));
    let t = t.game();
    let him = t.twitcher.as_ref().expect("him");
    let eggs: u8 = t
        .events
        .iter()
        .map(|e| if let Event::TwitcherLaid { count } = e { *count } else { 0 })
        .sum();
    assert_eq!(him.eggs, eggs);
    assert_eq!(t.zones.len(Zone::Twitcher), usize::from(him.unseen) + him.spotted.len());
}

#[test]
fn h11_8_his_points() {
    let mut last = 0;
    for (cfg, each) in [
        (Config { twitcher: game_hedgerow::Keenness::Casual, ..Config::default() }, 3),
        (Config::default(), 4),
        (Config { twitcher: game_hedgerow::Keenness::Obsessed, ..Config::default() }, 5),
    ] {
        let mut t = alone(9, &cfg);
        while t.game().phase == Phase::Playing {
            t.use_habitat(0, Meadow);
            t.decline();
        }
        let g = t.game();
        let him = g.twitcher.as_ref().expect("him");
        let spotted: i32 = him.spotted.iter().map(|b| BIRDS[usize::from(*b)].points).sum();
        let surveys: i32 = g.scored.iter().map(|s| s.points[1]).sum();
        let all = spotted + surveys + i32::from(him.eggs) + each * i32::from(him.unseen);
        assert_eq!(g.twitcher_points(), Some(all));
        assert!(all > last);
        last = all;
        // Doing nothing but laying on no birds never beats him.
        assert_eq!(g.outcome.as_ref().expect("over").0[0].rank, 2);
    }
}

#[test]
fn h11_4_he_stirs_your_watching_birds() {
    let mut stirred = 0;
    for seed in 0..12 {
        let mut t = Table::stacked(1, seed, &["Raven", "Ringed Plover", "Avocet"]);
        t.keep_all();
        t.place(0, "Ringed Plover", Mere, 0);
        let nest = t.place(0, "Avocet", Mere, 0);
        for _ in 0..8 {
            let laid = |t: &Table| {
                t.events().iter().filter(|e| matches!(e, Event::TwitcherLaid { .. })).count()
            };
            let (before, eggs) = (laid(&t), t.perch(0, nest).eggs);
            t.use_habitat(0, Copse);
            t.decline();
            if t.game().round > 0 {
                break;
            }
            if laid(&t) > before && eggs < 3 {
                assert_eq!(t.perch(0, nest).eggs, eggs + 1);
                stirred += 1;
            }
        }
    }
    assert!(stirred > 5, "{stirred}");
}
