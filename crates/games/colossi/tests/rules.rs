//! `RULES.md`, rule by rule, on stacked deals. Seats 0, 1 and 2: seat 1 is on seat 0's left.

mod common;

use agora_core::{Game, SeatSet};
use agora_sim::Sim;
use common::*;
use game_colossi::effect::{Count, Family, Who};
use game_colossi::pay::Pay;
use game_colossi::score::{Column, Source, best_learning, learning_points};
use game_colossi::{Action, Colossi, Config, Deed, Event, Means, Phase, Sides, Zone};

type Table = Sim<Colossi>;

const PLAIN: [&str; 3] = ["sunstair", "tidegate", "bridge"];

fn coins(sim: &Table) -> Vec<u8> {
    sim.game().cities.iter().map(|c| c.coins).collect()
}

fn game(sim: &Table) -> Colossi {
    sim.game().clone()
}

/// A finished-looking city for scoring: seat 0 with these buildings, the others with theirs.
fn cities(built: [&[&str]; 3]) -> Colossi {
    let mut g = game(&table(PLAIN, &[]));
    for (c, names) in g.cities.iter_mut().zip(built) {
        c.built = names.iter().map(|n| id(n)).collect();
        c.coins = 0;
    }
    g
}

#[test]
fn c1_1_three_to_seven_in_a_ring() {
    for seats in [2, 8] {
        assert!(Colossi::setup(&DAY, seats, &mut agora_core::Ctx::new()).is_err());
    }
    let g = game(&table(PLAIN, &[]));
    assert_eq!((g.left(0), g.right(0), g.left(2)), (1, 2, 0));
}

#[test]
fn c2_1_three_coins_and_different_monuments() {
    for seed in 0..30 {
        let sim = Sim::<Colossi>::new(&Config::default(), 7, seed).expect("setup");
        let mut all: Vec<u8> = sim.game().cities.iter().map(|c| c.monument).collect();
        all.sort_unstable();
        assert_eq!(all, [0, 1, 2, 3, 4, 5, 6]);
        assert_eq!(coins(&sim), [3; 7]);
    }
}

#[test]
fn c2_2_sides_are_dealt_or_day_or_chosen() {
    let night = |sides| {
        (0..40)
            .map(|seed| Sim::<Colossi>::new(&Config { sides }, 5, seed).expect("setup"))
            .map(|s| s.game().cities.iter().filter(|c| c.side == Some(1)).count())
            .sum::<usize>()
    };
    assert_eq!(night(Sides::Day), 0);
    assert!((60..140).contains(&night(Sides::Dealt)), "{} of 200", night(Sides::Dealt));
    let mut sim = Sim::<Colossi>::new(&Config { sides: Sides::Choose }, 3, 1).expect("setup");
    assert_eq!(sim.game().phase, Phase::Sides);
    assert!(sim.game().sealed());
    let hand = sim.game().zones.cards(Zone::Hand(0)).len();
    assert_eq!(hand, 0, "sides come before the cards");
    for (seat, side) in [(1, 1), (0, 0), (2, 1)] {
        ok(&mut sim, seat, Action::Side { side });
    }
    let sides: Vec<_> = sim.game().cities.iter().map(|c| c.side).collect();
    assert_eq!(sides, [Some(0), Some(1), Some(1)]);
    assert_eq!(sim.game().phase, Phase::Pick);
}

#[test]
fn c3_1_c3_4_six_picks_from_seven_cards() {
    let mut sim = table(PLAIN, &[]);
    for pick in 0..6 {
        assert_eq!(sim.game().zones.len(Zone::Hand(1)), 7 - pick);
        assert_eq!(sim.game().active_seats(), SeatSet::all(3));
        rest_sell(&mut sim);
    }
    let g = sim.game();
    assert_eq!((g.age, g.pick, g.zones.len(Zone::Hand(1))), (2, 0, 7));
    assert_eq!((g.zones.len(Zone::Discard), g.zones.len(Zone::Sold)), (3, 18));
    // C3.4: nothing for the leftover card.
    assert_eq!(coins(&sim), [3 + 18; 3]);
    let left = g.zones.cards(Zone::Discard).iter();
    assert!(left.chain(g.zones.cards(Zone::Sold)).all(|&c| sim.public().get(c).is_none()), "C3.5");
}

