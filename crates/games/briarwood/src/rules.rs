//! Numbers printed on the faction boards (R6.3.6, R7.3.6, R8.3.5, R9.2.9). The web reads them from
//! `web/src/lib/games/briarwood/rules.json` (`UPDATE_RULES=1 cargo test -p game_briarwood`).

/// R6.3.6: timber to build the n-th building of a kind (index = buildings of that kind already
/// on the board).
pub const WORKS_COST: [u8; 6] = [0, 1, 2, 3, 3, 4];

/// R6.3.6: points uncovered by the n-th mill, workshop, lodge.
pub const WORKS_POINTS: [[u8; 6]; 3] = [[0, 1, 2, 3, 4, 5], [0, 2, 2, 3, 4, 5], [0, 1, 2, 3, 3, 4]];

/// R6.6: lodges on the board that uncover a draw bonus.
pub const LODGE_DRAWS: [u8; 2] = [3, 5];

/// R7.3.6: Dusk points by eyries on the board (index = eyries − 1).
pub const EYRIE_POINTS: [u8; 7] = [0, 1, 2, 3, 4, 4, 5];

/// R7.6.2: eyries on the board that uncover a draw bonus.
pub const EYRIE_DRAWS: [u8; 2] = [3, 6];

/// R8.3.5: supporters each unrest token costs, and points it scores, by the token placed.
pub const UNREST_COST: [u8; 10] = [1, 1, 1, 2, 2, 2, 3, 3, 3, 3];
pub const UNREST_POINTS: [u8; 10] = [0, 1, 1, 1, 2, 2, 3, 4, 4, 4];

/// R9.2.9.I: aids to move a relationship one step, and points for reaching the step.
pub const AID_COST: [u8; 3] = [1, 2, 3];
pub const AID_POINTS: [u8; 3] = [1, 2, 2];
/// R9.2.9.II.a: points for each Aid to an ally.
pub const ALLY_AID_POINTS: i32 = 2;

/// RV10.5.3: Gardens track, per suit: gardens of a suit on the board → points a Score gives
/// (index = gardens − 1), and the gardens that uncover a draw bonus.
pub const GARDEN_POINTS: [u8; 5] = [0, 2, 2, 3, 4];
pub const GARDEN_DRAWS: [u8; 1] = [2];
pub const GARDENS_PER_SUIT: u8 = 5;

pub const HAND_LIMIT: usize = 5;
pub const WIN_POINTS: i32 = 30;
pub const DOMINANCE_POINTS: i32 = 10;

/// Cards drawn at Dusk from uncovered draw bonuses: one per threshold reached.
pub fn draw_bonus(on_board: u8, thresholds: &[u8]) -> u8 {
    thresholds.iter().filter(|&&t| on_board >= t).count() as u8
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cards::{CARDS, QUESTS};

    /// The web's copy of the numbers; `UPDATE_RULES=1` rewrites it.
    #[test]
    fn web_rules_match() {
        let json = serde_json::to_string_pretty(&serde_json::json!({
            "worksCost": WORKS_COST,
            "worksPoints": WORKS_POINTS,
            "lodgeDraws": LODGE_DRAWS,
            "eyriePoints": EYRIE_POINTS,
            "eyrieDraws": EYRIE_DRAWS,
            "unrestCost": UNREST_COST,
            "unrestPoints": UNREST_POINTS,
            "aidCost": AID_COST,
            "aidPoints": AID_POINTS,
            "allyAidPoints": ALLY_AID_POINTS,
            "handLimit": HAND_LIMIT,
            "winPoints": WIN_POINTS,
            "dominancePoints": DOMINANCE_POINTS,
            "cards": &CARDS[..],
            "quests": &QUESTS[..],
        }))
        .expect("json")
            + "\n";
        let path =
            concat!(env!("CARGO_MANIFEST_DIR"), "/../../../web/src/lib/games/briarwood/rules.json");
        if std::env::var_os("UPDATE_RULES").is_some() {
            std::fs::create_dir_all(std::path::Path::new(path).parent().expect("dir"))
                .expect("mkdir");
            std::fs::write(path, &json).expect("write");
        } else {
            let on_disk = std::fs::read_to_string(path).unwrap_or_default();
            assert!(
                on_disk == json,
                "rules.json stale: run UPDATE_RULES=1 cargo test -p game_briarwood"
            );
        }
    }

    #[test]
    fn bonuses() {
        assert_eq!(draw_bonus(2, &LODGE_DRAWS), 0);
        assert_eq!(draw_bonus(3, &LODGE_DRAWS), 1);
        assert_eq!(draw_bonus(6, &LODGE_DRAWS), 2);
    }
}
