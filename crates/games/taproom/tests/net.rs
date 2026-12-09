//! Taproom over the real protocol: independent peers, mental-poker decks, signed log, shared
//! dice.

use agora_core::{Game, SeatKnowledge};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim};
use game_taproom::{Action, Config, Taproom};

struct Engine;
impl Bot<Taproom> for Engine {
    fn choose(&mut self, g: &Taproom, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        self.pick(g, sk, legal).unwrap_or_else(|| legal[0].clone())
    }

    fn pick(&mut self, g: &Taproom, sk: &SeatKnowledge, legal: &[Action]) -> Option<Action> {
        g.bot(sk).filter(|a| legal.contains(a))
    }
}

fn cfg(seats: u8) -> TableConfig<Taproom> {
    TableConfig { room: [15; 16], seats, game: Config::default() }
}

fn bots(seats: u8) -> Vec<Box<dyn Bot<Taproom>>> {
    (0..seats).map(|_| Box::new(Engine) as _).collect()
}

#[test]
fn full_games_over_the_wire_end_clean() {
    for (seats, seed) in [(2, 1), (3, 2), (4, 3)] {
        let mut sim = NetSim::new(cfg(seats), seed);
        let verdict =
            sim.run(&mut bots(seats), 200_000).unwrap_or_else(|e| panic!("{seats} seats: {e}"));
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

#[test]
fn a_rigged_shuffle_is_caught() {
    let mut sim = NetSim::new(cfg(3), 5);
    sim.tables[1].cheats.shuffle = Some(Box::new(|deck, joint, codec| {
        let p = codec.point(0).expect("card 0");
        deck[0] = agora_crypto::elgamal::Ciphertext::open(p)
            .rerandomize(&curve25519_dalek::Scalar::from(5u64), joint);
    }));
    let verdict = sim.run(&mut bots(3), 20_000).expect("stops");
    assert_eq!(verdict, Verdict::Cheated(1));
}

/// Pins one seeded game per table size: the rules or the bot changing shows up here.
/// `UPDATE_GOLDEN=1 cargo test -p game_taproom --test net golden` rewrites them.
#[test]
fn golden_replay() {
    for (seats, file) in [(2, "golden-two.txt"), (3, "golden-three.txt"), (4, "golden.txt")] {
        let mut sim =
            agora_sim::Sim::<Taproom>::new(&Config::default(), seats, 2026).expect("setup");
        let outcome = sim.run(&mut bots(seats), 200_000).expect("finishes");
        let g = sim.game();
        let summary = format!(
            "actions {}\nturns {}\nwinners {:?}\nscores {:?}\nstate {}\n",
            sim.log.len(),
            g.turn,
            outcome.winners().collect::<Vec<_>>(),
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
