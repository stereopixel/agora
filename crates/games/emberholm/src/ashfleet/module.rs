//! Where Ashfleet plugs into the base game ([`Module`]): every seam it changes, each a call into
//! the rest of this module.

use super::rules::{self, HELD_LIMIT, PALISADE_ROOM, ash_edition};
use crate::modules::{Config, Module, Rules};
use crate::rules::{Counts, Edition, GOODS, Terrain};
use crate::{Action, Emberholm, Zone};
use agora_core::{
    CardId, Ctx, PublicKnowledge, RuleResult, Seat, SeatKnowledge, rule_error as err,
};

pub struct AshfleetModule;

/// Ashfleet's entry in [`crate::modules::MODULES`].
pub static MODULE: AshfleetModule = AshfleetModule;

impl Module for AshfleetModule {
    fn id(&self) -> &'static str {
        "ashfleet"
    }

    fn chosen(&self, cfg: &Config) -> bool {
        cfg.ashfleet
    }

    fn rules(&self, _: &Config, r: &mut Rules) {
        r.win_points = rules::WIN_POINTS; // A10
        r.opening_city = true; // A2.4
        r.dev_deck = false; // A1.1
        r.dice = 3; // A2.1: and the event die
        r.random_draws = 8000;
    }

    fn deck(&self, ed: &Edition, deck: &mut Vec<CardId>) {
        deck.extend(ash_edition(ed).extra_deck());
    }

    fn setup(&self, g: &mut Emberholm, ctx: &mut Ctx) -> RuleResult<()> {
        let a = g.ash_setup(ctx)?;
        g.ash = Some(Box::new(a));
        Ok(())
    }

    fn goods(&self) -> usize {
        GOODS
    }

    /// A1.3
    fn yields(&self, _: &Emberholm, terrain: Terrain, city: bool, _: Counts) -> Counts {
        rules::yields(terrain, city)
    }

    /// A4.2: each palisade holds more.
    fn hand_limit(&self, g: &Emberholm, seat: Seat, n: usize) -> usize {
        let walls = (0..g.a().palisades.len())
            .filter(|&c| g.a().palisades[c] && g.owns(seat, c as u8))
            .count();
        n + PALISADE_ROOM * walls
    }

    /// R5.4, A1.4, A3.3, A9.1
    fn ratio(&self, g: &Emberholm, seat: Seat, good: u8, rate: u8) -> u8 {
        g.ash_ratio(seat, good, rate)
    }

    /// A5.1: nothing is built under a guard.
    fn occupied(&self, g: &Emberholm, corner: u8) -> bool {
        g.guarded(corner)
    }

    /// A5: `seat`'s own guard stands on `corner`.
    fn holds(&self, g: &Emberholm, corner: u8, seat: Seat) -> bool {
        g.a().guard(corner).is_some_and(|x| x.owner == seat)
    }

    /// A5.1: a rival's guard blocks the way like a building.
    fn blocks(&self, g: &Emberholm, corner: u8, seat: Seat) -> bool {
        g.rival_guard(corner, seat)
    }

    /// A6.6: the robber stays on its desert until the fleet has landed once.
    fn thief_locked(&self, g: &Emberholm) -> bool {
        g.a().attacks == 0
    }

    /// A8.2
    fn can_end(&self, g: &Emberholm, seat: Seat) -> RuleResult<()> {
        if g.held(seat).len() > HELD_LIMIT {
            return Err(err("held_limit", "play or put back progress cards down to 4 (A8.2)"));
        }
        Ok(())
    }

    /// A10: metropolises, Shields, point cards shown and the Factor.
    fn points(&self, g: &Emberholm, seat: Seat) -> u8 {
        let a = g.a();
        let metropolises =
            a.metropolises.iter().flatten().filter(|&&c| g.owns(seat, c)).count() as u8;
        2 * metropolises
            + a.shields.get(seat as usize).copied().unwrap_or(0)
            + g.zones.len(Zone::Shown(seat)) as u8
            + u8::from(a.factor.is_some_and(|f| f.0 == seat))
    }

    /// What lasts one turn starts afresh.
    fn start_turn(&self, g: &mut Emberholm) {
        if let Some(a) = g.ash.as_deref_mut() {
            a.fresh.clear();
            a.promoted.clear();
            a.convoy = None;
            a.hoist = false;
        }
    }

    /// A2: the event die first, then production and the seven.
    fn roll(
        &self,
        g: &mut Emberholm,
        dice: [u8; 2],
        extra: &[u32],
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> Option<RuleResult<()>> {
        let &event = extra.first()?;
        Some(g.ash_after_roll(dice, event as u8, pk, ctx))
    }

    fn achievements(&self, g: &Emberholm, seat: Seat) -> Vec<&'static str> {
        g.ash_achievements(seat)
    }

    fn bot_legal(&self, g: &Emberholm, sk: &SeatKnowledge, out: &mut Vec<Action>) {
        out.extend(super::bot::legal(g, sk));
    }

    fn bot_before_roll(
        &self,
        g: &Emberholm,
        sk: &SeatKnowledge,
        legal: &[Action],
    ) -> Option<Action> {
        super::bot::before_roll(g, sk, legal)
    }

    fn bot_main(
        &self,
        g: &Emberholm,
        sk: &SeatKnowledge,
        pk: &PublicKnowledge,
        legal: &[Action],
    ) -> Option<Action> {
        super::bot::main_move(g, sk, pk, legal)
    }
}
