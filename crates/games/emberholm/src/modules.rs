//! Expansions as modules: the host turns on any set of them that works together when opening a
//! table.
//!
//! A module is a set of rules on the same game, not a different game: same id, same wasm module,
//! same table. Each one owns:
//! - one optional field of [`Config`] (left out when off, so a base table's config is `{}`);
//! - its state, an `Option<Box<…>>` in [`Emberholm`] that stays out of the state when empty;
//! - one wrapper variant in each base enum (`Action::Ash`, `Phase::Ash`, `Event::Ash`, …);
//! - an implementation of [`Module`]: the seams where the base engine asks every module on.
//!
//! The base engine never branches on a particular expansion: it folds, sums or vetoes over
//! [`Emberholm::modules`], in the fixed order of [`MODULES`]. A module never names a module
//! that comes after it; rules that only apply when two are on together belong to the later one,
//! in its own marked file. See `docs/expansions.md`.

use crate::rules::{Counts, Edition, HAND_LIMIT, Layout, RESOURCES, Terrain};
use crate::tidewild::scenarios::Scenario;
use crate::{Action, Emberholm, Piece};
use agora_core::{CardId, Ctx, PublicKnowledge, RuleResult, Seat, SeatKnowledge};
use agora_hex::Map;
use serde::{Deserialize, Serialize};

/// What the host chose: one field per module.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// `ASHFLEET.md`: commodities, city improvements, guards and the raiders.
    pub ashfleet: bool,
    /// `TIDEWILD.md`: the seafaring scenario played.
    pub tidewild: Option<Scenario>,
}

impl Config {
    pub fn ashfleet() -> Self {
        Self { ashfleet: true, ..Self::default() }
    }

    pub fn tidewild(s: Scenario) -> Self {
        Self { tidewild: Some(s), ..Self::default() }
    }
}

/// What the modules change that is just a number or a switch. Each field has one owner: the
/// base game sets it and at most one module overrides it ([`Module::rules`]); when two would,
/// the later one owns it and reads whether the other is on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Rules {
    /// R9.1 / A10 / T9.1
    pub win_points: u8,
    /// R2.5 / A2.4: the second opening placement is a city.
    pub opening_city: bool,
    /// R1.7: whether there is a development deck (Ashfleet has progress decks instead).
    pub dev_deck: bool,
    /// R3.1 / A2.1: random draws one roll takes (two dice, or two and the event die).
    pub dice: u32,
    /// Most random draws a game can make ([`agora_core::Game::random_draws`]).
    pub random_draws: usize,
}

pub const BASE: Rules = Rules {
    win_points: crate::rules::WIN_POINTS,
    opening_city: false,
    dev_deck: true,
    dice: 2,
    random_draws: 4000,
};

/// One expansion's seams. Every method but the first three has a default that leaves the base
/// game as it is, so a module implements only what it changes.
pub trait Module: Sync {
    /// What the web calls it (`GAMES.emberholm.expansions[].id`).
    fn id(&self) -> &'static str;
    /// Whether the host turned it on.
    fn chosen(&self, cfg: &Config) -> bool;
    /// Its numbers and switches.
    fn rules(&self, cfg: &Config, r: &mut Rules);

    // ---- setting up --------------------------------------------------------------------

