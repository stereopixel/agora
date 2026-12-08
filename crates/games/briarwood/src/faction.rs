//! What each faction is to the engine: one [`FactionRules`] value per faction, found with
//! [`rules`]. Setup, Dawn, Dusk, the turn's actions, the bots' candidate actions and a few sums
//! ask the registry instead of matching on [`Faction`], so a new faction is one impl here, its own
//! module and a line in [`rules`] (docs/architecture/adding-a-game.md, docs/expansions.md).

use crate::flow;
use crate::{Action, Briarwood, Faces, Faction, Played, Stage};
use agora_core::{Ctx, RuleError, RuleResult, Seat, SeatKnowledge};

/// What a faction's Dusk does before its draw (R2.1: the step each faction opens with).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DuskOpen {
    /// Nothing waits: go on to drawing.
    Continue,
    /// The seat has something to do first (Next ends the wait).
    Wait,
    /// The faction did something; look at the turn again.
    Progress,
}

pub trait FactionRules: Sync {
    /// R5.2.
    fn reach(&self, f: Faction) -> u8;
    /// Warriors in the faction's supply (0 when it has none to place).
    fn supply(&self, _g: &Briarwood) -> u8 {
        0
    }
    fn supply_mut<'a>(&self, _g: &'a mut Briarwood) -> Option<&'a mut u8> {
        None
    }
    /// Starts the faction's setup (R5.1.7): its state, then its phase.
    fn enter_setup(&self, g: &mut Briarwood, f: Faction);
    fn setup_act(
        &self,
        _g: &mut Briarwood,
        _seat: Seat,
        _f: Faction,
        _a: &Action,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        Err(RuleError::wrong_phase())
    }
    /// The setup actions a bot tries.
    fn setup_candidates(&self, _g: &Briarwood, _v: &mut Vec<Action>) {}
    /// A step of Dawn; true when the turn moved on (R2.1).
    fn dawn(&self, g: &mut Briarwood, seat: Seat, step: u8, ctx: &mut Ctx) -> bool;
    /// The first step of Dusk, before the draw.
    fn dusk_open(&self, _g: &mut Briarwood, _f: Faction) -> DuskOpen {
        DuskOpen::Continue
    }
    /// Cards drawn in Dusk beyond the first; `None` when the faction draws none.
    fn dusk_bonus(&self, g: &Briarwood, f: Faction) -> Option<u8>;
    /// Next ends the first step of Dusk (a faction that waits there).
    fn waits_in_dusk(&self) -> bool {
        false
    }
    /// The faction crafts in the first step of Dusk, not in Day.
    fn crafts_in_dusk(&self) -> bool {
        false
    }
    #[allow(clippy::too_many_arguments)]
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()>;
    /// The actions a bot tries on its turn, besides the shared ones.
    fn candidates(
        &self,
        _g: &Briarwood,
        _sk: &SeatKnowledge,
        _stage: Stage,
        _mine: &[Played],
        _v: &mut Vec<Action>,
    ) {
    }
    /// `Next` in Daylight is the faction's own step; true when it took it.
    fn day_next(&self, _g: &mut Briarwood) -> bool {
        false
    }
    /// R6.2.1, R7.2.1: the crafting pieces in glade `x`.
    fn crafting_pieces(&self, _g: &Briarwood, _x: u8) -> u8 {
        0
    }
}

struct MarquiseRules;
struct EyrieRules;
struct AllianceRules;
struct VagabondRules;
struct CultRules;
struct CompanyRules;
struct DuchyRules;
struct CorvidRules;

/// The registry.
pub fn rules(f: Faction) -> &'static dyn FactionRules {
    match f {
        Faction::Marquise => &MarquiseRules,
        Faction::Eyrie => &EyrieRules,
        Faction::Alliance => &AllianceRules,
        Faction::Cult => &CultRules,
        Faction::Company => &CompanyRules,
        Faction::Duchy => &DuchyRules,
        Faction::Corvid => &CorvidRules,
        Faction::Vagabond | Faction::Vagabond2 => &VagabondRules,
    }
}

