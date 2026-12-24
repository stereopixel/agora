//! Thousands of games between bots, to see that no bird, study or way of playing is far off the
//! rest. Not part of the ordinary run: `cargo test --release -p game_hedgerow --test balance --
//! --ignored --nocapture`. `GAMES` sets how many.

mod common;

use agora_core::SeatKnowledge;
use agora_sim::{Bot, Sim, SplitMix64};
use common::Driver;
use game_hedgerow::birds::BIRDS;
use game_hedgerow::bot::{WEIGHTS, Weights, choose_by};
use game_hedgerow::cards::{STUDIES, bird};
use game_hedgerow::{Action, Config, Hedgerow, Zone};
use std::collections::BTreeMap;

fn games() -> u64 {
    std::env::var("GAMES").ok().and_then(|g| g.parse().ok()).unwrap_or(400)
}

#[derive(Default, Clone, Copy)]
struct Tally {
    n: f64,
    sum: f64,
}

impl Tally {
    fn add(&mut self, x: f64) {
        self.n += 1.0;
        self.sum += x;
    }
    fn mean(self) -> f64 {
        self.sum / self.n.max(1.0)
    }
}

/// Bot games at every number of seats, on eight cores.
fn played(each: u64) -> Vec<Sim<Hedgerow>> {
    let one = |i: u64| {
        let seats = 1 + (i % 5) as u8;
        let mut sim = Sim::<Hedgerow>::new(&Config::default(), seats, 1 + i / 5).expect("setup");
        let mut bots: Vec<Box<dyn Bot<Hedgerow>>> =
            (0..seats).map(|_| Box::new(Driver) as _).collect();
        while sim.step(&mut bots).expect("step") {}
        sim
    };
    std::thread::scope(|scope| {
        let parts: Vec<_> = (0..8)
            .map(|t| scope.spawn(move || (t..each * 5).step_by(8).map(one).collect::<Vec<_>>()))
            .collect();
        parts.into_iter().flat_map(|p| p.join().expect("games")).collect()
    })
}

#[test]
#[ignore = "a report, run by hand"]
fn report() {
    let mut parts: BTreeMap<(u8, &str), Tally> = BTreeMap::new();
    let mut birds = vec![Tally::default(); BIRDS.len()];
    let mut seen = vec![0u32; BIRDS.len()];
    let mut studies = vec![Tally::default(); STUDIES.len()];
    for sim in played(games()) {
        let seats = sim.game().seats;
        let g = sim.game();
        for e in &sim.log {
            let what = match &e.action {
                Action::Play { .. } => "plays",
                Action::Use { habitat } => ["copse", "meadow", "mere"][habitat.idx()],
                _ => continue,
            };
            parts.entry((seats, what)).or_default().sum += 1.0 / f64::from(seats);
        }
        let mean = g.finals.iter().map(|f| f.total).sum::<i32>() as f64 / f64::from(seats);
        for s in 0..seats {
            let f = &g.finals[usize::from(s)];
            let studies_sum: i32 = f.studies.iter().map(|s| s.points).sum();
            for (k, v) in [
                ("=total", f.total),
                ("-birds", f.birds),
                ("-eggs", f.eggs),
                ("-stored", f.stored),
                ("-tucked", f.tucked),
                ("-surveys", f.surveys),
                ("-studies", studies_sum),
                ("food left", g.player(s).food.iter().map(|n| i32::from(*n)).sum()),
                ("hand left", g.zones.len(Zone::Hand(s)) as i32),
            ] {
                parts.entry((seats, k)).or_default().add(f64::from(v));
            }
            for (_, b) in g.player(s).perches() {
                seen[usize::from(b.bird)] += 1;
                if seats > 1 {
                    birds[usize::from(b.bird)].add(f64::from(f.total) - mean);
                }
            }
            for s in &f.studies {
                studies[usize::from(s.study)].add(f64::from(s.points));
            }
        }
        if let Some(t) = g.twitcher_points() {
            parts.entry((1, "twitcher")).or_default().add(f64::from(t));
            let him = g.twitcher.as_ref().expect("him");
            parts.entry((1, "his eggs")).or_default().add(f64::from(him.eggs));
            parts.entry((1, "his birds")).or_default().add(f64::from(him.unseen));
            parts.entry((1, "his spotted")).or_default().add(him.spotted.len() as f64);
            let s: i32 = g.scored.iter().map(|s| s.points[1]).sum();
            parts.entry((1, "his surveys")).or_default().add(f64::from(s));
        }
    }
    let n = games() as f64;
    for ((seats, k), t) in &parts {
        println!("{seats} {k:12} {:6.1}", if t.n > 0.0 { t.mean() } else { t.sum / n });
    }
    let mut order: Vec<usize> = (0..BIRDS.len()).collect();
    order.sort_by(|a, b| birds[*b].mean().total_cmp(&birds[*a].mean()));
    for i in order {
        println!("bird {:24} {:5} played  {:+5.1}", bird(i as u8).name, seen[i], birds[i].mean());
    }
    for (i, t) in studies.iter().enumerate() {
        println!("study {:24} {:5.0}  {:4.1}", STUDIES[i].name, t.n, t.mean());
    }
}