#[test]
fn c3_3_hands_go_left_right_left() {
    let mut sim = table(PLAIN, &[]);
    for (age, to) in [(1, 1), (2, 2), (3, 1)] {
        assert_eq!(sim.game().age, age);
        let mine = sim.game().zones.cards(Zone::Hand(0)).to_vec();
        rest_sell(&mut sim);
        let theirs = sim.game().zones.cards(Zone::Hand(to));
        assert_eq!(theirs, &mine[..6], "age {age}");
        assert!(theirs.iter().all(|&c| sim.peer(to).private.get(c).is_some()));
        assert!(theirs.iter().all(|&c| sim.public().get(c).is_none()));
        for _ in 0..5 {
            rest_sell(&mut sim);
        }
    }
    assert_eq!(sim.game().phase, Phase::Over);
    assert_eq!(sim.game().history.len(), 18);
}

#[test]
fn c3_6_goods_and_coins_of_a_pick_count_from_the_next() {
    // Seat 0 wants a fountain (faience); seat 1 opens a faience kiln in the same pick.
    let mut sim = table(PLAIN, &[&[&["Fountain Court"], &["Faience Kiln"]]]);
    let fountain = build(&sim, 0, "Fountain Court", pay(2, 0));
    let kiln = build(&sim, 1, "Faience Kiln", pay(0, 0));
    ok(&mut sim, 1, kiln);
    assert_eq!(refused(&mut sim, 0, fountain), "cant_pay");
}

#[test]
fn c4_1_c5_2_buying_pays_the_neighbour_two_each() {
    // Seat 0 buys the salt that seat 1's tidegate makes, while seat 1 sells a card.
    let mut sim = table(PLAIN, &[&[&["Slingers' Yard"]]]);
    let yard = build(&sim, 0, "Slingers' Yard", pay(2, 0));
    ok(&mut sim, 0, yard);
    rest_sell(&mut sim);
    assert_eq!(coins(&sim), [1, 3 + 3 + 2, 6]);
    assert_eq!(sim.game().city(0).built, [id("Slingers' Yard")]);
    let Some(Event::Picks { plays, .. }) = sim.game().events.last() else { panic!("no picks") };
    assert_eq!((plays[0].pay, plays[1].earned, plays[1].gained), (pay(2, 0), 2, 3));
}

#[test]
fn c4_1_a_fee_goes_to_the_bank() {
    let mut sim = table(PLAIN, &[&[&["Wooded Ridge"]]]);
    let ridge = build(&sim, 0, "Wooded Ridge", pay(0, 0));
    ok(&mut sim, 0, ridge);
    rest_sell(&mut sim);
    assert_eq!(coins(&sim), [2, 6, 6]);
}

#[test]
fn c4_4_chains_are_free() {
    let mut g = cities([&["Fountain Court"], &[], &[]]);
    let stair = |g: &Colossi| g.build_offer(0, &g.market(0), id("Water Stair"));
    assert!(stair(&g).chained);
    assert_eq!(stair(&g).pays, [pay(0, 0)]);
    assert_eq!(stair(&g).others, [], "it can't pay for the granite");
    g.cities[0].built.clear();
    assert!(!stair(&g).chained);
    assert_eq!(stair(&g).pays, []);
    assert_eq!(stair(&g).missing[1], 2, "two granite short, with one of its own");
}

