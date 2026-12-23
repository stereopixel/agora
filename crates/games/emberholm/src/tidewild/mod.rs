//! Tidewild (`TIDEWILD.md`): the seafaring expansion. Tests cite its rules as `T<n>`.
//!
//! Like Ashfleet it owns its state ([`Tidewild`], in `Emberholm::tide`), one wrapper variant in
//! each base enum (`Action::Tide`, `Phase::Tide`, `Event::Tide`, `Pending::Tide`) and its views,
//! and plugs into the base game only through [`module::TidewildModule`]. Scenarios are data
//! (`scenarios.rs`).

pub mod bot;
pub mod goals;
pub mod module;
pub mod scenarios;
mod with_ash;

pub use module::MODULE;

use crate::rules::{Counts, LAYOUT_BOUND, RESOURCES, Terrain};
use crate::{Emberholm, Event, Pending, Phase, Resume, Zone};
use agora_core::{
    CardRef, Ctx, PublicKnowledge, Resolved, RuleError, RuleResult, Seat, rule_error as err,
};
use scenarios::{Scenario, pick_index};
use serde::{Deserialize, Serialize};

/// T3.1: 1 lumber and 1 wool.
pub const SHIP_COST: Counts = Counts::of([1, 0, 1, 0, 0]);
/// T1.2
pub const SHIPS: u8 = 15;

/// Tidewild's part of the state.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tidewild {
    pub scenario: Scenario,
    /// Per side, whose ship is there (T3).
    pub ships: Vec<Option<Seat>>,
    /// T1.3: the corsair's hex.
    pub corsair: u8,
    /// Sides of the ships built this turn (T3.6).
    pub fresh: Vec<u8>,
    /// A ship has moved this turn (T3.6).
    pub moved: bool,
    /// Per seat, the corners of their opening settlements (T2.3).
    pub home: Vec<Vec<u8>>,
    /// Per seat, the settlements that scored landfall (T6.1).
    pub landfall: Vec<Vec<u8>>,
    /// T8: what the mist still hides, and its tokens, in no order (drawn at random).
    pub mist: Vec<Terrain>,
    pub mist_tokens: Vec<u8>,
    /// T14–T17: the goal scenario's state.
    pub goal: Option<goals::GoalState>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum TidePhase {
    /// T4.2, T8.2: `owed[s]` resources of their choice each seat takes; then `then`.
    Pick { owed: Vec<u8>, then: Box<Phase> },
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum TidePending {
    /// T8.1: mist `hex` is being revealed for `seat`, who built beside it.
    Reveal { hex: u8, seat: Seat },
}

/// T2–T8: what players do in Tidewild. Wrapped as `Action::Tide { act }`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum TideAction {
    /// T3.1 (free while placing free routes, T3.7: `pay` empty).
    Ship { side: u8, pay: Vec<CardRef> },
    /// T2.2: an opening settlement with a ship.
    Settle { corner: u8, side: u8 },
    /// T3.6
    Move { from: u8, to: u8 },
    /// T5.1, T5.2
    Corsair { hex: u8, victim: Option<Seat> },
    /// T4.1, T8.2: the resources chosen.
    Pick { goods: Vec<u8> },
    /// T16: the next stage of the works.
    Work { pay: Vec<CardRef> },
    /// T17
    Raid { hex: u8, pay: Vec<CardRef> },
}

/// What happened, for the log. Wrapped as `Event::Tide { event }`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum TideEvent {
    Ship {
        seat: Seat,
        at: u8,
    },
    Moved {
        seat: Seat,
        from: u8,
        to: u8,
    },
    Corsair {
        seat: Seat,
        hex: u8,
    },
    Picked {
        seat: Seat,
        took: Counts,
    },
    Revealed {
        seat: Seat,
        hex: u8,
        terrain: Terrain,
        token: Option<u8>,
    },
    Landfall {
        seat: Seat,
        at: u8,
        points: u8,
    },
    /// T14
    Cloth {
        seat: Seat,
        hex: u8,
        n: u8,
    },
    /// T15
    Rescued {
        seat: Seat,
        hex: u8,
    },
    /// T16
    Stage {
        seat: Seat,
        stage: u8,
    },
    /// T17: `left` walls stand.
    Raided {
        seat: Seat,
        hex: u8,
        left: u8,
    },
}