/// A bot with other values.
struct Other(Weights);

impl Bot<Hedgerow> for Other {
    fn choose(&mut self, g: &Hedgerow, sk: &SeatKnowledge, _: &[Action]) -> Action {
        choose_by(g, sk, self.0).expect("a move")
    }
    fn pick(&mut self, g: &Hedgerow, sk: &SeatKnowledge, _: &[Action]) -> Option<Action> {
        choose_by(g, sk, self.0)
    }
}

/// How far `a` finishes ahead of `b` on average, over tables of two to four that seat both.
fn ahead(a: Weights, b: Weights, from: u64, games: u64) -> f64 {
    let one = |seed: u64| {
        let seats = 2 + (seed % 3) as u8;
        let mine = |s: u8| (u64::from(s) + seed / 3).is_multiple_of(2);
        let mut bots: Vec<Box<dyn Bot<Hedgerow>>> =
            (0..seats).map(|s| Box::new(Other(if mine(s) { a } else { b })) as _).collect();
        let mut sim = Sim::<Hedgerow>::new(&Config::default(), seats, seed).expect("setup");
        while sim.step(&mut bots).expect("step") {}
        let mean = |who: bool| {
            let mut t = Tally::default();
            for s in (0..seats).filter(|&s| mine(s) == who) {
                t.add(f64::from(sim.game().finals[usize::from(s)].total));
            }
            t.mean()
        };
        mean(true) - mean(false)
    };
    std::thread::scope(|scope| {
        let parts: Vec<_> = (0..8)
            .map(|i| {
                scope.spawn(move || (0..games / 8).map(|k| one(from + k * 8 + i)).sum::<f64>())
            })
            .collect();
        parts.into_iter().map(|p| p.join().expect("games")).sum::<f64>() / games as f64
    })
}

/// Climbs towards better values: changes a few at random and keeps what wins.
#[test]
#[ignore = "a search, run by hand"]
fn climb() {
    let mut best = serde_json::to_value(WEIGHTS).expect("values");
    let keys: Vec<String> = best.as_object().expect("a map").keys().cloned().collect();
    let read =
        |v: &serde_json::Value| serde_json::from_value::<Weights>(v.clone()).expect("weights");
    let mut roll = SplitMix64::new(games());
    for step in 0..games() {
        let mut next = best.clone();
        for _ in 0..=roll.next_u64() % 3 {
            let key = &keys[(roll.next_u64() % keys.len() as u64) as usize];
            let by = 2f64.powf((roll.next_u64() % 2000) as f64 / 1000.0 - 1.0);
            next[key] = (next[key].as_f64().expect("a number") * by).into();
        }
        let from = step * 10_000;
        if ahead(read(&next), read(&best), from, 160) > 0.6
            && ahead(read(&next), read(&best), from + 5_000, 800) > 0.35
        {
            println!("{step}: {next}");
            best = next;
        }
    }
    println!("over the start: {:+.1}", ahead(read(&best), WEIGHTS, 1 << 40, 2_000));
    println!("{:#?}", read(&best));
}