/// Free with a chain, *or* paid for like any other: the player says which.
#[test]
fn c4_4_a_chain_may_be_left_unused() {
    let mut sim = table(
        ["tidegate", "bridge", "mountain"],
        &[&[&["Festival Ground"]], &[&["Orators' Steps"]]],
    );
    let ground = build(&sim, 0, "Festival Ground", pay(0, 0));
    ok(&mut sim, 0, ground);
    while sim.game().age < 2 {
        rest_sell(&mut sim);
    }
    // The steps take copper, salt and dye; the neighbour to its left starts with dye.
    let mut g = sim.game().clone();
    g.cities[1].built = vec![id("Copper Seam")];
    let offer = g.build_offer(0, &g.market(0), id("Orators' Steps"));
    assert!(offer.chained);
    assert_eq!((offer.pays, offer.others), (vec![pay(0, 0)], vec![pay(4, 0)]));
    let steps = |means, pay| Action::Build {
        card: held(&sim, 0, "Orators' Steps"),
        building: id("Orators' Steps"),
        pay,
        means,
    };
    let tries = [
        (steps(Means::Chained, pay(0, 0)), None),
        (steps(Means::Chained, pay(4, 0)), Some("wrong_pay")),
        (steps(Means::Paid, pay(4, 0)), None),
        (steps(Means::Paid, pay(0, 0)), Some("wrong_pay")),
        (steps(Means::Gift, pay(0, 0)), Some("no_gift")),
    ];
    let know = sim.public();
    for (action, refused) in tries {
        assert_eq!(
            g.reveals(0, &action, know).err().map(|e| e.code),
            refused.map(String::from),
            "{action:?}"
        );
    }
}

#[test]
fn c4_4_no_chain_without_the_building() {
    let mut sim = table(PLAIN, &[&[&["Festival Ground"]]]);
    let Action::Build { card, building, pay, .. } = build(&sim, 0, "Festival Ground", pay(0, 0))
    else {
        panic!("a build")
    };
    let chained = Action::Build { card, building, pay, means: Means::Chained };
    assert_eq!(refused(&mut sim, 0, chained), "no_chain");
}

/// The rulebook lets you buy from either neighbour: a dearer way is allowed, but not first.
#[test]
fn c5_4_a_dearer_way_is_allowed() {
    // Dye from either side; cedar from the left, or cheaper from the right.
    let mut g = cities([
        &["Dawn Road"],
        &["Dye Vats", "Cedar Grove", "Copper Seam", "Salt Pans"],
        &["Purple Quay", "Cedar Grove", "Copper Seam", "Salt Pans"],
    ]);
    g.cities[0].coins = 20;
    let offer = g.build_offer(0, &g.market(0), id("Bowyers' Row"));
    assert!(offer.pays.iter().all(|p| !offer.others.contains(p)));
    let beaten = |p: &Pay| offer.pays.iter().any(|q| q.left <= p.left && q.right <= p.right);
    assert!(!offer.others.is_empty() && offer.others.iter().all(beaten), "{offer:?}");
}

#[test]
fn c4_5_no_twins() {
    let g = cities([&["Cedar Grove"], &[], &[]]);
    let offer = g.build_offer(0, &g.market(0), id("Cedar Grove"));
    assert!(offer.twin && offer.pays.is_empty());
}

#[test]
fn c5_1_only_raw_craft_and_the_starting_good_are_for_sale() {
    let mut g = cities([&[], &["Cedar Grove", "Camel Yards", "Dye Vats"], &[]]);
    let sells = |g: &Colossi| g.market(0).left.len();
    assert_eq!(sells(&g), 3, "salt, cedar and dye; not the camel yards'");
    assert_eq!(g.city(1).makes().len(), 4);
    // The Hollow Mountain's second day stage makes any raw good: not for sale either.
    g.cities[1].monument = 4;
    g.cities[1].stages = 2;
    assert_eq!((sells(&g), g.city(1).makes().len()), (3, 5));
}

