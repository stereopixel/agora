//! The Corvid Conspiracy (UW11, Underworld Expansion).
//!
//! A plot token is a card slot (`PLOT_BASE` + its type) dealt to the Corvid seat alone. Where it
//! lies is public (`Zone::Plot(glade)` and a `Token::Plot`); what it is stays hidden until it is
//! flipped, removed, or guessed (`Request::Match`).

use crate::cards::{GLADE_SUITS, Suit};
use crate::flow::{faction_done, move_warriors};
use crate::{Action, Briarwood, Event, Faces, Faction, Pending, Played, Stage, Token, Zone, err};
use agora_core::{CardId, CardRef, Ctx, Resolved, RuleError, RuleResult, Seat};
use serde::{Deserialize, Serialize};

fn wrong() -> RuleError {
    RuleError::wrong_phase()
}

/// First plot face: bomb, snare, extortion, raid.
pub const PLOT_BASE: u16 = 128;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Plot {
    Bomb,
    Snare,
    Extortion,
    Raid,
}

pub const PLOTS: [Plot; 4] = [Plot::Bomb, Plot::Snare, Plot::Extortion, Plot::Raid];

impl Plot {
    pub fn face(self) -> u16 {
        PLOT_BASE + PLOTS.iter().position(|&p| p == self).unwrap_or(0) as u16
    }

