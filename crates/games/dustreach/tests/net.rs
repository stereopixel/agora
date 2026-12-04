//! Dustreach over the real protocol: independent peers, signed log, shared randomness.

use agora_core::{Game, SeatKnowledge};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim};
use game_dustreach::{Action, Config, Dustreach};

struct Engine;
impl Bot<Dustreach> for Engine {
    fn choose(&mut self, g: &Dustreach, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        g.bot(sk).filter(|a| legal.contains(a)).unwrap_or_else(|| legal[0].clone())
    }
}

fn cfg(seats: u8) -> TableConfig<Dustreach> {
    TableConfig { room: [7; 16], seats, game: Config::default() }
}

#[test]
fn full_games_over_the_wire_end_clean() {
    for (seats, seed) in [(1, 1), (2, 2), (4, 3)] {
        let mut sim = NetSim::new(cfg(seats), seed);
        let mut bots: Vec<Box<dyn Bot<Dustreach>>> =
            (0..seats).map(|_| Box::new(Engine) as _).collect();
        let verdict = sim.run(&mut bots, 20_000).unwrap_or_else(|e| panic!("{seats} seats: {e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        let outcome = sim.table(0).game().expect("game").outcome().expect("outcome").clone();
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(&outcome), "every peer agrees");
        }
    }
}

/// Pins one seeded game per table size: the rules, the bot or the map changing shows up here.
/// `UPDATE_GOLDEN=1 cargo test -p game_dustreach --test net golden` rewrites them.
#[test]
fn golden_replay() {
    for (seats, file) in [(1, "golden-solo.txt"), (4, "golden.txt")] {
        let mut sim =
            agora_sim::Sim::<Dustreach>::new(&Config::default(), seats, 2026).expect("setup");
        let mut bots: Vec<Box<dyn Bot<Dustreach>>> =
            (0..seats).map(|_| Box::new(Engine) as _).collect();
        let outcome = sim.run(&mut bots, 60_000).expect("finishes");
        let g = sim.game();
        let summary = format!(
            "actions {}\nwinner {}\nscores {:?}\nstate {}\n",
            sim.log.len(),
            outcome.0[0].seat,
            outcome.0.iter().map(|p| (p.seat, p.score)).collect::<Vec<_>>(),
            agora_core::state_hash(g).iter().map(|b| format!("{b:02x}")).collect::<String>(),
        );
        let path = format!("{}/tests/{file}", env!("CARGO_MANIFEST_DIR"));
        if std::env::var_os("UPDATE_GOLDEN").is_some() {
            std::fs::write(&path, &summary).expect("write golden");
        }
        let want = std::fs::read_to_string(&path).unwrap_or_default();
        assert_eq!(summary, want, "{file}: the seeded game changed (UPDATE_GOLDEN=1 if intended)");
    }
}