#[test]
fn c5_2_c8_7_discounts() {
    let price = |mine: &[&str], cost: &str| {
        let mut g = cities([mine, &["Dye Vats", "Cedar Grove"], &["Copper Seam"]]);
        g.cities[0].coins = 9;
        g.build_offer(0, &g.market(0), id(cost)).pays
    };
    // Watch Posts take cedar (left), Shield Makers copper (right), the Night Terrace dye (both:
    // the Bridge of Kings starts with it).
    assert_eq!(price(&[], "Watch Posts"), [pay(2, 0)]);
    assert_eq!(price(&["Dusk Road"], "Watch Posts"), [pay(1, 0)]);
    assert_eq!(price(&["Dawn Road"], "Watch Posts"), [pay(2, 0)]);
    assert_eq!(price(&["Dawn Road"], "Shield Makers"), [pay(0, 1)]);
    assert_eq!(price(&["Dawn Road"], "Night Terrace"), [pay(0, 2), pay(2, 0)], "C5.4");
    assert_eq!(price(&["Harbour Scales"], "Night Terrace"), [pay(0, 1), pay(1, 0)]);
}

#[test]
fn c5_3_all_the_coins_up_front() {
    let mut g = cities([&[], &["Cedar Grove"], &[]]);
    g.cities[0].coins = 1;
    let offer = g.build_offer(0, &g.market(0), id("Watch Posts"));
    assert_eq!((offer.pays.len(), offer.short), (0, 1));
}

#[test]
fn c6_stages_in_order_with_any_card() {
    // The Bridge of Kings, by day: cedar and copper, then salt, salt, granite.
    let mut sim = table(["bridge", "mountain", "bull"], &[]);
    let stage = raise(&sim, 0, pay(2, 2));
    assert_eq!(refused(&mut sim, 0, stage), "cant_pay", "four coins, and it has three");
    rest_sell(&mut sim);
    let card = sim.game().zones.cards(Zone::Hand(0))[0];
    ok(&mut sim, 0, Action::Raise { card, pay: pay(2, 2) });
    rest_sell(&mut sim);
    let g = sim.game();
    assert_eq!((g.city(0).stages, g.city(0).coins), (1, 2));
    assert_eq!(g.zones.cards(Zone::Buried(0)), [card]);
    assert_eq!(sim.public().get(card), None, "C6.1: face down");
    // C8.7: the first stage makes every good cost 1 from both sides.
    assert_eq!(g.city(0).cheap(game_colossi::effect::Side::Left), 0x7f);
    let mut done = g.clone();
    done.cities[0].stages = 3;
    assert!(done.raise_offer(0, &done.market(0)).is_none(), "C6.2");
}

#[test]
fn c7_1_selling_pays_three() {
    let mut sim = table(PLAIN, &[]);
    rest_sell(&mut sim);
    assert_eq!(coins(&sim), [6; 3]);
}

#[test]
fn c8_4_counting() {
    let g = cities([
        &["Cedar Grove", "Dye Vats"],
        &["Granite Ledge", "Salt Pans", "Dye Vats"],
        &["Cedar Grove"],
    ]);
    let raw = Count::Family(Family::Raw);
    let of = |who| g.count(0, raw, who);
    assert_eq!((of(Who::You), of(Who::Neighbours), of(Who::Three)), (1, 3, 4));
}

/// Silk Booths count the crafts of all three cities; seat 1 opens one in that very pick.
#[test]
fn c12_1_counting_coins_see_what_was_built_in_the_same_pick() {
    let mut sim = Sim::<Colossi>::new(&DAY, 4, 1).expect("setup");
    let mut seen = false;
    for seed in 1..400 {
        while sim.game().age < 2 {
            rest_sell(&mut sim);
        }
        let holds = |seat, name| {
            let hand = sim.game().zones.cards(Zone::Hand(seat));
            hand.iter().any(|&c| sim.table().face(c) == id(name))
        };
        if holds(0, "Silk Booths") && holds(1, "Purple Quay") {
            for (seat, name) in [(0, "Silk Booths"), (1, "Purple Quay")] {
                let action = build(&sim, seat, name, pay(0, 0));
                ok(&mut sim, seat, action);
            }
            let before = coins(&sim)[0];
            rest_sell(&mut sim);
            assert_eq!(coins(&sim)[0], before + 2 + 1, "two of its own, one for the quay");
            seen = true;
            break;
        }
        sim = Sim::<Colossi>::new(&DAY, 4, seed).expect("setup");
    }
    assert!(seen, "no deal with both");
}

