//! Balance, from house bots playing each other: no family, monument, side or seat may run away
//! with the game. The full report: `cargo test --release -p game_colossi --test balance -- --nocapture`
//! with `GAMES=2000` for that many games at each player count.

mod common;

use agora_core::Game;
use agora_sim::Sim;
use common::houses;
use game_colossi::boards::MONUMENTS;
use game_colossi::cards::{BUILDINGS, building};
use game_colossi::effect::Family;
use game_colossi::score::COLUMNS;
use game_colossi::{Colossi, Config};
use std::collections::BTreeMap;

/// Games, and the sum of (rank-based) success: 1 for a win, shared; fair is 1/seats.
#[derive(Clone, Copy, Default)]
struct Tally {
    n: f64,
    won: f64,
    fair: f64,
    margin: f64,
}

impl Tally {
    fn add(&mut self, won: f64, seats: f64, margin: f64) {
        self.n += 1.0;
        self.won += won;
        self.fair += 1.0 / seats;
        self.margin += margin;
    }
    /// Wins against a fair share: 1 is even.
    fn rate(&self) -> f64 {
        self.won / self.fair
    }
    fn mean_margin(&self) -> f64 {
        self.margin / self.n
    }
}

#[derive(Default)]
struct Report {
    boards: BTreeMap<(u8, u8), Tally>,
    seats: BTreeMap<(u8, u8), Tally>,
    cards: BTreeMap<&'static str, Tally>,
    /// By family: how many of it a city has → how it did.
    families: BTreeMap<(Family, u8), Tally>,
    columns: [f64; 7],
    winners: [f64; 7],
    totals: Vec<f64>,
    stages: [usize; 5],
    games: f64,
}

fn run(games: u64, first: u64) -> Report {
    let threads = std::thread::available_parallelism().map_or(4, |n| n.get().min(8)) as u64;
    let parts: Vec<_> = (0..threads)
        .map(|t| {
            std::thread::spawn(move || {
                let mut out = vec![];
                for seats in 3..=7u8 {
                    for seed in (first..first + games).filter(|s| s % threads == t) {
                        let mut sim =
                            Sim::<Colossi>::new(&Config::default(), seats, seed).expect("setup");
                        sim.run(&mut houses(seats), 500).expect("ends");
                        out.push(sim.game().clone());
                    }
                }
                out
            })
        })
        .collect();
    let mut r = Report::default();
    for g in parts.into_iter().flat_map(|p| p.join().expect("plays")) {
        count(&mut r, &g);
    }
    r
}

fn count(r: &mut Report, g: &Colossi) {
    let winners: Vec<u8> = g.outcome().expect("over").winners().collect();
    let mean = g.finals.iter().map(|f| f64::from(f.total)).sum::<f64>() / f64::from(g.seats);
    r.games += 1.0;
    for s in 0..g.seats {
        let (c, f) = (g.city(s), &g.finals[usize::from(s)]);
        let won = if winners.contains(&s) { 1.0 / winners.len() as f64 } else { 0.0 };
        let (n, margin) = (f64::from(g.seats), f64::from(f.total) - mean);
        r.boards.entry((c.monument, c.side.unwrap_or(0))).or_default().add(won, n, margin);
        r.seats.entry((g.seats, s)).or_default().add(won, n, margin);
        let mut families: BTreeMap<Family, u8> = BTreeMap::new();
        for b in c.built.iter().filter_map(|&b| building(b)) {
            r.cards.entry(b.name).or_default().add(won, n, margin);
            *families.entry(b.family).or_default() += 1;
        }
        for f in [
            Family::Raw,
            Family::Craft,
            Family::Civic,
            Family::Trade,
            Family::War,
            Family::Learning,
            Family::Guild,
        ] {
            let have = families.get(&f).copied().unwrap_or(0).min(7);
            r.families.entry((f, have)).or_default().add(won, n, margin);
        }
        for (i, &col) in COLUMNS.iter().enumerate() {
            r.columns[i] += f64::from(f.column(col));
            r.winners[i] += won * f64::from(f.column(col));
        }
        r.totals.push(f64::from(f.total));
        r.stages[usize::from(c.stages)] += 1;
    }
}

fn print(r: &Report) {
    let all = r.totals.len() as f64;
    println!("cities {all}, average {:.1}", r.totals.iter().sum::<f64>() / all);
    println!("stages raised: {:?}", r.stages.map(|n| (100.0 * n as f64 / all).round()));
    for (i, c) in COLUMNS.iter().enumerate() {
        println!("  {c:?}: {:.1}, winners {:.1}", r.columns[i] / all, r.winners[i] / r.games);
    }
    println!("monuments (wins against a fair share, points against the table's average)");
    for ((m, side), t) in &r.boards {
        let name = MONUMENTS[usize::from(*m)].name;
        println!(
            "  {name:20} {}: {:.2} {:+.1}",
            ["day", "night"][usize::from(*side)],
            t.rate(),
            t.mean_margin()
        );
    }
    println!("seats");
    for ((n, s), t) in &r.seats {
        print!("  {n}/{s}: {:.2}", t.rate());
    }
    println!("\nfamilies by how many a city has");
    let mut last = None;
    for ((f, n), t) in &r.families {
        if last != Some(*f) {
            print!("\n  {f:?}:");
            last = Some(*f);
        }
        print!("  {n}={:.2}({:.0}%)", t.rate(), 100.0 * t.n / all);
    }
    println!("\nbuildings: built share, wins, margin");
    for b in BUILDINGS {
        let t = r.cards.get(b.name).copied().unwrap_or_default();
        println!(
            "  {} {:?} {:20} {:6.0} {:.2} {:+.1}",
            b.age,
            b.family,
            b.name,
            t.n,
            t.rate(),
            t.mean_margin()
        );
    }
}

#[test]
fn nothing_runs_away_with_the_game() {
    let games = std::env::var("GAMES").ok().and_then(|g| g.parse().ok());
    let r = run(games.unwrap_or(400), 1);
    if games.is_some() {
        print(&r);
    }
    for ((m, side), t) in &r.boards {
        assert!((0.65..1.4).contains(&t.rate()), "monument {m} side {side}: {:.2}", t.rate());
    }
    for ((n, s), t) in &r.seats {
        assert!((0.7..1.35).contains(&t.rate()), "seat {s} of {n}: {:.2}", t.rate());
    }
    // Following a family pays about as well as any other, wherever enough cities do.
    let family = |f: Family, from: u8| {
        let some = r.families.iter().filter(|((g, n), _)| *g == f && *n >= from);
        let (won, fair) = some.fold((0.0, 0.0), |(w, x), (_, t)| (w + t.won, x + t.fair));
        won / fair
    };
    for f in [Family::Civic, Family::Trade, Family::War, Family::Learning] {
        assert!((0.8..1.4).contains(&family(f, 4)), "{f:?}: {:.2}", family(f, 4));
    }
    for b in BUILDINGS {
        let built = r.cards.get(b.name).map_or(0.0, |t| t.n);
        assert!(built > r.games / 200.0, "nobody wants the {}", b.name);
    }
}
