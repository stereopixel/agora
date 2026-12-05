//! The numbers of the rules (D2, D3, D9, D11–D13). The web reads them, with every card, from
//! `web/src/lib/games/driftwake/rules.json` (`UPDATE_RULES=1 cargo test -p game_driftwake`).

pub const HAND: usize = 5;
/// Wide Rack (D3.3).
pub const WIDE_HAND: usize = 6;
pub const START_CREDITS: u16 = 2;
pub const SOCKETS: usize = 4;
pub const BOARD: usize = 8;
pub const ARMORY_SHIP_PARTS: usize = 6;
pub const ARMORY_CREW: usize = 3;
pub const MERC_ROW: usize = 5;
/// D2.3: the most hazard dice a contract may show at setup.
pub const SETUP_DICE: u8 = 2;
pub const WIN_PRESTIGE: u8 = 10;
/// D4.3.1.
pub const NEGOTIATIONS: u8 = 2;
/// D14.2.
pub const PROPOSALS: u8 = 8;
pub const DICE: u8 = 4;
/// D13.1.
pub const SOLO_ROUNDS: u16 = 10;
/// D13.5: the solo ranks and the score each starts at.
pub const SOLO_RANKS: [(&str, i64); 5] =
    [("Deckhand", 0), ("Mate", 100), ("Mission Leader", 150), ("Commodore", 200), ("Legend", 250)];
/// Random requests the game may make (contracts, ship parts, dice): far more than a game needs.
pub const RANDOM_DRAWS: usize = 8000;
/// Draws over a pool use this bound and take the value modulo the pool (bias under 1e-7).
pub const BIG: u32 = 1 << 30;

pub fn solo_rank(score: i64) -> &'static str {
    SOLO_RANKS.iter().rev().find(|&&(_, from)| score >= from).map_or("Deckhand", |&(n, _)| n)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cards::{CONTRACTS, CREW, MERC_DECK, OBJECTIVES, SHIP_PARTS, START_DECK, SUPPLY};

    /// The web's copy of the numbers; `UPDATE_RULES=1` rewrites it.
    #[test]
    fn web_rules_match() {
        let json = serde_json::to_string_pretty(&serde_json::json!({
            "hand": HAND,
            "wideHand": WIDE_HAND,
            "startCredits": START_CREDITS,
            "sockets": SOCKETS,
            "winPrestige": WIN_PRESTIGE,
            "negotiations": NEGOTIATIONS,
            "soloRounds": SOLO_ROUNDS,
            "soloRanks": SOLO_RANKS,
            "dieFaces": crate::cards::DIE_FACES,
            "supply": SUPPLY,
            "startDeck": START_DECK,
            "mercDeck": MERC_DECK,
            "contracts": &CONTRACTS[..],
            "shipParts": &SHIP_PARTS[..],
            "crew": &CREW[..],
            "objectives": &OBJECTIVES[..],
        }))
        .expect("json")
            + "\n";
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/driftwake/rules.json");
        if std::env::var_os("UPDATE_RULES").is_some() {
            std::fs::create_dir_all(std::path::Path::new(path).parent().expect("dir"))
                .expect("mkdir");
            std::fs::write(path, &json).expect("write");
        } else {
            let on_disk = std::fs::read_to_string(path).unwrap_or_default();
            assert!(
                on_disk == json,
                "rules.json stale: run UPDATE_RULES=1 cargo test -p game_driftwake"
            );
        }
    }

    #[test]
    fn ranks() {
        assert_eq!(solo_rank(0), "Deckhand");
        assert_eq!(solo_rank(149), "Mate");
        assert_eq!(solo_rank(250), "Legend");
    }
}
