//! Quayside as its own WASM module (`web/src/lib/engine/pkg/quayside`).
agora_wasm::export_table!(game_quayside::Quayside);

use game_quayside::rules::{businesses as rule_businesses, LotState};
use wasm_bindgen::prelude::*;

/// R7.1–R7.3: the businesses a town makes, from the public view's `lots` (JSON), as JSON. The
/// table asks it what a trade would change ("after this trade"), so the web never copies the
/// rules.
#[wasm_bindgen]
pub fn businesses(lots: &str) -> Result<String, JsError> {
    let lots: Vec<LotState> = serde_json::from_str(lots)?;
    Ok(serde_json::to_string(&rule_businesses(&lots))?)
}
