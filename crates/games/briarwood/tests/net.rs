//! Briarwood over the real protocol: independent peers, mental-poker deals, signed log, shared
//! dice.

use agora_core::{Game, SeatKnowledge};
use agora_protocol::{Received, TableConfig, Verdict};
use agora_sim::{Bot, NetSim};
use game_briarwood::map::BoardId;
use game_briarwood::{Action, Briarwood, Config, MechMode};

struct Engine;
impl Bot<Briarwood> for Engine {
    fn choose(&mut self, g: &Briarwood, sk: &SeatKnowledge, legal: &[Action]) -> Action {
        g.bot(sk).filter(|a| legal.contains(a)).unwrap_or_else(|| legal[0].clone())
    }
}

fn cfg(game: Config, seats: u8) -> TableConfig<Briarwood> {
    TableConfig { room: [11; 16], seats, game }
}

fn bots(seats: u8) -> Vec<Box<dyn Bot<Briarwood>>> {
    (0..seats).map(|_| Box::new(Engine) as _).collect()
}

#[test]
fn full_games_over_the_wire_end_clean() {
    let games = [
        (Config::default(), 2, 1),
        (Config { board: BoardId::Frost, advanced: false, ..Config::default() }, 2, 2),
        (Config { board: BoardId::Standard, advanced: true, ..Config::default() }, 2, 3),
        // The Alliance: supporters, outcry cards and the audit of claims at the end.
        (Config::default(), 3, 4),
        (Config { board: BoardId::Frost, advanced: true, ..Config::default() }, 3, 5),
        // All four: quests, ruins and aid cards.
        (Config::default(), 4, 6),
        (Config { board: BoardId::Frost, advanced: true, ..Config::default() }, 4, 7),
        // The Riverfolk Expansion: the Cult and the Company, then both Vagabonds, then the
        // Mechanical Marquise with hidden orders, in either mode.
        (Config { riverfolk: true, ..Config::default() }, 5, 8),
        (Config { riverfolk: true, ..Config::default() }, 7, 9),
        (Config { riverfolk: true, mech: MechMode::Rival, ..Config::default() }, 4, 10),
        (Config { riverfolk: true, mech: MechMode::Coop, ..Config::default() }, 3, 11),
        // The Underworld Expansion: the Duchy's revealed cards and the Corvids' hidden plots,
        // proved by matches, on every board.
        (Config { underworld: true, ..Config::default() }, 4, 12),
        (Config { underworld: true, ..Config::default() }, 5, 13),
        (Config { underworld: true, riverfolk: true, ..Config::default() }, 8, 14),
        (Config { underworld: true, board: BoardId::Lake, ..Config::default() }, 4, 15),
        (Config { underworld: true, board: BoardId::Mountain, ..Config::default() }, 4, 16),
    ];
    for (game, seats, seed) in games {
        let mut sim = NetSim::new(cfg(game.clone(), seats), seed);
        let verdict = sim.run(&mut bots(seats), 30_000).unwrap_or_else(|e| panic!("{game:?}: {e}"));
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
    let mut sim = NetSim::new(cfg(Config::default(), 2), 5);
    sim.tables[1].cheats.shuffle = Some(Box::new(|deck, joint, codec| {
        // Swap in a second copy of card 0 for whatever was first.
        let p = codec.point(0).expect("card 0");
        deck[0] = agora_crypto::elgamal::Ciphertext::open(p)
            .rerandomize(&curve25519_dalek::Scalar::from(5u64), joint);
    }));
    let verdict = sim.run(&mut bots(2), 20_000).expect("stops");
    assert_eq!(verdict, Verdict::Cheated(1));
}

/// Pins one seeded game per board: the rules, the bot or the map changing shows up here.
/// `UPDATE_GOLDEN=1 cargo test -p game_briarwood --test net golden` rewrites them.
#[test]
fn golden_replay() {
    let games = [
        (Config::default(), 2, "golden.txt"),
        (
            Config { board: BoardId::Frost, advanced: true, ..Config::default() },
            2,
            "golden-frost.txt",
        ),
        (Config::default(), 3, "golden-three.txt"),
        (Config::default(), 4, "golden-four.txt"),
        (Config { underworld: true, ..Config::default() }, 4, "golden-underworld.txt"),
    ];
    for (game, seats, file) in games {
        let mut sim = agora_sim::Sim::<Briarwood>::new(&game, seats, 2026).expect("setup");
        let outcome = sim.run(&mut bots(seats), 60_000).expect("finishes");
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