impl Tidewild {
    pub fn ships_of(&self, seat: Seat) -> u8 {
        self.ships.iter().filter(|s| **s == Some(seat)).count() as u8
    }
}

impl Emberholm {
    /// Tidewild's state, if the game plays it.
    pub fn tidewild(&self) -> Option<&Tidewild> {
        self.tide.as_deref()
    }

    fn t(&self) -> RuleResult<&Tidewild> {
        self.tide.as_deref().ok_or_else(|| err("not_in_game", "not in this game"))
    }

    pub(crate) fn t_mut(&mut self) -> RuleResult<&mut Tidewild> {
        self.tide.as_deref_mut().ok_or_else(|| err("not_in_game", "not in this game"))
    }

    pub(crate) fn tide_log(&mut self, e: TideEvent) {
        self.log(Event::Tide { event: e });
    }

    fn land_at(&self, h: u8) -> bool {
        self.terrain.get(h as usize).is_some_and(|t| t.is_land())
    }

    /// T3.2: a side a ship may sail: between two hexes, one of them sea.
    pub fn sea_side(&self, side: u8) -> bool {
        let s = &self.map().sides[side as usize];
        s.hexes.len() == 2 && s.hexes.iter().any(|&h| self.terrain[h as usize] == Terrain::Sea)
    }

    /// T3.2: a road needs land beside it.
    pub(crate) fn land_side(&self, side: u8) -> bool {
        self.map().sides[side as usize].hexes.iter().any(|&h| self.land_at(h))
    }

    /// T3.5
    /// T3.2, T3.5: the free ship placed with an opening settlement at `corner` may go on `side`.
    pub fn opening_ship(&self, corner: u8, side: u8) -> bool {
        self.map().corners[corner as usize].sides.contains(&side)
            && self.ship_at(side).is_none()
            && self.sea_side(side)
            && !self.corsair_side(side)
    }

    /// T3.5: `side` is one of the corsair's hex's.
    pub(crate) fn corsair_side(&self, side: u8) -> bool {
        self.tide
            .as_deref()
            .is_some_and(|t| self.map().hexes[t.corsair as usize].sides.contains(&side))
    }

    fn ship_at(&self, side: u8) -> Option<Seat> {
        self.tide.as_deref().and_then(|t| t.ships.get(side as usize).copied().flatten())
    }

    /// T3.2–T3.5: `seat` may put a ship on `side` (as if `without` weren't there: a ship being
    /// moved, T3.6).
    pub fn can_ship(&self, seat: Seat, side: u8, without: Option<u8>) -> bool {
        let Some(t) = self.tide.as_deref() else { return false };
        let m = self.map();
        if side as usize >= m.sides.len()
            || self.ship_at(side).is_some()
            || self.roads[side as usize].is_some()
            || !self.sea_side(side)
            || self.corsair_side(side)
            || t.ships_of(seat) - u8::from(without.is_some()) >= SHIPS
        {
            return false;
        }
        let s = &m.sides[side as usize];
        [s.a, s.b].iter().any(|&c| match self.buildings[c as usize] {
            Some(b) => b.owner == seat,
            None if self.blocks(c, seat) => false,
            None => m.corners[c as usize]
                .sides
                .iter()
                .any(|&o| o != side && Some(o) != without && self.ship_at(o) == Some(seat)),
        })
    }

    /// T3.2–T3.5: every side `seat` could put a ship on now, ignoring the cost.
    pub fn legal_ship_sides(&self, seat: Seat) -> Vec<u8> {
        (0..self.map().sides.len() as u8).filter(|&s| self.can_ship(seat, s, None)).collect()
    }

    /// T3.6: `seat`'s ship on `side` is the loose end of a line and may move this turn.
    pub fn movable(&self, seat: Seat, side: u8) -> bool {
        let Some(t) = self.tide.as_deref() else { return false };
        if self.ship_at(side) != Some(seat) || t.fresh.contains(&side) || self.corsair_side(side) {
            return false;
        }
        let m = self.map();
        let s = &m.sides[side as usize];
        // T3.6: no other piece of the owner's at that end (a building, route or guard).
        let loose = |c: u8| {
            !self.buildings[c as usize].is_some_and(|b| b.owner == seat)
                && !self.holds(c, seat)
                && !m.corners[c as usize]
                    .sides
                    .iter()
                    .any(|&o| o != side && self.route_of(o) == Some(seat))
        };
        loose(s.a) || loose(s.b)
    }

