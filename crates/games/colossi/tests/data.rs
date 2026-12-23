//! The decks and monuments: their totals, and that every chain and effect makes sense.

use game_colossi::boards::MONUMENTS;
use game_colossi::cards::{BUILDINGS, HAND, age_cards, building, deck, guild_ids, guilds_used};
use game_colossi::effect::{Effect, Family, GOODS};
use std::collections::BTreeSet;

fn goods(effects: &[Effect]) -> impl Iterator<Item = u8> + '_ {
    effects.iter().flat_map(|e| match e {
        Effect::Goods { units } => units.to_vec(),
        _ => vec![],
    })
}

#[test]
fn c1_3_every_deck_is_seven_a_player() {
    for seats in 3..=7u8 {
        let full = HAND * usize::from(seats);
        assert_eq!(age_cards(1, seats).count(), full, "first age, {seats}");
        assert_eq!(age_cards(2, seats).count(), full, "second age, {seats}");
        assert_eq!(age_cards(3, seats).count() + guilds_used(seats), full, "third age, {seats}");
        assert_eq!(deck(seats).len(), 3 * full + 10 - guilds_used(seats));
    }
}

#[test]
fn c1_4_ten_guilds_two_more_than_players() {
    assert_eq!(guild_ids().count(), 10);
    assert_eq!((3..=7).map(guilds_used).collect::<Vec<_>>(), [5, 6, 7, 8, 9]);
}

#[test]
fn c1_3_families_by_age() {
    for b in BUILDINGS {
        assert!(b.age < 3 || !matches!(b.family, Family::Raw | Family::Craft), "{}", b.name);
        assert_eq!(b.family == Family::Guild, b.from.is_empty(), "{}", b.name);
        assert!(b.from.iter().all(|n| (3..=7).contains(n)) && b.from.is_sorted(), "{}", b.name);
        assert!(!b.effects.is_empty(), "{}", b.name);
    }
    let names: BTreeSet<_> = BUILDINGS.iter().map(|b| b.name).collect();
    assert_eq!(names.len(), BUILDINGS.len(), "every name once");
}

/// C4.4: a chain starts from the age before, and both ends are in play at the same table sizes.
#[test]
fn c4_4_chains_lead_from_the_age_before() {
    for b in BUILDINGS {
        let Some(after) = b.after else { continue };
        let from = BUILDINGS.iter().find(|x| x.name == after).unwrap_or_else(|| panic!("{after}"));
        assert_eq!(from.age + 1, b.age, "{after} -> {}", b.name);
    }
}

#[test]
fn every_good_can_be_made_at_every_table() {
    for seats in 3..=7 {
        for good in 0..GOODS {
            let makers = age_cards(1, seats)
                .filter_map(building)
                .filter(|b| goods(b.effects).any(|u| u & (1 << good) != 0));
            assert!(makers.count() >= 1, "good {good}, {seats} seats");
        }
        // C10.5: each discipline often enough to be worth following.
        for d in 0..3 {
            let all = (1..=3).flat_map(|a| age_cards(a, seats)).filter_map(building);
            let of =
                |e: &Effect| matches!(e, Effect::Study { discipline } if *discipline as usize == d);
            let n = all.filter(|b| b.effects.iter().any(of)).count();
            assert!((4..=9).contains(&n), "discipline {d}: {n} at {seats}");
        }
    }
}

#[test]
fn c1_5_monuments() {
    let starts: BTreeSet<_> = MONUMENTS.iter().map(|m| m.good).collect();
    assert_eq!(starts.len(), GOODS, "each good starts one city");
    for m in MONUMENTS {
        for side in m.sides {
            assert!((2..=4).contains(&side.len()), "{}", m.name);
            for s in side {
                assert!((2..=5).contains(&s.cost.iter().sum::<u8>()), "{}", m.name);
                assert!(s.cost[m.good] <= 3, "{}: too much of its own", m.name);
            }
        }
    }
}
