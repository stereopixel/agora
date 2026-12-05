//! Marchwall over the real protocol: independent peers, signed log, every replica agreeing.
//! Plus a golden replay that pins one seeded game.

mod common;

use agora_core::{Game, state_hash};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim, Sim};
use game_marchwall::{Config, Marchwall};

fn cfg(seats: u8) -> TableConfig<Marchwall> {
    TableConfig { room: [7; 16], seats, game: Config::default() }
}

fn bots(n: u8) -> Vec<Box<dyn Bot<Marchwall>>> {
    (0..n).map(|_| Box::new(BotPlayer) as _).collect()
}

#[test]
fn full_games_over_the_wire_end_clean() {
    for (seats, seed) in [(2, 1), (3, 3), (5, 2)] {
        let mut sim = NetSim::new(cfg(seats), seed);
        let verdict = sim.run(&mut bots(seats), 10_000).unwrap_or_else(|e| panic!("{e}"));
        assert_eq!(verdict, Verdict::Clean);
        let bad: Vec<_> =
            sim.incidents.iter().filter(|(_, _, r)| *r != Received::Accepted).collect();
        assert!(bad.is_empty(), "{bad:?}");
        let game = sim.table(0).game().expect("game");
        let outcome = game.outcome().expect("outcome");
        for t in &sim.tables {
            assert_eq!(t.game().and_then(Game::outcome), Some(outcome), "every peer agrees");
        }
    }
}

/// Pins one seeded 3-player game between the bot: the rules, the bot or the draw order changing
/// shows up here. `UPDATE_GOLDEN=1 cargo test -p game_marchwall --test net` rewrites it.
#[test]
fn golden_replay() {
    let mut sim = Sim::<Marchwall>::new(&Config::default(), 3, 2026).expect("setup");
    let outcome = sim.run(&mut bots(3), 10_000).expect("finishes");
    let g = sim.game();
    let summary = format!(
        "actions {}\nscores {:?}\nboard {}\nwinner {}\nstate {}\n",
        sim.log.len(),
        g.scores(),
        g.board().tiles.len(),
        outcome.0[0].seat,
        state_hash(g).iter().map(|b| format!("{b:02x}")).collect::<String>(),
    );
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/golden.txt");
    if std::env::var_os("UPDATE_GOLDEN").is_some() {
        std::fs::write(path, &summary).expect("write golden");
    }
    let want = std::fs::read_to_string(path).unwrap_or_default();
    assert_eq!(summary, want, "the seeded game changed (UPDATE_GOLDEN=1 if that's intended)");
}

/// Uses the game's own bot as an `agora_sim` player.
struct BotPlayer;

impl Bot<Marchwall> for BotPlayer {
    fn choose(
        &mut self,
        game: &Marchwall,
        sk: &agora_core::SeatKnowledge,
        legal: &[game_marchwall::Action],
    ) -> game_marchwall::Action {
        game.bot(sk).unwrap_or_else(|| legal[0].clone())
    }
}