    /// T3.6: every move `seat` may make now, as `(from, to)`.
    pub fn ship_moves(&self, seat: Seat) -> Vec<(u8, u8)> {
        let Some(t) = self.tide.as_deref() else { return vec![] };
        if t.moved || self.phase != Phase::Main || self.current != seat {
            return vec![];
        }
        let sides = self.map().sides.len() as u8;
        let mut out = Vec::new();
        for from in (0..sides).filter(|&s| self.movable(seat, s)) {
            for to in (0..sides).filter(|&s| s != from && self.can_ship(seat, s, Some(from))) {
                out.push((from, to));
            }
        }
        out
    }

    /// T5.1–T5.3: the corsair may move to `hex` and rob `victim`.
    pub(crate) fn check_corsair(
        &self,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
    ) -> RuleResult<()> {
        let t = self.t()?;
        let sea = self.terrain.get(hex as usize) == Some(&Terrain::Sea);
        if !sea || hex == t.corsair {
            return Err(err("bad_hex", "the corsair must move to another sea hex"));
        }
        let can = self.ship_victims(seat, hex);
        match victim {
            Some(v) if can.contains(&v) => Ok(()),
            None if can.is_empty() => Ok(()),
            _ => Err(err("bad_victim", "choose an opponent with a ship there")),
        }
    }

    /// T5.2: the corsair moves to `hex` and robs `victim`; then `resume`.
    pub(crate) fn move_corsair(
        &mut self,
        seat: Seat,
        hex: u8,
        victim: Option<Seat>,
        resume: Resume,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        self.t_mut()?.corsair = hex;
        self.tide_log(TideEvent::Corsair { seat, hex });
        let victims: Vec<Seat> = victim.into_iter().collect();
        self.steal_each(seat, &victims, resume, ctx)
    }

    /// T5.2: every `(hex, victim)` the corsair may move to and rob, for `seat`.
    pub fn corsair_moves(&self, seat: Seat) -> Vec<(u8, Option<Seat>)> {
        let Some(t) = self.tide.as_deref() else { return vec![] };
        let mut out = Vec::new();
        for hex in 0..self.map().hexes.len() as u8 {
            if self.terrain[hex as usize] != Terrain::Sea || hex == t.corsair {
                continue;
            }
            let vs = self.ship_victims(seat, hex);
            if vs.is_empty() {
                out.push((hex, None));
            }
            out.extend(vs.into_iter().map(|v| (hex, Some(v))));
        }
        out
    }

    /// T5.2: opponents with a ship on a side of sea hex `hex`.
    pub fn ship_victims(&self, seat: Seat, hex: u8) -> Vec<Seat> {
        let mut v: Vec<Seat> = self.map().hexes[hex as usize]
            .sides
            .iter()
            .filter_map(|&s| self.ship_at(s))
            .filter(|&o| o != seat)
            .collect();
        v.sort_unstable();
        v.dedup();
        v
    }

    /// T2.1: the island holding `corner` (named by its lowest hex), if it touches land.
    pub fn island_of(&self, corner: u8) -> Option<u8> {
        let m = self.map();
        let counts = |h: u8| {
            let t = self.terrain[h as usize];
            t.is_land() && t != Terrain::Desert
        };
        let start = *m.corners[corner as usize].hexes.iter().find(|&&h| counts(h))?;
        let mut seen = vec![false; m.hexes.len()];
        let mut stack = vec![start];
        seen[start as usize] = true;
        let mut low = start;
        while let Some(h) = stack.pop() {
            low = low.min(h);
            for &nb in &m.hexes[h as usize].neighbours {
                if !seen[nb as usize] && counts(nb) {
                    seen[nb as usize] = true;
                    stack.push(nb);
                }
            }
        }
        Some(low)
    }

    /// T6.1: landfall points `seat` has.
    pub fn landfall_points(&self, seat: Seat) -> u8 {
        self.tide
            .as_deref()
            .map_or(0, |t| t.landfall[seat as usize].len() as u8 * t.scenario.rules().landfall)
    }