/// Coins for trade buildings leave out the one that gives them; points at the end don't (C10.6).
#[test]
fn c12_1_a_building_is_no_coin_for_itself() {
    let g = cities([&["Moneylender", "Grand Exchange"], &["Dusk Road"], &[]]);
    let built = |name| Deed::Built { building: id(name), means: Means::Paid };
    assert_eq!(g.gains(0, &built("Grand Exchange")), 1, "the moneylender alone");
    assert_eq!(g.tally(0).column(Column::Trade), 2, "itself too");
    let mut g = cities([&["Moneylender", "Ferry Landing"], &["Dusk Road"], &[]]);
    assert_eq!(g.gains(0, &built("Ferry Landing")), 2, "the moneylender and the neighbour's road");
    g.cities[0].built.push(id("Silk Booths"));
    g.cities[0].built.push(id("Dye Vats"));
    assert_eq!(g.gains(0, &built("Silk Booths")), 2 + 1, "other families count whole");
}

/// What changes trading starts with the next pick, a toll like a discount.
#[test]
fn c12_4_a_toll_starts_with_the_next_pick() {
    use game_colossi::effect::Power;
    let (mut with, mut same_pick) = (0, 0);
    for seed in 0..400 {
        let mut sim = Sim::<Colossi>::new(&Config::default(), 3, seed).expect("setup");
        let mut bots = houses(3);
        let mut before = sim.game().clone();
        while sim.step(&mut bots).expect("step") {
            let g = sim.game();
            if g.pick == before.pick && g.age == before.age {
                continue;
            }
            for e in &g.events[before.events.len()..] {
                let Event::Picks { plays, .. } = e else { continue };
                for seat in 0..3 {
                    let bought = [
                        plays[usize::from(g.left(seat))].pay.right,
                        plays[usize::from(g.right(seat))].pay.left,
                    ];
                    let buyers = bought.iter().filter(|&&n| n > 0).count() as u8;
                    let toll = before.city(seat).has_power(Power::Toll);
                    let due = bought[0] + bought[1] + if toll { buyers } else { 0 };
                    assert_eq!(plays[usize::from(seat)].earned, due);
                    with += u32::from(toll && buyers > 0);
                    let now = g.city(seat).has_power(Power::Toll);
                    same_pick += u32::from(now && !toll && buyers > 0);
                }
            }
            before = g.clone();
        }
    }
    assert!(with > 20 && same_pick > 0, "{with} tolls, {same_pick} in the pick that brought it");
}

#[test]
fn c9_arms_add_up() {
    let g = cities([&["Watch Posts", "Spear Hall"], &["War Fleet"], &[]]);
    assert_eq!((0..3).map(|s| g.city(s).arms()).collect::<Vec<_>>(), [3, 3, 0]);
}

#[test]
fn c9_2_conflicts_pay_one_three_five_and_cost_one() {
    // Seat 0 alone has arms: a hill of its own granite.
    let mut sim = table(["bull", "tidegate", "bridge"], &[&[&["Shield Makers"]]]);
    let makers = build(&sim, 0, "Shield Makers", pay(0, 0));
    ok(&mut sim, 0, makers);
    while sim.game().phase != Phase::Over {
        rest_sell(&mut sim);
    }
    let points =
        |s: u8| -> Vec<i8> { sim.game().city(s).conflicts.iter().map(|c| c.points).collect() };
    assert_eq!(points(0), [1, 1, 3, 3, 5, 5]);
    assert_eq!(points(1), [0, -1, 0, -1, 0, -1], "nothing against its equal, one lost to seat 0");
    let last = sim.game().events.iter().rev().find(|e| matches!(e, Event::War { .. }));
    assert_eq!(last, Some(&Event::War { age: 3, arms: vec![1, 0, 0] }));
    assert_eq!(sim.game().finals[0].column(Column::Conflicts), 18);
    assert_eq!(sim.game().finals[1].column(Column::Conflicts), -3);
}