    /// The board, if it replaces the edition's island.
    fn map(&self, _cfg: &Config, _ed: &Edition) -> Option<&'static Map> {
        None
    }
    /// Card slots it adds after the base game's (resources, then development cards if any).
    fn deck(&self, _ed: &Edition, _deck: &mut Vec<CardId>) {}
    /// Its state, and its cards dealt to their zones (every slot starts in the development
    /// zone). Runs after the base game's setup, before the layout is drawn.
    fn setup(&self, _g: &mut Emberholm, _ctx: &mut Ctx) -> RuleResult<()> {
        Ok(())
    }
    /// Kinds of card in hands and the bank.
    fn goods(&self) -> usize {
        RESOURCES
    }
    /// Random numbers its layout takes, if it lays the board out itself.
    fn layout_draws(&self, _g: &Emberholm) -> Option<u32> {
        None
    }
    /// The board from the layout draw, if it lays it out itself.
    fn layout(&self, _g: &Emberholm, _values: &[u32]) -> Option<Layout> {
        None
    }

    // ---- folds: each module adjusts the answer so far ------------------------------------

    /// R4.1: what a building on a hex of `terrain` takes.
    fn yields(&self, _g: &Emberholm, _terrain: Terrain, _city: bool, y: Counts) -> Counts {
        y
    }
    /// R4.3: cards `seat` may hold on a 7 without discarding.
    fn hand_limit(&self, _g: &Emberholm, _seat: Seat, n: usize) -> usize {
        n
    }
    /// R5.4: how many of `good` buy one card from the bank.
    fn ratio(&self, _g: &Emberholm, _seat: Seat, _good: u8, rate: u8) -> u8 {
        rate
    }

    // ---- vetoes: any module can forbid -----------------------------------------------------

    /// Nothing may be built on `corner`.
    fn occupied(&self, _g: &Emberholm, _corner: u8) -> bool {
        false
    }
    /// No road may go on `side`.
    fn no_road(&self, _g: &Emberholm, _side: u8) -> bool {
        false
    }
    /// R2.5: no opening settlement on `corner`.
    fn no_opening(&self, _g: &Emberholm, _corner: u8) -> bool {
        false
    }
    /// `seat`'s routes can't pass through `corner` (R6.2, R7.2).
    fn blocks(&self, _g: &Emberholm, _corner: u8, _seat: Seat) -> bool {
        false
    }
    /// The robber stays where it is on a 7 (R4.4).
    fn thief_locked(&self, _g: &Emberholm) -> bool {
        false
    }
    /// Why `seat` may not end their turn yet.
    fn can_end(&self, _g: &Emberholm, _seat: Seat) -> RuleResult<()> {
        Ok(())
    }

    // ---- "any": one module saying yes is enough ----------------------------------------------

    /// `seat` has a piece of this module's own on `corner` (besides buildings and routes).
    fn holds(&self, _g: &Emberholm, _corner: u8, _seat: Seat) -> bool {
        false
    }
    /// A guard may stand on `corner` though nothing may be built there (open water, TA3).
    fn afloat(&self, _g: &Emberholm, _corner: u8) -> bool {
        false
    }
    /// R6.3: one of `seat`'s routes of this module's own reaches `corner`.
    fn reaches(&self, _g: &Emberholm, _corner: u8, _seat: Seat) -> bool {
        false
    }
    /// R8.4: `seat` could still place a free route of this module's own.
    fn free_route(&self, _g: &Emberholm, _seat: Seat) -> bool {
        false
    }

    // ---- sums ----------------------------------------------------------------------------

    /// R7: points everyone can see.
    fn points(&self, _g: &Emberholm, _seat: Seat) -> u8 {
        0
    }

    // ---- shared data -------------------------------------------------------------------------

    /// R7.2: a second kind of route (per side, its owner) that joins roads only at the owner's
    /// own buildings.
    fn ships<'a>(&self, _g: &'a Emberholm) -> Option<&'a [Option<Seat>]> {
        None
    }

    /// R4.4: where the thief of this module's own that may move to `hex` stands now, if `hex`
    /// is a place for it (the robber takes land; a module may add one for other hexes).
    fn thief_for(&self, _g: &Emberholm, _hex: u8) -> Option<u8> {
        None
    }
    /// That thief may move to `hex` and rob `victim`.
    fn check_thief(
        &self,
        _g: &Emberholm,
        _seat: Seat,
        _hex: u8,
        _victim: Option<Seat>,
    ) -> RuleResult<()> {
        Err(agora_core::RuleError::wrong_phase())
    }
    /// Move it, then go on to `resume`.
    fn move_thief(
        &self,
        _g: &mut Emberholm,
        _seat: Seat,
        _hex: u8,
        _victim: Option<Seat>,
        _resume: crate::Resume,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        Err(agora_core::RuleError::wrong_phase())
    }
    /// A9.2 Envoy: this module's route on `side` is lifted; its owner, if there was one.
    fn lift_route(&self, _g: &mut Emberholm, _side: u8) -> Option<Seat> {
        None
    }
    /// A9.2 Envoy: `seat`'s lifted route goes back down on `side`, if it may go there.
    fn put_route(&self, _g: &mut Emberholm, _seat: Seat, _side: u8) -> RuleResult<()> {
        Err(agora_core::RuleError::wrong_phase())
    }

    // ---- hooks, in module order --------------------------------------------------------------

    /// R3.1: a turn starts.
    fn start_turn(&self, _g: &mut Emberholm) {}
    /// R3.1: the dice are in (`extra`: the draws after the two production dice). A module that
    /// takes over what happens next returns `Some`; otherwise the base roll goes on.
    fn roll(
        &self,
        _g: &mut Emberholm,
        _dice: [u8; 2],
        _extra: &[u32],
        _pk: &PublicKnowledge,
        _ctx: &mut Ctx,
    ) -> Option<RuleResult<()>> {
        None
    }
    /// R4.1: production is done. A module that now waits on the players (putting the game in a
    /// phase of its own, which goes to `then` afterwards) returns true.
    fn produced(&self, _g: &mut Emberholm, _roll: u8, _then: &crate::Phase) -> bool {
        false
    }
    /// R2.6: `seat`'s second opening settlement on `corner` took its cards. A module that now waits
    /// on the players (then going to `then`) returns true.
    fn opened(&self, _g: &mut Emberholm, _seat: Seat, _corner: u8, _then: &crate::Phase) -> bool {
        false
    }
    /// A piece was built (R6) or placed in the opening.
    fn built(&self, _g: &mut Emberholm, _seat: Seat, _piece: Piece, _at: u8) {}
    /// `seat`'s action is applied and nothing is pending: anything the module does in answer.
    fn after_apply(&self, _g: &mut Emberholm, _seat: Seat, _ctx: &mut Ctx) -> RuleResult<()> {
        Ok(())
    }
    /// Its achievements, judged at the end. (The base game's are judged only in base games.)
    fn achievements(&self, _g: &Emberholm, _seat: Seat) -> Vec<&'static str> {
        Vec::new()
    }

    // ---- the bot -------------------------------------------------------------------------

    /// Legal actions of its own to list.
    fn bot_legal(&self, _g: &Emberholm, _sk: &SeatKnowledge, _out: &mut Vec<Action>) {}
    /// Something to do before rolling.
    fn bot_before_roll(
        &self,
        _g: &Emberholm,
        _sk: &SeatKnowledge,
        _legal: &[Action],
    ) -> Option<Action> {
        None
    }
    /// What to save for, when it is worth more than a road or a card (after cities and settlements).
    fn bot_target(&self, _g: &Emberholm, _sk: &SeatKnowledge) -> Option<Counts> {
        None
    }
    /// What a corner is worth to settle beyond its hexes (added to the base score).
    fn bot_corner(&self, _g: &Emberholm, _seat: Seat, _corner: u8) -> i32 {
        0
    }
    /// Something to do on its turn, before the base game's builds.
    fn bot_main(
        &self,
        _g: &Emberholm,
        _sk: &SeatKnowledge,
        _pk: &PublicKnowledge,
        _legal: &[Action],
    ) -> Option<Action> {
        None
    }
}