    fn place_ship(&mut self, seat: Seat, side: u8) -> RuleResult<()> {
        let t = self.t_mut()?;
        t.ships[side as usize] = Some(seat);
        t.fresh.push(side);
        self.tide_log(TideEvent::Ship { seat, at: side });
        self.update_longest();
        self.rescue(seat, side);
        Ok(())
    }

    /// T6.1 (and T2.3 in the opening): a settlement went down.
    pub(crate) fn tide_settlement(&mut self, seat: Seat, corner: u8) {
        if matches!(self.phase, Phase::Opening { .. }) {
            if let Some(t) = self.tide.as_deref_mut() {
                t.home[seat as usize].push(corner);
            }
            return;
        }
        let (Some(island), Some(t)) = (self.island_of(corner), self.tide.as_deref()) else {
            return;
        };
        let known = |cs: &[u8]| cs.iter().any(|&c| self.island_of(c) == Some(island));
        if known(&t.home[seat as usize]) || known(&t.landfall[seat as usize]) {
            return;
        }
        let points = t.scenario.rules().landfall;
        if let Some(t) = self.tide.as_deref_mut() {
            t.landfall[seat as usize].push(corner);
        }
        self.tide_log(TideEvent::Landfall { seat, at: corner, points });
    }

    /// T4.1: what the veins owe after a roll of `roll`; if anything, the game waits on the
    /// owners' picks and then goes to `then`.
    pub(crate) fn vein_picks(&mut self, roll: u8, then: &Phase) -> bool {
        let m = self.map();
        let mut owed = vec![0u8; self.seats as usize];
        for h in 0..m.hexes.len() {
            if self.terrain[h] != Terrain::Vein
                || self.tokens[h] != Some(roll)
                || h == self.robber as usize
            {
                continue;
            }
            for &c in &m.hexes[h].corners {
                if let Some(b) = self.buildings[c as usize] {
                    owed[b.owner as usize] += if b.city { 2 } else { 1 };
                }
            }
        }
        self.ask_picks(owed, then)
    }

    /// Waits on `owed` picks (if any, and the bank has something), then `then`.
    pub(crate) fn ask_picks(&mut self, owed: Vec<u8>, then: &Phase) -> bool {
        let bank: usize = (0..RESOURCES as u8).map(|r| self.bank(r)).sum();
        if bank == 0 || owed.iter().all(|&o| o == 0) {
            return false;
        }
        // Picks asked for while picks are already owed (a vein found mid-pick) join them,
        // rather than nesting one pick phase inside another.
        if let Phase::Tide(TidePhase::Pick { owed: now, .. }) = &mut self.phase {
            for (n, o) in now.iter_mut().zip(&owed) {
                *n += o;
            }
            return true;
        }
        self.phase = Phase::Tide(TidePhase::Pick { owed, then: Box::new(then.clone()) });
        true
    }

    /// T8.1: the first mist hex a route now reaches (at any of its corners), revealed for `seat`.
    pub(crate) fn reveal_next(&mut self, seat: Seat, ctx: &mut Ctx) {
        let Some(t) = self.tide.as_deref() else { return };
        if t.mist.is_empty() {
            return;
        }
        let m = self.map();
        let touched = (0..m.hexes.len()).find(|&h| {
            self.terrain[h] == Terrain::Mist
                && m.hexes[h].corners.iter().any(|&c| {
                    m.corners[c as usize].sides.iter().any(|&s| self.route_of(s).is_some())
                })
        });
        if let Some(h) = touched {
            ctx.random(LAYOUT_BOUND, 2);
            self.pending = Some(Pending::Tide(TidePending::Reveal { hex: h as u8, seat }));
        }
    }

    // ---- checks, actions and resolutions ----------------------------------------------