impl FactionRules for MarquiseRules {
    fn reach(&self, _f: Faction) -> u8 {
        10
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.marquise.as_ref().map_or(0, |s| s.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.marquise.as_mut().map(|s| &mut s.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_marquise(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        a: &Action,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::marquise::setup_act(g, seat, a)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::bot::marquise_setup(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, seat: Seat, step: u8, _ctx: &mut Ctx) -> bool {
        if g.is_mech(seat) { crate::mech::dawn(g) } else { crate::marquise::dawn(g, step) }
    }
    fn dusk_bonus(&self, g: &Briarwood, _f: Faction) -> Option<u8> {
        Some(crate::rules::draw_bonus(
            g.marquise.as_ref().map_or(0, |s| s.built[2]),
            &crate::LODGE_DRAWS,
        ))
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::marquise::day_act(g, seat, st, a, faces, ctx)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::marquise_turn(g, sk.seat, stage, mine, v);
    }
    fn crafting_pieces(&self, g: &Briarwood, x: u8) -> u8 {
        g.glades[x as usize].count(crate::Building::Workshop)
    }
}

impl FactionRules for EyrieRules {
    fn reach(&self, _f: Faction) -> u8 {
        7
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.eyrie.as_ref().map_or(0, |c| c.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.eyrie.as_mut().map(|c| &mut c.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_eyrie(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        a: &Action,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::eyrie::setup_act(g, seat, a)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::bot::eyrie_setup(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, step: u8, ctx: &mut Ctx) -> bool {
        crate::eyrie::dawn(g, step, ctx)
    }
    fn dusk_open(&self, g: &mut Briarwood, _f: Faction) -> DuskOpen {
        crate::eyrie::dusk_score(g);
        DuskOpen::Continue
    }
    fn dusk_bonus(&self, g: &Briarwood, _f: Faction) -> Option<u8> {
        Some(crate::rules::draw_bonus(
            g.eyrie.as_ref().map_or(0, |c| c.eyries),
            &crate::EYRIE_DRAWS,
        ))
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::eyrie::turn_act(g, seat, st, a, faces, ctx)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::eyrie_candidates(g, sk.seat, stage, mine, v);
    }
    fn crafting_pieces(&self, g: &Briarwood, x: u8) -> u8 {
        g.glades[x as usize].count(crate::Building::Eyrie)
    }
}

impl FactionRules for AllianceRules {
    fn reach(&self, _f: Faction) -> u8 {
        3
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.alliance.as_ref().map_or(0, |r| r.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.alliance.as_mut().map(|r| &mut r.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        // R8.3: nothing to choose (its supporters were dealt with the hands).
        flow::faction_done(g, f);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, step: u8, _ctx: &mut Ctx) -> bool {
        crate::alliance::dawn(g, step)
    }
    fn dusk_open(&self, g: &mut Briarwood, _f: Faction) -> DuskOpen {
        // R8.6.1: night raids wait on the Alliance.
        if crate::alliance::raids_left(g) > 0 { DuskOpen::Wait } else { DuskOpen::Continue }
    }
    fn dusk_bonus(&self, g: &Briarwood, _f: Faction) -> Option<u8> {
        Some(g.dens()) // R8.3.2: each den out adds one
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::alliance::turn_act(g, seat, st, a, faces)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::alliance_candidates(g, sk, stage, mine, v);
    }
    fn crafting_pieces(&self, g: &Briarwood, x: u8) -> u8 {
        g.glades[x as usize].tokens.iter().filter(|&&t| t == crate::woods::Token::Unrest).count()
            as u8
    }
}

impl FactionRules for VagabondRules {
    fn reach(&self, f: Faction) -> u8 {
        // R5.2: the first Vagabond reaches 5; RV9.7: the second only 2.
        if f == Faction::Vagabond2 { 2 } else { 5 }
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_vagabond(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        _seat: Seat,
        f: Faction,
        a: &Action,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        g.vcx = f;
        crate::vagabond::setup_act(g, a, ctx)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::bot::vagabond_setup(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, step: u8, _ctx: &mut Ctx) -> bool {
        crate::vagabond::dawn(g, step)
    }
    fn dusk_open(&self, g: &mut Briarwood, _f: Faction) -> DuskOpen {
        crate::vagabond::rest(g); // R9.6.1
        DuskOpen::Continue
    }
    fn dusk_bonus(&self, g: &Briarwood, f: Faction) -> Option<u8> {
        Some(g.vag(f).map_or(0, |w| w.track(crate::cards::Item::Coins) as u8))
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        flow::vagabond_turn_act(g, seat, st, a, faces, ctx)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::vagabond_candidates(g, sk.seat, stage, mine, v);
    }
}

impl FactionRules for CultRules {
    fn reach(&self, _f: Faction) -> u8 {
        2
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.cult.as_ref().map_or(0, |c| c.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.cult.as_mut().map(|c| &mut c.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_cult(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        a: &Action,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::cult::setup_act(g, seat, a)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::bot::cult_setup(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, step: u8, _ctx: &mut Ctx) -> bool {
        crate::cult::dawn(g, step)
    }
    fn dusk_open(&self, g: &mut Briarwood, _f: Faction) -> DuskOpen {
        // RV10.6.1: revealed cards return; then the Cult may craft.
        if crate::cult::dusk(g) { DuskOpen::Progress } else { DuskOpen::Wait }
    }
    fn dusk_bonus(&self, g: &Briarwood, _f: Faction) -> Option<u8> {
        Some(crate::cult::dusk_draw(g) - 1)
    }
    fn waits_in_dusk(&self) -> bool {
        true
    }
    fn crafts_in_dusk(&self) -> bool {
        true
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        match st {
            Stage::Dawn { step: 1 } => crate::cult::dawn_act(g, seat, a),
            Stage::Day => crate::cult::day_act(g, seat, a, faces),
            _ => Err(RuleError::wrong_phase()),
        }
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::cult_candidates(g, sk.seat, stage, mine, v);
    }
    fn crafting_pieces(&self, g: &Briarwood, x: u8) -> u8 {
        crate::cult::crafting_gardens(g, x)
    }
}

impl FactionRules for CompanyRules {
    fn reach(&self, _f: Faction) -> u8 {
        5
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.company.as_ref().map_or(0, |c| c.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.company.as_mut().map(|c| &mut c.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_company(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        a: &Action,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::company::setup_act(g, seat, a)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::bot::company_setup(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, step: u8, _ctx: &mut Ctx) -> bool {
        crate::company::dawn(g, step)
    }
    fn dusk_open(&self, _g: &mut Briarwood, _f: Faction) -> DuskOpen {
        // RV11.6.2: the Company may set its prices first.
        DuskOpen::Wait
    }
    fn dusk_bonus(&self, _g: &Briarwood, _f: Faction) -> Option<u8> {
        None // RV11.6: the Company draws nothing at Dusk
    }
    fn waits_in_dusk(&self) -> bool {
        true
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::company::turn_act(g, seat, st, a, faces, ctx)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        _mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::company_candidates(g, sk.seat, stage, v);
    }
}

impl FactionRules for DuchyRules {
    fn reach(&self, _f: Faction) -> u8 {
        8
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.duchy.as_ref().map_or(0, |d| d.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.duchy.as_mut().map(|d| &mut d.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_duchy(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        a: &Action,
        _ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::duchy::setup_act(g, seat, a)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::duchy::setup_candidates(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, _step: u8, _ctx: &mut Ctx) -> bool {
        crate::duchy::dawn(g)
    }
    fn dusk_open(&self, g: &mut Briarwood, _f: Faction) -> DuskOpen {
        if crate::duchy::dusk(g) { DuskOpen::Progress } else { DuskOpen::Wait }
    }
    fn dusk_bonus(&self, g: &Briarwood, _f: Faction) -> Option<u8> {
        Some(crate::duchy::dusk_draw(g))
    }
    fn waits_in_dusk(&self) -> bool {
        true
    }
    fn crafts_in_dusk(&self) -> bool {
        true
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::duchy::day_act(g, seat, st, a, faces, ctx)
    }
    fn day_next(&self, g: &mut Briarwood) -> bool {
        crate::duchy::day_next(g)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::duchy_candidates(g, sk.seat, stage, mine, v);
    }
    fn crafting_pieces(&self, g: &Briarwood, x: u8) -> u8 {
        crate::duchy::crafting_pieces(g, x)
    }
}

impl FactionRules for CorvidRules {
    fn reach(&self, _f: Faction) -> u8 {
        3
    }
    fn supply(&self, g: &Briarwood) -> u8 {
        g.corvid.as_ref().map_or(0, |c| c.warriors)
    }
    fn supply_mut<'a>(&self, g: &'a mut Briarwood) -> Option<&'a mut u8> {
        g.corvid.as_mut().map(|c| &mut c.warriors)
    }
    fn enter_setup(&self, g: &mut Briarwood, f: Faction) {
        flow::enter_corvid(g, f);
    }
    fn setup_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        a: &Action,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::corvid::setup_act(g, seat, a, ctx)
    }
    fn setup_candidates(&self, g: &Briarwood, v: &mut Vec<Action>) {
        crate::corvid::setup_candidates(g, v);
    }
    fn dawn(&self, g: &mut Briarwood, _seat: Seat, step: u8, _ctx: &mut Ctx) -> bool {
        crate::corvid::dawn(g, step)
    }
    fn dusk_bonus(&self, g: &Briarwood, _f: Faction) -> Option<u8> {
        crate::corvid::dusk_bonus(g)
    }
    fn waits_in_dusk(&self) -> bool {
        true
    }
    fn dusk_open(&self, _g: &mut Briarwood, _f: Faction) -> DuskOpen {
        DuskOpen::Wait
    }
    fn turn_act(
        &self,
        g: &mut Briarwood,
        seat: Seat,
        _f: Faction,
        st: Stage,
        a: &Action,
        faces: Faces,
        ctx: &mut Ctx,
    ) -> RuleResult<()> {
        crate::corvid::turn_act(g, seat, st, a, faces, ctx)
    }
    fn candidates(
        &self,
        g: &Briarwood,
        sk: &SeatKnowledge,
        stage: Stage,
        mine: &[Played],
        v: &mut Vec<Action>,
    ) {
        crate::bot::corvid_candidates(g, sk, stage, mine, v);
    }
    fn crafting_pieces(&self, g: &Briarwood, x: u8) -> u8 {
        crate::corvid::crafting_pieces(g, x)
    }
}