    pub fn of(face: u16) -> Option<Plot> {
        PLOTS.iter().copied().find(|p| p.face() == face)
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Corvid {
    pub warriors: u8,
    /// Plots placed this turn (UW11.5.2).
    pub placed: u8,
    /// Recruited this turn (UW11.4.3).
    pub mustered: bool,
    /// Took an action instead of drawing (UW11.6.1).
    pub exerted: bool,
    /// Plots removed from the map, to be shown and sent home.
    pub dead: Vec<(CardRef, u8)>,
    /// Plots sent home that nobody should be able to tell apart any more.
    pub reshuffle: bool,
    /// Enemies whose random card an extortion takes.
    pub extort: Vec<Seat>,
}

impl Corvid {
    pub fn new() -> Self {
        Self {
            warriors: 15,
            placed: 0,
            mustered: false,
            exerted: false,
            dead: vec![],
            reshuffle: false,
            extort: vec![],
        }
    }
}

impl Default for Corvid {
    fn default() -> Self {
        Self::new()
    }
}

impl Briarwood {
    /// The plot in glade `x` and whether it is face up.
    pub fn plot_at(&self, x: u8) -> Option<(Plot, bool)> {
        let slot = *self.zones.cards(Zone::Plot(x)).first()?;
        match self.face(slot).and_then(|f| Plot::of(f.0)) {
            Some(p) => Some((p, true)),
            // Face down: only the Corvids know which; the type here is a placeholder.
            None => Some((Plot::Bomb, false)),
        }
    }

    pub fn plots_up(&self, p: Plot) -> u8 {
        (0..self.glades.len() as u8).filter(|&x| self.plot_at(x) == Some((p, true))).count() as u8
    }

    pub fn plots_face_up(&self) -> u8 {
        (0..self.glades.len() as u8).filter(|&x| self.plot_at(x).is_some_and(|(_, up)| up)).count()
            as u8
    }

    /// UW11.2.4: `seat` may guess the plot in `glade`.
    pub fn exposable(&self, seat: Seat, glade: u8) -> bool {
        let Some(f) = self.faction_of(seat) else { return false };
        f != Faction::Corvid
            && self.plot_at(glade).is_some_and(|(_, up)| !up)
            && self.has_pieces(glade, f)
    }
}

/// UW11.3: one warrior in a clearing of each suit.
pub(crate) fn setup_act(
    g: &mut Briarwood,
    seat: Seat,
    a: &Action,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let Action::PlaceCorvid { glades } = a else { return Err(wrong()) };
    let mut want = GLADE_SUITS.to_vec();
    for &x in glades {
        let gs = g.glades.get(x as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
        if Some(x) == g.burrow() {
            return Err(err("no_glade", "not the Burrow"));
        }
        let Some(i) = want.iter().position(|&s| s == gs.suit) else {
            return Err(err("scatter", "one warrior in a clearing of each suit"));
        };
        want.remove(i);
    }
    if !want.is_empty() {
        return Err(err("scatter", "one warrior in a clearing of each suit"));
    }
    for &x in glades {
        let n = g.place_warriors(Faction::Corvid, x, 1);
        g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: n });
    }
    // The Corvids know their own plots.
    let supply = g.zones.cards(Zone::PlotSupply).to_vec();
    ctx.reveal_to(seat, supply);
    g.pending = Some(Pending::Dealt);
    faction_done(g, Faction::Corvid);
    Ok(())
}

pub(crate) fn setup_candidates(g: &Briarwood, v: &mut Vec<Action>) {
    let pick = |s: Suit| {
        (0..g.board().glades.len() as u8).find(|&x| g.glades[x as usize].suit == s).unwrap_or(0)
    };
    v.push(Action::PlaceCorvid { glades: GLADE_SUITS.iter().map(|&s| pick(s)).collect() });
}

// ---- Birdsong ---------------------------------------------------------------------------------

/// Step 0 clears the turn's marks; the rest of Birdsong waits for the player.
pub(crate) fn dawn(g: &mut Briarwood, step: u8) -> bool {
    if step == 0 {
        if let Some(c) = g.corvid.as_mut() {
            c.placed = 0;
            c.mustered = false;
            c.exerted = false;
        }
        if let Some(t) = g.turn.as_mut() {
            t.stage = Stage::Dawn { step: 1 };
            t.crafting = true;
        }
        return true;
    }
    false
}

/// `Next` in Birdsong: craft, flip, recruit in order (UW11.4).
pub(crate) fn dawn_next(g: &mut Briarwood, step: u8) {
    if let Some(t) = g.turn.as_mut() {
        t.crafting = false;
        t.stage = if step >= 3 { Stage::DawnFree } else { Stage::Dawn { step: step + 1 } };
    }
}

/// UW11.2.1: plot tokens craft, face up or down.
pub fn crafting_pieces(g: &Briarwood, x: u8) -> u8 {
    u8::from(g.plot_at(x).is_some())
}

pub(crate) fn dawn_act(
    g: &mut Briarwood,
    seat: Seat,
    step: u8,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    match (step, a) {
        (2, Action::Flip { glade, plot }) => flip(g, seat, *glade, *plot, faces, ctx),
        (3, Action::Muster { card, suit }) => muster(g, seat, card, *suit, faces),
        _ => Err(wrong()),
    }
}

fn flip(
    g: &mut Briarwood,
    seat: Seat,
    glade: u8,
    slot: CardRef,
    faces: Faces,
    _ctx: &mut Ctx,
) -> RuleResult<()> {
    let face = faces(slot).ok_or_else(wrong)?;
    let plot = Plot::of(face.0).ok_or_else(wrong)?;
    if !g.zones.contains(Zone::Plot(glade), slot)
        || g.glades[glade as usize].warriors_of(Faction::Corvid) == 0
    {
        return Err(err("flip", "flip a plot in a clearing with your warriors"));
    }
    g.learn(slot, face.0);
    g.event(Event::Flipped { glade, plot });
    // One point for each face-up plot on the map, this one included.
    g.score(seat, i32::from(g.plots_face_up()));
    match plot {
        Plot::Bomb => {
            for f in crate::FACTIONS {
                if f == Faction::Corvid {
                    continue;
                }
                let gs = &g.glades[glade as usize];
                let (w, b, t) = (
                    gs.warriors_of(f),
                    gs.buildings
                        .iter()
                        .copied()
                        .filter(|b| b.owner() == Some(f))
                        .collect::<Vec<_>>(),
                    gs.tokens.iter().copied().filter(|t| t.owner() == f).collect::<Vec<_>>(),
                );
                if w + b.len() as u8 + t.len() as u8 > 0 {
                    g.remove(glade, f, w, &b, &t, Some(seat));
                }
            }
            // The bomb goes home too, without raiding.
            send_home(g, slot, glade);
        }
        Plot::Extortion => {
            let victims: Vec<Seat> = g
                .enemies(seat)
                .filter(|&s| g.faction_of(s).is_some_and(|f| g.has_pieces(glade, f)))
                .collect();
            if let Some(c) = g.corvid.as_mut() {
                c.extort.extend(victims);
            }
        }
        Plot::Snare | Plot::Raid => {}
    }
    Ok(())
}

/// A plot leaves the map without a raid: the supply is shuffled again before anyone looks.
fn send_home(g: &mut Briarwood, slot: CardRef, glade: u8) {
    g.take_token(glade, Token::Plot);
    let _ = g.zones.move_card(slot, Zone::Plot(glade), Zone::PlotSupply);
    if let Some(c) = g.corvid.as_mut() {
        c.reshuffle = true;
    }
}

fn muster(
    g: &mut Briarwood,
    seat: Seat,
    card: &Played,
    suit: Suit,
    faces: Faces,
) -> RuleResult<()> {
    let def = g.check_played(seat, card, faces)?;
    if g.corvid.as_ref().is_none_or(|c| c.mustered) {
        return Err(err("muster", "you recruit once a turn"));
    }
    let ok = if def.suit == Suit::Bird { GLADE_SUITS.contains(&suit) } else { suit == def.suit };
    if !ok {
        return Err(err("muster_suit", "recruit in the clearings of the card's suit"));
    }
    g.discard_card(Zone::Hand(seat), card.card, card.face)?;
    if let Some(c) = g.corvid.as_mut() {
        c.mustered = true;
    }
    for x in 0..g.board().glades.len() as u8 {
        if g.glades[x as usize].suit == suit {
            let n = g.place_warriors(Faction::Corvid, x, 1);
            g.event(Event::Placed { seat, glade: x, building: None, token: None, warriors: n });
        }
    }
    Ok(())
}

// ---- Daylight and the Exert ------------------------------------------------------------------

/// Whether this Evening's Exert may still be taken and takes it (UW11.6.1).
fn spend(g: &mut Briarwood, st: Stage) -> RuleResult<()> {
    match st {
        Stage::Day => {
            let t = g.turn.as_mut().ok_or_else(wrong)?;
            if t.actions == 0 {
                return Err(err("no_actions", "no actions left"));
            }
            t.actions -= 1;
            t.crafting = false;
            Ok(())
        }
        Stage::Dusk { step: 0 } => {
            let c = g.corvid.as_mut().ok_or_else(wrong)?;
            if c.exerted {
                return Err(err("exerted", "one action in place of drawing"));
            }
            c.exerted = true;
            if let Some(t) = g.turn.as_mut() {
                t.crafting = false;
            }
            Ok(())
        }
        _ => Err(wrong()),
    }
}

pub(crate) fn turn_act(
    g: &mut Briarwood,
    seat: Seat,
    st: Stage,
    a: &Action,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    if let Stage::Dawn { step } = st {
        return dawn_act(g, seat, step, a, faces, ctx);
    }
    match a {
        Action::March { moves } => {
            if moves.len() != 1 {
                return Err(err("march", "one move"));
            }
            spend(g, st)?;
            move_warriors(g, seat, Faction::Corvid, &moves[0])
        }
        Action::Battle { glade, defender } => {
            spend(g, st)?;
            g.start_battle(seat, *glade, *defender)
        }
        Action::Scheme { glade, plot } => {
            let placed = g.corvid.as_ref().ok_or_else(wrong)?.placed;
            let need = 1 + placed;
            let gs =
                g.glades.get(*glade as usize).ok_or_else(|| err("no_glade", "no such glade"))?;
            if Some(*glade) == g.burrow() || g.plot_at(*glade).is_some() {
                return Err(err("scheme_where", "a clearing with no plot"));
            }
            if gs.warriors_of(Faction::Corvid) < need {
                return Err(err("scheme_warriors", format!("remove {need} warriors there")));
            }
            if !g.zones.contains(Zone::PlotSupply, *plot) {
                return Err(err("scheme_plot", "a plot from your supply"));
            }
            spend(g, st)?;
            g.glades[*glade as usize].warriors[Faction::Corvid.idx()] -= need;
            if let Some(c) = g.corvid.as_mut() {
                c.warriors += need;
                c.placed += 1;
            }
            g.zones.move_card(*plot, Zone::PlotSupply, Zone::Plot(*glade))?;
            g.glades[*glade as usize].tokens.push(Token::Plot);
            g.event(Event::Placed {
                seat,
                glade: *glade,
                building: None,
                token: Some(Token::Plot),
                warriors: 0,
            });
            Ok(())
        }
        Action::Trick { a, b } => {
            let (Some((_, ua)), Some((_, ub))) = (g.plot_at(*a), g.plot_at(*b)) else {
                return Err(err("trick", "swap two plots on the map"));
            };
            if a == b || ua != ub {
                return Err(err("trick", "both face up or both face down"));
            }
            spend(g, st)?;
            let (sa, sb) = (g.zones.cards(Zone::Plot(*a))[0], g.zones.cards(Zone::Plot(*b))[0]);
            g.zones.move_card(sa, Zone::Plot(*a), Zone::Plot(*b))?;
            g.zones.move_card(sb, Zone::Plot(*b), Zone::Plot(*a))?;
            Ok(())
        }
        _ => Err(wrong()),
    }
}

/// UW11.6.2: one extra card per face-up extortion; none at all after an Exert.
pub fn dusk_bonus(g: &Briarwood) -> Option<u8> {
    let c = g.corvid.as_ref()?;
    (!c.exerted).then(|| g.plots_up(Plot::Extortion))
}

// ---- Exposure (UW11.2.4) ----------------------------------------------------------------------

pub(crate) fn expose(
    g: &mut Briarwood,
    seat: Seat,
    glade: u8,
    card: &Played,
    plot: Plot,
    faces: Faces,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let def = g.check_played(seat, card, faces)?;
    if g.corvid.is_none() || !g.exposable(seat, glade) {
        return Err(err("expose", "guess a face-down plot where you have a piece"));
    }
    if !def.suit.serves(g.glades[glade as usize].suit) {
        return Err(err("expose_suit", "show a card matching the clearing"));
    }
    let slot = g.zones.cards(Zone::Plot(glade))[0];
    // The Corvid seat proves its answer; the card is shown, then goes back or across.
    g.learn(card.card, card.face);
    ctx.matching(vec![slot], CardId(plot.face()));
    g.pending = Some(Pending::Expose { seat, glade, card: card.card, slot });
    Ok(())
}

/// A hand about to be reshuffled: its faces are forgotten and claims about its slots loosen.
fn loosen(g: &mut Briarwood, hand: &[CardRef]) {
    for c in hand {
        g.faces.remove(&c.0);
    }
    for c in &mut g.claims {
        c.shuffled(hand);
    }
    g.claims.retain(|c| !c.settled());
}

/// The answer to an exposure arrives.
pub(crate) fn exposed(
    g: &mut Briarwood,
    results: &[Resolved],
    seat: Seat,
    glade: u8,
    card: CardRef,
    slot: CardRef,
    ctx: &mut Ctx,
) -> RuleResult<()> {
    let Some(Resolved::Matched { hits, .. }) = results.first() else {
        return Err(err("resolve", "expected the corvids' answer"));
    };
    let hit = hits.first().copied().unwrap_or(false);
    g.event(Event::Exposed { seat, glade, hit });
    let Some(corvid) = g.seat_of(Faction::Corvid) else { return Ok(()) };
    if hit {
        g.score(seat, 1);
        // Removed by exposure: no raid.
        send_home(g, slot, glade);
    } else {
        g.zones.move_card(card, Zone::Hand(seat), Zone::Hand(corvid))?;
        let hand = g.hand(corvid).to_vec();
        loosen(g, &hand);
        ctx.shuffle(hand.clone());
        ctx.reveal_to(corvid, hand);
    }
    // Whoever showed the card gets a fresh hand, so the table forgets what it saw.
    let own = g.hand(seat).to_vec();
    loosen(g, &own);
    if !own.is_empty() {
        ctx.shuffle(own.clone());
        ctx.reveal_to(seat, own);
    }
    g.pending = Some(Pending::Dealt);
    Ok(())
}

// ---- plots leaving the map ---------------------------------------------------------------------

/// Called from `remove`: the plot in `x` is gone; it is shown, may raid, and goes home.
pub(crate) fn plot_removed(g: &mut Briarwood, x: u8) {
    let Some(&slot) = g.zones.cards(Zone::Plot(x)).first() else { return };
    let _ = g.zones.move_card(slot, Zone::Plot(x), Zone::PlotSupply);
    if let Some(c) = g.corvid.as_mut() {
        c.dead.push((slot, x));
    }
}

/// Shows removed plots, raids, shuffles the supply, and works through extortion. True when the
/// table has to work now.
pub(crate) fn settle(g: &mut Briarwood, ctx: &mut Ctx) -> bool {
    let Some(corvid) = g.seat_of(Faction::Corvid) else { return false };
    let Some(c) = g.corvid.as_ref() else { return false };
    if !c.dead.is_empty() {
        let unknown: Vec<CardRef> =
            c.dead.iter().map(|d| d.0).filter(|&s| g.face(s).is_none()).collect();
        if !unknown.is_empty() {
            ctx.reveal_public(unknown);
            g.pending = Some(Pending::Plots);
            return true;
        }
        finish_dead(g);
    }
    if g.corvid.as_ref().is_some_and(|c| c.reshuffle) {
        let supply = g.zones.cards(Zone::PlotSupply).to_vec();
        for s in &supply {
            g.faces.remove(&s.0);
        }
        if let Some(c) = g.corvid.as_mut() {
            c.reshuffle = false;
        }
        ctx.shuffle(supply.clone());
        ctx.reveal_to(corvid, supply);
        g.pending = Some(Pending::Dealt);
        return true;
    }
    if let Some(victim) =
        g.corvid.as_mut().and_then(|c| (!c.extort.is_empty()).then(|| c.extort.remove(0)))
    {
        let _ = crate::flow::rob(g, corvid, victim, ctx);
        return true;
    }
    false
}

/// UW11.7.4: each removed raid places a warrior in every adjacent clearing.
pub(crate) fn finish_dead(g: &mut Briarwood) {
    let Some(seat) = g.seat_of(Faction::Corvid) else { return };
    let dead = g.corvid.as_mut().map(|c| std::mem::take(&mut c.dead)).unwrap_or_default();
    for (slot, x) in dead {
        if g.face(slot).and_then(|f| Plot::of(f.0)) == Some(Plot::Raid) {
            for y in g.neighbours(x) {
                let n = g.place_warriors(Faction::Corvid, y, 1);
                g.event(Event::Placed { seat, glade: y, building: None, token: None, warriors: n });
            }
        }
    }
    if let Some(c) = g.corvid.as_mut() {
        c.reshuffle = true;
    }
}