    pub(crate) fn tide_check(
        &self,
        seat: Seat,
        act: &TideAction,
        pk: &PublicKnowledge,
    ) -> RuleResult<Vec<CardRef>> {
        let t = self.t()?;
        let on_turn = seat == self.current;
        match (&self.phase, act) {
            (Phase::Opening { step }, TideAction::Settle { corner, side }) => {
                if seat != self.opening_seat(*step) {
                    return Err(err("not_your_turn", "it isn't your turn"));
                }
                if !self.can_settlement(seat, *corner) {
                    return Err(err("bad_corner", "a settlement can't go there (R6.3, T2.2)"));
                }
                if !self.opening_ship(*corner, *side) {
                    return Err(err("bad_side", "the ship must touch the new settlement (T3.2)"));
                }
                Ok(vec![])
            }
            (Phase::Roads { .. }, TideAction::Ship { side, pay }) => {
                if !pay.is_empty() {
                    return Err(err("free", "these routes are free"));
                }
                if !self.can_ship(seat, *side, None) {
                    return Err(err("bad_side", "a ship can't go there (T3.2)"));
                }
                Ok(vec![])
            }
            (Phase::Main, TideAction::Ship { side, pay }) if on_turn => {
                if !self.can_ship(seat, *side, None) {
                    return Err(err("bad_side", "a ship can't go there (T3.2)"));
                }
                self.paying(Zone::Hand(seat), pay, &SHIP_COST, pk)
            }
            (Phase::Main, TideAction::Move { from, to }) if on_turn => {
                if t.moved {
                    return Err(err("moved", "one ship moves a turn (T3.6)"));
                }
                if !self.movable(seat, *from) {
                    return Err(err("not_movable", "only the open end of a line moves (T3.6)"));
                }
                if *to == *from || !self.can_ship(seat, *to, Some(*from)) {
                    return Err(err("bad_side", "a ship can't go there (T3.2)"));
                }
                Ok(vec![])
            }
            (Phase::Robber { .. }, TideAction::Corsair { hex, victim }) => {
                self.check_corsair(seat, *hex, *victim).map(|_| vec![])
            }
            (Phase::Main, TideAction::Work { .. } | TideAction::Raid { .. }) if on_turn => {
                self.goal_check(seat, act, pk)
            }
            (Phase::Tide(TidePhase::Pick { owed, .. }), TideAction::Pick { goods }) => {
                let want = (owed[seat as usize] as usize)
                    .min((0..RESOURCES as u8).map(|r| self.bank(r)).sum());
                if want == 0 || goods.len() != want {
                    return Err(err("pick_count", "pick what you're owed"));
                }
                let mut c = Counts::ZERO;
                for &g in goods {
                    if g as usize >= RESOURCES {
                        return Err(err("bad_resource", "pick resources"));
                    }
                    c[g as usize] += 1;
                }
                if (0..RESOURCES).any(|r| c[r] as usize > self.bank(r as u8)) {
                    return Err(err("bank_empty", "the bank doesn't have those"));
                }
                Ok(vec![])
            }
            _ => Err(RuleError::wrong_phase()),
        }
    }

    pub(crate) fn tide_apply(
        &mut self,
        seat: Seat,
        act: &TideAction,
        pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match (self.phase.clone(), act) {
            (Phase::Opening { step }, TideAction::Settle { corner, side }) => {
                self.place_opening(seat, *corner, step);
                self.place_ship(seat, *side)?;
                self.settled(seat, *corner, step)?;
            }
            (Phase::Roads { left, resume }, TideAction::Ship { side, .. }) => {
                self.place_ship(seat, *side)?;
                self.free_route_placed(seat, left, resume);
            }
            (Phase::Main, TideAction::Ship { side, pay }) => {
                self.pay(seat, pay, &SHIP_COST, pk)?;
                self.place_ship(seat, *side)?;
            }
            (Phase::Main, TideAction::Move { from, to }) => {
                let t = self.t_mut()?;
                t.ships[*from as usize] = None;
                t.ships[*to as usize] = Some(seat);
                t.moved = true;
                self.tide_log(TideEvent::Moved { seat, from: *from, to: *to });
                self.update_longest();
                self.rescue(seat, *to);
            }
            (Phase::Main, TideAction::Work { .. } | TideAction::Raid { .. }) => {
                self.goal_apply(seat, act, pk)?;
            }
            (Phase::Robber { resume }, TideAction::Corsair { hex, victim }) => {
                self.move_corsair(seat, *hex, *victim, resume, ctx)?;
            }
            (Phase::Tide(TidePhase::Pick { mut owed, then }), TideAction::Pick { goods }) => {
                let mut took = Counts::ZERO;
                for &g in goods {
                    self.draw_bank(seat, g, 1)?;
                    took[g as usize] += 1;
                }
                self.tide_log(TideEvent::Picked { seat, took });
                owed[seat as usize] = 0;
                self.phase = if owed.iter().all(|&o| o == 0) {
                    *then
                } else {
                    Phase::Tide(TidePhase::Pick { owed, then })
                };
            }
            _ => return Err(RuleError::wrong_phase()),
        }
        Ok(())
    }

