//! Where Tidewild plugs into the base game ([`Module`]): every seam it changes.

use super::goals::GoalState;
use super::scenarios::{self, Scenario};
use super::{TideAction, Tidewild};
use crate::modules::{Config, Module, Rules};
use crate::rules::{Counts, Edition, Layout, Terrain};
use crate::{Action, Emberholm, Phase, Piece, Resume};
use agora_core::{Ctx, PublicKnowledge, RuleResult, Seat, SeatKnowledge, rule_error as err};
use agora_hex::Map;

pub struct TidewildModule;

/// Tidewild's entry in [`crate::modules::MODULES`].
pub static MODULE: TidewildModule = TidewildModule;

fn scenario(g: &Emberholm) -> Option<Scenario> {
    g.config.tidewild
}

impl Module for TidewildModule {
    fn id(&self) -> &'static str {
        "tidewild"
    }

    fn chosen(&self, cfg: &Config) -> bool {
        cfg.tidewild.is_some()
    }

    fn rules(&self, cfg: &Config, r: &mut Rules) {
        if let Some(s) = cfg.tidewild {
            r.win_points = s.rules().win_points; // T9.1
            r.random_draws = r.random_draws.max(6000); // rolls, and the mist (T8)
            super::with_ash::rules(cfg, r);
        }
    }

    fn map(&self, cfg: &Config, ed: &Edition) -> Option<&'static Map> {
        cfg.tidewild.map(|s| &s.board(ed).map)
    }

    fn setup(&self, g: &mut Emberholm, _: &mut Ctx) -> RuleResult<()> {
        let Some(s) = scenario(g) else { return Ok(()) };
        if g.config.ashfleet && !s.rules().ashfleet_ok {
            return Err(err("not_with_ashfleet", "this scenario isn't played with Ashfleet (TA1)"));
        }
        let (ed, n) = (g.ed(), g.seats as usize);
        let spec = s.spec(ed);
        let expand = |pool: &[(crate::rules::Terrain, usize)]| {
            pool.iter().flat_map(|&(t, k)| std::iter::repeat_n(t, k)).collect()
        };
        g.tide = Some(Box::new(Tidewild {
            scenario: s,
            ships: vec![None; g.map().sides.len()],
            corsair: s.board(ed).corsair,
            fresh: Vec::new(),
            moved: false,
            home: vec![Vec::new(); n],
            landfall: vec![Vec::new(); n],
            mist: expand(spec.mist),
            mist_tokens: spec.mist_tokens.to_vec(),
            goal: s
                .rules()
                .goal
                .map(|goal| GoalState::new(goal, s.board(ed).spots.clone(), g.seats)),
        }));
        Ok(())
    }

    fn layout_draws(&self, g: &Emberholm) -> Option<u32> {
        scenario(g).map(|s| scenarios::layout_draws(s.spec(g.ed())))
    }

    fn layout(&self, g: &Emberholm, values: &[u32]) -> Option<Layout> {
        let s = scenario(g)?;
        Some(scenarios::layout(s.spec(g.ed()), s.board(g.ed()), values, g.seats))
    }

    /// T3.2: settlements only beside land.
    fn occupied(&self, g: &Emberholm, corner: u8) -> bool {
        !g.terrain.is_empty()
            && !g.map().corners[corner as usize].hexes.iter().any(|&h| g.land_at(h))
    }

    /// TA3: a guard may sail out to a corner of open water.
    fn afloat(&self, g: &Emberholm, corner: u8) -> bool {
        self.occupied(g, corner)
    }

    /// T3.2: no road at sea, or where a ship is; T3.5: none beside the corsair.
    fn no_road(&self, g: &Emberholm, side: u8) -> bool {
        g.ship_at(side).is_some() || !g.land_side(side) || g.corsair_side(side)
    }

    /// T2.2: openings only beside the scenario's opening hexes.
    fn no_opening(&self, g: &Emberholm, corner: u8) -> bool {
        let Some(s) = scenario(g) else { return false };
        let b = s.board(g.ed());
        !g.map().corners[corner as usize].hexes.iter().any(|&h| b.cells[h as usize].opening)
    }

    /// T3.4
    fn reaches(&self, g: &Emberholm, corner: u8, seat: Seat) -> bool {
        g.map().corners[corner as usize].sides.iter().any(|&s| g.ship_at(s) == Some(seat))
    }

    /// T3.7
    fn free_route(&self, g: &Emberholm, seat: Seat) -> bool {
        !g.legal_ship_sides(seat).is_empty()
    }

    /// T5: the corsair takes the sea.
    fn thief_for(&self, g: &Emberholm, hex: u8) -> Option<u8> {
        let t = g.tidewild()?;
        (g.terrain.get(hex as usize) == Some(&Terrain::Sea)).then_some(t.corsair)
    }

    fn check_thief(
        &self,
        g: &Emberholm,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
    ) -> RuleResult<()> {
        g.check_corsair(seat, hex, victim)
    }

    fn move_thief(
        &self,
        g: &mut Emberholm,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
        resume: Resume,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        g.move_corsair(seat, hex, victim, resume, ctx)
    }

    /// TA5: Envoy lifts an open ship.
    fn lift_route(&self, g: &mut Emberholm, side: u8) -> Option<Seat> {
        let owner = g.tide.as_deref_mut()?.ships.get_mut(side as usize)?.take();
        if owner.is_some() {
            g.update_longest();
        }
        owner
    }

    /// TA5: and its owner may sail it elsewhere (T3.2–T3.5).
    fn put_route(&self, g: &mut Emberholm, seat: Seat, side: u8) -> RuleResult<()> {
        if !g.can_ship(seat, side, None) {
            return Err(err("bad_side", "the ship can't go there (T3.2)"));
        }
        g.t_mut()?.ships[side as usize] = Some(seat);
        g.update_longest();
        g.rescue(seat, side);
        Ok(())
    }

    /// T6.1, T14–T17
    fn points(&self, g: &Emberholm, seat: Seat) -> u8 {
        g.landfall_points(seat) + g.goal_points(seat)
    }

    /// T7.1
    fn ships<'a>(&self, g: &'a Emberholm) -> Option<&'a [Option<Seat>]> {
        g.tide.as_deref().map(|t| &t.ships[..])
    }

    fn start_turn(&self, g: &mut Emberholm) {
        if let Some(t) = g.tide.as_deref_mut() {
            t.fresh.clear();
            t.moved = false;
            if let Some(goal) = t.goal.as_mut() {
                goal.raided = false;
            }
        }
    }

    /// T4, T14
    fn produced(&self, g: &mut Emberholm, roll: u8, then: &Phase) -> bool {
        if g.tide.is_none() {
            return false;
        }
        g.weave(roll);
        g.vein_picks(roll, then)
    }

    /// T4.3: each vein beside the second opening settlement gives one pick.
    fn opened(&self, g: &mut Emberholm, seat: Seat, corner: u8, then: &Phase) -> bool {
        let veins = g.map().corners[corner as usize]
            .hexes
            .iter()
            .filter(|&&h| g.terrain[h as usize] == Terrain::Vein)
            .count() as u8;
        let mut owed = vec![0u8; g.seats as usize];
        owed[seat as usize] = veins;
        g.ask_picks(owed, then)
    }

    /// T2.3, T6.1
    fn built(&self, g: &mut Emberholm, seat: Seat, piece: Piece, at: u8) {
        if piece == Piece::Settlement && g.tide.is_some() {
            g.tide_settlement(seat, at);
        }
    }

    /// T8.1
    fn after_apply(&self, g: &mut Emberholm, seat: Seat, ctx: &mut Ctx) -> RuleResult<()> {
        g.reveal_next(seat, ctx);
        Ok(())
    }

    fn achievements(&self, g: &Emberholm, seat: Seat) -> Vec<&'static str> {
        let mut got = Vec::new();
        if g.winner() == Some(seat) {
            got.push("emberholm.tidewild.win");
        }
        if g.tidewild().is_some_and(|t| t.landfall[seat as usize].len() >= 3) {
            got.push("emberholm.tidewild.landfalls");
        }
        got
    }

    fn bot_legal(&self, g: &Emberholm, sk: &SeatKnowledge, out: &mut Vec<Action>) {
        out.extend(super::bot::legal(g, sk).into_iter().map(|act| Action::Tide { act }));
    }

    fn bot_target(&self, g: &Emberholm, sk: &SeatKnowledge) -> Option<Counts> {
        super::bot::target(g, sk.seat)
    }

    fn bot_corner(&self, g: &Emberholm, seat: Seat, corner: u8) -> i32 {
        super::bot::corner_bonus(g, seat, corner)
    }

    fn bot_main(
        &self,
        g: &Emberholm,
        sk: &SeatKnowledge,
        _pk: &PublicKnowledge,
        legal: &[Action],
    ) -> Option<Action> {
        super::bot::main_move(g, sk, legal).map(|act: TideAction| Action::Tide { act })
    }
}