#[test]
fn c10_2_a_point_for_three_coins() {
    let mut g = cities([&[], &[], &[]]);
    for (coins, points) in [(0, 0), (2, 0), (3, 1), (14, 4)] {
        g.cities[0].coins = coins;
        assert_eq!(g.tally(0).column(Column::Treasury), points);
    }
}

#[test]
fn c10_5_squares_and_sets() {
    assert_eq!(learning_points(&[3, 2, 1]), 9 + 4 + 1 + 7);
    assert_eq!(learning_points(&[3, 2, 2]), 9 + 4 + 4 + 14);
    assert_eq!(learning_points(&[0, 4, 0]), 16);
    // The "whichever is best" goes where it gives most.
    assert_eq!(best_learning([1, 1, 0], 1), [1, 1, 1]);
    assert_eq!(best_learning([4, 0, 0], 1), [5, 0, 0]);
    assert_eq!(best_learning([2, 2, 0], 2), [2, 2, 2]);
}

#[test]
fn c10_columns() {
    let mut g = cities([
        &["Founder's Tomb", "Dye Vats", "Purple Quay", "Jewellers' Street", "Carriers' Guild"],
        &["Cedar Grove", "Copper Seam"],
        &["Salt Pans"],
    ]);
    g.cities[0].stages = 1;
    let f = g.tally(0);
    let got: Vec<i32> = game_colossi::score::COLUMNS.iter().map(|&c| f.column(c)).collect();
    assert_eq!(got, [0, 0, f.column(Column::Monument), 3, 0, 4, 3]);
    assert!(f.column(Column::Monument) > 0);
    assert_eq!(f.total, got.iter().sum::<i32>());
    let guild = Source::Building { id: id("Carriers' Guild") };
    assert!(f.lines.iter().any(|l| l.source == guild && l.points == 3));
}

#[test]
fn c10_ties_go_to_coins_then_are_shared() {
    let mut sim = table(PLAIN, &[]);
    while sim.game().phase != Phase::Over {
        rest_sell(&mut sim);
    }
    let out = sim.outcome().expect("over");
    assert_eq!(out.winners().collect::<Vec<_>>(), [0, 1, 2]);
    assert_eq!(out.0[0].score, i64::from((3 + 54) / 3));
}

/// C8.8, each power against the same city without it.
#[test]
fn c8_8_powers() {
    // (monument, stage that brings it) on night sides.
    let night = |monument: u8, stages: u8, seat: usize| {
        let mut g = cities([&[], &["Cedar Grove"], &[]]);
        g.cities[seat].monument = monument;
        g.cities[seat].side = Some(1);
        g.cities[seat].stages = stages;
        g
    };
    use game_colossi::effect::Power;
    let has = |m, n, power| night(m, n, 0).city(0).has_power(power);
    assert!(has(0, 1, Power::Toll) && !has(0, 0, Power::Toll));
    assert!(has(4, 1, Power::Heritage) && has(4, 3, Power::Truce));
    assert!(has(6, 1, Power::Shrewd));
    // Master builders: something it can't pay for, once an age.
    let mut g = night(5, 2, 0);
    let dome = |g: &Colossi| g.build_offer(0, &g.market(0), id("Royal Tombs"));
    assert!(dome(&g).gift && dome(&g).pays.is_empty());
    g.cities[0].gift_used = true;
    assert!(!dome(&g).gift);
}

#[test]
fn c11_achievements_name_the_winner() {
    let mut sim = Sim::<Colossi>::new(&Config::default(), 4, 3).expect("setup");
    sim.run(&mut houses(4), 500).expect("ends");
    let winners: Vec<u8> = sim.outcome().expect("over").winners().collect();
    for s in 0..4 {
        assert_eq!(sim.game().achievements(s).contains(&"colossi.win"), winners.contains(&s));
    }
}