/// Every module, in the order the seams ask them.
pub static MODULES: [&dyn Module; 2] = [&crate::ashfleet::MODULE, &crate::tidewild::MODULE];

/// A set of modules, iterated in [`MODULES`] order. It is `Copy` and holds no borrow of the
/// game, so hooks that change the game can run while iterating it.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Modules(u8);

impl Modules {
    /// The modules a config turns on.
    pub fn chosen(cfg: &Config) -> Modules {
        Modules(
            MODULES
                .iter()
                .enumerate()
                .filter(|(_, m)| m.chosen(cfg))
                .fold(0, |s, (i, _)| s | (1 << i)),
        )
    }

    pub fn is_empty(self) -> bool {
        self.0 == 0
    }

    /// Their ids, in order (what the views and the web call them).
    pub fn ids(self) -> Vec<&'static str> {
        self.map(|m| m.id()).collect()
    }

    /// Kinds of card in play.
    pub fn goods(self) -> usize {
        self.map(|m| m.goods()).fold(RESOURCES, usize::max)
    }
}

impl Iterator for Modules {
    type Item = &'static dyn Module;

    fn next(&mut self) -> Option<Self::Item> {
        if self.0 == 0 {
            return None;
        }
        let i = self.0.trailing_zeros() as usize;
        self.0 &= self.0 - 1;
        Some(MODULES[i])
    }
}

impl Config {
    /// The base rules with each module's changes.
    pub fn rules(&self) -> Rules {
        let mut r = BASE;
        for m in Modules::chosen(self) {
            m.rules(self, &mut r);
        }
        r
    }

    /// The board this config plays on a table of this edition.
    pub fn map(&self, ed: &'static Edition) -> &'static Map {
        Modules::chosen(self).find_map(|m| m.map(self, ed)).unwrap_or_else(|| ed.map())
    }
}

impl Emberholm {
    /// The expansions this game plays.
    pub fn modules(&self) -> Modules {
        Modules::chosen(&self.config)
    }

    /// What the host chose.
    pub fn config(&self) -> &Config {
        &self.config
    }

    /// The rules in force: the base game's with each module's changes.
    pub fn rules(&self) -> Rules {
        self.config.rules()
    }

    /// R4.3: cards `seat` may hold on a 7 without discarding.
    pub fn hand_limit(&self, seat: Seat) -> usize {
        self.modules().fold(HAND_LIMIT, |n, m| m.hand_limit(self, seat, n))
    }