    pub(crate) fn tide_resolve(
        &mut self,
        p: TidePending,
        results: &[Resolved],
        _pk: &PublicKnowledge,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match p {
            TidePending::Reveal { hex, seat } => {
                let Some(Resolved::Random { values }) = results.first() else {
                    return Err(err("bad_resolution", "expected the mist draw"));
                };
                let t = self.t_mut()?;
                let terrain = t.mist.remove(pick_index(values[0], t.mist.len()));
                let token = match terrain.numbered() && !t.mist_tokens.is_empty() {
                    true => Some(t.mist_tokens.remove(pick_index(values[1], t.mist_tokens.len()))),
                    false => None,
                };
                self.terrain[hex as usize] = terrain;
                self.tokens[hex as usize] = token;
                self.tide_log(TideEvent::Revealed { seat, hex, terrain, token });
                // T8.2: the explorer's find.
                if let Some(r) = terrain.yields() {
                    let got = self.draw_bank(seat, r, 1)?;
                    if got > 0 {
                        self.tide_log(TideEvent::Picked { seat, took: Counts::one(r, 1) });
                    }
                } else if terrain == Terrain::Vein {
                    let mut owed = vec![0; self.seats as usize];
                    owed[seat as usize] = 1;
                    let then = self.phase.clone();
                    self.ask_picks(owed, &then);
                }
                // A revealed land hex can join islands; the longest route only sees routes.
                self.reveal_next(seat, ctx);
            }
        }
        Ok(())
    }

    // ---- views ----------------------------------------------------------------------

    pub(crate) fn tide_public(&self) -> Option<TideView> {
        let t = self.tide.as_deref()?;
        Some(TideView {
            scenario: t.scenario,
            map: t.scenario.map_name(self.ed()),
            ships: t.ships.clone(),
            corsair: t.corsair,
            moved: t.moved,
            fresh: t.fresh.clone(),
            landfall: (0..self.seats).map(|s| self.landfall_points(s)).collect(),
            ships_left: (0..self.seats).map(|s| SHIPS - t.ships_of(s)).collect(),
            mist: t.mist.len() as u8,
            win_points: self.rules().win_points,
            pick: match &self.phase {
                Phase::Tide(TidePhase::Pick { owed, .. }) => Some(owed.clone()),
                _ => None,
            },
            goal: t.goal.clone(),
        })
    }

    pub(crate) fn tide_private(&self, seat: Seat) -> Option<TidePrivate> {
        self.tide.as_deref()?;
        let main = self.phase == Phase::Main && self.current == seat && self.pending.is_none();
        let free = matches!(self.phase, Phase::Roads { .. }) && self.current == seat;
        Some(TidePrivate {
            ship_sides: if main || free { self.legal_ship_sides(seat) } else { vec![] },
            moves: if main { self.ship_moves(seat) } else { vec![] },
            work: main && self.can_work(seat),
            raids: if main { self.raids(seat) } else { vec![] },
        })
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TideView {
    pub scenario: Scenario,
    /// The board's name (`maps/<map>.json` on the web).
    pub map: String,
    pub ships: Vec<Option<Seat>>,
    pub corsair: u8,
    pub moved: bool,
    pub fresh: Vec<u8>,
    /// T6.1: landfall points per seat.
    pub landfall: Vec<u8>,
    pub ships_left: Vec<u8>,
    /// T8: hexes still under mist.
    pub mist: u8,
    pub win_points: u8,
    /// T4.2: picks still owed, per seat.
    pub pick: Option<Vec<u8>>,
    /// T14–T17
    pub goal: Option<goals::GoalState>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TidePrivate {
    /// Where you may put a ship now, ignoring cost.
    pub ship_sides: Vec<u8>,
    /// T3.6: `(from, to)`.
    pub moves: Vec<(u8, u8)>,
    /// T16: a stage may be built now (cost aside).
    pub work: bool,
    /// T17: keeps that may be raided now (cost aside).
    pub raids: Vec<u8>,
}
