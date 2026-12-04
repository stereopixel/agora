//! Tidewild with Ashfleet (`TIDEWILD.md` TA1–TA7): every ruling for the two together starts
//! here. Tidewild is the later module, so it owns the combination; Ashfleet never names it.
//!
//! Most of the rulings need no code of their own, because both modules go through the base
//! game's generic seams:
//!
//! - TA2: Ashfleet's production ends in `Emberholm::after_production`, which asks for the vein
//!   picks (`Module::produced`) before its Cistern.
//! - TA3: guards follow `Emberholm::route_of` (roads or ships); they are raised only where
//!   nothing is `occupied` (Tidewild keeps that to corners beside land) but may sail to corners
//!   that are `afloat`, and a guard is one of the pieces (`holds`) that keep a ship from moving.
//!   `can_ship` honours `blocks`.
//! - TA4: `thief_locked` keeps both thieves put (no robber phase, so no corsair move either);
//!   a guard chases whichever thief `thief_from` names for its target hex.
//! - TA5: Pathfinders opens free routes (`free_route`); Envoy lifts and puts back any route
//!   (`lift_route`, `put_route`); Plot reaches over `route_of`; the Factor takes resource hexes.
//! - TA6: the opening's `settled` places a city where Ashfleet says, with a ship or a road.
//! - TA7: the fleet counts cities and guards wherever they are.
//!
//! What is left are the numbers.

use crate::modules::{Config, Rules};

/// TA1, and enough random draws for both: Ashfleet's event die and Tidewild's mist.
pub(super) fn rules(cfg: &Config, r: &mut Rules) {
    if let (true, Some(s)) = (cfg.ashfleet, cfg.tidewild) {
        r.win_points = s.rules().win_with_ashfleet;
        r.random_draws += 2000;
    }
}