    /// The robber stays put on this 7.
    pub fn thief_locked(&self) -> bool {
        self.modules().any(|m| m.thief_locked(self))
    }

    /// Nothing may be built on `corner`.
    pub(crate) fn occupied(&self, corner: u8) -> bool {
        self.modules().any(|m| m.occupied(self, corner))
    }

    /// `seat`'s routes can't pass through `corner`.
    pub fn blocks(&self, corner: u8, seat: Seat) -> bool {
        self.modules().any(|m| m.blocks(self, corner, seat))
    }

    /// `seat` has a module's piece on `corner` (a guard, A5).
    pub fn holds(&self, corner: u8, seat: Seat) -> bool {
        self.modules().any(|m| m.holds(self, corner, seat))
    }

    /// A guard may stand on `corner` though nothing is built there (TA3).
    pub fn afloat(&self, corner: u8) -> bool {
        self.modules().any(|m| m.afloat(self, corner))
    }

    /// R4.4: where the thief that may move to `hex` stands: the robber for land, else a module's.
    pub fn thief_from(&self, hex: u8) -> Option<u8> {
        let t = *self.terrain.get(hex as usize)?;
        if t.is_land() {
            return Some(self.robber);
        }
        self.modules().find_map(|m| m.thief_for(self, hex))
    }

    /// R4.4: that thief may move to `hex` and rob `victim`.
    pub(crate) fn check_thief(&self, seat: Seat, hex: u8, victim: Option<Seat>) -> RuleResult<()> {
        if self.terrain.get(hex as usize).is_some_and(|t| t.is_land()) {
            return self.check_robber_move(seat, hex, victim);
        }
        match self.modules().find(|m| m.thief_for(self, hex).is_some()) {
            Some(m) => m.check_thief(self, seat, hex, victim),
            None => self.check_robber_move(seat, hex, victim),
        }
    }

    /// R4.4: move that thief, then `resume`.
    pub(crate) fn move_thief(
        &mut self,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
        resume: crate::Resume,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match self.modules().find(|m| m.thief_for(self, hex).is_some()) {
            Some(m) if !self.terrain[hex as usize].is_land() => {
                m.move_thief(self, seat, hex, victim, resume, ctx)
            }
            _ => self.apply_robber(seat, hex, victim, resume, ctx),
        }
    }

    /// A9.2 Envoy: the route on `side` is lifted; its owner, if there was one.
    pub(crate) fn lift_route(&mut self, side: u8) -> Option<Seat> {
        if let Some(o) = self.roads[side as usize].take() {
            return Some(o);
        }
        self.modules().find_map(|m| m.lift_route(self, side))
    }

    /// The second kind of route, if a module has one.
    pub fn ships(&self) -> Option<&[Option<Seat>]> {
        self.modules().find_map(|m| m.ships(self))
    }

    /// Whose route (a road, or a module's other kind) is on `side`.
    pub fn route_of(&self, side: u8) -> Option<Seat> {
        self.roads[side as usize]
            .or_else(|| self.ships().and_then(|s| s.get(side as usize).copied().flatten()))
    }

    /// R4.2: production is done and play goes to `then`, unless a module asks for more first.
    pub(crate) fn after_production(&mut self, roll: u8, then: crate::Phase) {
        self.phase = then.clone();
        for m in self.modules() {
            if m.produced(self, roll, &then) {
                break;
            }
        }
    }

    /// R4.1: what a building on a hex of `terrain` takes.
    pub(crate) fn yields(&self, terrain: Terrain, city: bool) -> Counts {
        let base = match terrain.yields() {
            Some(r) => Counts::one(r, if city { 2 } else { 1 }),
            None => Counts::ZERO,
        };
        self.modules().fold(base, |y, m| m.yields(self, terrain, city, y))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn configs_name_every_module() {
        assert_eq!(
            serde_json::to_string(&Config::default()).expect("json"),
            r#"{"ashfleet":false,"tidewild":null}"#
        );
        assert_eq!(
            serde_json::to_string(&Config::tidewild(Scenario::NewShores)).expect("json"),
            r#"{"ashfleet":false,"tidewild":"newShores"}"#
        );
    }

    #[test]
    fn module_ids_are_distinct() {
        let mut ids: Vec<&str> = MODULES.iter().map(|m| m.id()).collect();
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), MODULES.len());
    }

    #[test]
    fn rules_compose_from_the_chosen_modules() {
        assert_eq!(Config::default().rules(), BASE);
        let ash = Config::ashfleet().rules();
        assert_eq!(
            (ash.win_points, ash.dice, ash.dev_deck, ash.opening_city),
            (13, 3, false, true)
        );
    }
}
