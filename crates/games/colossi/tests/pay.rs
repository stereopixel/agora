//! C5: the payment search against a plain search over every way to buy what isn't made at home.

use agora_sim::SplitMix64;
use game_colossi::effect::{CRAFT, Cost, GOODS, RAW, goods, one_of};
use game_colossi::pay::{Market, Pay, missing, payments, worthwhile};

fn pay(left: u8, right: u8) -> Pay {
    Pay { left, right }
}

/// Every assignment of units to the cost, one good at a time; of those, the ones that buy the least.
fn brute(cost: &Cost, m: &Market) -> Vec<Pay> {
    type Found = Vec<(u8, Pay)>;
    fn go(left: &mut Cost, units: &mut Vec<(u8, u8, u8)>, now: (u8, Pay), out: &mut Found) {
        let Some(good) = (0..GOODS).find(|&g| left[g] > 0) else {
            out.push(now);
            return;
        };
        left[good] -= 1;
        for i in 0..units.len() {
            let (set, from, cheap) = units[i];
            if set & (1 << good) == 0 {
                continue;
            }
            let price = if cheap & (1 << good) != 0 { 1 } else { 2 };
            let mut next = now;
            match from {
                1 => next.1.left += price,
                2 => next.1.right += price,
                _ => {}
            }
            next.0 += u8::from(from > 0);
            let taken = units.swap_remove(i);
            go(left, units, next, out);
            units.push(taken);
            let last = units.len() - 1;
            units.swap(i, last);
        }
        left[good] += 1;
    }
    let mut units: Vec<(u8, u8, u8)> = m.own.iter().map(|&u| (u, 0, 0)).collect();
    units.extend(m.left.iter().map(|&u| (u, 1, m.cheap_left)));
    units.extend(m.right.iter().map(|&u| (u, 2, m.cheap_right)));
    let mut all = vec![];
    go(&mut cost.clone(), &mut units, (0, pay(0, 0)), &mut all);
    let least = all.iter().map(|x| x.0).min();
    let mut all: Vec<Pay> = all.iter().filter(|x| Some(x.0) == least).map(|x| x.1).collect();
    all.sort();
    all.dedup();
    all
}

#[test]
fn c5_4_every_way_to_buy_what_is_missing_and_no_other() {
    let mut rng = SplitMix64::new(7);
    let mut several = 0;
    for _ in 0..4000 {
        let mut unit = |max: u64| -> Vec<u8> {
            (0..rng.below(max + 1))
                .map(|_| match rng.below(6) {
                    0 => RAW,
                    1 => CRAFT,
                    2 | 3 => (1 << rng.below(7)) | (1 << rng.below(7)),
                    _ => 1 << rng.below(7),
                })
                .collect()
        };
        let (own, left, right) = (unit(3), unit(4), unit(4));
        let mut cost = [0; GOODS];
        for _ in 0..=rng.below(5) {
            cost[rng.below(7) as usize] += 1;
        }
        let cheap = |n| [0, RAW, CRAFT, RAW | CRAFT][n as usize];
        let (cheap_left, cheap_right) = (cheap(rng.below(4)), cheap(rng.below(4)));
        let m = Market { own, left, right, cheap_left, cheap_right };
        let mut got = payments(&cost, &m);
        assert!(got.windows(2).all(|w| w[0].total() <= w[1].total()), "cheapest first");
        let all = got.clone();
        let beaten = |p: &Pay| all.iter().any(|q| q != p && q.left <= p.left && q.right <= p.right);
        let good: Vec<Pay> = all.iter().filter(|p| !beaten(p)).copied().collect();
        assert_eq!(worthwhile(&all), good, "the first ones offered");
        got.sort();
        assert_eq!(got, brute(&cost, &m), "{cost:?} {m:?}");
        assert_eq!(got.is_empty(), missing(&cost, &m).iter().any(|&n| n > 0));
        several += usize::from(got.len() > 1);
    }
    assert!(several > 300, "only {several} real choices");
}

#[test]
fn c4_2_one_of_gives_one_good_a_pick() {
    let own = vec![one_of("CG")];
    let m = Market { own, ..Market::default() };
    assert_eq!(payments(&goods("C"), &m), [pay(0, 0)]);
    assert_eq!(payments(&goods("CG"), &m), []);
    assert_eq!(missing(&goods("CG"), &m).iter().sum::<u8>(), 1);
}

#[test]
fn c5_2_prices_and_choices() {
    let both = |cheap_left, cheap_right| Market {
        own: vec![],
        left: vec![one_of("C"), one_of("C")],
        right: vec![one_of("C")],
        cheap_left,
        cheap_right,
    };
    let two = goods("CC");
    assert_eq!(payments(&two, &both(0, 0)), [pay(2, 2), pay(4, 0)]);
    assert_eq!(payments(&two, &both(RAW, 0)), [pay(2, 0), pay(1, 2)]);
    assert_eq!(payments(&two, &both(0, RAW)), [pay(2, 1), pay(4, 0)]);
    assert_eq!(payments(&goods("CCCC"), &both(0, 0)), []);
}
